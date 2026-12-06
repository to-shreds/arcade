# Emulator City!

Open Emulator City! from Arcade Home, or visit
[the Retro page](https://to-shreds.github.io/arcade/retro/).
Streaming is the default for private rooms: the host runs the emulator and
shares video and sound, while guests return controller inputs. Guests do
not need another copy of the game in this mode. Synchronized play is an
optional experimental fallback that runs the same game on each device.

## Add games

The shared library is
[`to-shreds/Misc/ROMs`](https://github.com/to-shreds/Misc/tree/main/ROMs).
Put files in their console folders, such as `ROMs/N64` or `ROMs/NES`.
The repository workflow builds the index after uploads. Choose Refresh in
Retro to pick up the updated list. Titles, artwork, region, revision, player
capacity, BIOS links, and exact-version cheat lists can be supplied in a
JSON file beside each game. The ROM folder README contains examples.

Use Open game file to play a file already on the device. Select its console
before launching. Local files are not uploaded to the library. A downloaded
copy stays on that browser until removed or its storage is cleared.

No commercial games or BIOS files are included. The shared repository is
public, so use it for files that may be publicly distributed. Larger files
can be listed through `external-games.json` with an HTTPS URL, exact byte
length, and SHA-256 checksum; the file host must allow browser access.

## Controllers

Pair one or more controllers in the device’s Bluetooth settings, return to
Retro, and press a button on each. The menu shows detected controllers and
their assigned player slots. There are up to four slots, subject to the
console and game. Gamepad exposure and Bluetooth pairing depend on the
device, browser, and controller.

Use Map buttons and Calibrate sticks to save a profile for that controller
and console. For N64, the right stick controls the C buttons; C directions
can also be mapped to ordinary buttons. Stick calibration should be done
with both sticks released. Start + Select opens the menu. Use the D-pad or
left stick to move through controls, A to select, B to go back, and left/right
to change a selected menu option or slider.

For N64 keyboard play, arrows move the analog stick; Z/X are A/B;
A/S/D/F are C Left/Down/Right/Up; Q/W are L/R; Space is Z; Enter is Start;
and I/J/K/L are the D-pad. Escape opens the menu. The Controllers tab shows
the layout for other consoles. Touch controls hide automatically when a
controller is assigned, or can be forced on/off in Settings.

## Private rooms

Choose a game and Host room. Copy the full invitation or display its QR code.
The code alone does not contain the private invitation secret. Guests open
the invitation and request player slots or join as spectators. The host
assigns slots to devices; each guest can then assign their local controllers
to the slots they own. Local and remote controllers can play together.

The host controls cheats, saves, room locking, player removal, and streaming
quality. Automatic stream quality checks active host peers about once per
second and reduces video bitrate/resolution under network congestion or encoder
CPU pressure, using 30 FPS if sustained CPU pressure requires it. Quality recovers
gradually after clean samples. Manual settings are ceilings; turning off automatic
quality restores the requested settings. The game simulation and audio remain
unchanged. The Room panel reports the configured video targets, not measured FPS.
The browser can still adapt independently, and weak host hardware or networks can
still cause stalls. A host can continue playing locally after ending a room. Closing
the host’s page ends the streamed session. Keep the host device awake and
the game visible. A game’s original local multiplayer rules still apply;
sharing a one-player game does not create a multiplayer mode.

Connections try a direct WebRTC path. When configured, Cloudflare TURN can
relay the connection through restrictive networks. The room panel reports
direct or relayed traffic, latency, and bitrate. Relay availability depends
on the deployed Worker configuration; it is not implied by the checkbox.
The Worker issues short-lived credentials, revokes them when a member is
removed or a room ends, and conservatively limits monthly reservations.
The reservation ceiling is an application safeguard, not a provider billing
cap. Existing Cloudflare account usage can also affect billing.

Retro Internet rooms stop in Nearby or offline mode. The existing Arcade
Nearby transport is separate and does not stream these emulators. Selecting
Nearby cancels pending Retro Internet downloads and closes remote peers;
an already running local game remains playable.

### Synchronized play fallback

Open the Room tab and choose Synchronized play before hosting, or choose
Try synchronized play in an existing streaming room. Switching modes creates
a new room. Share the new invitation with everyone. The host keeps the
current game running; guests choose the identical game file from their own
device or library. Private storage access uses each guest’s own connection.
The room never transfers ROM files or private-storage credentials.

The verified fallback currently supports NES with FCEUmm, in the legacy and
WebGL2 variants. N64 and the other emulators remain available through streaming.
N64 state restoration did not pass the synchronization check. The interface reports the available
consoles, and checks the exact ROM file checksum, core version, compatibility
mode, console options, and any BIOS before synchronizing. Two different ZIP
archives containing the same ROM can still have different file checksums.

This mode exchanges numbered controller frames and an initial saved game
state over a reliable WebRTC data channel. Every device uses the same inputs
for each frame; a short input buffer accommodates packet timing. Every 120
frames, the devices compare game-state checksums before continuing. Missing
inputs pause progress. A mismatch stops play and lets the host Resynchronize
or Create streaming room. Reconnecting or reassigning players establishes a
fresh shared state before play resumes.

Both devices must be fast enough to run the emulator, and network delay still
matters. This is delay-based synchronization, not rollback, and it is not a
guarantee of lower latency on every network. Initial state transfers can be
large. Direct connectivity and optional TURN relay requirements are the same
as for streamed rooms; synchronized play does not bypass an unavailable relay.

The host retains the shared game progress. Guest emulators use temporary save
storage and never overwrite personal in-game saves or manual save slots. Cheats,
save imports and restores, speed controls, and emulator setting changes are
locked during synchronized play. End the room before using those controls.
No additional paid service or subscription is configured by this feature;
the existing room, download, and optional relay usage still applies.

See [the synchronized-play verification notes](../docs/arcade-netplay-fallback.md)
for the exact tested scope and remaining device acceptance.

## GameShark, Game Genie, and other cheats

Open Cheats to search the bundled title index, import a `.cht` or Retro JSON
file, or enter a custom native code. Choose the exact title, region, and
revision from database results. Imported codes always start disabled.
Selections are saved for the exact ROM checksum and selected emulator core.
An exact-version sidecar can provide codes directly with the game entry.

N64 uses GameShark codes through the selected core. NES, SNES, Game Boy,
and Genesis use their core’s native Game Genie or other listed formats.
The interface does not convert arbitrary codes between consoles. N64
GameShark-button activators, boot-only codes, encrypted codes, and codes for
a different ROM revision are not guaranteed. No GameShark hardware button
is exposed. Nintendo DS link/wireless play and Game Boy link cables are
also separate features from streamed controller ports.

Before changing active cheats, Retro saves a Before changing cheats state
when the core supports states. If that backup cannot be stored, the change
is cancelled. The host’s choices affect everybody in the room. Disabling a
code cannot necessarily undo changes already made to the game; restore the
backup or restart when appropriate.

The pinned runtime accepts native cheat entries up to 240 characters, with
up to 64 active entries in this interface. Multiline native codes are kept
together. Entries needing RetroArch memory-search handlers, replacement
values, or larger native buffers are disabled with an explanation. Some
cores expose no native cheat support and cannot enable these controls.

The searchable index contains 21,154 title records from
[Libretro’s cheat database](https://github.com/libretro/libretro-database/tree/ede7f0e392cc58af98e9755363bafa3e0bc6bc01/cht),
pinned to commit `ede7f0e392cc58af98e9755363bafa3e0bc6bc01`.
Individual code files are downloaded when selected and saved with the game
after import. The database is licensed under CC BY-SA 4.0; the complete
license is included in `CHEAT-DATABASE-LICENSE.txt`.

## Saves and offline play

In-game save memory is restored automatically. It is saved periodically and
when leaving through the Retro controls. Use the Saves tab for five manual
state slots, the last-session state, or the pre-cheat backup. State formats
are specific to the emulator core. Switching N64 cores does not overwrite
the other core’s slots.

Export important saves. Retro’s portable `.arcadesave` files record the ROM
identity, core, save kind, and data checksum. Import rejects the wrong ROM,
wrong core, corruption, and attempts to use state data as in-game save memory.
Browser storage can be cleared or evicted; it is not an account backup.

Prepare Arcade’s normal Make Available Offline snapshot first. Then choose
Download for offline for each desired game. This stores the ROM and the
pinned emulator core assets in browser storage, checks their hashes, and
reuses valid files on later downloads. Add required BIOS files with Load BIOS.
Removing a downloaded ROM keeps saved progress and reusable console files.
The home library does not automatically download every uploaded game.

## Engines and current scope

The vendored browser runtime is EmulatorJS 4.2.3. Its code and decompression
assets are included; console core binaries are fetched from the pinned
version’s CDN when needed. The runtime license and upstream source hashes
are in `vendor/emulatorjs/4.2.3`.

| Console | Default core | Notes |
| --- | --- | --- |
| Nintendo 64 | `parallel_n64` | Default for games without explicit core metadata; `mupen64plus_next` remains selectable, including for its existing saves. |
| NES | `fceumm` | Real sound and Game Genie effect verified. |
| SNES | `snes9x` | Native cheats depend on code format. |
| Game Boy / Color | `gambatte` | One emulated handheld; no link cable. |
| Game Boy Advance | `mgba` | One emulated handheld; no link cable. |
| Genesis | `genesis_plus_gx` | Alternate `picodrive` available. |
| PlayStation | `pcsx_rearmed` | BIOS may be needed; bundle all disc tracks with the CUE. |
| Nintendo DS | `melonds` | One emulated DS; no wireless multiplayer. |
| Atari 2600 | `stella2014` | Two controller ports; native cheat UI unavailable. |
| Arcade | `fbneo` | Matching ROM set and any required parent/BIOS needed. |
| MAME 2003 | `mame2003_plus` | Matching ROM set needed. |
| PSP / DOS | `ppsspp` / `dosbox_pure` | Experimental; blocked on normal GitHub Pages because browser thread isolation is unavailable. |

Available cores and formats are defined in `systems.mjs`. A listed core is
not a claim that every game has been tested. Performance, video compatibility,
memory, and audio can vary across phones, tablets, and browsers. Actual
Bluetooth hardware and the Android WebView require device testing.

## Maintenance and verification

Run `npm run test:retro` and `npm run test:retro:browser` from the repository
root after installing the locked dependencies and Playwright Chromium.
The browser suite includes real N64 WASM, native IndexedDB, an original NES
sound/cheat fixture, strict two-peer WebRTC, and UI checks. Test ROMs stay in
ignored test output and are not shipped in the library or release archive.

The Worker needs the `RETRO_ROOMS` Durable Object binding and v3 migration.
Optional relay secrets are `RETRO_TURN_KEY_ID` and `RETRO_TURN_API_TOKEN`.
The deployment helper uses existing authorized credentials and preserves
existing keys. See `tools/setup-retro-relay.mjs` and the Worker tests.

See [the release verification report](../docs/arcade-stress-test-2.15.0.md)
for completed checks and remaining deployment/device limitations.
