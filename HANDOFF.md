# Arcade | migration/arcade-cloudflare

## Arcade 2.22.1 green start buttons and color choosers | LIVE | January 1, 2027 ET

Styling in looks/looks.css. In the yellow look every button that starts a game is solid green (#35D467), because a chosen option is already solid yellow. The yellow look had also painted these black: the Dots color palette, the Color Flood buttons in Retro Vault and the Sorry pawn buttons. They keep their colors now. Chess fills the chosen side, White or Black. New start buttons should use arcade-primary-action. New color buttons need an entry in the exclusion list. tools/test-looks-browser.mjs checks 36 games and the five color choosers.

Regex Lab: the box shown when copying is blocked is now selectable text, so the native keyboard check passes again.

Live as Worker a16e9d97-77f6-4e6b-9d46-49521abf10a9, manifest 2.22.1-looks.1-cf-f240079b234a0413 (pull request 63, d1b91bf, [publish](https://github.com/to-shreds/arcade/actions/runs/53194681279)). The next publish must guard those two. Roll back to Worker 4bc69134-d9ae-4ef0-ad53-fe157901eb68, manifest 2.22.0-claude.10-cf-c770bcc22cfe09b0.

Published with one failing check, Browser tanks-and-upwords. test-tanks-terrain-browser.mjs times out at reloadSaved on GitHub. The previous release, which passed on December 28, failed at the same line when rerun on January 1, so the cause is on GitHub's side. The tank browser tests for solo, polish, terrain and impact pass locally.

## Claude in Arcade AI | LIVE | December 28, 2026 ET

Release 2.22.0-claude.10. The three adult approvals (game setup, Retro recommendations, Arcade Chat packs) now name OpenRouter, 1min.AI, OpenAI and Claude, and those requests send `routingVersion:4`. The private gateway sends nothing to Claude for version 3 or lower, so installed clients and the main branch keep their earlier three providers. Keep that rule: any new provider needs new approval text and a new version. The order is chosen in Project Manager under Arcade and did not change with this release. No game, save or room code changed.

Live as Worker `4bc69134-d9ae-4ef0-ad53-fe157901eb68`, manifest `2.22.0-claude.10-cf-c770bcc22cfe09b0` (pull request 62, 65f98a7). The next publish must guard those two. Roll back to Worker `082755f1-4225-4638-a7bd-6184a90dd164`, manifest `2.22.0-edges.9-cf-1f3211a4dc18a2bb`.

Merged with failures that also occur on the previous live version: the Regex Lab native keyboard check (models-and-package, retro-vault, test, verify) and test-chat-alerts-browser.

Checks before release: Passed 89 release tests, the offline check and both AI browser suites with simulated replies.

## Arcade 2.22.0 edges.9 | LIVE | December 27, 2026 ET

[Play](https://arcade.toshreds.com/arcade/) · [Tested source](https://github.com/to-shreds/arcade/commit/8bdaaf7583e1cf4abcd3858b1763873023ad22d5) · [Publish](https://github.com/to-shreds/arcade/actions/runs/52097113608) · [Live assets](https://github.com/to-shreds/arcade/actions/runs/52097537988) · [Live browser](https://github.com/to-shreds/arcade/actions/runs/52097262778)

The web release branch fast-forwarded from 1a44ad5. This release was Worker `082755f1-4225-4638-a7bd-6184a90dd164` and manifest `2.22.0-edges.9-cf-1f3211a4dc18a2bb` (704 files). Previous Worker `22df1015-86aa-4f2d-b822-338a5d5aa939` remains the rollback target. Preserve `backup/original-look-2026-12-26` at 8a27bea and the choice of both themes. No room protocol or game rule changes.

Quick Games was removed. Keep ordinary game launch buttons including Tank Tactics Quick Play. Updates cover screen margins, saved Home labels, stable tile taps during cross-tab refreshes, story pagination and explicit resume, Maze rotation, Robot Workshop symbols, Automation Lab colors, Tank Tactics controls and Hangman rotation. The live probe on main now rejects retired Quick Games controls and uses screenshot baseline v4.

[Repository checks](https://github.com/to-shreds/arcade/actions/runs/52083310911) passed all 12 suites including screen edges, next steps and 96 complete stories. [Display checks](https://github.com/to-shreds/arcade/actions/runs/52088810530) passed 3,760 measurements. [Endurance](https://github.com/to-shreds/arcade/actions/runs/52083300995) completed 8,820 launches across four two-hour Chrome runs. The physical phone ran 25,000 seeded catalog cases per enabled entry. Browser checks ran separately. Chrome verified the live hashes for Home, the catalog, all 57 entry pages and the Robot Workshop stylesheet. Future layout work should retain the cross-tab press regression test and distinguish scrollable panels and the pannable Monopoly board from clipped controls.

The separate main branch also received a regenerated offline inventory for an earlier Dots edit and a browser test wait for Tank Tactics initialization. [Main checks](https://github.com/to-shreds/arcade/actions/runs/52102002893) passed. Keep its offline manifest separate from the hosted version.

This branch covers the hosted web app. Keep both branches aligned on room protocols and game rules. The other active branch is `main`. Do not retire legacy clients until the owner confirms both mobile and TV replacements work or accepts retirement.

The active release is below. See the [earlier handoff](docs/HANDOFF-HISTORY.md) for component history and the private project registry for release readiness. Keep public documentation free of personal details.

## Arcade 2.21.0 yellow look | December 26, 2026 ET

Home, Quick games and every game except Emulator City load looks/looks.js, which applies looks/looks.css: black background, yellow text, one regular font. Game rules, saves and room protocols are unchanged. Each device can choose Yellow or Original in Arcade Settings, under Look.

To restore the original look for everyone, set DEFAULT to 'original' in looks/looks.js, regenerate the offline manifest and publish. The complete pre-change source is branch backup/original-look-2026-12-26 at 8a27bea. Do not delete it.

Next publish guards are 22df1015-86aa-4f2d-b822-338a5d5aa939 and 2.21.0-yellow.1-cf-36ae1736c3c52ba8. The previous Worker is b5420c7a-09ae-480d-ab99-5e15761f1ab6.

Pieces whose colors carry meaning (cards, boards, swatches, Simon pads, music keys) are excluded inside looks.css with [data-game=name] selectors. Add new ones there.

## Tank Tactics 2.20.0 | LIVE | December 26, 2026 ET

[Play](https://arcade.toshreds.com/arcade/tanks/) · [Web source](https://github.com/to-shreds/arcade/commit/c64c1d8b0e898837c6b0647615d0dbcea013a6ab) · [Publish](https://github.com/to-shreds/arcade/actions/runs/51980246437) · [Live checks](https://github.com/to-shreds/arcade/actions/runs/51980350065) · [Room source](https://github.com/to-shreds/arcade/commit/b423f84b358d250fe01600700a508b4b7c905ede) · [Room deploy](https://github.com/to-shreds/arcade/actions/runs/51980022057)

Web guards were b5420c7a-09ae-480d-ab99-5e15761f1ab6 and 2.20.0-tanks.1-cf-db4eef6790d54d31. Next room guard is d8bbad21-afb5-4c74-b96c-49ff70c88865. Previous web and room versions were f26b4dbe-ed5b-4cb0-b2d3-96699780cb6c and 2101c07c-5569-4ed2-8cd5-1c013e28b827.

Preserve all 132 weapon IDs and discrete turns. Keep tanks/engine.js, tanks/weapons.js and multiplayer/models/tanks-authority.js aligned across branches. Both seats must opt into crossings. Selection updates are versioned and never spend ammo. Render moves from the recorded effects in tanks/rides.js. Keep previews isolated, names visible during shots, the field fixed, and Home confirmation limited to active Tank Tactics battles.

Passed 85 game and authority tests including 13,200 varied shots, 48 full classic matches, 132 preview hits, and 99 previews with horizontal displacement of at least 30 units. Verified two browser seats, selection sync, reconnect, save recovery, standalone play, and four live sizes. The production manifest and 26 game and authority assets matched the build. Physical Android rotation and Nearby pairing still need a device check.

## Arcade 2.19.0 | Previous release | December 25, 2026 ET

[Play Arcade](https://arcade.toshreds.com/arcade/) · [Source](https://github.com/to-shreds/arcade/commit/3ba53eac15ce53f334923c6bc126ac7d8cb4e51e) · [Publish](https://github.com/to-shreds/arcade/actions/runs/51875906402) · [Live checks](https://github.com/to-shreds/arcade/actions/runs/51876418558)

Next publish guards are f26b4dbe-ed5b-4cb0-b2d3-96699780cb6c and 2.19.0-quick.1-cf-d59e411cb491e02b. The previous Worker is 6ac6593a-e73c-43a5-b6cd-575e3f3a0052. The live manifest, all 28 changed assets, and the 705-file build’s archive matched byte for byte.

From Home, Quick games launches Double box, Dial it in, Find the letter, Race my route, One team, Five more minutes, Clear the table, and Pass the punchline. Each is also available from its original game. These are local rounds. Keep them isolated from the regular game, saved positions, and shared sessions.

Maze, Time, Math, Trivia, Blackjack and Minesweeper separate choosing settings from starting play. Also preserve the Make 10 total and point preview, Codebreaker guess reuse, pictured spelling audio with silent fallback, Simon shapes, and Retro Vault recent cabinets and action labels. Keep both normal and short paths playable. No room protocol or installed client changes.

Chromium passed 114 catalog checks across 57 enabled entries, including 36 save reloads. All eight short games passed both offline HTML and web playthroughs at four sizes. All 26 Retro Vault cabinets passed at five sizes. Also passed 17 shared room flows, 280 Worker tests and 100 release checks. The catalog model suite rebuilt identically. It runs separately from the interface tests. The live listener ran and flagged intentional setup changes. Review of the four screenshots led to the [updated live check](https://github.com/to-shreds/arcade/commit/aab801a0a8334810b32accc516b77aed22aa110d) for practice, lower controls, and normal play. The screenshot threshold remains 12 percent.

For changes to short rounds, run node tools/test-quick-entry.mjs and node tools/test-quick-games.mjs. With locked cloudflare/chess-worker dependencies installed, run node tools/build-quick-games.mjs /tmp/Arcade-Quick-Games.html and node tools/test-quick-games.mjs /tmp/Arcade-Quick-Games.html. Keep quick-games in the offline manifest. Future work includes physical phone and TV testing and a check of cross-device play before considering legacy retirement.

## Arcade 2.18.2 | Previous release | December 25, 2026 ET

[Source](https://github.com/to-shreds/arcade/commit/ee82a61f17945b4046d1e4c8a5fa2f9880c1d1f2) · [Published build](https://github.com/to-shreds/arcade/actions/runs/51870377995) · [Play](https://arcade.toshreds.com/arcade/)

The 2.18.2 publish guards were 6ac6593a-e73c-43a5-b6cd-575e3f3a0052 and 2.18.2-catalog.1-cf-134ec5934938cf11. The previous Worker is df3cd933-0cc4-4fa7-9b16-acb559e3b8cc. The manifest, 20 changed assets, and 699-file web archive matched production byte for byte. Keep the current room protocols and disabled entries intact. The web branch contains the active client. No room service or installed app release was needed.

Home shows saved games newest first and handles joined titles and common searches. Preserve fallback saves during late writes and clears. Keep keyboard focus on the same Home card after a background save. Resizing repeatedly must preserve target sizes. Gameplay fixes include bowling undo, scoring feedback, timed pauses, controller input, Solitaire hints, spelling layout, single-answer Regex repairs, and Dictionary suggestions.

Run npm run test:project-stress, both tools/test-{catalog-recovery,save-order}.mjs scripts, and tools/stress-{action,studios,boards,puzzles}.mjs with Chromium. With the locked Worker dependencies installed, node tools/build-catalog-stress.mjs /tmp/catalog.cjs builds the offline model suite. Run node /tmp/catalog.cjs 8750000 2000 to reproduce the first batch. A new release requires a fresh review of the generated suite. Seed checks exercise catalog behavior and selected rules or shared room checks. Actual interactions require the browser suites.

Passed 10,000 seeds for each enabled entry and separate disabled-entry checks, 114 catalog browser runs, 36 shared room handoffs, 112 multiplayer tests, and 280 Worker tests. The four live Tank Tactics sizes passed separately in Chromium. The automatic browser run did not appear after publication. [Main now listens for both publisher names](https://github.com/to-shreds/arcade/commit/2a7d9cd980a0cfb78cf8b38856e1537d979648c3). Confirm on the next release. Keep the physical phone, TV, and Nearby verification separate.

## Tank Tactics 2.18.1 | Previous release | December 25, 2026 ET

[Published 0992760](https://github.com/to-shreds/arcade/actions/runs/51739719728) to the existing Arcade web Worker. Next publish guards are df3cd933-0cc4-4fa7-9b16-acb559e3b8cc and 2.18.1-tanks.1-cf-f3df6a81fccfa13f (699 assets). Keep 2.18.0 Worker 01b85a14-a270-4350-9edb-530510339ced as the previous version. No changes to room service, scoring, shot outcomes or save schema.

The gun, drag input and guide share one launch pivot. Measure angles from level ground. The short guide includes wind and gravity and represents the center of spread shots. Keep the viewport stable through captions and controls. High shots can still pan. Display timing is in `tanks/playback.js`. Let impacts finish before the 350 ms rest on Normal or 175 ms on Fast. Keep consecutive room replays in order and retain reduced motion.

82 tank and multiplayer model checks passed. Chromium covered nine angles, 132 weapon animations, a rotating Test Range, solo, full local and two-client matches, mixed playback speeds and reconnect. Verified both live pages and all seven changed scripts against the build. Next physical checks are Android landscape handoff and two-device Nearby pairing.

## Home and Memory 2.18.0 | LIVE | December 24, 2026 ET

[Published 4cc897d](https://github.com/to-shreds/arcade/actions/runs/51517724507) as Worker 01b85a14-a270-4350-9edb-530510339ced with the coach fix from 28280a6. The public manifest reports 698 files and 2.18.0-home.1-cf-ec67f233c708f401. Refresh the deployment guards before the next release.

Home lists editable favorites first, then recent launches, then the rest of the catalog once. Memory is initially pinned and can be unpinned permanently on the device. Open the star to edit and reorder. A–Z, favorites only, recency and search remain available. Online reveals room entry. Direct invitations bypass the toggle. Memory presets affect the board and match count. Custom settings retain the local and team options, all ten boards, and AI setup. The only new Memory preferences stored are board and match size.

Local checks passed for catalog browsing at four sizes, pinning, reordering, removing all favorites, recent deduplication, custom Memory starts at three sizes, saved and online Memory play, AI setup and offline snapshots. Physical device acceptance remains open. Keep legacy Pages, APKs, TV, and room compatibility intact.

## Word Coach compatibility | LIVE | December 24, 2026 ET

The locked Worker runtime does not accept the error redirect mode. Word Coach now uses manual mode and rejects redirected responses without forwarding credentials. A Miniflare regression at the configured date reproduces the earlier failure and verifies success and redirect refusal against local stand-ins. Keep both checks. Verify a real hint from an approved device.

## Tank Tactics 2.17.12 | READY | December 21, 2026 ET

[Arcade web](https://github.com/to-shreds/arcade/actions/runs/50738217014) 51a063d on migration/arcade-cloudflare. [Room Worker](https://github.com/to-shreds/arcade/actions/runs/50737875810) 6f08458 on main, 51dd7af3-4e08-4ad1-9068-2d4a3746fe4b. Next web publish guards are 83671009-8741-4610-a974-8cfccd1f76af and 2.17.12-tanks.1-cf-c11c836047aaaf50 (698 files). Prior web 4d7413a8-d8b7-40bb-a467-70ab4c5a1f5f and room Worker ed2a94e2-ed2c-40d0-8794-8f87458c092f. Keep the two engines aligned. Legacy main uses 2.15.0-room-compat.5. The web release includes the pending Dots setup from 8b69126 and retains the turn announcements.

The original 132 IDs remain valid. All damage resolves during the shot. Never reintroduce traps on movement, countdowns or later turns. Eight former mine IDs produce immediate salvos. Legacy hazards are validated and discarded without points or terrain changes. More forgiving enemy splash is separate from friendly fire and crater geometry. The shared renderer in tanks/spectacle.js draws from the recorded shot clock only. The Test Range uses the available height and the battle camera, including during rotation.

Verified 70 Tank Tactics tests, 289 Worker checks, 132 scoring previews, 15 flight styles, 1,236 rendered frames, eight Test Range sizes, mid-shot rotation, solo, shared-device play, two browser clients against the local room Worker, reconnect, rematch, turn cues and 21 matching production files. Both release jobs passed. The separate legacy web suite was running at verification. Nearby rules passed. This environment lacks a LAN connection for physical pairing.

Refresh both devices. In the [Test Range](https://arcade.toshreds.com/arcade/tanks/range.html?challenge=1), verify touch and rotation on the phone. Browser tests cover these layouts. Physical Android and two-device Nearby play remain device checks.

