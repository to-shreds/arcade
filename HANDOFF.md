# Arcade | migration/arcade-cloudflare

This branch covers the hosted web app. Keep both branches aligned on room protocols and game rules. The other active branch is `main`. Do not retire legacy clients until the owner confirms both mobile and TV replacements work or accepts retirement.

The active release is below. See the [earlier handoff](docs/HANDOFF-HISTORY.md) for component history and the private project registry for release readiness. Keep public documentation free of personal details.

## Home and Memory 2.18.0 | Candidate | December 23, 2026 ET

The candidate builds 698 files as 2.18.0-home.1-cf-ec67f233c708f401. Base is the separate Coach fix 28280a6. Keep this UI work out of the runtime-only release. Refresh both production guards before publishing any subsequent UI release.

Home lists editable favorites first, then recent launches, then the rest of the catalog once. Memory is initially pinned and can be unpinned permanently on the device. Open the star to edit and reorder. A–Z, favorites only, recency and search remain available. Online reveals room entry. Direct invitations bypass the toggle. Memory presets affect the board and match count. Custom settings retain the local and team options, all ten boards, and AI setup. The only new Memory preferences stored are board and match size.

Local checks passed for catalog browsing at four sizes, pinning, reordering, removing all favorites, recent deduplication, custom Memory starts at three sizes, saved and online Memory play, AI setup and offline snapshots. No live or hardware rollout for this work. Keep legacy Pages, APKs, TV, and room compatibility intact.

## Word Coach compatibility | Candidate | December 23, 2026 ET

The locked Worker runtime does not accept the error redirect mode. Word Coach now uses manual mode and rejects redirected responses without forwarding credentials. A Miniflare regression at the configured date reproduces the earlier failure and verifies success and redirect refusal against local stand-ins. Keep both checks. No live delivery test, deployment, or paid Actions were run to prepare this candidate. Verify a real hint from an approved device after release.

## Tank Tactics 2.17.12 | READY | December 21, 2026 ET

[Arcade web](https://github.com/to-shreds/arcade/actions/runs/50738217014) 51a063d on migration/arcade-cloudflare. [Room Worker](https://github.com/to-shreds/arcade/actions/runs/50737875810) 6f08458 on main, 51dd7af3-4e08-4ad1-9068-2d4a3746fe4b. Next web publish guards are 83671009-8741-4610-a974-8cfccd1f76af and 2.17.12-tanks.1-cf-c11c836047aaaf50 (698 files). Prior web 4d7413a8-d8b7-40bb-a467-70ab4c5a1f5f and room Worker ed2a94e2-ed2c-40d0-8794-8f87458c092f. Keep the two engines aligned. Legacy main uses 2.15.0-room-compat.5. The web release includes the pending Dots setup from 8b69126 and retains the turn announcements.

The original 132 IDs remain valid. All damage resolves during the shot. Never reintroduce traps on movement, countdowns or later turns. Eight former mine IDs produce immediate salvos. Legacy hazards are validated and discarded without points or terrain changes. More forgiving enemy splash is separate from friendly fire and crater geometry. The shared renderer in tanks/spectacle.js draws from the recorded shot clock only. The Test Range uses the available height and the battle camera, including during rotation.

Verified 70 Tank Tactics tests, 289 Worker checks, 132 scoring previews, 15 flight styles, 1,236 rendered frames, eight Test Range sizes, mid-shot rotation, solo, shared-device play, two browser clients against the local room Worker, reconnect, rematch, turn cues and 21 matching production files. Both release jobs passed. The separate legacy web suite was running at verification. Nearby rules passed. This environment lacks a LAN connection for physical pairing.

Refresh both devices. In the [Test Range](https://arcade.toshreds.com/arcade/tanks/range.html?challenge=1), verify touch and rotation on the phone. Browser tests cover these layouts. Physical Android and two-device Nearby play remain device checks.

