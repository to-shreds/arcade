# Arcade Cloud releases | December 18, 2026

The phone and Fire TV releases use separate package IDs. Keep the old installations, their saves, and the original web host while users switch. Android isolates each application’s private data. A new install will need its own private library approval. The browser [save transfer](https://arcade.toshreds.com/transfer.html) cannot read another app’s WebView or native storage.

| Build | Package | Code | Signed candidate SHA-256 |
| --- | --- | --- | --- |
| Arcade Cloud 2.6.2 | com.familyarcade.platform.cloud | 2026121801 | `1c93644335905c5487b90eaff02f0650ac910b384d7ea6002762035cd0536842` |
| Arcade TV Cloud 1.2.4 | app.familyarcade.tv.cloud | 7 | `186e52fd1df466fd147c14c445df10d72e2e78f215f498bd831cdc1db9672a84` |

The wrappers now load [Arcade](https://arcade.toshreds.com/arcade/) and [Emulator City](https://arcade.toshreds.com/arcade/retro/). The phone validates a manifest from this host and downloads an offline snapshot. The TV uses the site’s service worker. Both native ROM bridges and TV controls require the exact approved origin. The phone opens the signature-verified APK Shelf app. Its former installer permission, provider, and public GitHub update dependency are gone. Install Android app updates through Shelf. Keep family game credentials separate from software distribution.

## Rebuild privately

Use this branch of Arcade, with clean source, and the authorized private apks checkout. The original Android 2.6.1 and TV 1.2.3 previews and 14 source files are inputs. The reference apks revision is `2e109d151170df491d0ab6b2488ec7836f7802d6`. If the previews move to an archive, use an isolated copy with the original filenames at the root. The script verifies SHA-256 against [inputs.json](inputs.json) before executing any private wrapper-generation code. Never commit binaries or signing material here.

Use Linux x64 with Python 3.12 and OpenJDK 21. The build was tested on Python 3.12.16 and OpenJDK 21.0.13.1. Put these exact tool files in one private directory and keep both aapt executables runnable. The lock file records every tool’s SHA-256.

- `apktool.jar` from [Apktool 2.12.1](https://github.com/iBotPeaches/Apktool/releases/download/v2.12.1/apktool_2.12.1.jar)
- `ecj.jar` from [Eclipse ECJ 3.40.0](https://repo.maven.apache.org/maven2/org/eclipse/jdt/ecj/3.40.0/ecj-3.40.0.jar)
- `r8.jar` from [Android D8 8.7.18](https://storage.googleapis.com/r8-releases/raw/8.7.18/r8.jar)
- `android.jar` from [Android API 35 revision 2](https://dl.google.com/android/repository/platform-35_r02.zip)
- `aapt` and `aapt2` from Android SDK Build Tools 35.0.0, Linux

Run from the Arcade checkout, using fresh output outside both repositories.

```sh
python3 cloudflare/native/release.py --apks /private/apks --tools /private/tools --out /private/rebuilt
```

The release script uses the pinned Java-generation stages of the existing native build, applies the TV navigation, performance, and cursor updates, then runs [prepare.py](prepare.py). It reuses the verified native engine and Kotlin code from the two previews and compiles fresh Java wrappers and bridges. The original classes remain in the first two DEX files after the obsolete wrappers are removed. The replacements occupy the third file. Running prepare.py alone only stages intermediate source. The final application IDs, versions, and independent provider authorities are set by release.py.

The outputs are unsigned and unaligned. Align for 16 KiB pages, sign privately with the designated durable Cloud release key, and verify the result before distribution. Never substitute a disposable signer or present these packages as in-place updates to the older previews.

## Verification and open checks

A clean rebuild matched all 120 phone and 122 TV payload entries, including code, resources, manifests, licenses, and both ARM library sets. The release comparison hashes uncompressed contents by path. ZIP metadata, alignment and signature entries are excluded. All original candidate payload entries also matched the signed files above.

[linkage.py](linkage.py) checks DEX integrity, duplicate classes, all replacement references, and references to Arcade classes in every DEX file. It resolves field and method descriptors through superclasses and interfaces using Android 35 boot class precedence. The phone has 3,830 classes, 488 checked fields and 1,544 checked method references. TV has 3,713 classes, 162 checked fields and 542 checked method references. The original 3,689 retained class declarations on each platform had identical members and inheritance in the rebuilt files. The phone removed only the obsolete APK installer provider and release parser among top-level classes.

Physical phone and Fire TV acceptance remains separate. Check sign-in, controller navigation, native gameplay, save and resume, and offline startup before retiring the original host. ProjectStatus controls current publication and device readiness.
