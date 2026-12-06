#!/usr/bin/env bash
# Prepare a production release only if its signature matches the retained APK.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
TOOLS="$SDK/build-tools/35.0.0"
APK="$ROOT/android-wrapper/app/build/outputs/apk/release/Arcade.apk"
BASELINE="$ROOT/releases/Arcade-v2.4.0.apk"
[[ -f "$APK" && -f "$BASELINE" && -x "$TOOLS/apksigner" && -x "$TOOLS/aapt" ]]
cert() {
  "$TOOLS/apksigner" verify --verbose --print-certs "$1" | sed -n 's/^Signer #[0-9]* certificate SHA-256 digest: //p' | sort
}
EXPECTED="$(cert "$BASELINE")"
ACTUAL="$(cert "$APK")"
[[ -n "$EXPECTED" && "$ACTUAL" == "$EXPECTED" ]] || { echo "Production signing certificate mismatch; refusing publication."; exit 1; }
export APK ROOT
export BADGING="$("$TOOLS/aapt" dump badging "$APK")"
python3 - <<'PY'
import hashlib, json, os, pathlib, re, shutil
root = pathlib.Path(os.environ["ROOT"])
apk = pathlib.Path(os.environ["APK"])
match = re.search(r"^package: name='com\.familyarcade\.platform' versionCode='(\d+)' versionName='(\d{1,5}\.\d{1,5}\.\d{1,5})'", os.environ["BADGING"], re.M)
assert match, "Unexpected APK package or version"
code, name = int(match.group(1)), match.group(2)
manifest = (root / "android-wrapper/app/src/main/AndroidManifest.xml").read_text()
gradle = (root / "android-wrapper/app/build.gradle").read_text()
assert f'android:versionCode="{code}"' in manifest and f'android:versionName="{name}"' in manifest
assert re.search(r"\bversionCode\s+" + str(code) + r"\b", gradle) and f'versionName "{name}"' in gradle
release = root / "releases"
metadata = release / "android-latest.json"
old_code = json.loads(metadata.read_text())["versionCode"] if metadata.exists() else 2026090101
assert old_code < code <= 2147483647, "Release versionCode must increase"
data = apk.read_bytes()
assert 0 < len(data) <= 50 * 1024 * 1024
file = f"Arcade-v{name}.apk"
destination = release / file
assert not destination.exists(), "Versioned APK must never be overwritten"
record = dict(versionCode=code, versionName=name, file=file, size=len(data), sha256=hashlib.sha256(data).hexdigest())
staged_apk = release / (file + ".tmp")
staged_meta = release / "android-latest.json.tmp"
try:
    shutil.copyfile(apk, staged_apk)
    assert hashlib.sha256(staged_apk.read_bytes()).hexdigest() == record["sha256"]
    staged_meta.write_text(json.dumps(record, indent=2) + "\n")
    staged_apk.replace(destination)
    staged_meta.replace(metadata)
finally:
    staged_apk.unlink(missing_ok=True)
    staged_meta.unlink(missing_ok=True)
print(json.dumps(record, indent=2))
PY
