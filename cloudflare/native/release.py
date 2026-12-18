"""Build the unsigned, separate-package Arcade phone and TV clients from pinned inputs."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from linkage import check, verify, verify_preserved

HERE = Path(__file__).resolve().parent
LOCK = json.loads((HERE / "inputs.json").read_text())
VARIANTS = {
    "phone": ("Arcade-Android-2.6.1-native-preview.apk", "com.familyarcade.platform.hybrid",
              "com.familyarcade.platform.cloud", "Arcade (Native Preview)", "Arcade Cloud", "2.6.2", 2026121801),
    "tv": ("Arcade-TV-1.2.3-native-preview.apk", "app.familyarcade.tv.hybridcursor",
           "app.familyarcade.tv.cloud", "Arcade TV (Cursor Preview)", "Arcade TV Cloud", "1.2.4", 7),
}


def command(*args):
    subprocess.run(list(map(str, args)), check=True)


def require(path, digest):
    check(sha256(path.read_bytes()).hexdigest() == digest, f"Wrong input: {path.name}")


def sources(apks, tools):
    for name, digest in LOCK["tools"].items():
        require(tools / name, digest)
    for name, digest in LOCK["previews"].items():
        require(apks / name, digest)
    # Copy only hash-verified source inputs. Never use private keystores or a
    # working project's local configuration as part of the build context.
    for name, digest in LOCK["apks"].items():
        output = Path(name)
        output.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(apks / name, output)
        require(output, digest)
    native = Path(".build/arcade-native")
    tv = Path(".build/arcade-tv")
    (tv / "res").mkdir()
    # The private generator normally builds two native engines and imports
    # licenses. Here those bytes come from the two verified original APKs.
    # Select its pinned wrapper-generation stages only, before JNI packaging.
    source = (native / "bundled/prepare.py").read_text().splitlines()
    java = native / "bundled/prepare-java.py"
    java.write_text("\n".join(source[:20]+source[26:31]+source[35:94])+"\n")
    phone = Path("phone-source/app/src/main")
    original = HERE.parents[1] / "android-wrapper/app/src/main"
    phone.mkdir(parents=True)
    (phone / "res").mkdir()
    shutil.copyfile(original / "AndroidManifest.xml", phone / "AndroidManifest.xml")
    shutil.copytree(original / "java", phone / "java")
    command(sys.executable, java, "phone-source", tv, "unused", "unused", "bundled")
    Path("bundled/tv/src/main/assets/licenses").mkdir(parents=True)
    for script in ["tv-navigation/patch.py", "tv-performance/patch-tv.py", "tv-cursor/patch.py"]:
        command(sys.executable, native / script, "bundled")
    command(sys.executable, HERE/"prepare.py", "--hybrid", "bundled", "migrated")
    # ECJ uses the JDK boot modules. Drop duplicate JDK packages from the
    # compile-only copy. D8 and the linker use the unmodified Android platform.
    with ZipFile(tools/"android.jar") as full, ZipFile("android-api.jar","w") as reduced:
        for z in full.infolist():
            if not z.filename.startswith(("java/","javax/","org/w3c/","org/xml/","org/ietf/","org/apache/")):
                reduced.writestr(z, full.read(z))


def build(kind, apks, tools):
    filename, old, new, old_title, title, version, code = VARIANTS[kind]
    preview = apks / filename
    base = Path("decode-" + kind)
    command("java","-Xmx700m","-jar",tools/"apktool.jar","d","-j","3","-p","framework",preview,"-o",base)
    manifest = base / "AndroidManifest.xml"
    text = manifest.read_text().replace(old, new).replace(old_title, title)
    if kind == "phone":
        text = "".join(line for line in text.splitlines(True) if
                       "ApkUpdateProvider" not in line and "android.permission.REQUEST_INSTALL_PACKAGES" not in line)
    check(new in text and old not in text and title in text, "application identity")
    check(new+".native-rom" in text and new+".androidx-startup" in text, "provider identity")
    check(".apkupdate" not in text, "obsolete installer")
    manifest.write_text(text)
    meta = base / "apktool.yml"
    text = re.sub(r"versionCode: [^\n]+", "versionCode: "+str(code), meta.read_text())
    meta.write_text(re.sub(r"versionName: [^\n]+", "versionName: "+version, text))
    # Keep R classes, the Kotlin engine, AndroidX, ABI-specific libraries and
    # controller assets. Replace the wrapper and ROM bridge as a single unit.
    for sub in ("app/familyarcade/bridge","com/familyarcade/platform" if kind=="phone" else "app/familyarcade/tv"):
        for child in (base/"smali"/sub).glob("*.smali"):
            if child.name != "R.smali" and not child.name.startswith("R$"):
                child.unlink()
    shutil.rmtree(base/"assets/dexopt", ignore_errors=True)
    output = Path("dex-"+kind)
    output.mkdir()
    compiled = Path("compiled-"+kind)
    sources = sorted((Path("migrated") / kind / "src/main/java").rglob("*.java"))
    command("java","-jar",tools/"ecj.jar","-17","-nowarn","-proc:none","-classpath","android-api.jar",
            "-d",compiled,*sources)
    names = sorted(c for c in compiled.rglob("*.class") if c.stem not in ["ApkUpdateProvider","ApkRelease"])
    check(any(c.name=="NativeRomBridge.class" for c in names), "missing ROM bridge")
    command("java","-Xmx512m","-cp",tools/"r8.jar","com.android.tools.r8.D8","--lib",tools/"android.jar",
            "--min-api","23","--release","--output",output,*names)
    check(list(output.glob("*.dex"))==[output/"classes.dex"], "unexpected wrapper DEX count")
    raw = Path("raw-"+kind+".apk")
    command("java","-Xmx750m","-jar",tools/"apktool.jar","b","-j","3","-p","framework","--aapt",
            tools/"aapt2",base,"-o",raw)
    final = Path("unsigned-"+kind+".apk")
    # Normalize entry order, permissions and timestamps. Final zip alignment
    # and signing happen privately after these checks.
    with ZipFile(raw) as apk, ZipFile(final,"w") as dest:
        for name in sorted(apk.namelist()):
            if re.fullmatch(r"META-INF/[^/]+\.(RSA|DSA|SF|EC|MF)",name,re.I):
                continue
            dest.writestr(ZipInfo(name),apk.read(name),compress_type=apk.getinfo(name).compress_type)
        dest.writestr(ZipInfo("classes3.dex"),(output/"classes.dex").read_bytes(),compress_type=ZIP_DEFLATED)
    with ZipFile(final) as apk, ZipFile(preview) as original:
        check(not apk.testzip() and len(apk.namelist())==len(set(apk.namelist())), "bad ZIP")
        for name in original.namelist():
            if name.startswith(("lib/","assets/licenses/","assets/tv-nav")):
                check(original.read(name)==apk.read(name),name)
        for name in apk.namelist():
            if name.endswith(".dex"):
                data = apk.read(name)
                for denied in (b"github.io",b"to-shreds/",b"onrender.com",b"vercel.app",old.encode(),b"ApkUpdateProvider"):
                    check(denied not in data,(name,denied))
        wrapper=apk.read("classes3.dex")
        check(b"arcade.toshreds.com" in wrapper and
              (b"app.apkshelf.firetv" if kind=="phone" else b"ArcadeTvPads") in wrapper, "wrapper entry")
        hashes={name:sha256(apk.read(name)).hexdigest() for name in sorted(apk.namelist())}
        summary=sha256("".join(f"{value}  {name}\n" for name,value in hashes.items()).encode()).hexdigest()
        print(kind, "content", summary, flush=True)
        for name,digest in LOCK["release"][kind].items():
            if name != "content":
                check(hashes[name]==digest,(name,hashes[name],digest))
        check(summary==LOCK["release"][kind]["content"], "unexpected package contents")
    badging = subprocess.check_output([tools/"aapt","dump","badging",final], text=True)
    check(f"name='{new}' versionCode='{code}' versionName='{version}'" in badging, "bad package")
    check(f"application-label:'{title}'" in badging, "bad application label")
    if kind=="tv":
        check("leanback-launchable-activity:" in badging, "TV launcher missing")
    verify(final, tools/"android.jar")
    verify_preserved(preview, final, kind)
    return final


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apks", type=Path, required=True)
    parser.add_argument("--tools", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args=parser.parse_args()
    apks, tools, out = [x.resolve() for x in (args.apks,args.tools,args.out)]
    if out.exists() or apks in out.parents or HERE.parents[1] in out.parents:
        parser.error("Choose a new output directory outside both repositories.")
    out.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=out.parent) as temp:
        start=Path.cwd()
        try:
            os.chdir(temp)
            sources(apks, tools)
            results=[build(kind,apks,tools) for kind in VARIANTS]
            Path("verified").mkdir()
            for result in results:
                result.rename(Path("verified")/result)
            Path("verified").rename(out)
        finally:
            os.chdir(start)


if __name__ == "__main__":
    main()
