"""Stage Cloudflare Android source in a new directory. Never sign or publish."""
import argparse
from pathlib import Path
import shutil
import tempfile
import re

OLD = "to-shreds.github.io"
NEW = "arcade.toshreds.com"
LOCAL = Path(__file__).resolve().parent

def modify(path, before, after, count=1):
    current = path.read_text()
    if current.count(before) != count:
        raise ValueError(f"Unexpected source in {path.name}: {before}")
    path.write_text(current.replace(before, after))

def prepare(phone, tv, hybrid):
    platform = phone / "src/main/java/com/familyarcade/platform"
    activity = platform / "MainActivity.java"
    modify(activity, OLD, NEW)
    modify(platform / "OfflineArchiveManager.java", OLD, NEW)
    modify(activity, "Install / Update APK Shelf", "Open APK Shelf for updates")
    modify(activity, "Games update from GitHub Pages. Refresh Online also checks for a new Arcade app.",
           "Refresh Online updates games from arcade.toshreds.com. Use APK Shelf for app updates.")
    modify(activity, "ArcadePlatform/2.5.0", "ArcadePlatform/" + ("2.6.2" if hybrid else "2.5.1"))
    updater = platform / "ApkUpdater.java"
    if "app.apkshelf.firetv" not in updater.read_text():
        raise ValueError("Unexpected phone updater")
    shutil.copyfile(LOCAL / "ApkUpdater.java", updater)
    manifest = phone / "src/main/AndroidManifest.xml"
    if "app.apkshelf.firetv" not in manifest.read_text():
        raise ValueError("APK Shelf must be visible to the Android package manager")
    text = manifest.read_text()
    for expression in [r'^ *<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" */>\n',
                       r'^ *<provider android:name="(?:com\.familyarcade\.platform)?\.ApkUpdateProvider" [^>]+/>\n']:
        text, removed = re.subn(expression, "", text, flags=re.M)
        if removed != 1:
            raise ValueError("Unexpected installer declaration")
    manifest.write_text(text)
    if hybrid:
        for module in (phone,tv):
            modify(module / "src/main/java/app/familyarcade/bridge/NativeRomBridge.java", OLD, NEW)
        modify(tv / "src/main/java/app/familyarcade/tv/MainActivity.java", OLD, NEW, 3)
        modify(phone / "build.gradle", "versionCode 2026120602; versionName '2.6.1-native-preview'",
               "versionCode 2026121801; versionName '2.6.2-native-preview'")
        modify(tv / "build.gradle", "versionCode 6; versionName '1.2.3-native-preview'",
               "versionCode 7; versionName '1.2.4-native-preview'")
    else:
        modify(manifest, 'android:versionCode="2026112901" android:versionName="2.5.0"',
               'android:versionCode="2026121801" android:versionName="2.5.1"')
        modify(phone/"build.gradle", 'versionCode 2026112901', 'versionCode 2026121801')
        modify(phone/"build.gradle", 'versionName "2.5.0"', 'versionName "2.5.1"')
    for module in ([phone,tv] if hybrid else [phone]):
        for path in (module/"src/main").rglob("*"):
            if path.suffix not in {".java",".kt",".js"}:
                continue
            if any(ref in path.read_text() for ref in (OLD,"raw.githubusercontent.com/to-shreds/","api.github.com/repos/to-shreds/")):
                raise ValueError(f"Old network dependency in {path.name}")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("source",type=Path)
    parser.add_argument("destination",type=Path)
    parser.add_argument("--hybrid",action="store_true")
    args=parser.parse_args()
    src=args.source.resolve(strict=True)
    dst=args.destination.resolve()
    if dst.exists() or src in dst.parents:
        parser.error("Choose a new output directory outside the input.")
    with tempfile.TemporaryDirectory(dir=dst.parent) as temp:
        stage=Path(temp)/"source"
        shutil.copytree(src,stage,ignore=shutil.ignore_patterns(
            ".git",".gradle","build","private-signing","*.keystore","*.jks","*.p12","local.properties"))
        prepare(stage/("phone" if args.hybrid else "app"), stage/"tv", args.hybrid)
        stage.rename(dst)
    print("Staged unsigned source",dst)

if __name__=="__main__":
    main()
