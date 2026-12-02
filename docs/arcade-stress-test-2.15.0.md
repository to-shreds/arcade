# Arcade 2.15.0 verification

Candidate verification is in progress. This report distinguishes completed
local checks from strict network checks that require the GitHub runner.

## Completed local checks

- Library model: 14 passing cases, including streaming SHA-256 boundaries,
  exact ROM identity, metadata validation, manifest generation, large-file
  records, save checksums, core separation, and RAM/state type separation.
- Controller and cheat model: 19 passing cases, including four-port bounds,
  independent seats, disconnection releases, focus/blur, menu remapping,
  N64 C axes, keyboard opposition/release, import defaults, and core-specific
  persisted cheat selections.
- Room subsystem: 24 passing cases across Worker/DO, client, and relay setup,
  including actual WebSocket signaling, authentication, replay protection,
  host authority, input timeouts, reconnects, cancellation, expiring rooms,
  relay credentials, and conservative reservation limits.
- Real IndexedDB browser checks: game downloads and saves survive reload,
  removing a ROM preserves saves, core blobs are verified, corrupt files
  alone are retried, and offline cache lookups make no external requests.
- UI checks at 1280×800, 320×568, and 740×360: file picker, library search,
  favorites, console selection, all menu panels, cheat imports and backups,
  save/load controls, two emulated physical-gamepad seats, guest authority,
  Home navigation, and no page errors or horizontal page overflow.
- Nearby/offline checks: restricted cold starts make zero public requests;
  the validated shell bridge rejects spoofed messages and cancels in-flight
  downloads and rooms when Nearby activates. Local host play is preserved.
- Real N64 engine: pinned public-domain JoypadTest boots and renders;
  A/B/analog inputs reach four distinct ports; a 16,793,440-byte state is
  created; the captured stream contains rendered pixels. The same core
  launches from verified blob assets with networking disabled and zero
  external requests.
- Real NES engine: an original generated test ROM produces sound with
  measurable nonzero audio samples. Native Game Genie code `TPAAAP` changes
  its blue output to red, and disabling it restores blue. A 21,952-byte
  pre-cheat backup is produced.
- Existing Chess Miniflare integration still passes with the new module.

## Network and deployment gates

The local container denies network-interface enumeration. Two actual peers
exchange descriptions but gather zero ICE candidates. Local media capture
and signaling passed, but remote media delivery is not counted as passed.
The GitHub workflow runs both emulator and room browser tests with strict
decoded-video, audio-track, controller, and cleanup assertions.

Pending: strict GitHub WebRTC, complete Worker regressions, catalog/shell and
offline release verification, production deployment, live room capability
check, and optional TURN setup with the existing deployment credentials.
Update this section with actual results before marking the release ready.

## Practical limits

No physical Bluetooth controller, Android tablet, iPhone, or cross-network
TURN call has been tested in this workspace. N64 GameShark support is based
on the core’s native implementation; a game-specific GameShark effect has
not been verified against a commercial ROM. Special GameShark-button,
boot-only, encrypted, memory-search, and oversized codes are not promised.
NES Game Genie has a genuine observed effect test.

Other listed consoles have configuration and adapter coverage, not an
exhaustive game compatibility test. PSP and DOS need a separate isolated
top-level host and remain blocked on the normal GitHub Pages deployment.
Streamed controller ports do not emulate handheld link cables or wireless
multiplayer. Relay reservations are not a provider spending cap.
