# Arcade | main

## Tank Tactics 2.20.0 | LIVE | December 26, 2026 ET

[Play](https://arcade.toshreds.com/arcade/tanks/) · [Web source](https://github.com/to-shreds/arcade/commit/c64c1d8b0e898837c6b0647615d0dbcea013a6ab) · [Publish](https://github.com/to-shreds/arcade/actions/runs/51980246437) · [Live checks](https://github.com/to-shreds/arcade/actions/runs/51980350065) · [Room source](https://github.com/to-shreds/arcade/commit/b423f84b358d250fe01600700a508b4b7c905ede) · [Room deploy](https://github.com/to-shreds/arcade/actions/runs/51980022057)

Next web guards are b5420c7a-09ae-480d-ab99-5e15761f1ab6 and 2.20.0-tanks.1-cf-db4eef6790d54d31. Next room guard is d8bbad21-afb5-4c74-b96c-49ff70c88865. Previous web and room versions were f26b4dbe-ed5b-4cb0-b2d3-96699780cb6c and 2101c07c-5569-4ed2-8cd5-1c013e28b827.

Preserve all 132 weapon IDs and discrete turns. Keep tanks/engine.js, tanks/weapons.js and multiplayer/models/tanks-authority.js aligned across branches. Both seats must opt into crossings. Selection updates are versioned and never spend ammo. Render moves from the recorded effects in tanks/rides.js. Keep previews isolated, names visible during shots, the field fixed, and Home confirmation limited to active Tank Tactics battles.

Passed 85 game and authority tests including 13,200 varied shots, 48 full classic matches, 132 preview hits, and 99 previews with horizontal displacement of at least 30 units. Verified two browser seats, selection sync, reconnect, save recovery, standalone play, and four live sizes. The production manifest and 26 game and authority assets matched the build. Physical Android rotation and Nearby pairing still need a device check.

## December 25, 2026 | Build storage

CI uploads expire after one day. Preserve release binaries, checksums, and needed evidence in their existing durable destinations during the release. Run compatible checks on trusted local devices first. Keep required platform tests, signing, and deployment checks intact. No application release in this change.


This branch covers the room Worker and legacy installed clients. Keep both branches aligned on room protocols and game rules. The other active branch is `migration/arcade-cloudflare`. Do not retire legacy clients until the owner confirms both mobile and TV replacements work or accepts retirement.

The active release is below. See the [earlier handoff](docs/HANDOFF-HISTORY.md) for component history and the private project registry for release readiness. Keep public documentation free of personal details.

## Live Arcade checks | December 25, 2026 ET

[Arcade 2.19.0](https://github.com/to-shreds/arcade/actions/runs/51875906402) triggered the [automatic live checks](https://github.com/to-shreds/arcade/actions/runs/51876037912) on December 25. Keep both publisher names, the repository and branch guards, the 12 percent screenshot threshold, and the GET-only browser restriction.

The new Dial it in button moved the setup controls at 320, 390 and 844 pixels. All four widths completed Quick Play, firing, CPU response and settings. Review of the old and new setup screenshots confirmed the expected layout change. The next clean browser run establishes the reviewed v2 baseline. It must reach the lower setup controls, fire a practice shot and return before starting a regular game. On any future alert, inspect browser-results before the one-day artifact expires.

## Web Push compatibility | LIVE | December 24, 2026 ET

The locked Worker runtime does not accept the error redirect mode. Web Push now uses manual mode and rejects redirected responses without forwarding credentials. A Miniflare regression at the configured date reproduces the earlier failure and verifies success and redirect refusal against local stand-ins. Keep both checks. [Published 9c16780](https://github.com/to-shreds/arcade/actions/runs/51517717039) as Worker 2101c07c-5569-4ed2-8cd5-1c013e28b827. The previous release is recorded below. Verify delivery on a registered device with the app closed.

## Tank Tactics room rules | Previous release | December 21, 2026 ET

[Worker release](https://github.com/to-shreds/arcade/actions/runs/50737875810) 6f08458 on main. Active Worker 51dd7af3-4e08-4ad1-9068-2d4a3746fe4b. Prior Worker ed2a94e2-ed2c-40d0-8794-8f87458c092f. The matching Arcade web release is 51a063d on migration/arcade-cloudflare, version 2.17.12-tanks.1-cf-c11c836047aaaf50. Legacy Pages keeps the separate 2.15.0-room-compat.5 manifest.

Preserve all 132 IDs. Damage belongs to the current shot only. Never trigger a trap on later shots or moves. Old mine records are checked and dropped. Keep tanks/engine.js, weapons.js, fun-weapons.js and terrain-rules.js aligned with the web branch. Enemy splash is separate from excavation and friendly fire. Preserve the existing room expiry, turn announcements, and CPU seat authority.

Passed 289 Worker tests and the deploy checks. Two browser clients using the local Worker completed play, reconnect, and rematch. The web handoff and ProjectStatus record the game checks. Physical phone rotation and real Nearby pairing remain device checks.

