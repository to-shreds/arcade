# Arcade | main

This branch covers the room Worker and legacy installed clients. Keep both branches aligned on room protocols and game rules. The other active branch is `migration/arcade-cloudflare`. Do not retire legacy clients until the owner confirms both mobile and TV replacements work or accepts retirement.

The active release is below. See the [earlier handoff](docs/HANDOFF-HISTORY.md) for component history and the private project registry for release readiness. Keep public documentation free of personal details.

## Tank Tactics room rules | LIVE | December 21, 2026 ET

[Worker release](https://github.com/to-shreds/arcade/actions/runs/50737875810) 6f08458 on main. Active Worker 51dd7af3-4e08-4ad1-9068-2d4a3746fe4b. Prior Worker ed2a94e2-ed2c-40d0-8794-8f87458c092f. The matching Arcade web release is 51a063d on migration/arcade-cloudflare, version 2.17.12-tanks.1-cf-c11c836047aaaf50. Legacy Pages keeps the separate 2.15.0-room-compat.5 manifest.

Preserve all 132 IDs. Damage belongs to the current shot only. Never trigger a trap on later shots or moves. Old mine records are checked and dropped. Keep tanks/engine.js, weapons.js, fun-weapons.js and terrain-rules.js aligned with the web branch. Enemy splash is separate from excavation and friendly fire. Preserve the existing room expiry, turn announcements, and CPU seat authority.

Passed 289 Worker tests and the deploy checks. Two browser clients using the local Worker completed play, reconnect, and rematch. The web handoff and ProjectStatus record the game checks. Physical phone rotation and real Nearby pairing remain device checks.

