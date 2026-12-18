"""Build the public Cloudflare copy without altering installed GitHub Pages clients."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = HERE / '.dist-staging'
SITE = OUT / 'arcade'
SOURCE = ROOT / 'offline-manifest.json'
NEW = 'https://arcade.toshreds.com'
LEGACY = 'https://to-shreds.github.io'
API = 'https://games-api.toshreds.com'
FAMILY = 'https://family.toshreds.com'
MAX_BYTES = 25 * 1024 * 1024
DIGEST = lambda content: hashlib.sha256(content).hexdigest()


def checked(source, path, old, new):
    if old not in source:
        raise ValueError(f'{path}: expected reference has changed: {old}')
    return source.replace(old, new)


def adapt(path, data):
    if path == 'retro/transfer.mjs' or not path.endswith(('.html', '.mjs', '.js')) or '/vendor/' in path:
        return data
    text = data.decode('utf-8')
    for old, new in [(LEGACY, NEW), ('https://jon-apps-ai.vercel.app', API),
                     ('https://torbox-web-player-key.onrender.com', API),
                     ('https://jon-apps-index.vercel.app', FAMILY)]:
        text = text.replace(old, new)
    if path == 'index.html':
        text = checked(text, path, "location.hostname.endsWith('github.io')", f"location.origin==='{NEW}'")
    if path == 'arcade-shell.js':
        text = checked(text, path, 'https://codeload.github.com/to-shreds/arcade/zip/refs/heads/main',
                       NEW + '/arcade-main.zip')
        # Do not publish a native app that pins the former hosting origin.
        text = checked(text, path, 'https://raw.githubusercontent.com/to-shreds/arcade/main/releases/Arcade-v2.5.0.apk',
                       'https://apps.toshreds.com/activate')
        text = checked(text, path, 'return major < 2 || (major === 2 && minor < 5);', 'return false;')
        anchor = 'settings.querySelector(".arcade-settings-list").prepend(download);'
        text = checked(text, path, anchor, anchor + '''
    if (location.origin === "https://arcade.toshreds.com" && !window.ArcadeNative) {
      const saves = document.createElement("div");
      saves.className = "arcade-setting arcade-files";
      saves.innerHTML = '<div><strong>Saved games</strong><small>Copy progress from the original Arcade in this browser.</small></div><a href="/transfer.html">Copy saves</a>';
      settings.querySelector(".arcade-settings-list").prepend(saves);
    }''')
    if path == 'comic-reader/reader.js':
        # The former anonymous directory listing is now private. Keep saved
        # books and load new items through the existing authenticated R2 client.
        start = text.index('  async function github(){')
        end = text.index('  }\n  try {', start)
        text = text[:start] + """  async function github(){
    return books.filter(book=>book.source==='github'&&metadata.get(book.id)?.saved);
""" + text[end:]
        text = checked(text, path, ' available on GitHub', ' saved from the earlier library')
    if path == 'sw.js':
        text = checked(text, path, "'2026-12-12-cpu-levels-v1'", "'cloudflare-v1'")
    if 'vercel.app' in text or 'onrender.com' in text or 'to-shreds.github.io' in text:
        raise ValueError(f'{path}: former hosting still referenced')
    return text.encode('utf-8')


def main():
    manifest = json.loads(SOURCE.read_text())
    files = manifest['files']
    if manifest['fileCount'] != len(files) or sum(f['bytes'] for f in files) != manifest['totalBytes']:
        raise ValueError('Manifest totals differ')
    if OUT.exists():
        shutil.rmtree(OUT)
    SITE.mkdir(parents=True)
    for item in files:
        path = item['path']
        src = ROOT / path
        if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._/-]*', path) or '..' in path.split('/') or src.resolve() != src:
            raise ValueError(path)
        original = src.read_bytes()
        if len(original) != item['bytes'] or DIGEST(original) != item['sha256']:
            raise ValueError(f'{path}: refresh the offline manifest first')
        result = adapt(path, original)
        if len(result) > MAX_BYTES:
            raise ValueError(path)
        dest = SITE / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(result)
        item.update(bytes=len(result), sha256=DIGEST(result))
    manifest['totalBytes'] = sum(f['bytes'] for f in files)
    # Different builds need distinct SW snapshot IDs even with the same upstream.
    version = DIGEST(json.dumps(files, sort_keys=True).encode())[:16]
    manifest['version'] = manifest['version'][:72] + '-cf-' + version
    (SITE / 'offline-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    for item in ['transfer.html', 'transfer.mjs']:
        shutil.copy2((ROOT / 'retro' if item == 'transfer.mjs' else HERE) / item, OUT / item)
    (OUT / '_headers').write_text('''/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Cache-Control: no-cache, no-transform
/transfer.html
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'
''')
    with zipfile.ZipFile(OUT / 'arcade-main.zip', 'w') as archive:
        for path in sorted(SITE.rglob('*')):
            if path.is_file():
                entry = zipfile.ZipInfo('arcade-main/' + path.relative_to(SITE).as_posix())
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
    if (OUT / 'arcade-main.zip').stat().st_size > MAX_BYTES:
        raise ValueError('Archive exceeds the single asset limit')
    dist = HERE / 'dist'
    if dist.exists():
        shutil.rmtree(dist)
    OUT.rename(dist)
    print(manifest['version'], len(files), manifest['totalBytes'])


if __name__ == '__main__':
    main()
