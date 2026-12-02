# EmulatorJS runtime

The runtime is pinned to EmulatorJS 4.2.3, the stable release at integration.
The original source files, license, and SHA-256 source register are included in
`emulatorjs/4.2.3/`. `data/emulator.bundle.js` is a concatenation of the eight
unmodified scripts in the upstream loader order. It is not a newer development
build. Regenerate by joining the scripts named in upstream `data/loader.js` with
`\n;\n` separators and retaining the existing attribution header.

Upstream: https://github.com/EmulatorJS/EmulatorJS/tree/v4.2.3

Console cores are downloaded on demand from the matching version of the official
CDN. They are separate from the normal Arcade offline snapshot. A core also
contains its license and source reference. Game files and BIOS images are not
included. The controller test fixture used by the browser test is public-domain
software from https://github.com/meeq/JoypadTest-N64 at the commit pinned in the
test. Test-only ROMs and core downloads are kept under ignored `test-results/`.

The adapter deliberately uses a small set of stable internal interfaces. Updating
EmulatorJS requires running the real WASM/streaming test before replacing this
version. In particular, 4.3.0-pre changes the audio driver and save-state path, and
its core files are not interchangeable with 4.2.3.
