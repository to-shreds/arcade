# Arcade 2.15.0 verification

Arcade 2.15.0 is published as of December 2, 2026. The verified runtime source is
[`38f89c16b37e9e2a5df569d698b1d76c33d862b9`](https://github.com/to-shreds/arcade/commit/38f89c16b37e9e2a5df569d698b1d76c33d862b9).
Current main is [`f87a55aca09ae58008209397f07e38bca7c0cd50`](https://github.com/to-shreds/arcade/commit/f87a55aca09ae58008209397f07e38bca7c0cd50),
which adds the deployment-check repair without changing that runtime.
The runtime manifest is `2.15.0-retro.2`, with **592 files and 36,069,022 bytes**.
[Strict release CI](https://github.com/to-shreds/arcade/actions/runs/46812767451)
and [GitHub Pages deployment](https://github.com/to-shreds/arcade/actions/runs/46813677848)
both passed. [Open the Retro Gaming Center](https://to-shreds.github.io/arcade/retro/).

## Strict browser and regression results

The successful GitHub runner completed the following checks, including real
WASM execution and browser WebRTC media delivery:

- Library model: 14 passing cases, including streaming SHA-256 boundaries,
  exact ROM identity, metadata validation, manifest generation, large-file
  records, save checksums, core separation, and RAM/state type separation.
- Controller and cheat model: 19 passing cases, including four-port bounds,
  independent seats, disconnection releases, focus/blur, menu remapping,
  N64 C axes, keyboard opposition/release, import defaults, and core-specific
  persisted cheat selections.
- Room subsystem: 24 passing cases across Worker/DO, client, and relay setup,
  including WebSocket signaling, authentication, replay protection, host
  authority, input timeouts, reconnects, cancellation, expiring rooms,
  relay credentials, and conservative reservation limits. The complete
  Worker regression suite passed **246 tests**.
- Real IndexedDB browser checks: game downloads and saves survive reload;
  removing a ROM preserves saves; core blobs are verified; only corrupt files
  are retried; and offline cache lookups make no external requests.
- UI checks at 1280×800, 320×568, and 740×360: file picker, library search,
  favorites, console selection, all menu panels, cheat imports and backups,
  save/load controls, two simulated gamepad seats, guest authority, Home
  navigation, and no page errors or horizontal page overflow.
- Nearby/offline checks: restricted cold starts make zero public requests.
  The validated shell bridge rejects spoofed messages and cancels in-flight
  downloads and rooms when Nearby activates. Local host play is preserved.
- Existing Chess Miniflare integration, catalog and shell checks, and offline
  release verification passed with the new module.

## Emulator and media evidence

| Check | Observed result in strict CI |
| --- | --- |
| N64 boot and input | Pinned public-domain JoypadTest rendered; A, B, and positive/negative analog inputs reached four distinct ports. |
| N64 save state | 16,793,440 bytes created and loaded. |
| Native RAM identity | The actual save path includes the exact ROM SHA and selected core, including for archives that contain identical internal filenames. |
| Offline N64 launch | Verified cached blob assets loaded with networking disabled and zero external requests. |
| N64 WebRTC delivery | Both peers connected, 3 ICE candidates, 19 decoded remote video frames, 41,635 nonblack remote pixels, and received audio/video tracks. |
| Captured NES audio | An original generated ROM produced RMS 0.06881135556580222 after 100 ms; both audio contexts were running and the captured track was live and unmuted. |
| Native NES Game Genie | Code `TPAAAP` changed the generated ROM’s blue output to red; disabling it restored blue. |
| Cheat backup | A 21,952-byte pre-cheat save state was produced. |
| BIOS and cleanup | A harmless supplied fixture retained its exact filename and bytes; iframe and media cleanup assertions passed. |
| Multi-guest room | Real room video decoded at 320×240; two independent guest ports delivered input; disconnect/input-release and cleanup assertions passed. |

The local container cannot enumerate network interfaces and gathers no ICE
candidates. Its permitted local run was explicitly reported as transport
blocked. The subsequent strict GitHub run verified actual two-peer delivery;
no transport assertion was skipped there. These browser tests do not establish
cross-network or physical-device compatibility.

The first candidate failed its audio measurement. Its fixture sampled once
after 400 ms, which could miss a source attached by the adapter’s 500 ms
discovery interval. The focused test correction connects its analyzer to a
zero-gain sink, polls measured audio for at most five seconds, retains the same RMS threshold,
and records diagnostics before assertions. Runtime audio code was unchanged.
The corrected fixture passed strict CI. Test-only ROMs and core downloads are
excluded from the release package.

N64 GameShark support is verified against the core’s native implementation and
adapter validation, not by a game-specific effect test. The adapter validates
native code syntax, live code types, memory ranges, and repeater bounds before
calling the core. It rejects unsupported special GameShark-button, boot-only,
and memory-handler codes. NES Game Genie has the observed effect test above.

## Publication and production checks

- Pages deployed successfully in
  [run 46813677848](https://github.com/to-shreds/arcade/actions/runs/46813677848).
  The live catalog, manifest, Retro index, and app/player/emulator/rooms/library
  modules were fetched and their hashes matched the released source.
- The existing Arcade Worker deployed successfully as version
  `2c9834a7-d2cd-4b50-b828-758217451750`. A later production smoke check passed
  the 4-player/8-device capability limits, authenticated room operations,
  two host ports plus two guest ports, and room closure returning HTTP 410.
- The deployment workflow’s immediate postdeploy check initially received
  HTTP 404. This did not undo the successful Worker deployment. Bounded
  read-only retry handling is published in `f87a55aca09ae58008209397f07e38bca7c0cd50`;
  all 10 focused retry checks and the revised production lifecycle probe
  passed. [Deployment run 46814993625](https://github.com/to-shreds/arcade/actions/runs/46814993625)
  then passed all 246 Worker tests, the 10 retry checks, deployment, and
  the production lifecycle probe. The current Worker version is
  `375567f5-27aa-49bd-a640-7ef005089ebc`. Forced-relay steps correctly skipped
  because no relay credentials are configured.
- The dedicated [`to-shreds/Misc/ROMs` folder](https://github.com/to-shreds/Misc/tree/main/ROMs)
  and indexing scaffold were published at
  [`91cc80e970338a5c6130bce8611095c98421977a`](https://github.com/to-shreds/Misc/commit/91cc80e970338a5c6130bce8611095c98421977a).
  [Index run 46813689882](https://github.com/to-shreds/Misc/actions/runs/46813689882)
  passed. Generated commit `b7d7b0d3a68e307b9e02495ea93ea50f3a33d91d`
  serves a valid empty catalog with HTTP 200 and the required CORS header.
  No commercial ROMs or BIOS files are included.

## TURN and practical limits

**TURN is not configured.** The existing deployment token received HTTP 403
with provider error 10000 when listing Calls/Realtime keys. No permissions
were widened and no existing keys were replaced. Direct WebRTC rooms are
available; a connection that requires a relay can still fail until authorized
Calls/Realtime access and TURN configuration are supplied. Relay reservation
limits are not a provider spending cap.

No physical Bluetooth controller, Android tablet, iPhone, forced-relay call,
or cross-network TURN call has been tested. Other listed consoles have
configuration and adapter coverage, not exhaustive game compatibility tests.
PSP and DOS require a separate isolated top-level host and remain blocked on
normal GitHub Pages. Streamed controller ports do not emulate handheld link
cables or wireless multiplayer. No claim is made that every game or cheat
format works.

## Distribution and continuation

`Arcade-2.15.0-Retro-web.zip` contains the complete verified web runtime,
licenses, release documentation, and local preview instructions using port
8787, which matches the existing Worker origin allowlist. The packager checks
every manifest entry before archiving and again inside the completed ZIP.
[ProjectStatus](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/STATUS.md)
records the final Library link, archive hash, and preserved artifact.

The dedicated main-branch Retro suite and Windows wrapper checks passed.
The broader web run on `38f89c1` was cancelled when the follow-up commit
started a newer run; it is not counted as a completed full-web pass.
Physical-device acceptance and authorized TURN configuration remain open.
