#!/usr/bin/env python3
"""Build a verified, reproducible static web release without credentials or test output."""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--output', required=True, type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / 'offline-manifest.json').read_text())
release_version = json.loads((root / 'package.json').read_text())['version']
paths = {entry['path'] for entry in manifest['files']}
for entry in manifest['files']:
    path = root / entry['path']
    if path.is_symlink() or not path.resolve().is_relative_to(root):
        raise SystemExit(f"Unsafe archive entry: {entry['path']}")
    data = path.read_bytes()
    if len(data) != entry['bytes'] or hashlib.sha256(data).hexdigest() != entry['sha256']:
        raise SystemExit(f"Stale offline manifest: {entry['path']}")
paths.update(['offline-manifest.json', 'README.md', 'CHANGELOG.md', 'HANDOFF.md'])
paths.update(['docs/arcade-netplay-fallback.md', 'docs/arcade-usability-review.md'])
paths.update(str(path.relative_to(root)) for path in (root / 'licenses').rglob('*') if path.is_file())
paths.update(str(path.relative_to(root)) for path in (root / 'docs').glob('arcade-stress-test-*.md'))
paths.update(str(path.relative_to(root)) for path in (root / 'docs' / 'automation-lab').glob('*.md'))
paths.update(str(path.relative_to(root)) for path in (root / 'docs' / 'automation-lab' / 'evidence').glob('*.png'))
args.output.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(args.output, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
    for name in sorted(paths):
        item = zipfile.ZipInfo(name, date_time=(2026, 10, 8, 0, 0, 0))
        item.compress_type = zipfile.ZIP_DEFLATED
        item.external_attr = 0o100644 << 16
        archive.writestr(item, (root / name).read_bytes())
    item = zipfile.ZipInfo('START-HERE.txt', date_time=(2026, 10, 8, 0, 0, 0))
    item.compress_type = zipfile.ZIP_DEFLATED
    item.external_attr = 0o100644 << 16
    archive.writestr(item, f'Family Arcade {release_version} web release\nSnapshot: {manifest["version"]}\n\nExtract the ZIP. In the extracted folder, run:\n  python3 -m http.server 8787\nThen open http://localhost:8787/ in a browser.\nKeep the local server open while you play.\n\nSome activities use online services or your own media files. For offline play\non a device without a local server, open hosted Arcade and use the Offline\nbutton before disconnecting.\n\nLive Arcade: https://to-shreds.github.io/arcade/\nSource code: https://github.com/to-shreds/arcade\n\nSee README.md and docs/arcade-usability-review.md for details.\n')
with zipfile.ZipFile(args.output) as archive:
    assert archive.testzip() is None
    for entry in manifest['files']:
        data = archive.read(entry['path'])
        assert len(data) == entry['bytes']
        assert hashlib.sha256(data).hexdigest() == entry['sha256']
print(json.dumps({'path': str(args.output.resolve()), 'files': len(paths) + 1, 'bytes': args.output.stat().st_size, 'sha256': hashlib.sha256(args.output.read_bytes()).hexdigest(), 'release': manifest['version']}))
