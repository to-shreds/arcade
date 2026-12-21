## Tank Tactics 2.17.12 | READY | December 21, 2026 ET

[Arcade web](https://github.com/to-shreds/arcade/actions/runs/50738217014) 51a063d on migration/arcade-cloudflare. [Room Worker](https://github.com/to-shreds/arcade/actions/runs/50737875810) 6f08458 on main, 51dd7af3-4e08-4ad1-9068-2d4a3746fe4b. Next web publish guards are 83671009-8741-4610-a974-8cfccd1f76af and 2.17.12-tanks.1-cf-c11c836047aaaf50 (698 files). Prior web 4d7413a8-d8b7-40bb-a467-70ab4c5a1f5f and room Worker ed2a94e2-ed2c-40d0-8794-8f87458c092f. Keep the two engines aligned. Legacy main uses 2.15.0-room-compat.5. The web release includes the pending Dots setup from 8b69126 and retains the turn announcements.

The original 132 IDs remain valid. All damage resolves during the shot. Never reintroduce traps on movement, countdowns or later turns. Eight former mine IDs produce immediate salvos. Legacy hazards are validated and discarded without points or terrain changes. More forgiving enemy splash is separate from friendly fire and crater geometry. The shared renderer in tanks/spectacle.js draws from the recorded shot clock only. The Test Range uses the available height and the battle camera, including during rotation.

Verified 70 Tank Tactics tests, 289 Worker checks, 132 scoring previews, 15 flight styles, 1,236 rendered frames, eight Test Range sizes, mid-shot rotation, solo, shared-device play, two browser clients against the local room Worker, reconnect, rematch, turn cues and 21 matching production files. Both release jobs passed. The separate legacy web suite was running at verification. Nearby rules passed. This environment lacks a LAN connection for physical pairing.

Refresh both devices. In the [Test Range](https://arcade.toshreds.com/arcade/tanks/range.html?challenge=1), verify touch and rotation on the phone. Browser tests cover these layouts. Physical Android and two-device Nearby play remain device checks.

## Dots setup | LIVE with 2.17.12 | December 21, 2026 ET

Board size is a setting with 8×8 selected initially. Only Start Game launches a new board. Preserve the shared hint change and the separate Load Saved Game action. Passed 12 Chromium touch checks across three layouts and both difficulty tests. Online play was not retested. Standalone Library copy is Arcade-Dots.html. Published with Tank Tactics 2.17.12.

## Turn announcements 2.17.10 | LIVE | December 20, 2026 ET

[Arcade web](https://github.com/to-shreds/arcade/actions/runs/50730674855) bffdc0e on migration/arcade-cloudflare. Next publish guards are 4d7413a8-d8b7-40bb-a467-70ab4c5a1f5f and 2.17.10-turn-cues.1-cf-976d7b5ef016c4ac (697 files). Rollback web a73bc1fc-2841-482d-a866-3a45b6082372. Room Worker unchanged. Preserve the 2.17.9 camera.

Refresh each device, then enable Emphasize turn changes in Arcade Settings. Optional speech depends on the browser. Timed choices are 1, 1.5 (default), and 2 seconds, plus Until tapped. Keep arcade.turnCues.v1 device-local, preserve the existing chime preference, and avoid duplicate splashes, repeat moves, and simultaneous co-op cues. Adapters use ArcadeTurns in multiplayer/arcade-multiplayer.js and multiplayer/shared-activity.js.

Verified live manifest, offline runtime, 39 automated checks, tools/test-turn-cues.mjs (13 local starts, dismissal, timer and speech requests), and paired Memory against the local Worker including a miss and extra move. Next device check is speech and timing on the kids’ tablets. Library copies are Arcade-2.17.10-web.zip and Arcade-Turn-Preview.html.

## Tank Tactics 2.17.9 | LIVE | December 20, 2026 ET

[Arcade web](https://github.com/to-shreds/arcade/actions/runs/50730429043) dd92c3a on migration/arcade-cloudflare. Next publish guards are a73bc1fc-2841-482d-a866-3a45b6082372 and 2.17.9-tanks.1-cf-40cb790742773ada (697 files). Rollback web 68d9d3eb-cebf-40fd-9308-b728582054bd. Room Worker unchanged. Refresh both devices.

Use the single landscape header and shared camera coordinates in tanks/camera.js, game.js, play-guide.js and graphics.js. Move swaps controls in place. During other turns and playback the dock retracts. The clock is local. High shots track vertically with tank markers, large hits briefly zoom, and volleys have no repeated captions. No changes to saves, physics, weapons or room messages.

67 tests passed including every weapon’s camera trace. Chromium covered solo, two players on one device, two clients with a local room Worker, turn handoff, room code, reconnect, rematch, movement, saves, rotation, Test Range and the HTML download. Production files and manifest matched. Physical Android and native Nearby pairing remain untested. Weapon spread and animation ideas are proposals only.

[HTML archive](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/artifacts/Arcade-Tank-Tactics-2.17.9.html) SHA-256 06f8a8a12b6348cf5c27c458ef2593e68c807bd103f04936c3f3f4240efbdd45. Local files open the hosted game for Internet rooms.

## Guess Who 2.17.8 | December 20, 2026 ET

[Room Worker](https://github.com/to-shreds/arcade/actions/runs/50728424349) ae8a724 on main, ed2a94e2-ed2c-40d0-8794-8f87458c092f. [Arcade web](https://github.com/to-shreds/arcade/actions/runs/50728600630) 3988090 on migration/arcade-cloudflare. Next publish guards are 68d9d3eb-cebf-40fd-9308-b728582054bd and 2.17.8-turns.1-cf-78d9a74901c1a80d (696 files). Previous web 45b421ef-def9-4f13-943c-f70509825683 and room Worker 0bd9cfb9-bd62-4b5e-a3dc-cb01ca236479.

Refresh both devices. Keep the board fitted, turn separate from the clue, and My card visible. Tap to flip either way, hold to inspect, or confirm a guess. Only Yes and No are accepted. Vibration is opt-in where supported. Only the remaining total is shared, never card identities. Count updates validate the round and increment revision without advancing the action version. Preserve the shared 120-face deck, name checks and room expiry.

289 Worker tests passed. Paired browser checks covered counts, guesses, manual responses, a rematch, reconnect, and four screen sizes. [HTML archive](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/artifacts/Arcade-Guess-Who-2.17.8.html). No new APK needed.

## Online names and Guess Who 2.17.7 | December 20, 2026 ET

[Room Worker](https://github.com/to-shreds/arcade/actions/runs/50702575495) 4215481 on main, 52512bcd-5e01-4a88-8d45-06355909fa80. [Arcade web](https://github.com/to-shreds/arcade/actions/runs/50702670621) b29e5d3 on migration/arcade-cloudflare. Next web publish guards are 45b421ef-def9-4f13-943c-f70509825683 and 2.17.7-names.1-cf-5b8ac46dc36c80b6 (696 files). Previous web 3cf1ee6f-7494-4a84-82ff-ce3b09d22a7f and Worker 293a757a-cd0e-44fc-b843-4a857f215aa5. Keep client and room admission rules aligned.

Refresh both devices. Ask for a name on each fresh Internet join, including links, Home, party invitations, Chess, shared play, and Retro. Preserve saved seat reconnects and locked Nearby names. Guess Who misses record No and pass the turn without scoring or revealing secrets. Custom questions come first, presets below, and Random Question sends one unused preset immediately. Keep the 13 replacement portraits in faces-clear.webp and the shared 120-face deck from 2.17.5.

Verified 281 Worker tests, Home and invite flows, standalone two-player play, and live checks. [HTML archive](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/artifacts/Arcade-Guess-Who-2.17.7.html). No new APK needed.

## Windows download | December 20, 2026 ET

[Arcade for Windows](https://private.toshreds.com/arcade-windows) is live on the private portal. Signed-in browser download and signed-out denial verified for the unchanged Arcade Live 1.0 ZIP. Keep the link private. Physical laptop checks remain pending.

## Guess Who 2.17.5 | December 20, 2026 ET

[Room Worker](https://github.com/to-shreds/arcade/actions/runs/50696124014) b1ef075 on main, 293a757a-cd0e-44fc-b843-4a857f215aa5, supports facePool 1. [Arcade web](https://github.com/to-shreds/arcade/actions/runs/50696250337) ae035b2 on migration/arcade-cloudflare. Next web publish guards are a70af334-5836-4533-abb2-ca84979afb8d and 2.17.5-guess-pool.1-cf-b7cf7946d9f00c52 (695 files). Roll back web to dd362a92-2357-4b3e-bd3c-801909d96934 before considering any room rollback. Preserve active shuffled rooms.

Refresh both clients and create a new room. Old rooms keep their original board. The room deals the same 24 slots to both players, keeps the remaining deck private, and exhausts all 120 faces over five rounds. Adjacent rounds never overlap. Keep portrait sheet order aligned with FACE_NAMES. Never use automatic trait answers on a shuffled board.

Passed 281 main tests, 17 focused tests including 15 rounds of deck checks, paired Chromium with resume and rematch, bundled HTML and offline verification. Live manifest, five sheets, HTML, renderer, game and roster matched. Two live browser sessions verified matching deals, private cards, manual answer, final guess, reveals and a rematch with zero repeated faces. Physical devices untested.

## Arcade Live 1.0 for Windows x64 | December 20, 2026 ET

[Launcher source](https://github.com/to-shreds/arcade/tree/822c50e2696d0f672c767251cae9ff78923bfa48/windows-wrapper/Arcade.Live) on work/arcade-live-home, separate from the offline wrapper. No web deployment or game changes. Reuse the existing parent dialogs and password storage code with a separate FamilyArcadeLive profile. Keep Ctrl+Alt+Delete available, restrict the shortcut guard to foreground use and keep ordinary game keys. WebView2 loads https://arcade.toshreds.com/arcade/ including same-site game frames. External navigation, file pickers, downloads and device permissions are restricted.

[Windows build and checks](https://github.com/to-shreds/arcade/actions/runs/50695256720) passed. Arcade-Live-Windows-x64.zip, unsigned, 50,409,135 bytes, SHA-256 `c1a750bb7f19d078a2f9743ee20c59b12b17c6d5e5e5081812c5eeec014df620`. Verified ZIP, password round trip, navigation and shortcut rules, close cancellation, live homepage and picker guard. Next test on Windows Home with real keys, touchpad, password Exit and post-exit shortcuts. Use a separate standard account for accidental-exit protection.

## Arcade Chat 2.17.4 | Live | December 20, 2026 ET

[Chat](https://arcade.toshreds.com/arcade/chat-room/) requires a fresh name for online entry, invites, saved rooms, and notifications. Resume updates the room membership before opening chat. Preserve locked Nearby identities and the tap-to-copy header. Paired local browser tests verified blank and duplicate name handling, changed sender name, and the broader chat suite. [Release](https://github.com/to-shreds/arcade/actions/runs/50694823067) from 5c07003 matched the expected live HTML and manifest.

Next publish guards are web version dd362a92-2357-4b3e-bd3c-801909d96934 and manifest 2.17.4-chat.1-cf-85c782696e70e24a. Rollback web ec9d94b3-0a32-4298-9465-1fbc921a823f. Refresh existing clients. No APK or room Worker changes.

## Arcade Chat 2.17.3 | Live | December 20, 2026 ET

[Chat](https://arcade.toshreds.com/arcade/chat-room/) now keeps a tap-to-copy room code in the header. Refresh existing clients. Paired Chromium sessions with a local room Worker verified create, join, and resume. Layout, clipboard, and exit checks passed. [Web release](https://github.com/to-shreds/arcade/actions/runs/50694351936) from 826b1eb matched the expected live HTML and manifest. No APK or room Worker changes.

Next publish guards are web version ec9d94b3-0a32-4298-9465-1fbc921a823f and manifest 2.17.3-chat.1-cf-580d656982d4c4af. Rollback web 96eef372-1617-4c02-993f-d39cc04efb24.

## Guess Who 2.17.2 | Live | December 20, 2026 ET

[Web release](https://github.com/to-shreds/arcade/actions/runs/50694094003) from e67e97f on migration/arcade-cloudflare replaces the 24 portraits, including six bald characters, and adds 11 expression questions. All answers and eliminations stay manual. Refresh both devices. No room Worker, APK or Pages changes.

Next publish guards are web version 96eef372-1617-4c02-993f-d39cc04efb24 and manifest 2.17.2-expressions.1-cf-697db600cb77b1ba (691 files). Rollback web eeae6846-65cc-411b-82ba-8cc0cbe4806d. Live manifest and all four game assets matched local bytes. 16 tests, offline validation, and paired browser runs against the local Worker passed for the game and bundled HTML. Two live browser sessions confirmed private cards and manual delivery and answering of the winking question. Physical devices untested.

## Guess Who 2.17.1 live | December 20, 2026 ET

Cloudflare web only. The 24 illustrated portraits, full-screen lobby, private card, manual answers and magnifier are in guess-who/. Use the existing text question path for all prompts. Keep the room Worker compatible with cached clients. Refresh both devices before testing. No Android or Pages changes.

16 room and frontend tests, Chromium paired play through rematch and resume, all five size options, and offline checks passed locally. [Release 50693282408](https://github.com/to-shreds/arcade/actions/runs/50693282408) published 0b33722. Use web version eeae6846-65cc-411b-82ba-8cc0cbe4806d and verified live manifest 2.17.1-guess-who.1-cf-7958d712fd817c19 (691 files). Two live mobile browser sessions verified distinct private cards and a manual answer, then left the room. Physical device checks are outstanding. Previous web version 4065c0d6-77e0-4591-af4f-c0cda11c8140 is the rollback target. Keep short room routes intact.

## Short room invitations live | December 20, 2026 ET

[Web deployment](https://github.com/to-shreds/arcade/actions/runs/50692059783) from c399812 serves /CODE on arcade.toshreds.com. The homepage handles toshreds.com/CODE and toshreds.com/arcade/CODE. All three redirect to the existing join flow. Keep the longer path for generated invitations. Reserve ARCADE and REDACT for existing routes. Avoid zone-wide wildcard routing. Test with node --test cloudflare/web/room-links.test.mjs.

Reconfirm version 4065c0d6-77e0-4591-af4f-c0cda11c8140 and manifest 2.17.0-play-together.1-cf-10353be2a1472f03 before the next publish. Only routing changed. The 690 client files stayed identical. The previous web version 250943c0-8b95-4bee-915f-a1952386ade5 is the rollback target.

The [room Worker](https://github.com/to-shreds/arcade/actions/runs/50692407244) runs 5656be9 from main, version 258396a1-ccb1-4407-afa7-e783ca3f0bfb. Allocation skips reserved names before binding a room. Previous version 2af92fea-25e5-41b2-9850-979a82d59f12.

## Play Together 2.17.0 live | December 20, 2026 ET

[Arcade](https://arcade.toshreds.com/arcade/) runs db08d72 from migration/arcade-cloudflare. The [web deployment](https://github.com/to-shreds/arcade/actions/runs/50636564833) verified simultaneous play and matched the production manifest to the build (690 files, 37,931,149 bytes). The previous web Worker version was 250943c0-8b95-4bee-915f-a1952386ade5 and manifest 2.17.0-play-together.1-cf-10353be2a1472f03. Use the existing guarded release workflow.

The [multiplayer deployment](https://github.com/to-shreds/arcade/actions/runs/50636410845) runs 6574304 from main, version 2af92fea-25e5-41b2-9850-979a82d59f12. The separate homepage forwards room links from toshreds.com and www. The [live test](https://github.com/to-shreds/arcade/actions/runs/50637194503) used two independent Chrome sessions per room. Home code entry opened Dots and both players saw the board. A www link brought the second player directly into Balloons.

Arcade Cloud 2.6.2 can refresh through Settings → Manage Games → Refresh Online. The legacy Pages client retains its own UI and updated shared rules. Keep that client working and use the public Arcade repository for standard runner jobs. For a rollback, reverse the release order. Restore the homepage route first, then web version 7d25f797-014c-436d-8ad5-f56143c88ec3 with 2.16.0-classic.2-cf-dbf8914053bb17da. Keep the compatible room Worker while clients update. Its previous version was 0511a995-8864-4457-b069-275da9d2319c.

- The home room field and ?join= resolve the room type before opening a game. Internet parties add a roster, share link, QR, named invitations, a choice to stay, and seat recovery. Only allowlisted public surfaces send touch ripples. Keep hidden cards, notes, and private selections out of group messages. No CPU replacement during competitive games. An occupied game offers a separate new round. Chat and Emulator City have distinct invitation rules.
- Home uses separate badge, artwork and title rows. Most games use multiplayer/next-step.mjs and step-activities.mjs in the shell. Sorry and Tanks supply their own instructions and speaker. Preserve the classic colors, existing saves, Nearby connections and native speech bridge. Explicit browser refresh now waits for a verified snapshot before reloading an idle Home screen.
- Tanks defaults to the old Classic duel in Quick Play. Custom modes require the matching server authority. Sorry uses numbered legal targets and selection, preview and confirmation steps.
- Verify with tools/test-offline-runtime.mjs, test-shell-browser.mjs, test-next-step.mjs, test-step-changes.mjs, test-home-join.py, test-join-live.mjs and test-party.mjs. The last two use paired clients against a local Worker. Check actual Android speech and device sleep, Nearby, and slow connections on hardware before declaring parity. The WebView and browser voice tests use simulated speech services.

## Restyle reverted: classic look restored | December 20, 2026 ET

Jon asked to undo the crossword restyle of the Arcade (hub, Emulator City and every game); toshreds.com keeps its new look. Restyle merges #55, #53, #52 and #50 are reverted, so every game, the hub (index.html, arcade-shell.css), arcade-ui.css and Emulator City (retro/) are back to their pre-restyle files at b16c7f8. Kept: the kid-friendly start screens (#51) and the Comic Library local and Google Drive sources (3a8af38). arcade-save.js still links arcade-theme.css, which now holds only the #51 start-screen pieces (Online multiplayer button and panel, local-play button, yellow Play action, landscape overlay scrolling), with no tokens or font so each game keeps its own type. The comic reader's restyle block is gone and its picker styles use arcade-ui.css variables. Bitter and arcade-classic.css are removed. CI timing fixes kept: 20 s stress resume waits, Tanks readiness check, Automation Lab mouse park. Memory keeps Jon's three requests on its original Vegas look (block `memory-family-fixes`): red outline and a 380 ms shake on a miss, regular-weight score bar, and the hand-off screen with the name over the match count. Matched tiles use the finding player's color, as before. Manifest 2.16.0-classic.1 (682 files) left `arcade-theme.css` out of the build because the revert also removed it from `tools/generate-offline-manifest.mjs`; 2.16.0-classic.2 (683 files) lists it again so the Online multiplayer button is styled on the live site. The later Automation Lab fit-and-finish release (2.16.0-lab-fit.1) was built on the restyle; its stylesheet `automation-lab/ui/fit.css` and the restyle block are removed with the revert, and its script changes (place-cell icons, medium kid text) are kept.
## Simultaneous co-op | December 20, 2026 ET

The live release 2.16.0-team-play.1-cf-bfc56206289b338d has 686 files. Server cdc16ea on main deployed through run 50592838338. The web release on migration/arcade-cloudflare includes 84bb82f and cd4d76e. Run 50593092282 verified host and guest scoring against an Internet room in Chrome, deployed and matched the live manifest. The next publish guards are fd7ea395-32f4-465d-b85d-cfde26c8684a and 2.16.0-team-play.1-cf-bfc56206289b338d.

Co-op games use simultaneous playfield gestures with one simulation owner. Keep turn passing, saves, owner-only settings and hidden-state controls intact. Use tools/team-input.test.mjs for authorization checks and tools/test-team-live.mjs with the web build served on 127.0.0.1:8787 for the Internet smoke test. Poll from outside the game to avoid frozen guest timers. All nine games exercised in paired Firefox sessions with a local test relay. Physical tablets and Nearby pairing remain unverified. Next check sustained gestures and control handoff on tablets.

## Comic Library file sources | December 19, 2026 ET

The Cloudflare release branch carries the Comic Library styling from restyle/games-6 and the new Local files and Google Drive picker. Preserve both when merging remaining batches and regenerate the offline manifest from the merged tree. No native, OAuth, or hosting changes. Drive uses the system picker, with whole folders where supported and multiple files otherwise. Use Keep offline to retain a book across sessions. Preserve local IDs, IndexedDB and family storage. Legacy GitHub checks are manual to avoid the private path at startup. Cloudflare still suppresses that listing.

Local tests passed for CBZ, PDF, the 160 MiB archive, Drive folder imports with nested duplicate names, multi-select, refresh, bookmark and offline resume at four sizes, R2 models, offline runtime and shell navigation. Physical Drive provider selection remains untested. Review cloudflare/web/HANDOFF.md for release guards before the next deployment.

## Kid-friendly start screens and layouts | December 19, 2026

The owner asked for every Arcade game except Emulator City to be easier for children to start and set up, with clean phone and desktop layouts and online play behind one dedicated button. Released December 19, 2026 as 2.16.0-tiles-kidux.1-cf-69985ce7f8c17071 (PR 51, merge b0480b5; publish guard values for the next release are in `cloudflare/web/HANDOFF.md`). It sits on the restyled shared base, hub and Emulator City; the game restyle batches should start from this release. Gameplay, saves, room protocols, ids, test hooks and TV navigation are unchanged.

Shared pieces:
* `arcade-theme.css` adds `arcade-online-button` (the small globe button at the bottom of a start screen), `arcade-local-button` (its partner, Play on this device instead), `arcade-online-panel[hidden]`, and `arcade-primary-action` (the one yellow way to start). Game top bars (`.ck-top`, `.ttt-top`, `.mz-top`, `.mg-top`, `.si-top`, `.ms-top`) are padded to 96 px so the restyled Menu button no longer covers their pills; `:not(#_)` outranks each game's own id rules. At 500 px tall or less, `.overlay` scrolls with safe centering and its children no longer squash.
* `arcade-save.js` adds two delegated helpers. `data-online-toggle` or `data-more-toggle` with `aria-controls` shows and hides a panel; an element marked `data-online-active` inside an online panel opens it by itself, so a saved or open room is never hidden. `data-online-select`, `data-online-value` and `data-online-panel` switch a play-mode select to its online value and back.
* `multiplayer/shared-activity.js` labels the shared entry Online multiplayer (Online room · CODE when active), places start-screen copies after the way back to the Arcade, and gives them the small style.

Per game:
* Online behind the button: Tic-Tac-Toe, Memory and Chess (room card in a hidden panel), Checkers (existing showOnlineSetup button moved and restyled), Dots (`#dotsModeOnline` left the mode row), Sorry! and Monopoly (the mode buttons moved under the setup; the selected one is hidden), Tank Tactics and Upwords (online option hidden in the Play mode list, switched by the button).
* Easier starts: Memory (Play first, one readable column on phones), Checkers and Chess (play the computer first), Dots (who is playing, difficulty, tap a board; names, colors and turns under More options), Hangman (how hard, then Play), Make 10 (players then Start Game; rules and length folded), Shuffleboard (players and difficulty, then Start game; rounds, pucks and names folded), Mini Golf (Save and Restart hidden until a round starts), Simon (Strict mode: Off/On), Music Maker (one player full screen by default, Two players toggle remembered per device), and a yellow primary start in Balloons, Orb Slicer, Simon, Mini Golf, Jigsaw, Bug Squish, Firefighter Frenzy and Monster Dentist.
* Layout: titles clear the Menu button (Tic-Tac-Toe, Checkers, Balloons, Make 10, Hangman, Trivia), Chess setup scrolls on small phones, Sorry! lists one player per row on phones, Bowling's setup sits above the lane controls, Time's CHECK fits, and the shared Sound setting now says ticking it plays sounds.

Tests updated for the new paths: `tools/test-online-browser.mjs` opens the Online multiplayer button first for Tic-Tac-Toe, Memory and Chess; `memory/test-online.cjs` matches the new Play and seat-limit text. When restyling a game in its batch, keep these classes, ids and data attributes, and style the new elements with the tokens.

## Arcade restyle, shared base | December 19, 2026

The owner asked for the hub, Emulator City and every game to match the crossword toshreds.com homepage in a deliberately non-generated style. Work happens on `restyle/arcade-tiles`, branched from `migration/arcade-cloudflare` b16c7f8. The plan, mockups and progress are in ProjectStatus `projects/arcade/STATUS.md`.

Released December 19, 2026 as 2.16.0-tiles.1 (hub, Emulator City and the shared theme). The games follow in batches on `restyle/games-*` branches; see ProjectStatus for which games are done.

The shared base is in place:
* `arcade-theme.css` holds the Bitter font (`fonts/`, OFL-1.1) and the `--ts-*` color tokens.
* It also styles the parts every game shares: the floating Menu button, the house picture on each way back to the Arcade, the Continue? save prompt and toast, the Internet / Multiplayer button, menu and panel, the AI setup button and the Windows turn alert.
* The house picture is now drawn with a CSS mask instead of the emoji. Keep it, because it marks exits for children who cannot read.
* `arcade-save.js` links the stylesheet from beside itself, so the 56 games that load it get the base. Chat and Guess Who do not load it; link the theme in their own pages during their batch.
* `arcade-ui.css` keeps every class and variable name but uses the new colors, square corners and Bitter.
* The offline manifest lists the theme and `fonts/`.

The hub is restyled too (`index.html` inline styles and `arcade-shell.css`):
* Games are white tiles on navy with a 3 px gap. The player count sits in the corner, the Saved flag is yellow, and hover and remote focus turn a tile yellow.
* Filters sit in one ruled row, with the chosen one in sky blue. Search is a white field.
* Nearby is a ruled strip with its emoji mascot hidden.
* Settings, Nearby and pairing are white panels. Toasts and Chat banners stay navy with an ink border.
* The saved badge text is now `Saved`.
* Short landscape screens compact the header so two rows of tiles show at 844 by 390. Header gaps tighten at 360 px and below.

Emulator City is restyled by an appended, visuals-only section at the end of `retro/retro.css`:
* Console tabs are ruled, with the chosen one in sky blue.
* Recently played shows as white tiles. The library is a ruled list that turns sky blue on hover or focus.
* Menus and dialogs are white cards using `color-scheme:light`.
* Touch controls are navy with ink borders. The face buttons stay round, and A is yellow.
* The phone controller icon is drawn instead of an emoji. The duplicate house SVG on Home is hidden.
* `player.html` and `pair.html` link the theme.

Batch 1 (board and card games) is on `restyle/games-1`: Tic Tac Toe, Checkers, Dots, Chess, Memory, Minesweeper, Blackjack, Solitaire Parlor and Sorry! Fire & Ice. Monopoly moves to the big-apps batch, as planned.
* `arcade-classic.css` is a shared layer for the older games that carry the legacy stylesheet. It overrides that sheet's `#startOverlay`, `#cat-menu` and `.b-start-overlay` rules with `html:not(#_)` selectors, which only raise priority.
* Each game has its own `<style data-arcade-restyle>` block at the end of its head, after the theme links. Edit the block, not the legacy rules above it.
* Rules for the look: navy start screens with ruled sections; play choices as white tiles that turn yellow under the cursor; Load and Back outlined; pop-up dialogs as white paper; one yellow action per section.
* Board art kept: pieces, cards, card backs, chips, the Sorry board and the Checkers color themes. Recolored surfaces: the Chess squares (approved mockup), the Dots table (canvas fill `#13203a`), the Blackjack and Solitaire tables (navy instead of green felt), Minesweeper squares and the Memory card faces.
* Labels in Memory, Blackjack and Sorry are now sentence case. `memory/test-online.cjs` and the Sorry choice filter in `tools/test-online-browser.mjs` were updated to match.
* Two live layout bugs fixed: Memory read its board's `max-height: 100%` as 100 px, so cards were 22 px on desktop and TV; Minesweeper's timer sat under the Save and Load buttons and its counter under Menu.

Batch 2 (word and learning games) is on `restyle/games-2`: Make 10 (from the approved mockup), Hangman, Math and its Grade 2 page, Time, Typing, Patterns, Mad Libs, Insultinator, Build My Joke, Two Truths & a Lie, Robot Codebreaker, Picture Spelling, Dictionary and Encyclopedia.
* Theme links now carry `data-arcade-theme`, so `arcade-save.js` does not add a second copy after a game's restyle block (batch 1 pages were fixed too).
* `arcade-classic.css` turns the inline `#2d7dff` background that older games set from script on a chosen option into the sky-blue selected style.
* `arcade-ui.css`: `.good` buttons are yellow, `.pink` buttons are outlined, `.danger` buttons are outlined red, and buttons and fields use Bitter. This changes the shared buttons in the other games that use the file too.
* Dictionary and Encyclopedia stay on navy: their shared `dictionary/reference.css` ends with a section that maps its variables to the tokens.
* Labels changed to sentence case in Time (Time Master, Check) and Math (Math Whiz, Check).

Batch 3 (action and canvas games) is on `restyle/games-3`, manifest 2.16.0-action.1: Balloons, Backyard Baseball, Bounce Boxes, Neon Bowling, Bug Squish, Firefighter Frenzy, Random Maze, Mini Golf, Orb Slicer, Shuffleboard, Simon Says, Train Trouble, Trail Painter and Emoji Jigsaw.
* The older games now link `arcade-classic.css`. Its `.game-view` navy rule would hide the Balloons sky and rainbow reward, so the Balloons block restores them in token colors.
* Orb Slicer's canvas sky is now `#a9d1ff` to `#eef1f7` and its slash trail is navy; orb and bomb colors are unchanged. Score pills are white paper.
* Start screens stay navy; pause menus, results and setup dialogs (Shuffleboard, Bowling results, Bounce Boxes pause) are white paper.
* Labels changed to sentence case across these games, plus the shared Settings title, the legacy "Menu" button and the "Arcade" corner link in the games that carry them. In-game celebration callouts (Awesome!, Home run!, rescue banners) stay as they were.
* Orb Slicer's end button now reads "Score N. Play again"; `tools/test-online-browser.mjs` expects that text and now retries its moving-object render check until an object is fully on screen (the old one-shot check failed when a balloon left the screen between two calls).

Batch 4 (creative labs) is on `restyle/games-4`, manifest 2.16.0-labs.1: Paint Lab, Silly Face Lab, Monster Forge, Robot Workshop, Contraption Maker, Mouse Lab (already matched; unchanged), Regex Lab and Monster Dentist.
* Monster Dentist shares the Bug Squish template and its restyle block. HUD labels in Bug Squish, Firefighter Frenzy and Monster Dentist are sentence case; the Heist HUD keeps "HOME" because that is the burrow's name, and `test:bug-heist` checks it.
* Paint Lab's buttons sit in one row above 560 px; swatches keep their paint fills.
* Monster Forge buttons that carry an inline color (swatches) keep it; the home button shows only its emoji.
* Regex Lab's pattern sits on white paper, so its syntax colors are darker versions of the originals.
* Contraption Maker's phone header uses a flexible grid so Play and Menu no longer cover the title; "Use starter machine" is outlined so 50-Puzzle Lab is the one yellow choice.

Batch 5 (big apps) is on `restyle/games-5`: Automation Lab, Arcade Chat, Music Maker, Upwords, Tank Tactics, Monopoly, Trivia and Guess Who.
* Automation Lab maps its `--bg`, `--panel`, `--text`, `--muted`, `--line` and `--accent` variables to the tokens and covers the compact layout's hard-coded grays. Palette category chips are light gray and block tiles white, so they stay distinct (`test-automation-lab-learning.mjs` checks this). `tools/automation-lab-grown-up.mjs` parks the mouse before its hold, because a resting pointer over the toggle fires pointerleave and cancels the hold.
* Monopoly's board, deeds, card decks (Chance, Community Chest) and the board's center logo are game art and keep their look; every other label is sentence case.
* Trivia links the classic layer; its question sits on white paper and the score bar moves below the save controls on phones.
* `tools/test-tanks-solo-browser.mjs` waits for `TanksGame` after a navigation instead of throwing.

Batch 6 (the rest) is on `restyle/games-6`, manifest 2.16.0-rest.1: Adventure (story on white paper), Comic Library, Retro Vault, plus sentence case for the remaining title-case buttons across the earlier games (labels that tests or scripts match, such as "End Turn", "Load Saved", "Select All" and Music Maker's loop buttons, were left as they are). TV and Mouse Lab already matched.

Restyle each game's own CSS with the `--ts-*` tokens. Keep element ids, classes and test hooks. Do not change gameplay, sprites, icons, saves or TV navigation. The original Pages copy on main is not part of this work.

## Word game touch controls and beginner rules | December 18, 2026

Release 2.15.0-word-coach.2-cf-8007090380933918. Regular and challenge drags use the pointer position for both highlight and drop. Draft words glow green or red, including existing letters and crossings. Red takes priority. For the human against Easy or Casual, Swap allows multiple tiles up to the remaining bag and a play can cover an entire existing word. Keep all other placement checks. Pass the level only from a local computer match. The CPU, shared devices, rooms and challenges retain standard rules.

The local engine, client, room, reference and coach suites passed. Browser checks cover touch, mouse, challenges, saved play, room privacy and a seven-tile exchange in the offline build. Verify real tablet touch and Nearby pairing on family devices. Preserve both allowed site origins on the multiplayer Worker. OnePlus activation remains separate as described below.

## Word coach and shared references | December 18, 2026

The existing word activity adds six solo challenges, five computer personalities, progressive hints, optional secret-theme points, tap-to-define, and local postgame comparisons. Computer suggestions are filtered separately from human play. Keep engine.js, the multiplayer protocol, the word list ID and existing saves compatible. Hints, private reviews and theme points stay in local computer games. The separate offline HTML build supports computer and pass-and-play.

ArcadeReference.lookup in arcade-reference.js uses bundled or cached cards first for words. Explicit online requests can query English Wiktionary and Wikipedia. Preserve attribution and the Nearby/offline restrictions. Use reference/card.mjs for rendering. arcade-coach.mjs provides five structured tasks, using a linked Arcade device. No room credentials, names, private racks, or arbitrary prompts belong in coaching requests. The optional backend is on migration/arcade-cloudflare in cloudflare/web. It requires a dedicated server-only ONEPLUS_API_KEY and verification with a linked device. Never embed a key in a client. No change to the separate preexisting AI setup feature.

Snapshot 2.15.0-word-coach.1. Local checks passed for offline install, 101 automated cases, six challenge flows, secret points, definitions, hint previews, simulated AI, two-browser Internet protocol with reconnect, and mobile gestures. Local WebRTC had only loopback. Verify real Nearby pairing and signed-in OnePlus generation on hardware. Keep the legacy host public until installed clients have moved.

## Copy browser saves to Cloudflare | December 18, 2026

The new [Arcade](https://arcade.toshreds.com/arcade/) and [Emulator City](https://arcade.toshreds.com/arcade/retro/) share one browser origin. Hosting source and tests belong on `migration/arcade-cloudflare`. This branch keeps the existing Pages build usable and adds the source half of the [save transfer](https://arcade.toshreds.com/transfer.html). Existing online service workers fetch the pairing page and its script directly. Only a separate copy fragment starts this flow. Normal device approval is unchanged.

Close other Arcade tabs, start the copy on the new site in the same browser profile, and approve it in the original tab. Keep both tabs open. A dedicated MessageChannel copies selected IndexedDB records and local settings directly between the two named origins. Existing destination keys win. The flow leaves originals in place and omits the device token, TV vault, and multiplayer session stores. Sign in again for the private library. Never delete browser data or uninstall an existing APK to migrate.

The bridge requires the original Pages host. Keep that site available until browser copies and installed clients have been addressed. Installed TV and Android WebViews pin the former address. The Windows child wrapper is already bundled offline. The transfer does not access native app storage. The local Chromium test exercised a binary save, retry, retained destination setting, and excluded credential. Existing offline integrity, pairing, and device approval checks passed. See ProjectStatus for live acceptance.

## Family library compatibility (December 16, 2026 UTC)

Snapshot `2.15.0-family-library.1` keeps the original Pages origin and installed Android and TV clients. Emulator City uses the existing family library and local files. The former public game index is now read from cache only, preserving previously stored entries without a failing public request or a link to an unavailable source folder. Existing download integrity, service worker scope, per-core save identity, favorite downloads, family login and app package identities remain unchanged. Keep both the family approval page and the phone approval endpoint when updating the portal.

The offline manifest covers 673 files and 37,614,069 bytes. Run the existing offline runtime, family login and Retro tests. The IndexedDB test now verifies isolation against the other N64 core after the default changed to ParaLLEl. The dynamic transport fixture cancels family catalog requests and the public cheat request when entering Nearby. Keep the current host until the native wrapper, service worker, local data, family authorization and all backend origin checks support a replacement. No reinstall, storage reset or APK update is needed for this web release. Confirm actual sign-in, retained games and saves, and playback on hardware.

## Emulator City game entry (2026-12-15 UTC)

Snapshot `2.15.0-tv-game-entry.1`: Fire TV uses a deliberate Search games button that opens a separate search dialog; the actual text input is absent from normal TV focus navigation. Show games, Enter, Close, and Clear search return to the library; desktop and phone retain inline search. Game selection opens the Game tab with a full-width Play game action first and initially focused when enabled. Native engine and browser-core selectors remain available below the launch and other game actions. Returning to the Game tab resets its scroll position. No change to game identity, ROM downloading, native engine selection, room behavior, saves, credentials, or APKs.

The latest CPU-levels archive was verified against all 673 manifest entries and the exact current GitHub runtime blobs before editing. Chromium DOM integration fixtures passed at 960x540, 1280x720 and 740x360 with the TV marker, and at 390x844 and 1280x800 in the normal browser. Verified deliberate search, focus-only navigation, live filtering, Enter/Done/Escape, clear/reset, game menu focus and Play visibility, unchanged N64 core choice, other tabs, and return focus. Node syntax, diff whitespace, and all 673 revised manifest lengths and hashes passed. Browser navigation is administratively blocked in the local environment; fixture supplies DOM, catalog and storage boundaries. Actual Fire TV keyboard behavior and emulator execution require device acceptance. New runtime total 37,613,844 bytes. Refresh Online once the hosted release is confirmed; no new APK required.

## CPU difficulty update (2026-12-12)

Snapshot `2.15.0-cpu-levels.1` covers eleven computer opponents. Dots now has ten steps, with a fresh decision on each bonus turn. It compares forced chains and can solve the last twelve lines on expert. Chess keeps ten levels and restores the live board after interrupted searches. Checkers, Tic-Tac-Toe, Sorry!, Tank Tactics, and Upwords have five steps. The score strip and pause menu in Retro Vault offer five per-game choices in Pixel Pong, Light Cycles, Four in a Row, and Reversi.

Game files and `offline-manifest.json` control gameplay and delivery. Keep existing save keys, legal moves, scores, turn rules, and multiplayer formats. Dots and Sorry! keep saved level numbers, so an old maximum is now the midpoint. Legacy Easy, Normal, and Hard equivalents stay at 1, 3, and 5. New Retro Vault matches default to 3 and earlier in-progress matches without a preference default to 5. No server-side difficulty, score adjustment, new APK, or storage reset is needed.

Run `npm run test:cpu` and `npm run test:cpu:browser` after installing the root and chess-worker dependencies. The first passed 118 checks. Chromium exercised all eleven selectors at five sizes, including a Dots reply and reload. Thirty room/client tests and 274 Worker and multiplayer tests passed. In 150 standard boards per level against the same simulated player that spots 90% of immediate captures and otherwise plays randomly, old Dots levels 1 and 2 averaged 2.1 and 40.8 boxes. The new means were 2.1, 5.2, 8.2, 13.1, 16.9, 23.3, 27.9, 32.8, 38.8, and 43.7. All five simulated playing styles showed increasing CPU scores. These are calibration results, not predictions for an individual player.

Use Refresh Online and try Dots at level 2 on the standard board. Physical tablet and child playtesting remain open. Actual two-device Nearby pairing was unavailable on the loopback-only test network. See ProjectStatus, projects/arcade/STATUS.md, for the deployment and verified download. Earlier unrelated acceptance items remain separate.

## Direct same-device family login (2026-12-09 UTC)

Owner confirmed the existing external approval link does nothing in the Android app. Source inspection verified that the installed WebView rejects external navigation; the preview signer is not available for an in-place APK replacement. Runtime commit [b473a124](https://github.com/to-shreds/arcade/commit/b473a1245d1d330ea01cc9755462ba9f3a35e46e), snapshot `2.15.0-family-inline-login.1` (673 files, 37,604,945 bytes), [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/48429972462) succeeded. Native phone now offers an inline password input and Sign in and connect, hides the blocked external link and redundant QR, and retains Copy approval link as fallback. Browser links and TV QR remain usable. No APK rebuild, clearing data, password change, or modifications to ROM/save storage. The password is sent only to the existing family portal HTTPS endpoint, with cookies omitted; it is cleared from the form and never saved. The server requires the exact existing password and grants only the pending device challenge via the existing server-side signed approval mechanism; no master key or portal session returned. Production portal deployment `dpl_6128vpcgjpkHQSzzp953JHFDsDsx` READY with the production alias; its six prior source file UIDs match the previous deployment and new handler UID `00bc62b1cc70b50c672acbde4a6d4f41736a805e` matches local source.

Local Node endpoint tests passed 21 cases using the exact existing signing module (SHA-1 `fe43e044a881ddb739e03faa21c2b4fea1e4d5c9`) and simulated Worker responses. Actual Chromium DOM controls passed native-phone 390x844 and 320x568, browser 1280x800 and TV 960x540 with fixture origin/storage/crypto/QR/network (browser navigation to hosted origin is blocked locally). Tested wrong password, offline guard, successful approval and claim, password not persisted, cancellation preserves existing token, QR flow, no JS errors. All 673 manifest hashes/lengths and archive CRC passed; exact candidate runtime blobs reread before main publication. Existing [family-login CI](https://github.com/to-shreds/arcade/actions/runs/48429975122), Comic Library, Retro Vault and Windows wrapper passed. The broad Retro runner passed 112 tests then shut down at the browser step; broad Web CI was unfinished. No physical-device, authenticated production direct-password request or independent hosted HTTP readback was performed in this follow-up. Vercel firewall configuration could not be read; no firewall changes or guarantee of rate-limit configuration. Original QR production approval/download verification remains valid as recorded below. Source and readiness: ProjectStatus/projects/central-device-auth/STATUS.md.

Use Refresh Online, open Emulator City, select Connect/Authorize with family login, enter the usual /all password and tap Sign in and connect. No new APK. Preserve existing installed data. Verify actual user phone and TV operation; do not describe direct production authentication as observed until confirmed. [Verified web archive](https://chatgpt.com/library?file_id=libfile_fde3_f-e23dc3a4b8088191b95a02977a47fc26_99f1f14d4cf0819198ac44cebfa740fa&account_id=personal), 19,679,998 bytes, SHA-256 `9f0a9468734122180055a0e1b07f17202067e5e5d1bb1fae4572ff5d1ee3edf8`.

## Emulator City authorization recovery (2026-12-09 UTC)

Release `2.15.0-family-auth-recovery.1` is live. [Arcade PR 49](https://github.com/to-shreds/arcade/pull/49) merged `a9cd1bcbd441d5674c1f349ec9fc235dd3f07a5f`; [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/48424765171) succeeded. Independent production reads at 22:53 UTC matched the exact SHA-256 and length of the manifest, service worker, storage client, pairing module, and both legacy landing files. The manifest contains 673 runtime files and 37,600,598 bytes.

The actual server failure was reproduced: the portal accepted the existing /all password and valid signed ticket, but Worker verification threw `authority-request-type-error` before making its request. Its 2023-10-16 compatibility date does not support `redirect: error`. Worker [PR 9](https://github.com/to-shreds/r2-webdav/pull/9), runtime merge `dd19833f2a9eaed45c18238dc50cb7b6f4411411`, uses manual redirects and still rejects every non-2xx response. Real workerd reproduced both the original failure and the corrected behavior. Production build `38788f92-2245-49d0-bf9e-578c94bf94ff`, version `520784b2-0983-41a8-bc92-62b961c216e4`, succeeded; subsequent Worker handoff commit `0c3015d65303cf1d5c8684842e0cd6fec7c1dbaa` has unchanged runtime and another successful deployment. No password or key rotation.

Authenticated production tests passed with both current `device-claim` and older `pair-claim` clients: real password submission and session cookie, QR challenge retained, approval, all 3,044 catalog entries, remembered credential status, interrupted-claim retry, and targeted revocation followed by HTTP 401. The current client downloaded an actual 1,597-byte ROM into memory with matching version, ETag, and size. Only two isolated diagnostic authorizations were created and revoked; no real devices or files were altered. Temporary credential material was deleted. Canonical evidence and readiness: ProjectStatus/projects/central-device-auth/STATUS.md.

This client preserves pending connection proofs in session storage for the existing five-minute window, validates them before resuming, and rebuilds the trusted approval URL. Returning or reloading keeps an unfinished connection. Cancel, expiry, and terminal rejection clear only that pending request. Copy approval link includes a selected-text fallback. Existing native Android 2.6.1 blocks external navigation; use the copied approval link in the phone browser if Open approval page is blocked. No APK rebuild or reinstall is needed for the server repair.

Legacy QR pages forward the hashed challenge to the family portal without importing potentially obsolete cached modules. The Worker returns scoped revocable credentials to centrally approved older clients. Online requests for those two landing files fetch current content; strict offline and Nearby still make no network requests. Existing ROMs, saves, favorites, history, and saved credentials are preserved.

[Family login verification](https://github.com/to-shreds/arcade/actions/runs/48424296441) and [Private R2 checks](https://github.com/to-shreds/arcade/actions/runs/48424296309) passed on final head `da80dd78d850a520d39d8210cc16ece3f1431f81`. Coverage includes pending/reload/return, cancellation, revoked credentials, actual IndexedDB ROM/save bytes, clipboard fallback, incompatible cached bridge modules, 44 R2/input/library tests, and full Retro browser fixtures at 1280x800, 320x568, and 740x360. The fullscreen test was corrected to wait for the earlier favorite-download success notice; CI confirmed that exact prior notice caused its old failure. Runtime gameplay was unchanged. Worker API (17 tests) and WebDAV litmus passed before and after merge. The separate broad Retro Center job was canceled by runner shutdown, and broader stress checks were incomplete at publication; do not describe every repository check as passed. No physical Fire Stick or phone operation is claimed.

Next use: refresh Arcade online on both devices, open Emulator City, start a fresh family-login connection, and approve with the usual /all password. Each device needs its own approval. Preserve installed data and offline games. The remaining verification is the owner’s physical-device session; unrelated native N64 and larger Arcade work retain their prior status.

## Family portal authorization and native Mario Kart issue (2026-12-06 UTC)

Owner rejected separate storage passwords. Arcade [PR 45](https://github.com/to-shreds/arcade/pull/45) merged 97e730c1f936f1835f3d9c54d46f078acbbb3e77; Pages 47682711723 succeeded. Device authorization uses existing /all login and a challenge, revocable per-device token, automatic claim, and remembered access. No new password or APK required. Old saved legacy access still works; reauthorize to make individually revocable. One-year device expiry; portal production dpl_2TJ96TMSAaiSoWyRvUQa22bnueXu; Manager link dpl_fJTq3tikyXKDB8pBPrVqpxhcxkk4. Worker 60b132a4f82537b3b9c3676200c3c61bf638a83e. Portal/Worker/client synthetic integration and live portal login, forged-ticket/invalid-proof rejection passed; unauthenticated Manager request returned 302 (expected access gate), source deployment link confirmed; actual owner phone/TV approval not tested. No credential rotation or ROM migration. See ProjectStatus/projects/central-device-auth/STATUS.md.

Owner's physical Mario Kart 64 test on Firestick native preview reports missing item boxes and mini-map and audio/video slowdown several times per minute despite local ROM. Native engine currently uses one Mupen64Plus-Next core irrespective of browser selector. Label corrected to make browser core/fallback explicit. Source audit confirms pinned GLideN64 lacks upstream 525625907e9c11ef1326d9775276d0bfed7beba3 microcode fix (confirmed split-screen HUD upstream issue #2894); autosave every 20s performs disk write on GL thread. Targeted native TV patch in apks 0745443a17d06b47a4121b4627ce6df0eeccfea0, build 47683285115: exact microcode correction, async change-only SRAM persistence, 320x240 internal resolution, framebuffer emulation preserved, hybrid filter off. TV-only candidate; no actual gameplay verification. Native core selector remains one; browser Parallel is immediate alternate. Keep old APK/data. Do not claim performance or HUD success until physical split-screen test. Signing remains separate preview.

# Automation Lab kid mode and Scripts (2026-12-08 UTC)

Owner asked for a comprehensive review to make Automation Lab intuitive for an 8-year-old, approved all 19 proposals, and chose "Scripts" as the name for workflows. Kid mode is now the default; Grown-up tools (Lab home, More, hold 2 seconds, saved per device) restore the previous full workbench unchanged in structure. Project format, saved projects, interpreter and all 50 graders are unchanged; nothing was removed from the engine.

Kid mode: one Build screen (playground with live variable boxes above the scripts on phones, side by side from 760 px), every script as a card that starts with its "When" sentence, no view tabs, one Run/Stop button, Saved indicator instead of Save, no Export or layout settings, 16 px text, compact spacing and left rail kept. 18-block palette with pictures and plain descriptions; blocks, operators, triggers, object types and specials used by the current activity's reference solution or by the project are revealed automatically (send/custom and call/manual are linked). Move edits as direction plus squares (stored as the same Move by x/y; unusual values keep the Across/Down editor). Trigger tiles create scripts named after their sentence. Simpler value picker (Words, Number, Yes/No, variables, + - x /, random, = != > <, object reading). Block menu trimmed to move, put inside/take out, duplicate, delete. Add object uses picture tiles, colour swatches and a tap-to-place grid; Counter, Progress, Shape and Image hidden unless used. Free Build starts with Button, Light and Display. Bug Hunt and the debugging lesson show Step.

Both modes: "workflow" renamed "Script" in all visible text (stored choice values such as "this workflow" unchanged), "Run is pressed" trigger label, plain-English block summaries for all 40 instructions, tiles show a name once, friendly check messages ("Not yet! ..."), Fix It labelled Bug Hunt, Lab home with Next challenge, stars by topic, More menu, kid-voice instructions with "Exact rules" folded (content/kid-text.mjs). Kid mode celebrates a pass with a star, chime and Next challenge; Grown-up tools show an inline Next challenge. Examples hidden in kid mode (they are solutions to 12 challenges); "Show me a solution" appears after three failed checks (always available with Grown-up tools). Debugger, Timeline and Logic gates load on demand; index.html modulepreloads the static graph (tests/preload.test.mjs keeps it in sync). Throttled local load to Lab home: about 12% faster than main under the same profile.

Tests: 318 model tests; main browser suite (22 cases, now run with Grown-up tools turned on through the real control, tools/automation-lab-grown-up.mjs), new kid suite tools/test-automation-lab-kid.mjs (8 cases), storage (15), library (7), package, offline runtime, shell navigation and Android wrapper source checks passed locally with Chrome; offline upgrade verified from the CI prior snapshot 5a39fae (2.15.0-chat-in-app-alerts.4) to 2.15.0-automation-lab-kid.1 (673 files). Physical-device and child acceptance remain outstanding. No native rebuild.

# Automation Lab simple button actions and error feedback (2026-12-06 UTC)

Owner tested Drive the rover and requested simpler object/button configuration and immediate run errors. Starting positions remain literal, separate from live positions; Move by and Set position blocks already accept numeric expressions and clamp to x=0–3/y=0–11. Button settings now support optional typed Set variable, Clear variable and one-square Move object shortcuts; any-button trigger fires each press with captured button name. Direct action runs before, and in addition to, normal workflow handlers; same-value assignment still does not emit a variable-change event. New rover starter has one empty any-button workflow, original four-flow reference and behavioral grader retained. Errors automatically show and focus the failed block or identify the pressed object. New onPress field is optional and backward-compatible with existing project definitions, but new exports require updated Lab. No native changes. Physical Android and independent child acceptance remain open.

[PR 44](https://github.com/to-shreds/arcade/pull/44) merged `03286f7a81f36a8da39baa81893fb86ce0a8c473`; tested tree `16e9ef897478fac85fdc9aa6112671d6780230e9` matches main merge. [Focused CI](https://github.com/to-shreds/arcade/actions/runs/47681058305) passed 316 model tests and 44 browser/offline/persistence/library cases, package, shell and Android source checks. Windows, AI setup, Comic Library and Retro Vault passed before merge; broader web/stress/Retro Center checks remained incomplete. First model run detected missing any-button coverage in the exhaustive registry test; added actual deterministic dispatch coverage and all tests passed. Snapshot `2.15.0-automation-lab-buttons.1` has 670 runtime files and 37,532,431 bytes. [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/47681292831) was queued at merge readback; verify deployment independently before claiming hosted acceptance. [Verified ZIP](https://chatgpt.com/library?file_id=libfile_fde3_f-450d9c0b16e481919dcbaf11526ac9b1_99f1f14d4cf0819198ac44cebfa740fa&account_id=personal), 19,652,887 bytes, SHA-256 `4d3d9fc4554131b4ac3693e227b91f9f706463f43d877a97043b131e7c9eb328`, all 670 hashes/lengths and CRC checked. No migration of existing saved rover projects; choose Restart exercise only if the user wants to discard current edits (Undo remains available), or configure existing buttons. Direct actions run before workflow handlers, so remove redundant Move by instructions to avoid double movement. Actual button configuration and child usability still need physical-device validation.

## TV navigation, storage, and offline favorites (2026-12-06 UTC)

Fire TV 1.2.1 navigation APK published at apks d253a07c1f9d1d6a2ae24e24930106f37409a0dd ([build](https://github.com/to-shreds/apks/actions/runs/47677345402)); three Chromium navigation fixture sizes passed. New focus/scroller behavior replaces default pointer-only movement; pointer retained. ARM native libraries unchanged. Separate preview package app.familyarcade.tv.hybridnav, separate signer; preserve original apps and saves. Physical Fire TV acceptance still open.

[Arcade PR 43](https://github.com/to-shreds/arcade/pull/43) merged 946ff59002d1e7378a0d9d1812910591f2f4a868; [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/47679102969) succeeded. Snapshot 2.15.0-tv-library.2, 670 files, 37,522,080 bytes. Device-local ROM first, GitHub next (including optional authenticated private mirror), R2 fallback only for exact known hash or confirmed matching bytes. TV phone QR connects once and remembers read-only key; no key embedded in APK or QR. Favoriting queues verified ROM and required browser core to local storage; download completion preserves list focus/scroll, and explicit removal opts out of automatic re-download. Removing favorite keeps downloaded copy and saves. Focused source, library, queue, native and manifest checks passed [run 47679005167](https://github.com/to-shreds/arcade/actions/runs/47679005167); Chromium storage/UI run repeatedly shut down before completion. Broader main CI and actual device/browser flow not confirmed. Do not claim physical acceptance or completed UI regression. Test on TV, including long lists, game picker and options, phone authorization, favorite download, restart/offline launch and explicit local removal.

R2 worker main f93bb8c1f99fcf31c0deb82d6a94a6fa93a9ffbb adds time-limited phone-approved challenge and optional private GitHub mirror; [API checks](https://github.com/to-shreds/r2-webdav/actions/runs/47677629048), [WebDAV litmus](https://github.com/to-shreds/r2-webdav/actions/runs/47677629028), and [live malformed pairing proof rejection](https://github.com/to-shreds/r2-webdav/actions/runs/47679152795) passed. No authenticated device acceptance. Do not modify existing ROM paths or credentials. Private mirror needs ARCADE_GITHUB_REPO, ARCADE_GITHUB_REF (pinned full commit SHA), ARCADE_GITHUB_TOKEN (fine-grained read-only secret) and private ROMs/mirror.json exact file index. No mirror configured and no ROMs moved/deleted; public Misc ROM catalog empty, private R2 object data unavailable. Owner requested Mario Kart 64, TMNT NES 2/3, Sonic Sega 1-4, Super Mario Bros NES 1-3. Copy only owner-authorized existing bytes privately, verify exact hash and title/version; do not publish commercial ROM files or delete R2 originals. No Cloudflare secret changes. Keep one APK per device.

# Native N64 one-install previews (2026-12-06 UTC)

## All-provider Arcade AI consent and routing (2026-12-06 UTC)

[PR 42](https://github.com/to-shreds/arcade/pull/42) merged `dbc9f572ae592db0c978702f48cdf05a65c5831c`; [Pages](https://github.com/to-shreds/arcade/actions/runs/47674033916) succeeded. Offline snapshot `2.15.0-all-ai-providers.1` retains 665 files, 37,506,775 bytes, SHA-256 of manifest `13054d32810bbde5e4b62a2541cec72f80e7d44d2b6c28b6cca167c977c65006`. The common setup/Retro client and Chat consent now authorize OpenRouter, 1min.AI, or OpenAI (v3); Chat accepts direct OpenAI game packs with adult review. Legacy clients retain their narrower consent. Refresh online before using direct OpenAI. Manager applies all three priorities to the four underlying Arcade features atomically. Existing routes, saves, game behavior, and APKs unchanged; public quotas, refusal checks, and monthly OpenAI budget preserved. SharedAI/router builds passed 64 tests; [AI setup](https://github.com/to-shreds/arcade/actions/runs/47673716284) and [Chat](https://github.com/to-shreds/arcade/actions/runs/47673716327) focused checks passed. Retro runner stopped after 112 passing unit checks (exit 143); browser rerun and broad stress/Web CI remain incomplete at publication. No real provider inference or physical-device acceptance. See [routing status](https://github.com/to-shreds/ProjectStatus/blob/main/projects/ai-provider-routing/STATUS.md).

The owner explicitly requires one APK per device. The Android 2.6.1 and Fire TV 1.2.0 previews each bundle the shared ARM32/ARM64 native engine. No separate engine installation or externally exported gameplay activity. [APK Shelf releases](https://github.com/to-shreds/apks), [native source and handoff](https://github.com/to-shreds/apks/blob/main/.build/arcade-native/HANDOFF.md), [verified build](https://github.com/to-shreds/apks/actions/runs/47673264719). Superseded APKs archived. Web commit 8a1285053c987eab4e68d593301986dcdbc0de27 removed companion-install prompts, snapshot 2.15.0-native-engine-preview.2; Pages deployment 47673406474 succeeded. Existing browser runtime remains the fallback for unsupported games and online rooms. Separate preview IDs/signature preserve existing app data; physical acceptance, migration, durable signing remain open. Canonical readiness: ProjectStatus/projects/arcade-native/STATUS.md.

# Native N64 Android hybrid preview (2026-12-06 UTC)

Merged optional native engine integration in [PR 41](https://github.com/to-shreds/arcade/pull/41), commit `5c79f889cadf65bc28eb4c85e6b8bc95c3a07957`; [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/47670903232) succeeded. Offline snapshot `2.15.0-native-engine-preview.1` (665 files, 37,506,621 bytes). [Focused verification](https://github.com/to-shreds/arcade/actions/runs/47670236340) passed new selection/transfer/fallback cases, existing retro model and adapter checks, and complete offline manifest validation. Nearby browser and other focused project checks passed; broader web/retro/stress jobs had not finished at merge. Direct hosted readback unavailable.

The optional bridge is gated to the Android wrappers and trusted Arcade origin. It sends a bounded, hash-verified local ROM to a separate native GPL engine using a temporary read-only content URI; no R2 credentials or saves are transferred. Only local N64 raw ROMs or single-ROM ZIPs qualify, and online rooms stay on the existing browser engine. Browser mode remains available and Automatic falls back to browser on native errors. Native saves are separate. Native source/builds live in [apks/.build/arcade-native](https://github.com/to-shreds/apks/tree/main/.build/arcade-native); preview status and remaining hardware acceptance belong in ProjectStatus/projects/arcade-native/STATUS.md. Do not change original Android package signing, production APKs, existing saves, R2 credentials or the browser multiplayer behavior. Original signing key not available here: side-by-side preview packages only; no claim of an in-place Android update.

# Automation Lab learning views release (2026-12-06 UTC)

[PR 40](https://github.com/to-shreds/arcade/pull/40) merged `65404a327edf1dbd422721aa92fe17ac94da91ff`, exact tested tree `7eeeae76b9fe09f5df384879e98b62d6d390124f`. [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/47594529966) succeeded. Snapshot `2.15.0-automation-lab-learning.2`: 664 runtime files, 37,499,050 bytes, manifest SHA-256 `8c2ae6bb62c57a5461919ccc737b2594fc23b2bc4224aaace99bbf8f70938a04`. Block picker defaults to popular tiles and clearly separate category chips; two/three columns, search, recent and all. Expression source dropdown replaced by the same categorized chooser, direct basic fields retained. Specialized reference/trigger dropdowns remain. Existing variable insertion and creation unchanged. Flows renders editable workflow columns with possible call, event and variable connections. Time/Timeline uses observed instruction order, wait bars, call/event arrows, zoom, playhead, and jump-to-block; isolated preview limits 30 seconds/2,000 turns without simulated external input; last 600 timeline entries retained. Timing preview is not a guarantee for random, wall-clock or user-driven events.

[Final focused CI](https://github.com/to-shreds/arcade/actions/runs/47594367989) passed 311 model cases, 20 browser/offline, 15 persistence, seven library cases and package/shell/Android source checks. Initial screenshots inspected, then corrected wait/marker overlap, rail label and rotation refit; reran full focused CI on exact merged tree. Twelve simple blocks remain visible at 390×750, seven at 320×568, and short rail fits without internal scroll at tested landscape sizes. Windows, AI setup, Comic Library and Retro Vault checks passed; broader Web/stress/Retro Center checks incomplete at merge. Physical device and child independent acceptance not tested; direct hosted readback unavailable from this environment.

[Verified full ZIP in File Library](https://chatgpt.com/library?file_id=libfile_fde3_f-cd8b849dc2648191b604846e20724cee_99f1f14d4cf0819198ac44cebfa740fa&account_id=personal), 19,636,161 bytes, 717 archive entries, SHA-256 `0949fa4060e39375a17435f3b2682379a3236b36b7a6b93d462a0b63f23ed828`; CRC and every runtime hash/length independently verified. No APK rebuild. Refresh online and open Automation Lab, try the new pickers with a simple project and the Flows/Time views with two starting workflows. Preserve project format and scheduler semantics.

# Automation Lab learning views (2026-12-06 UTC)

Owner asked for editable side-by-side workflows, relative execution timing, a categorized universal value chooser, and a much clearer tile-based block picker. Changes are staged from the compact production release. New shared palette uses category navigation and two/three-column action tiles. Ordinary values remain directly editable; Change opens a categorized value source screen, preserving variable creation, typed shorthand, existing AST and nested expressions. Tracks reuse the original editor and save/undo model. Timeline uses optional runtime observation only, ordered execution turns, bounded 600-entry history, actual causal origins for named events, variables and timer triggers, call arrows, live and isolated 30-second/2,000-turn preview, zoom, playhead and jump to block. Preview never guesses external input and does not mutate the live project. Local Node tests passed; real-device and hosted browser checks remain acceptance gates. Keep previous compact layout, AI, and native refresh behavior. No native rebuild.

# Automation Lab compact workbench (2026-12-05 ET)

Owner requested reduced scrolling, gray background, left menu/right blocks, adjustable layout/spacing/font, and variable creation within the picker. Default compact gray left rail; alternative top toolbar and comfortable spacing with Small/Medium/Large text sizes saved device-locally. Keep Run, Stop, Add block, Add Display, speed and form save touch targets; other rows deliberately smaller in compact mode. Picker has New variable, using the same staged block edit/undo model. Saving commits both; Cancel discards both. No schema or runtime changes. Test fully visible block counts at 390×750 and 320×568, rotation, settings, picker creation and cancellation, all existing Lab cases. Preserve latest native home refresh and AI fallback. Physical device acceptance remains open.

Released via [PR 39](https://github.com/to-shreds/arcade/pull/39) at `e815a7313aaaa061396b7db25941c42ebca20658`, exact tested tree `63ad73b27abdab201c4f90c1089cedb4a32343e1`. [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/47591507214) succeeded. Snapshot `2.15.0-automation-lab-compact.2` contains 660 runtime files, 37,465,628 bytes. [Focused Lab CI](https://github.com/to-shreds/arcade/actions/runs/47591304417) passed 306 model tests, 19 browser/offline cases, 15 persistence cases, seven library cases, package and wrapper checks. Fully visible simple instruction rows: 12 at 390×750, seven at 320×568, three at 568×320, five at 832×384; no horizontal overflow. First CI corrected a Save block touch-target cascade issue; next corrected an acceptance-test screenshot callback. Final CI passed on exact merged tree, including creation, insertion, cancellation, and layout preference persistence. Windows, AI setup, Comic Library and Retro Vault checks also passed; full web/stress/Retro Gaming Center runs had not finished at merge. No independent hosted readback or physical-device test. Native APK unchanged.

[Verified full ZIP in File Library](https://chatgpt.com/library?file_id=libfile_fde3_f-856082c0f1e88191adfca0cb792990e2_99f1f14d4cf0819198ac44cebfa740fa&account_id=personal) is 19,623,089 bytes, SHA-256 `8abe5480d2c07a6a3dfaa043c8c37557cca27df90bf8a1a19259e1d0e834be2e`; all 660 runtime hashes and ZIP CRC verified. Refresh Arcade online and test actual phone/tablet, especially short landscape and the soft keyboard. Use Layout to choose rail/top, spacing and text size. Keep native dropdown accessibility (the OS controls its own popup dimensions).

# Native home refresh (2026-12-06 UTC)

[PR 38](https://github.com/to-shreds/arcade/pull/38) merged `bada125cefdefaf3b804d5a9f9fdd5ee87a2d3f9`, matching candidate `5aff506eb99709adba1c6eb728b126168d541a37` and preserving the concurrent seamless AI fallback release. Snapshot `2.15.0-native-home-refresh.1` (659 runtime files, 37,450,009 bytes). Home's refresh icon invokes the existing native reload bridge directly when available, including the Android APK update check. Ordinary browsers, active Nearby sessions and the legacy migration notice retain the existing lightweight refresh; a throwing/missing bridge falls back to the web path. Eight focused dispatch cases passed before commit; inline scripts parsed, prior index hash and changed manifest entry verified, and merged file tree compared against candidate. Regression cases added to the offline runtime verifier. Full CI and [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/47589659202) had not completed at initial merge verification; physical Android confirmation remains outstanding. No new APK required. Use the native Refresh Online once to acquire the updated web snapshot.

# Seamless Arcade AI fallback (2026-12-06 UTC)

Owner requested automatic fallback without user-facing provider-switch messages. [Arcade PR 37](https://github.com/to-shreds/arcade/pull/37) merged `f9a9c6def05299ea966da6ec049be56215d505d0`, exact tested tree `00ae57775d1db03945baf0e7c9e4b6c7b89ea7ac`. Snapshot `2.15.0-seamless-ai-fallback.1` retains 659 runtime files (37,449,703 bytes), Automation Lab, Chat and other current changes. [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/47589374623) succeeded. [AI browser/manifest checks](https://github.com/to-shreds/arcade/actions/runs/47589173829), [Chat/Worker](https://github.com/to-shreds/arcade/actions/runs/47589173857) and [Automation Lab](https://github.com/to-shreds/arcade/actions/runs/47589173824) passed. All local game setup dialogs, Emulator City recommendations and Chat pack generation use version 2 consent for OpenRouter or 1min.AI. One loading state, same result and review, no provider names or token counts in ordinary progress/results; no credential prompt. Older cached clients retain free-only consent. Refresh Arcade online; no APK rebuild.

[Misc PR 23](https://github.com/to-shreds/Misc/pull/23) merged `e239e3b74d552f551140db2d551759bce0c68ffa`, [gateway/storage/routing tests](https://github.com/to-shreds/Misc/actions/runs/47589012092) passed. Router production `dpl_FQj3xafzBLUGYZj9cUxpvwxmWssJ` and SharedAI `dpl_AmqMcFCjPKTRq1VmaxPA2NWmBZAK` READY. OpenRouter free preferred, bounded alternate free retry, then one 1min.AI gpt-4.1-mini call on timeout, unavailable provider or invalid output. Terminal refusal/unexpected cost, missing consent, invalid request, quota denial or paused/free-only policy cannot authorize paid fallback. The shared atomic 4/minute, 30/24h generation limits remain, with a separate 30/24h maximum paid attempts and feature-bound one-use 60-second fallback ticket, checked again before spending. Other private AI applications and direct OpenAI budget rules unchanged. Current production policy readback confirmed all four Arcade task types free-first. Live isolated production diagnostic `dpl_afJFo4xYyXLYziUN2tuW1yqT75VH` (intentionally failed build to avoid publishing diagnostic) simulated both free requests failing, then used real router ticket and one real 1min request. HTTP 200 correct Memory result, 2.538s, 360 reported total tokens. Paid fallback can use owner credits; credit conversion not measured. Browser fixtures simulated paid successes across features and verified one request and neutral status. Actual paid Retro, Chat and other setup requests were not separately submitted; full broad CI and physical-device acceptance not asserted. No guaranteed availability if both providers fail; ordinary game controls remain available. No standalone archive or native rebuild.

# Arcade AI live recovery verified (2026-12-06 UTC)

[PR 22](https://github.com/to-shreds/Misc/pull/22) merged `cdf1fa1e52608686dd8bbbf52f914966d0fbb05e`; [gateway CI](https://github.com/to-shreds/Misc/actions/runs/47588140748) passed. SharedAI production `dpl_9KnSCxFtcCD1wXJoZ1desjmSJ8j7` READY on jon-apps-ai.vercel.app. Retains verified strong-ETag storage fix and direct OpenRouter key with data_collection deny, zero-price cap and no paid fallback. Prefers `baidu/ernie-5.5-flash-preview:free` after a synthetic structured-output probe returned valid JSON in 2.1s at cost 0; four alternatives returned 404/429. One bounded free-router retry on temporary provider unavailability; no retry on moderation refusal or unexpected cost. No strict zero-retention promise for consented non-sensitive Arcade inputs. Private AI routing unchanged.

[Production smoke attempt 6](https://github.com/to-shreds/Misc/actions/runs/47583329953/attempts/6) returned valid actual Memory and Retro results HTTP 200 in about two seconds each, but the subsequent Chat request timed out. Standalone production Chat check (isolated diagnostic build `dpl_BbzG62GC5GzNm5FRsYjtBRaFf6Bb`, intentionally exited before publication) returned HTTP 200, validated review-required Mad Libs pack, two stories, 4.18s. All three features have passed actual production generation on the current release individually, not a complete consecutive three-request smoke. Free-provider burst variability remains. No frontend rebuild, no credential prompts, no APK or paid credits used. Use Arcade normally; retry transient free-provider failures later. Existing cap 4/minute and 30/24h is unchanged.

# Automation Lab production release (2026-12-05 ET)

PR 36 merged as `1f104bd8c2d401a2edf865a79614469c5b85a858`, tree `4d3c6e0b770c4d426ec3d02b65ac9060d54ab89a` exactly matching tested candidate `948f46c94a99ac7a1e3185535cbbe6dbf853a635`. [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/47588302048) completed successfully. Snapshot `2.15.0-automation-lab.7` (659 runtime files, 37,449,851 bytes), manifest SHA-256 `1fcbb794e518841622caabbb69d4c80fb6c921fbbdf9d72bbfacb62f07829a44`. [Focused CI](https://github.com/to-shreds/arcade/actions/runs/47588048420) passed 306 model cases, 18 workbench/browser/offline cases, 15 persistence and seven project library cases, archive, native source and shell checks, including upgrade from the actual previous Chat alerts snapshot. [Chat](https://github.com/to-shreds/arcade/actions/runs/47588048325), [AI setup](https://github.com/to-shreds/arcade/actions/runs/47588048268), [Windows](https://github.com/to-shreds/arcade/actions/runs/47588048287), Comic Library and Retro Vault passed. Retro Gaming Center's offline storage step was cancelled as in previous runs; broad web and stress checks were unfinished at publication. Independent direct hosted readback unavailable. No claim of all-suite green or actual Android/iOS/Windows acceptance.

[Open Automation Lab](https://to-shreds.github.io/arcade/automation-lab/) or refresh Arcade online and launch it from Home. [Verified full runtime ZIP in File Library](https://chatgpt.com/library?file_id=libfile_fde3_f-032203baa4e881918d36890dfec89baa_99f1f14d4cf0819198ac44cebfa740fa&account_id=personal), 19,615,783 bytes, SHA-256 `359b898653d6a0d61108cf1728f2b222a1bc4b5812ed98a3c5c14ad571caa841`; extracted archive CRC and all manifest lengths/hashes independently checked. Original draft PR 31 and review branch are historical; do not merge them. No new APK/EXE release. Next: user test on actual devices, including long workflows, soft keyboard, variable picker, local clock and existing saves; inspect any broader CI failures before future changes.

# Automation Lab production integration (2026-12-05)

Owner authorized publication after the mobile review and requested case-insensitive variables, literal percentages and a searchable Tasker-style variable insertion menu. Integrate on main 5a39fae46f5b9a3de67f95d82cf53fc7efe66a78, preserving later AI, Chat push, foreground alerts and launcher work. Overlay reviewed candidate 540ea9ab4b1866dd9e53212dfc2beb6bf3df0acd, including scoped atomic snapshot isolation, but not the review-only workflow. Original PR 31 is superseded by this integration branch once release is verified. Physical device and Logan independent acceptance remain open.

Automation Lab includes 15 Learn demos, 50 challenges, 15 Fix It projects, 12 examples and unrestricted Free Build; scrolling and execution controls were corrected in the mobile review. New case-insensitive %Name and %{My score} compile to stable IDs; ordinary 100% and 100%% remain unchanged, and backslash-percent is only needed for literal variable-looking text. New names are unique ignoring case and cannot shadow built-ins. Legacy ID references remain valid; rename conflicts. Searchable Insert variable lists project and read-only built-ins; numeric fields filter compatible entries. TIME, TIMES, TIMEMS, DATE, DAY, DAYM, DAYW, MONTH, MONTHNAME, YEAR, HOUR, MINUTE, SECOND and ELAPSED use typed special expressions. TIME is local 24h HH.mm, DATE local ISO date, DAY weekday name, DAYW Sunday=1. Interactive clock reads the device; deterministic simulations use fixed epoch plus virtual time. No permissions or AI required. No APK/EXE rebuild.

Run npm run test:automation-lab, npm run test:automation-lab:browser, npm run test:automation-lab:package and the offline manifest check; focused CI checks the actual previous main worker/snapshot. Preserve existing Chat push and foreground alerts. Retain saved projects and use normal online refresh. Verification and deployment status are recorded in ProjectStatus.

# Arcade AI production recovery (2026-12-06 UTC)

OpenRouter key rotation was not the remaining failure. Isolated production diagnostics confirmed direct and relay key authentication 200, and routing read errors storage_version_pending. Blob metadata and private GET returned the same content MD5 with different ETag strength prefixes; the old comparison failed and using weak ETag directly also rejected conditional writes. [PR 18](https://github.com/to-shreds/Misc/pull/18) changed to consistent body/ETag reads; [PR 19](https://github.com/to-shreds/Misc/pull/19) verifies the exact downloaded body MD5 before normalizing a weak ETag. Router production `dpl_Hz4AsfmM6D86CyDER4tr2MHnG8xZ` READY, existing state, conditional writes, quotas, policy, and spending reservations preserved. [Storage regression tests](https://github.com/to-shreds/Misc/actions/runs/47587214687) passed.

A strict ZDR free text completion returned 404; the live ZDR endpoint catalog listed only free tool/decision models. Direct free generation with data_collection deny, zero-price ceiling, and no ZDR requirement returned 200 and cost 0. [PR 20](https://github.com/to-shreds/Misc/pull/20) uses that direct configured server key for consented Arcade game instructions, bounded game titles, and synthetic content requests only. No paid provider, chat history, private ROM paths, or credential prompts; no zero-retention guarantee. Other private AI routes unchanged. [Gateway CI](https://github.com/to-shreds/Misc/actions/runs/47587467423) passed. [Production retest](https://github.com/to-shreds/Misc/actions/runs/47583329953/attempts/4) confirmed real Memory and Retro proposals HTTP 200 and existing consent/scope protections; Chat pack timed out. [PR 21](https://github.com/to-shreds/Misc/pull/21) reduces Chat packs to two short stories or five questions, low reasoning, JSON mode and a 32-second provider deadline. [CI](https://github.com/to-shreds/Misc/actions/runs/47587710026) passed; SharedAI production `dpl_7esGmth9tTca28gJhDKkUvKcom2s` READY. Final live smoke attempt 5 pending at this checkpoint. No APK, frontend release, or paid fallback needed. No provider credentials stored in source.

# Arcade Chat foreground alerts (2026-12-05)

[PR 35](https://github.com/to-shreds/arcade/pull/35) merged at `80716ce64e2bf5af9e84360039d2fe8c897ff936`, preserving PR 34's credential-free AI changes. Snapshot `2.15.0-chat-in-app-alerts.4` (603 files, 37,101,861 bytes). [Focused CI](https://github.com/to-shreds/arcade/actions/runs/47584853038) passed 73 focused tests, 274 Worker tests, offline verification, existing Chat browser tests, and the new launcher/game/Chat integration test with real Miniflare Worker. [Pages](https://github.com/to-shreds/arcade/actions/runs/47585018315) and [Worker deployment](https://github.com/to-shreds/arcade/actions/runs/47585019083) completed successfully; production Retro and synchronized room lifecycle probes passed. Optional relay probes skipped.

The shared launcher monitors authenticated saved Internet Chat room summaries, not message contents; requests are bounded and rotate at most six rooms per 12-second cycle. Counts exclude deleted and own messages, clear on reading, and use persistent revision/watermark deduplication. Foreground banners and chimes work on the home screen and embedded activities, respect alert/sound preferences and saved quiet hours, and do not monitor in Nearby, offline/native offline archive, hidden launcher, or visible Chat. Settings: Chat alerts while playing, Chat message sound. Banner navigation uses the existing saved membership and asks before closing an active activity. iPhone/iPad browser guidance explains Safari Home Screen installation, separate storage, and notification enablement. Existing Web Push unchanged. No paid service or native rebuild.

Physical iOS/Safari and actual device audio still need testing; Chromium emulated iPhone UA and simulated audio boundary. Foreground alerts cannot bypass iOS suspension or provide regular-tab lock-screen notifications. Native closed-app push follow-ups remain open. Refresh online before testing. Preserve existing saves, explicit Internet/Nearby separation, private room membership, and prior AI routing follow-ups.

# OpenRouter production key rotation (2026-12-05)

Owner supplied a replacement OpenRouter key; no credential retained in this repository. Vercel sensitive Production OPENROUTER_API_KEY variables saved in stremio-web-ai, jon-apps-ai and pongbot-drill-generator. Redeployed existing production builds; respectively `dpl_FkU1sdeTQb1Qb3azsJZWi1aNRTy3`, `dpl_KzFhwG79vm7pj9eNoE3EdqyfFxZB`, `dpl_8tumNiVv32pj9quP5syJ5Vkwv95d` all READY with public aliases. Team-level shared variable was not writable through the available connector; these project-specific Production values take precedence. No preview/development changes. Seven Render services audited: no directly configured OpenRouter key. [Real free TorBox generation](https://github.com/to-shreds/Misc/actions/runs/47584627344) passed HTTP 200 using OpenRouter Free; SharedAI and Pongbot configuration health passed. [Arcade production retest](https://github.com/to-shreds/Misc/actions/runs/47583329953/attempts/2) returned 503 at the quota/routing gate for Memory, recommendations and Chat pack generation; the live Arcade path is still blocked before generation, not demonstrated to be a key failure. No paid inference or app source changes. Diagnostic PR closed unmerged. Next: repair Arcade routing/quota gate; when using central key manager for future rotations include all three project overrides and the team shared variable.

# All Arcade AI credential prompts removed (2026-12-05)

Arcade PR 34 merged at `d80ad3ee648ee5b8e9fc5abdb6289d7f0e44e677`, snapshot `2.15.0-all-ai-tokenless.1` (602 files, 37,078,353 bytes). Includes recent Chat Web Push changes. Removed Emulator City recommendation and Chat Game Bot access-token inputs, and the old shared client credential/remembering implementation. All 11 game setup adapters and Retro recommendations now use the dedicated free-only route; Chat packs retain the separate free-only endpoint, explicit consent and adult review/cache requirement. Private ROM storage authentication and room membership are unchanged. [Focused Arcade tests](https://github.com/to-shreds/arcade/actions/runs/47583352930) and [Chat/Worker tests](https://github.com/to-shreds/arcade/actions/runs/47583352921) passed including simulated generation, no credential headers, provider failure, catalog privacy, review, room play and offline manifest validation. [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/47583453746) completed successfully.

Misc PR 15 merged `1d427c1afba819cea163efa09bedb12f13764a96`; [gateway and routing checks](https://github.com/to-shreds/Misc/actions/runs/47583212288) passed. Production SharedAI `dpl_3y52jWVfbbVBNB3gx1L1HhmJ4NEt` and central router `dpl_BBKpSerhUCmTH2gpwNJYx9ngM2of` READY. All four public task types share the same atomic 4/minute and 30/24-hour cap and free-only route; Chat's route has free-only/paused options. No paid fallback. Only a relay 401 permits a second configured zero-price credential attempt within the same timeout. Private /api/assist remains authenticated. [Production diagnostic](https://github.com/to-shreds/Misc/actions/runs/47583329953) confirmed CORS, task scope, consent, rejection of chat history and private endpoint protection; real Memory and Retro requests returned provider_unavailable 502, and Chat pack request returned 503 from the quota/routing gate. End-to-end provider generation is still blocked; root cause unverified. Regular games, library browsing, and built-in Chat game content remain independent of AI. No APK or separate archive. Next: resolve provider/routing failure and repeat synthetic production generation; ensure any unreleased Automation Lab candidate includes the latest changes.

# Arcade Chat background notifications (2026-12-05)

[PR 33](https://github.com/to-shreds/arcade/pull/33) merged at `6e3139dd0bc8fdeb80df1353c97eebd6da73528b`, matching tested candidate `6ce115d11afeb8a76061c22cf0095c41d6fc72d8` (tree `dcc5756fab33bd6f2e90b2b94ad65b39496c8778`). Preserves the concurrent tokenless AI setup release. [Focused CI](https://github.com/to-shreds/arcade/actions/runs/47582712264) passed 68 focused tests, 273 full Worker tests, two-client Chromium Chat/Game Bot and notification subscription/settings/handler regression (OS permission/display and provider endpoint simulated), and the offline manifest (602 files, 37,080,627 bytes, `2.15.0-chat-web-push.2`). [Pages](https://github.com/to-shreds/arcade/actions/runs/47582900017) and [Worker deployment](https://github.com/to-shreds/arcade/actions/runs/47582900644) succeeded. Existing live Retro room and synchronized-room probes passed; optional relay video probe skipped. No direct live push-provider delivery or physical OS device verification yet.

Real standards-based Web Push uses existing room Durable Objects, separate authenticated per-room subscriptions and queue, stable reserved-object VAPID keys generated server-side, RFC 8291 encryption and RFC 8292 signing, opaque keyed provider topic, HTTPS allowlisted endpoints, bounded retry/coalescing, quiet hours, private previews by default, and removal/expired endpoint/member revocation. No provider key setup, polling, AI, or new paid service. Bell opens settings; enable background notifications, grant permission, send test; tap notification to resume the saved room. Use the Internet v2 room, not Nearby/legacy/offline. Supported browser/PWA routes cover Windows, Android, iOS/iPadOS (Home Screen installed web app 16.4+), macOS, Linux and ChromeOS. Native Android WebView APK and Windows WebView2 wrapper do not support independent closed-app Web Push. Use the hosted web app on those devices; direct native delivery remains separate work requiring native push integration and device acceptance. No APK or Windows binary changed. Next: verify receipt with Chat closed, tap/resume, disable and quiet hours on actual family devices; preserve room memberships and do not claim physical delivery until tested. Rebase unreleased Automation Lab on this release before publishing.

# Credential-free game setup (2026-12-05)

Owner reported Memory unexpectedly requesting a personal AI access token. Arcade PR 32 merged `44bfa7c9e36a3d1d49a888c41b9e4533e2a9e542` from candidate `c03cf8f621ed508e0524c1170f6ba0e6e61c363f`. [Focused browser and manifest checks](https://github.com/to-shreds/arcade/actions/runs/47581725677) passed; [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/47581945545) succeeded. Snapshot 2.15.0-tokenless-setup.1 (602 files, 37,063,307 bytes). Memory and ten shared game setup adapters now send no token or Authorization header. Consent, preview, save-replacement and offline/Nearby guards remain. No APK rebuild. Refresh Arcade online. Other separately authorized AI features (Retro recommendations and optional Chat Game Bot generation) were not changed.

Misc PR 13 merged `fab994c8d6f0906a982e9deab6fcc4a05ade75fb`. [Gateway and routing tests](https://github.com/to-shreds/Misc/actions/runs/47581624620) passed. Production SharedAI `dpl_FWBWSgLJFF572pqP2AVa9NrJPhdA` and routing service `dpl_CFArL4nxaPS5QMKGwf4sRM8gHGKk` READY. Dedicated /api/arcade-setup restricts requests to Memory/game-settings, explicit consent, free zero-price provider, and existing pause policy. Atomic shared rolling limit: four requests/minute, 30/24h across both tasks; no paid fallback. This is a public limited endpoint, not identity authentication. Vercel custom firewall access could not be verified. Private /api/assist remains token-protected. [Live diagnostic](https://github.com/to-shreds/Misc/actions/runs/47581911979) passed CORS, unrelated task, missing consent and protected gateway rejection, but actual free completion returned 502; root cause not confirmed. Do not claim end-to-end AI success. Manual settings remain available. The separate Retro browser run was interrupted during its existing browser checks; broader suites were not fully verified. Next: diagnose actual free relay/provider and repeat one synthetic completion; rebase unreleased Automation Lab candidate to preserve this fix.

# Arcade Chat Game Bot (2026-12-05)

PR 30 merged at `3b1fd2daf6108caf0081d1178a20f4a1a408ed14`, exactly matching tested candidate `2c1f6ccd3b2166e160741418cd4de0acc924c280` (tree `5790ab1e5a107bce07ceb11e773cf260f6262ea3`). Snapshot `2.15.0-chat-game-bot.3` adds one runtime module (602 files). [Pages](https://github.com/to-shreds/arcade/actions/runs/47572482682) and [Cloudflare Worker](https://github.com/to-shreds/arcade/actions/runs/47572482906) deployments succeeded. [Focused CI](https://github.com/to-shreds/arcade/actions/runs/47572294561) passed 61 focused tests, 265 full Worker tests, offline manifest checks and native Chromium two-client chat/Mad Libs/AI review-cache regression. Fixed the three older Miniflare fixture module lists and paced the browser test within the existing 150 ms action rate limit. The separate Retro workflow's runner stopped after its Node suites passed; full broad browser/stress completion was not confirmed.

Game Bot lives in new Internet v2 chat rooms, not legacy/Nearby/offline rooms. Room authority lives in `multiplayer/models/chat-game-bot.js` and the generic room model; controls in `chat-room/index.html`. Includes Mad Libs, word puzzles, math, trivia, 20 Questions and Word Chain, four difficulty levels, mode-specific turn/answer rules, scores, read-aloud and host limits. Built-in content: 20 stories, 80 clue words, 54 trivia questions, 35 mystery objects, 400 chain words and programmatic math. Active participants when a round starts (up to 24) play; solo is a one-player room round. 20 Questions uses curated yes/no properties and guesses. Host settings are room-role authorization, not verified adult identity. No AI calls in ordinary play. Grown-up content settings allow a token-authorized OpenRouter Free request with only type/level/topic/consent, then explicit review and local pack caching. Packs for Mad Libs, words and trivia are validated by the server before play. Separate SharedAI endpoint, no paid fallback, unchanged other apps' routing. [Shared gateway handoff](https://github.com/to-shreds/Misc/blob/main/SharedAI/HANDOFF.md); Vercel deployment `dpl_5XqbZsT3qRFaoM3kNbTu7Duby5pU` READY, [gateway tests](https://github.com/to-shreds/Misc/actions/runs/47571378967) passed. Live authenticated OpenRouter completion and physical-device Game Bot use remain unverified; previous OpenRouter key 401 requires checking only if generation fails. No new APK, download archive, or paid service. Refresh online and enter a new Internet Chat room; test built-in games and one adult-approved free pack on actual devices. Preserve prior Chat v2 continuation scope below.

# Arcade Chat v2 first release (2026-12-05)

PR 29 merged at ecccc85fab0b60e9790212b15a839fb0affe4500; the runtime tree matches the tested candidate 5357373887f9145249c2a06c643627d8b386ad20. GitHub Pages and Cloudflare Worker deployment workflows succeeded. Snapshot 2.15.0-tanks-chat-v2.3 preserves the concurrent Tank Tactics release. Focused CI passed 51 tests, offline manifest validation, and real two-client Chromium chat tests at desktop, mobile, narrow and landscape sizes. The shared Worker/transport model suite passed; the broader Nearby browser run timed out during initial WebRTC pairing, before room logic. Production Chat readback and physical device tests remain outstanding.

New Internet rooms opt into v2; legacy/Nearby/game rooms retain their old limits and transport. New rooms have no fixed participant cap, but bounded persistence (1 MiB) and recent history (100 messages/48 KiB). Use Rooms to switch without leaving membership. Emoji keyboard, typing, validated message styles, reactions, replies, owner edits/deletion, read counts, host controls, room switching/search, quick messages, drawing, browser speech and active-page notifications are deployed. True closed-app push, permanent cross-device identities/history, full direct messaging, voice messages and global Arcade integrations are unfinished. No paid service or APK change. See [scope and continuation](docs/arcade-chat-v2.md). Next: production/device checks, storage and identity architecture, true push and remaining approved scope.

# Tank Tactics solo and usability (2026-12-05)

The `2.15.0-tank-tactics.1` snapshot implements the Tank Tactics stress
audit and solo follow-up. Solo planning lives in `tanks/solo.js` and
`solo-worker.js`; practice objectives live in `tanks/practice.js`. The
deterministic shared engine still owns shots, damage, movement, and terrain.
All 132 weapons use arcs, and regular games still conclude after twenty shots.

Use Easy for a selected opening shot, Normal or Hard for a stronger computer,
and Solo challenges in setup or settings to practice. Retry restores the
original game saved with a solo match. Legacy saves still resume even when they
do not contain an original board. The Test Range resumes the current context
without writing practice results to a local or room save. Keep the long
damage-number animation and the explicit Home and Leave room actions.

On fixed fields, all 72 suggested openings scored. In 54 complete
bot-versus-bot matches, the higher level won 52, and the bots used 93 moves.
Hard demonstrated both terrain and mine setup choices. Run
`npm run test:tanks` and `npm run test:tanks:browser` for model and native
browser coverage. Test actual offline Nearby pairing on devices on a LAN.
Publication, the verified web archive, and any remaining device checks are in
[ProjectStatus](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/STATUS.md).

# Arcade usability and downloads (2026-12-05)

The usability snapshot `2.15.0-usability.2` is based on the published ParaLLEl release. It reviews 56 enabled entries and the disabled Backyard Baseball entry. Home search, load recovery, mobile navigation, and the Settings ZIP action are covered alongside 51 activity fixes. Solitaire restores the original chooser when a guest joins before dealing locally and then leaves. The [activity review](docs/arcade-usability-review.md) records the findings in catalog order.

Use **Arcade Settings → Download Arcade files** for the current source ZIP. Android wrappers offer a copyable link for use in a browser. The separately packaged web runtime includes `START-HERE.txt` for serving the extracted files locally. Build with `python3 tools/package-web-release.py --output <zip>`. Keep the download archive outside the runtime manifest. Its version, integrity, deployment, and download links belong in ProjectStatus.

The offline runtime is 598 verified files and 36,947,028 bytes. Preserve the existing APK, private storage, saved-game formats, network authority, and the N64 core default. Physical phones and tablets, live room use, private storage access, and TV playback with a real account remain outside the local browser checks. See [ProjectStatus](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/STATUS.md) for publication and verification details.

# ParaLLEl N64 default and adaptive streaming published (2026-12-04)

[PR 25](https://github.com/to-shreds/arcade/pull/25) merged at `b6a86636562ad03f46d241cbdf647a68ab487594`. Both default selectors verified on main; the merged tree exactly matches tested candidate `010580cf26b0c205752804e3982fa3838ccd423a`. [GitHub Pages deployment](https://github.com/to-shreds/arcade/actions/runs/47443323355) completed successfully. Manifest `2.15.0-parallel-adaptive.1` contains 597 files and 36,184,058 bytes; service worker marker `2026-12-02-parallel-adaptive-v1`. Direct live byte-for-byte readback and physical-device acceptance not yet verified.

ParaLLEl N64 is now the default for games without explicit core metadata. Mupen64Plus-Next remains available; explicit core selections and cached metadata are preserved, and saves remain separated by ROM and core. Existing cached games may need manual core selection. Automatic host video quality samples active peers about once per second and adjusts bitrate, resolution and, under sustained encoder pressure, frame rate, with gradual recovery and manual ceilings. Simulation timing, audio, synchronized NES fallback and relay configuration unchanged. No APK rebuild or new paid service.

Exact candidate library/adapter/control/cheat/authority tests passed, including four new adaptive-quality tests, and [full Arcade Web](https://github.com/to-shreds/arcade/actions/runs/47009012501), R2, Retro Vault, Comic Library and Windows wrapper CI passed. Dedicated [Retro browser run](https://github.com/to-shreds/arcade/actions/runs/47009012464) was interrupted by runner shutdown; second attempt canceled; third requested and in progress at merge. [Stress preflight](https://github.com/to-shreds/arcade/actions/runs/47009013269) had an unrelated Tank Tactics browser assertion failure (steppers locked during a shot); six other jobs passed, and the failed job was retried. Chose to merge based on passing relevant focused tests, full web suite, exact candidate tree and owner’s earlier successful ParaLLEl gameplay; do not claim all browser checks passed. Next: verify remaining CI and live manifest; refresh Arcade online and select ParaLLEl manually for an existing cached Mario Kart ROM if needed. Test actual multiplayer lag; no quantified improvement yet. No separate downloadable archive created.

# NES synchronized-play fallback published (2026-12-02)

Owner authorized synchronized netplay as an optional fallback to streaming. Published through [PR 24](https://github.com/to-shreds/arcade/pull/24), runtime commit `5c4817366c6aaeacfed00c5c99652d0f4ac34b4f`. The enabled scope is experimental NES/FCEUmm in both legacy and WebGL2 variants. Streaming remains the default; N64 and all other cores remain on streaming. N64 warm-state loading changed meaningful CPU bytes even after separately identifying unused event-queue padding; no masking or unverified N64 synchronization ships. Details and official source references: [verification and design](docs/arcade-netplay-fallback.md).

Implementation: immutable versioned sync rooms through the existing Worker, reliable bounded WebRTC data channel, exact ROM/core/options/BIOS matching, numbered four-port lockstep frames, three-frame input buffer, checksum barriers every 120 frames, verified asynchronous native state restoration, reconnect/reassignment epochs, and explicit resynchronize or new streaming-room recovery. Switching modes retains the host emulator and requires a new invitation. Guests use their own matching ROM and temporary native save storage; personal saves remain protected even after an unsolicited room end. Cheats, speed controls, state restores/imports, and core option changes are locked during sync. No new service, paid plan, ROM publication, or APK rebuild.

[Strict PR verification](https://github.com/to-shreds/arcade/actions/runs/46977781568) passed on the exact candidate tree: 248 Worker/shared model tests; existing library/controller/adapter tests; 16 room client tests; 11 coordinator scenarios; native IndexedDB/runtime browser suites; portrait and landscape UI; real WebRTC streaming and reliable bidirectional data-only transport; actual independent NES WASM legacy and WebGL2 runs with input divergence, exact checkpoint recovery, host native autosave, guest save isolation, and full coordinator delivery over simulated FIFO 30–36 ms messages for 240 actual frames and checksums at 120/240. Existing real N64 streaming, audio/video capture, cheats, catalog, shared shell, and complete offline release also passed. Eight deployment-probe cleanup cases passed locally and during deployment. No physical tablet, Bluetooth, cross-network TURN, or button-to-screen latency measurement is claimed.

[Pages deployment](https://github.com/to-shreds/arcade/actions/runs/46978719867) and [Worker deployment](https://github.com/to-shreds/arcade/actions/runs/46978723004) succeeded. Direct live readback matched the complete manifest and nine changed runtime files byte for byte. Live version `2.15.0-netplay.1` contains 597 files and 36,178,142 bytes; service worker version `2026-12-02-netplay-v1`. The production probe verified protocol 1, exact sync metadata, compatible guest join, rejection of old clients, host-only authority, assigned ports, and independent guest/host cleanup with closed-room HTTP 410. Existing streaming lifecycle passed too. The live service reports no configured relay; the optional relay verification step was correctly skipped. Do not describe direct-only networking as universal connectivity or promise lower latency for every connection.

Use: refresh Arcade online, open an NES game in Emulator City!, open Room, and choose Synchronized play (experimental fallback), or use Try synchronized play from a streaming host room. Share the new invitation; each guest must select the exact same game file. Resynchronize game retries a paused sync session; Create streaming room returns to streaming with another new invitation. Preserve the existing `retro/` route, game identities, downloads, saves, controls, and previous completed work.

The final web download is built from the verified runtime with this publication record. Its verified Library link, archive SHA-256, retained artifact, and broader CI results are recorded in `to-shreds/ProjectStatus/projects/arcade/STATUS.md`. Next: try the mode on the intended tablets and networks; unsupported cores need separate native synchronization proof before enabling them. The wider reference expansion and previous physical-device acceptance remain separate unfinished work.

# Emulator City! display name (2026-12-02)

Activity display name changed to **Emulator City!** (formerly Retro Gaming Center), PR 23 merged d57da3f298d8632272dc4a9493d0eeff4e7da5e6. Catalog, game metadata, page title, heading, settings labels, error message and current documentation updated; `retro/` URL, ROM identities, library, saves and gameplay behavior unchanged. Exact metadata comparison, changed-source JS syntax, prior and updated asset hashes, and main-branch title readback passed. Offline manifest 2.15.0-emulator-city.1 (595 files, 36114424 bytes). Live publication and broader CI remain unverified. Previous gameplay device acceptance remains outstanding.

# Retro recently played and gameplay controls (2026-12-02)

Owner requested a Recently played section, automatic landscape/fullscreen and repaired D-pad. Root causes: mobile/short-screen CSS explicitly hid the D-pad; the remaining stick emitted analog axes on digital consoles; fullscreen request targeted only the playScreen (excluding menus) and was not guarded against WebView rejection. Android 2.5.0 BaseActivity already uses immersive system bars; use existing setGameOrientation('landscape') bridge on launch and restore 'any' on exit. Browser requests fullscreen on the document root synchronously during Play, attempts landscape lock when supported, and otherwise fills the landscape viewport without unsupported-fullscreen errors. Touch D-pad visible at all viewport sizes; four digital directions, diagonals and releases tracked by pointer, separate N64 analog and C controls retained, digital console stick mapping corrected, held state reset on interruption. Added name-first recent shelf (up to five with See all, existing 50-game history), persist exact R2 endpoint/key/version references only, no secret or ROM bytes stored in recent history. Old local-only games without a cached ROM cannot be reopened after reload; previously played uncached private ROMs whose references were not recorded before this update must be played again once. No APK rebuild, Worker/AI gateway or R2 file changes. PR 22 merged ef35b4f6e4694ba505f5bf5fd9f9443e4bdfea4d; manifest 2.15.0-retro-play.1, 595 files, 36,114,450 bytes. Focused CI 46968524366 passed 44 Node tests and Chromium fixtures at 1280x800, 320x568 and 740x360, including actual touch presses/releases, simulated Android orientation and unsupported fullscreen, expanded game geometry, recent private game reopening after reload, and existing 3,044-game library, save, room, control and offline/nearby behavior. These tests use emulator/room fixtures; actual native device behavior, physical ROM gameplay and full post-merge checks/publication not independently verified. Next: refresh Arcade online and test actual ROM on phone/tablet; verify native auto-landscape, D-pad and return to recent shelf. Post-merge Test Retro Gaming Center run 46968836258 in progress.

# Retro name-first library and AI recommendations (2026-12-02)

Owner verified live R2 discovery of 3,044 private games; screenshot showed clipped art-only cards. Replaced the Retro Gaming Center grid with compact alphabetical name-first rows, console and name filters, 100 entries per page, and retained favorites/recent/downloaded controls. Added console-scoped AI recommendations with existing adult-consent/personal-AI-token gate, no saved AI token, online-only access, title/ID-only payload (no ROM paths, storage credentials or files), and clickable validated results. Catalog caps: 1,800 unique titles / 100,000 characters, explicit truncation notice; up to eight recommendations. Existing saves, ROM identity/downloads and controls preserved. Arcade PR 21 merged 1616e7f7acbd701c8c6feaa90e988324ad5d6471; manifest 2.15.0-retro-list.1, 594 files, 36,101,151 bytes. Focused browser/Node CI 46965632683 passed, including 3,044-game phone geometry, A-Z ordering, pagination, search, filters, mocked AI fallback payload and adult consent, offline gate and existing Retro UI fixtures. Retro Vault, Comic Library, Windows wrapper also passed; full web/stress runs remained in progress. SharedAI task added through Misc PR 7, merged 5b9318842bb2a17963af56f3115bdfecb277cf70; gateway CI 46965486670 passed catalog validation, invented-ID rejection and simulated fallback. Vercel production dpl_6sBt5u2TdnnZdb17TW3RTNB5xtVX READY and public alias jon-apps-ai.vercel.app confirmed. Uses openrouter/free first, then 1min.AI. OpenRouter previously returned 401, and prior real 1min.AI tests passed other tasks; new recommendation task real-provider call not independently verified. Arcade Pages publication and physical-device acceptance not yet independently confirmed. No separate APK or downloadable artifact. Next: refresh Arcade online; select console, search list, test a recommendation with existing personal AI access token and adult consent. No R2 credential changes.

# Existing ROM folder discovery fixed (2026-12-02)

Owner's complete authenticated folder report at 10:55:08 EST establishes 3,051 files and 13 folder markers. All ROM candidates were rejected by the exact ROMs/ prefix: ROMS/Atari 535 ZIP, ROMS/GBC 577 ZIP, ROMS/N64 1 Z64, ROMS/NES 1047 ZIP plus one CFG, and root Sega ROMS 884 ZIP. Six other files are unrelated. Fixed both Worker and client to recognize case-insensitive ROMs root, normalized known console aliases (including Sega and Atari 2600 ROMS), and explicit legacy root Sega ROMS. Sega folder defaults to Sega Genesis; actual archive contents have not been verified, so mixed-console archives may need separate handling. Original R2 keys, passwords, read-only rules, comic/book paths, save identity, and version-conditional downloads preserved. ROM listing scans bounded metadata pages across the bucket and filters server-side; no file moves or writes. Worker PR 6 merged 5251d290df6e90121de6e8f7d446341e47bf6713; Arcade PR 20 merged 0913c33bf1f123d1fec40eb14067135b4e278f99. Simulated report reproduces 3,044 eligible ROM candidates; 18 direct server path cases, 77 cross-repo classification cases and paginated original-key listing/download regression tests passed. Focused Worker CI 46921499893, WebDAV litmus 46921500382, Arcade R2 CI 46921512939, Retro Vault 46921512486, Comic Library 46921512605, and Windows wrapper 46921512529 passed. Full web 46921512602 and stress 46921512391 still running at last check. Offline manifest 2.15.0-r2.4 (593 files, 36,088,586 bytes) verified on main; tester revision 4 recognizes Worker revision r2-flex-layout-1. Both merges confirmed; live publication independently unverified because DNS failed and diagnostic PR produced no run. Actual authenticated catalog and gameplay not yet verified. Next: refresh Arcade online and reload Retro library; expected 3,044 candidates if file metadata and current contents match report. If zero persists, check published manifest and Worker revision via diagnostic tester before touching files or credentials. No new downloadable artifact; controlling handoff in Arcade repo to avoid unnecessary Worker redeploy.

# Authentication resolved; ROM layout diagnostic deployed (2026-12-02)

Owner reports the controlled reset resolved authentication, but the library shows no ROMs. Original mismatch cause is unknown; do not attribute it to mistyping. Actual bucket layout is private and not accessible to this session. Source inspection confirms case-sensitive ROMs/ prefix, exact console folder aliases and allowed extensions. Added authenticated metadata-only layout endpoint on Worker PR 5, merged 3260f1dd10cf70bd6eb6f86e3b4f6c5480d2a961; no changes to authentication, catalog filters, file access, or writes. Layout reports ROM-related folder paths (up to three levels), counts, extensions, exclusions, total files/markers and unrelated file count, one paginated R2 list per request, no filenames or contents. Focused Worker CI 46919676478 and WebDAV litmus 46919676470 passed. Updated standalone tester revision 3 at a718379766534928371a35744a6541d3ddb398fe; simulated pagination, aggregation, exclusions, 404 and repeated cursor tests passed. Scans up to 40 pages of 500 keys with explicit partial status. Live unauthenticated publication probe run 46919918258 verified at 15:53:29 UTC Worker revision r2-layout-check-1 on list/layout/preflight, expected 401/204, and hosted tester revision 3 HTTP 200. Temporary diagnostic PR 3 closed unmerged. Next: owner opens https://to-shreds.github.io/arcade/storage-check.html in fresh Incognito, enters existing read key, chooses Test connection and inspect ROM folders, copies result. No secret rotation, moves or permission changes. Actual authenticated scan and ROM discovery/download not yet verified. Avoid another Worker documentation commit triggering deployment; controlling updated handoff is in Arcade repository.

# Active secret mismatch confirmed (2026-12-02)

Owner supplied successful live diagnostic execution at 2026-12-02 10:17:51 EST: unauthenticated request 401 missing-header; authenticated request and alternate encoding both 401 key-rejected; both authenticated responses report revision r2-auth-check-1. This confirms the new Worker diagnostic deployment is serving the requests, authorization reaches the Worker, and the submitted credential does not match the active ARCADE_READ_TOKEN. The code returns 503 for absent/empty/reused WebDAV credentials, so the active read-only secret exists and passes those checks. Exact cause of discrepancy (secret value, active version, or entry) remains unknown. Next: one controlled reset of Production runtime ARCADE_READ_TOKEN only, copying the exact new private value into the dashboard and independent tester; deploy and verify new secret version serves 100% traffic. Do not rotate Cloudflare R2/API credentials, change WebDAV secrets or alter bucket access. No Worker runtime or documentation commit during this configuration check, to avoid triggering another automatic Worker deployment. No authenticated catalog response yet. No password or request IDs recorded.

# Authentication response diagnostic (2026-12-02)

Owner reports independent Chrome Incognito storage tester returned HTTP 401 both without and with entered password. This rules out the ordinary Arcade UI/cache and folder listing as causes of that attempt; header stripping vs active secret mismatch remains unresolved. Worker PR 4 merged at 38387c8c0048b6f5c06b494d16456a7dc638e460; adds nonsecret X-Arcade-Revision r2-auth-check-1 and X-Arcade-Auth-Result missing-header/key-rejected/not-configured, with CORS exposure. Accept either exact encoded or legacy bearer format for simple keys; preserve no application length/character restrictions, separate secrets, exact matching and read-only access. Focused Worker CI 46897677836 and WebDAV litmus 46897677656 passed. Arcade standalone tester revision 2 committed cf6c805906d37aadba81ecf3f3b4ce37f399a73b, displays reason/revision, provides local show-password and copy-result controls, tries alternate encoding once for a simple key rejected by new Worker, never logs or displays password. 44 simulated DOM/fetch assertions passed; no authenticated production test. Public probe 46897912318 attempt 2 at 14:02:37 UTC verified tester revision 2 live; Worker still returned old 401/204 responses without new revision/reason headers. New Worker deployment not yet confirmed. Need verify active deployment of the merge commit, then obtain copied diagnostic output from owner. Do not rotate secret again or change permissions. No Cloudflare account connector available. Temporary diagnostic PR 3 used only for public unauthenticated/unsupported-scheme probes, no password guessing or bucket contents, closed unmerged.

# Isolated storage connection check (2026-12-02)

Owner reports repeated connection attempts through 08:45 EST with newest dashboard invocation displayed at 08:07:20 EST. Earlier unauthenticated probe at 08:36 and current probe at 08:50 EST reached the public Worker successfully, so displayed logs are not reliable evidence that requests were absent (query time range/filter, ingestion, or visibility unverified). Production secret screenshot shows Production runtime secrets and deployment history includes secret update; exact values/version traffic not verified. Source inspection shows service worker cache-first can retain prior snapshot while online; strict offline returns 503 rather than contacting Worker, so old cached code possible but not established as cause. Added isolated online-only storage-check.html to Arcade main at 6a166ef0254d41562c25be95b439e6690f9cd32a; no normal Arcade or Worker runtime changes. 44 checks on exact committed script with simulated DOM and fetch passed (auth success, rejection, CORS/network failure, unavailable, empty/malformed catalog, encoding, no secret in URL, input cleared). Diagnostic PR 3 closed unmerged. GitHub run https://github.com/to-shreds/r2-webdav/actions/runs/46895742742 verified at 08:50 EST expected Worker 401/204 CORS and hosted diagnostic HTTP 200. Next: open https://to-shreds.github.io/arcade/storage-check.html in Chrome Incognito; enter existing ARCADE_READ_TOKEN locally. Compare no-password and authenticated result. No token transmitted to chat or GitHub; real credential match and library access unverified. No password rotations, bucket permission or further runtime changes. If live log troubleshooting needed, reset time filter and use Live stream; do not expose authorization headers.

# Live authentication diagnostic (2026-12-02)

Live diagnostic (2026-12-02): owner reports password still rejected after attempted rotation. Read-only GitHub diagnostic PR 3 (closed without merge), run https://github.com/to-shreds/r2-webdav/actions/runs/46893257364, verified actual hosted Arcade manifest 2.15.0-r2.3 and flexible-key client code. The specified Worker URL is reachable with normal browser request headers: root 401 Basic, private list GET without credentials 401 Unauthorized (no Basic challenge), preflight 204 with expected CORS origin. Initial Python default-user-agent probes returned Cloudflare error 1010; browser-header probe succeeded. Thus current Worker has the read route and a configured key passing its deployed validation, but no authenticated request or exact Worker revision is verified. Remaining diagnostic is production runtime ARCADE_READ_TOKEN value/version and actual client entry; ask for screenshot of Deployments and secret names (not values), and retry directly in fresh Chrome. Do not change or request credentials in chat or publish the bucket. No production runtime change made during this diagnostic.

# Read-key flexibility fix (2026-12-02)

Owner explicitly rejected artificial read-key minimum/maximum and character restrictions. Both codebases now accept any nonempty key without application-imposed length or character requirements, preserving exact matching and distinct read-only credentials. Simple keys retain Bearer compatibility; other keys are transported as UTF-8 base64 in the Authorization header over HTTPS, not in URLs. Normal Cloudflare/HTTP transport limits still apply. Arcade PR 19 merged at 5e786b3ca38e08a713e69cc9ced0f99bc0445b12; Worker PR 2 merged at 0163866f86b6c970f9583b7924ebb9af97a6b3c2. Main source and manifest blobs reread and matched staged versions. Arcade manifest 2.15.0-r2.3: 593 files, 36,087,230 bytes. 46 simulated source checks and both native focused CI suites passed (Arcade 46891513784; Worker 46891519432); WebDAV litmus 46891519188, Comic Library 46891513670 and Retro Vault 46891513420 also passed. Wider Arcade stress/web/Windows checks still running at inspection. Form uses explicit validation instead of browser native blocking. DNS prevents independent live verification of Pages and Worker; actual user key and bucket access remain unverified. No change to configured secrets or WebDAV credentials. Next: confirm both deployments, refresh Arcade, retry existing read key; if connection succeeds but list empty, inspect actual ROM path. No new APK or standalone package.

# R2 live acceptance issue (2026-12-02)

Owner subsequently reports tapping Test and connect yields an enter-key message/no observable connection. Reconfirmed exact client/Worker validation: separate ARCADE_READ_TOKEN must be 32–128 characters from A–Z, a–z, 0–9, underscore, or hyphen. Client validation rejects invalid keys before network; Worker independently rejects invalid or reused WebDAV credentials. Likely format mismatch, not yet confirmed. Do not rotate a valid secret or relax authentication based on this report. First check key format privately; if valid, test the unauthenticated read endpoint and distinguish 401 without Basic challenge, 503 invalid/missing configuration, old WebDAV Basic prompt, or connectivity failure. No token value requested, no runtime changes, direct curl attempts for both endpoints failed DNS.

Owner reports configuring the Worker URL and password/read token in Arcade but seeing zero games. No successful authenticated catalog response, actual object key, or exact connection status has been provided yet. Do not assume the cause. Checked merged Worker/client code: ROM discovery requires case-sensitive ROMs/ prefix, recognized console subfolder and supported extension; the Retro Gaming Center (retro/) is distinct from Retro Vault. Settings require separate ARCADE_READ_TOKEN of 32–128 ASCII letters/digits/underscore/hyphen; test connection only checks HTTP success, then library validates catalog on refresh. Nearby/native offline/archive mode blocks Internet listing; filtered views can hide remote entries. Both direct HTTPS attempts failed DNS in the current environment; public web retrieval also failed. No secret requested. Next diagnostic: owner reports exact Test and connect result and library status, actual sample ROM path, and if necessary opens read API endpoint without credentials (new API should respond Unauthorized, not Basic-auth challenge; 503 suggests missing/invalid secret). No runtime changes pending evidence.

# Private R2 library integration merged (2026-12-02)

Arcade PR #18 merged at `56629580657e04e7d4eb437885ebde096e31db5c` on main. The runtime manifest `2.15.0-r2.2` (593 files, 36,086,842 bytes) and client source were reread on main. Companion r2-webdav PR #1 was previously merged at `716842a1f7f096af30b1730c750f0e63fd7bd5a9`; owner reports setting ARCADE_READ_TOKEN. Deployment of both services and authenticated live access remain unverified.

Release checks on PR head `7b72b1a561631d669a0b4e4b0c775f422fc31926`: private R2 checks 46832309587, Comic Library 46832309895, Retro Vault 46832309635, Windows wrapper 46832309748 and all seven stress preflight jobs 46832309559 passed. The latter includes full catalog/rotation/save/storage-denied coverage and offline snapshot checks; the exact Trail repeat-rotate-save case passed. Full web run 46832309765 passed reference checks after reusing the existing asynchronous focus-test correction, but failed on one Trail autosave assertion in its longer stress run; later stages were skipped. Nearby passed. The source of the intermittent Trail result is not established. With all independent stress jobs and relevant storage checks green, chose to merge rather than delay the requested deployment; do not describe all CI as green. No Trail runtime or save behavior changed.

Next: confirm GitHub Pages and Cloudflare deployments, refresh Arcade online or via Android Manage Games, open Settings > Private Arcade storage, enter existing Worker HTTPS root URL and read-only key, Test and connect and optionally Remember. Verify actual ROM and 200+ MB CBZ/PDF downloads, offline copies, and existing saves on devices. No authenticated live or dedicated browser connection-form test result yet. Public endpoint requests from this environment failed DNS; GitHub connector does not expose push workflow runs via its PR-filtered listing. Keep credentials private and preserve existing WebDAV auth. No APK rebuild or new downloadable archive delivered this turn. See ProjectStatus.

# Private R2 libraries (2026-12-02; development branch, not published)

User approved R2 integration into Retro Gaming Center and Comic Library. Work is on `work/arcade-r2-library` in Arcade and r2-webdav; main/live runtime unchanged. Arcade runtime milestone 8aa703a487622f30d3bc15ae1e5a3a2936ea17bd; offline manifest 2.15.0-r2.1, 593 files, 36,086,600 bytes. Original Retro 2.15.0 remains deployed. Shared `retro/r2-library.mjs` supplies settings, authenticated pagination and streamed downloads; Retro hashes actual ROM bytes for existing save identity; Comics uses stable R2 endpoint/key identity and object versions, retaining saved books. Existing local/GitHub sources and offline paths retained. Online-only remote access, no Nearby network traffic intended. Worker adds isolated GET/OPTIONS API with separate bearer secret, private/no-store and fixed hosted origin. No write credentials or public bucket required. 50 simulated client/Worker assertions passed using mocked HTTP/R2, plus syntax checks and changed-file manifest hash reconciliation. Added native Node regression tests and PR CI definitions; actual CI and device/browser/Cloudflare verification are pending. Do not mark production ready based on mocks. Full existing regression suite not independently run.

Next: verify PR CI, review UI and offline regressions, deploy Worker branch changes only after checks, set `ARCADE_READ_TOKEN` in Cloudflare runtime secrets (random 32–128 ASCII alphanumeric/underscore/hyphen characters, separate from WebDAV). Merge/deploy Arcade only after verification. Then Arcade Settings > Private Arcade storage: full HTTPS workers.dev root URL, read-only key, Test and connect; repeat per device. Optional remember stores key locally. Verify actual ROM and 200+ MB CBZ/PDF round trips, saved progress, permissions and offline use. Upload large files directly through R2 dashboard or S3, not current WebDAV PUT. Folder prefixes ROMs/N64, ROMs/GBA, Comics, Books are case-sensitive; nested paths supported. No credentials in chat or GitHub. Check ProjectStatus for readiness.

# Retro Gaming Center 2.15.0 published (2026-12-02)

Arcade 2.15.0 is published with verified runtime source [`38f89c16b37e9e2a5df569d698b1d76c33d862b9`](https://github.com/to-shreds/arcade/commit/38f89c16b37e9e2a5df569d698b1d76c33d862b9). Deployment verification at [`f87a55aca09ae58008209397f07e38bca7c0cd50`](https://github.com/to-shreds/arcade/commit/f87a55aca09ae58008209397f07e38bca7c0cd50) adds the deployment-check repair without changing the runtime. Runtime manifest `2.15.0-retro.2` contains 592 files and 36,069,022 bytes. [Live Retro Gaming Center](https://to-shreds.github.io/arcade/retro/) is separate from the existing Retro Vault. It uses pinned EmulatorJS 4.2.3, the dynamic `to-shreds/Misc/ROMs/library.json` catalog, exact SHA-256 ROM/save identity, up to four local/remote controller ports, private streamed rooms on the existing Arcade Worker, native cheats and backups, and per-game/per-core offline storage. User authorized the complete build and publication. No commercial ROMs or BIOS files are included.

Controlling sources: this repository, `retro/README.md`, `retro/systems.mjs`, the existing Worker and deployment workflow, [the verification report](docs/arcade-stress-test-2.15.0.md), and `to-shreds/ProjectStatus/projects/arcade/STATUS.md`. [Strict CI 46812767451](https://github.com/to-shreds/arcade/actions/runs/46812767451) passed, including all 246 Worker regressions, library/storage/controller/cheat/UI checks, catalog/shell/offline release gates, genuine N64 WASM with four ports and exact-core native save isolation, and real WebRTC delivery. N64 remote video decoded 19 frames with 41,635 nonblack pixels and received audio/video tracks. The original NES sound fixture measured RMS 0.06881; native Game Genie changed blue to red and back, with a 21,952-byte backup. The multi-guest room test decoded 320×240 video, verified two independent guest ports, and passed input-release and cleanup checks. Local transport remained explicitly blocked by the workspace’s zero ICE candidates; the strict GitHub tests supplied the actual remote-media evidence.

[Pages deployment 46813677848](https://github.com/to-shreds/arcade/actions/runs/46813677848) succeeded. Live catalog, manifest, Retro index and app/player/emulator/rooms/library hashes matched the published source. The Worker deployed as `2c9834a7-d2cd-4b50-b828-758217451750`; a later production smoke passed the 4-player/8-device capability limits, authentication, two host plus two guest ports, and room closure returning HTTP 410. Its immediate workflow postdeploy check initially returned 404. Bounded read-only retry handling is now published in `f87a55aca09ae58008209397f07e38bca7c0cd50`; all 10 focused retry checks and the revised production lifecycle probe passed. [Deployment run 46814993625](https://github.com/to-shreds/arcade/actions/runs/46814993625) subsequently passed all 246 Worker tests, the 10 retry tests, deployment, and the production lifecycle probe. Current Worker version is `375567f5-27aa-49bd-a640-7ef005089ebc`. The [Misc ROM scaffold](https://github.com/to-shreds/Misc/tree/main/ROMs) is published at `91cc80e970338a5c6130bce8611095c98421977a`, and [index run 46813689882](https://github.com/to-shreds/Misc/actions/runs/46813689882) passed. Generated index commit `b7d7b0d3a68e307b9e02495ea93ea50f3a33d91d` serves a valid empty catalog with HTTP 200 and the required CORS header; add game files to populate it.

TURN is not configured. The existing deployment token received HTTP 403/provider error 10000 when listing Calls/Realtime keys. No permissions were expanded and no existing keys were replaced. Direct rooms can work, but networks requiring a relay remain unsupported until authorized Calls/Realtime access is supplied. Physical Bluetooth/Android/iPhone, forced relay, and cross-network TURN remain untested. N64 GameShark uses the verified native implementation and bounded code validation; no game-specific N64 cheat effect was tested. NES Game Genie has an observed effect test. Other consoles are not exhaustively verified. PSP/DOS remain blocked on non-isolated GitHub Pages, and no claim covers every game, cheat format, handheld link cable, or wireless multiplayer mode.

Next actions: supply authorized Cloudflare Calls/Realtime access, configure TURN, and run the forced-relay browser check; add game files and verify two Bluetooth controllers on a physical device. The complete web download is `Arcade-2.15.0-Retro-web.zip`; ProjectStatus records its final Library identity, archive hash, and preserved artifact. Package preview uses localhost port 8787, matching the existing Worker origin allowlist. Physical-device acceptance and TURN configuration remain open. Do not widen deployment credentials to bypass a denied scope.

Do not break existing Arcade games, saves, Math Grade 2 revision, reference data, Retro Vault, the existing 2.5.0 Android APK, or Nearby’s zero-public-traffic rule. Guest input must stay within host-assigned ports; guest saves and cheats cannot alter the host’s game. State/RAM imports must remain exact-ROM/core/kind checked. Preserve the historical sections below.

---

# Math Whiz Grade 2 practice revision (2026-12-01)

The Grade 2 option in the existing Math menu now has 14 ten-question levels: place value, comparing numbers, two-digit addition, three-digit addition, two-digit subtraction, three-digit subtraction, missing numbers, fractions, money, time, number patterns, arrays and multiplication, word problems, and mixed practice. All levels are selectable. No hints, explanations, show-answer controls, stars, or motivational text. Answers receive only Correct or Incorrect feedback; correct answers advance after 380 ms, incorrect answers stay on the question. Numeric categories randomly assign four of ten questions to multiple choice, with shuffled distinct options; native-choice and interactive fraction questions retain their appropriate formats. No exact question signature repeats in a round; recent history per category is retained locally (up to 64 signatures), with least-recent candidate fallback when a finite pool is exhausted. Addition operand swaps and coin reorderings are deduplicated. Mixed rounds select ten distinct categories. Results show first-attempt accuracy, with a separate v2 storage key; v1 star data is untouched but not converted to numerical scores. No original Math modes, catalog, or APK changes. Updated offline snapshot `2.14.4-grade2.2`: 556 files, 30639550 bytes.

Local verification: 130,000 generated questions across 13 generators, including bounds, arithmetic, numeric options, coins, clocks, patterns and arrays. Chromium DOM fixture passed 270 questions across four viewports, all 14 full levels at 390×844, real pointer interaction and unmodified transition delay at each viewport, accelerated full-level timer tests, retries, duplicate-submission protection, no in-round repeats, replay history, cancellation when leaving during an advance, and progress storage. No page errors or horizontal overflow in these checks. Full integration, live browser navigation, and physical Android still need verification. [Library copy](https://chatgpt.com/library?file_id=libfile_fde3_f-e74885a307fc81918d5f7167642ec08d_99f1f14d4cf0819198ac44cebfa740fa&account_id=personal). SHA-256 `d2d854823e82c01edd6dd9ef81a7713e6eceeea5bffc90f2c519df9ce98947c3`.

---

# Math Whiz Grade 2 practice (2026-12-01)

Math Whiz now includes a Grade 2 Practice option in its existing menu, not a second Arcade tile. Eight replayable ten-question levels cover place value, two-digit addition, three-digit addition up to 1,000, subtraction, fraction recognition and interactive shading, coins and analog clocks, skip-counting and arrays, and mixed word problems. All levels are available without locking. Hints, retries, explanations, and first-try stars are provided; best stars are stored locally under an independent key. An unfinished mission restarts if left. The original four modes, autosave, multiplayer routes, and catalog are preserved. Grade 2 practice is solo and cannot be opened from an active shared room. The new subpage and Math menu are included in offline snapshot `2.14.4-grade2.1` (556 files, 30636264 bytes).

Verified the exact Grade 2 page in local Chromium DOM checks: 128 completed questions across 390×844, 832×384, 1280×720 and 320×568, all eight full missions at the portrait viewport, hints, retries, shade controls, skip, scoring, and local progress-write logic using an isolated storage fixture. 80,000 randomized generated questions passed model invariants. Browser navigation was blocked by the local browser policy; shared shell navigation, live Pages, physical Android, and full offline snapshot tests remain to be verified. The standard ArcadeSave Home link is included; the original Math page is changed only to add the new local practice button and reduce menu gap. [Grade 2 source](math/grade2.html) · [Library copy](https://chatgpt.com/library?file_id=libfile_fde3_f-0978f99eac6c8191996fe6e2f491a216_99f1f14d4cf0819198ac44cebfa740fa&account_id=personal).

---

# Parent-approved AI game setup (2026-12-01)

The Arcade web release uses offline snapshot `2.14.4-ai.3` with 555 files. Production source is `61de1752509ff835d8127f34674c775994a1dfd2`. Arcade’s existing Android wrapper receives the hosted game updates through its normal online refresh. [Live Arcade](https://to-shreds.github.io/arcade/)

AI setup is available in Memory, Chess, Jigsaw, Make 10, Monopoly, Regex Lab, Robot Workshop, Shuffleboard, Solitaire, Tank Tactics, and Upwords. Each adapter fills the game’s own controls. Choosing settings and starting a game remain explicit. Memory asks before replacing a saved game. An adult must supply the personal access token and approve the request. Arcade keeps that token out of storage and blocks external AI requests in offline, native-archive, and Nearby play.

The exact requested Memory setup passed with the 5×9 board, named teams, requested starting player, and alternating turns after matches and misses. Existing saves use the original continue-after-a-match rule. The live gateway returned the expected setup via 1min.AI while OpenRouter authentication remains blocked. [Shared AI handoff](https://github.com/to-shreds/Misc/blob/main/SharedAI/HANDOFF.md)

GitHub passed the final settings, multiplayer, and package checks, and catalog and offline verification passed on the identical runtime in the previous revision. The focused browser suite applied settings in all 11 games. The Sorry test now follows the room version when an automatic move commits while it waits. The original wait failed under a forced delay, and the corrected test and all 44 online cases passed. The stress fixture now gives navigation its own bounded wait. It passed the full local stress suite and the controlled slow Tanks reload that reproduced the six-second timeout. The deployed files matched the verified source, and the hosted games passed the same setup checks with simulated AI replies. [Multiplayer checks](https://github.com/to-shreds/arcade/actions/runs/46754220176/job/143025255717) · [Catalog and offline checks](https://github.com/to-shreds/arcade/actions/runs/46751013173/job/143013820448) · [Pages deployment](https://github.com/to-shreds/arcade/actions/runs/46757548980)

---


# Legacy Android upgrade notice (2026-11-29)

Older Android wrappers can receive the one-time 2.5.0 migration instructions through their ordinary game-library refresh; no new APK is needed to display the notice. On Home, the gold “Arcade app update available: 2.5.0” button opens the normal settings modal with a copyable, selectable direct GitHub APK URL. The user must unpin if necessary, open the tablet browser, paste the URL, download and confirm the Android installer. Never claim the old native wrapper can open external sites or install APKs itself. The notice appears only with an Android user agent bearing an ArcadePlatform version older than 2.5.0 and the existing native openManager bridge; regular browsers, Windows and current Android wrappers never receive it. The notice needs no network request and never starts a download or leaves the Arcade WebView. Clipboard fallback leaves the URL selected for manual copying. The released Android 2.5.0 APK remains byte-for-byte unchanged.

The web release remains 2.14.4 with offline snapshot `2.14.4+20261129.1`, 553 files, 30,593,617 bytes. Only the shell JavaScript, shell CSS and service-worker revision changed in the runtime, with exact regenerated hashes. [Successful focused CI](https://github.com/to-shreds/arcade/actions/runs/46316032672) at candidate `6ce75e392f08e9cd7a29d01b1f8113ffe0dad91a` passed 13 version/bridge detection assertions, eight Chromium cases including portrait/landscape, legacy/modern clipboard and failure fallback, ordinary browsers and current wrappers, complete offline manifest verification, native source verification, catalog regression checks and real offline update/recovery. No physical Android WebView or system installer test has been performed. The previously published Android APK and pending reference review branch remain intact. Test on one older tablet using Arcade Settings → Manage Games → Refresh Online; reopen the app if the cache has not yet switched to the new snapshot.

---

# Android wrapper 2.5.0 (2026-11-29)

The native Android app is released independently of web Arcade 2.14.4. Download [Arcade-v2.5.0.apk](releases/Arcade-v2.5.0.apk) and install over the existing app once. In Arcade Settings → Manage Games, the Android-only Online Arcade dialog adds “Automatically pin Arcade on launch” (off by default, applies next launch) and “Install / Update APK Shelf.” Refresh Online also checks the versioned native release manifest and offers a verified in-place app update with explicit system confirmation. Game refresh and offline archive behavior are retained.

APK Shelf discovery selects the highest stable version in `to-shreds/apks` root; it verifies the exact package and pinned existing APK Shelf signer. The separate Arcade updater compares integer versionCode and verifies the APK size, SHA-256, package and matching installed signing certificate. No new web UI or content changed. Nearby continues to pause public network work.

Verification: [Android preview CI run 46308939729](https://github.com/to-shreds/arcade/actions/runs/46308939729) passed wrapper source checks, 25 pure JVM release-metadata checks, complete Android compile and package verification, and rejection of a disposable-key APK by the publication helper. The released APK was re-signed locally using the original private bundle; all four non-signature ZIP entries match the CI APK byte-for-byte. APK signatures v1/v2/v3 verified; certificate SHA-256 matches retained 2.4.0 (956c6d082d4b1add11e45630e2ffc7b8540e5dec41464c2aaecce5d2275572ee). The final APK is 139,737 bytes, SHA-256 `11bfffdd05c2a5246b0e9e5701a6010cf2619c1e9176ba9066d04dd19c11e107`. [Library copy](https://chatgpt.com/library?file_id=libfile_fde3_f-b2c79c62cdf08191a4f49c04a865017d_99f1f14d4cf0819198ac44cebfa740fa&account_id=personal). Physical Android installation/permission/pinning and live end-to-end self-update remain untested; test first on one tablet.

For later APK releases, keep the signing bundle private, increment the manifest and Gradle versionCode/versionName, build, run source and JVM tests, then run `bash android-wrapper/prepare-release.sh`. Commit the versioned APK and `releases/android-latest.json` together; do not publish any CI disposable APK. Web-only changes still need no APK rebuild. The separate reference batch 32 remains on its own review branch and its existing editorial acceptance gate is unchanged.

---

# Arcade reference expansion, 2.14.4 (2026-11-27)

The approved catalog now contains **1,681 articles, 4,544 headwords, 6,611 senses and 5,046 follow-up links**. This release adds 322 articles, 1,513 headwords and 967 links. Articles cover every U.S. state, regional geography, plants and animals, community jobs, space missions, and inventions. The content was authored directly in Work and read by separate reviewers. [Verification](docs/arcade-stress-test-2.14.4.md) and [ProjectStatus](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/STATUS.md).

## Verified content and platform behavior

- Editable batches 24–31 live in `reference/editorial/`. The ledger has 1,865 source anchors and no drafts, missing terms, broken links, ambiguous lookup forms or length alerts. All 50 state capitals match the Census Bureau table and the title and question routes were checked.
- The verified runtime manifest is `2.14.4+20261127.1`, with 553 files and 30,588,391 bytes. All 68 runtime changes are reference packs. The deterministic build, 5,030 alias tests, all approved entries, 11 catalog scenarios, 55 Home routes and Android wrapper source passed. Chromium completed a fresh offline launch and corrupted-update recovery. No earlier dictionary lookup keys disappeared.
- The previous comprehensive CI run passed its reference checks and failed on a late TV clock read after a synthetic clip had finished. The separate test-only change checks the new source's start event. All 12 TV scenarios and a forced-delay reproduction passed with the correction.
- The existing Android app reads the hosted catalog and updates offline content through **Arcade Settings → Manage Games → Refresh Online**. Physical device acceptance is still open. The standalone Windows preview remains 2.14.1. Preserve game saves, standard Home routing, multiplayer, and child-mode restrictions.

## Next unfinished inventory

The approved 4,000-article and 10,000-headword milestone needs **2,319 articles and 5,456 headwords**. The interim 2,000 and 5,000 checkpoint needs 319 articles and 456 headwords. Expand distinctive parks and landmarks, named wildlife and fossils, underserved countries, everyday public infrastructure and hands-on math. Continue common-word coverage, unique question routes, source checks and independent editorial review. Compare the exact word index with the last published release, then run the real reader offline and verify the public package. [Editorial workflow](reference/editorial/README.md).

---

# Prior Arcade reference release, 2.14.3 (2026-11-27)

The approved corpus has **1,359 articles across 42 subjects**, **3,031 unique headwords**, **4,681 senses**, and **4,079 follow-up questions**. Release 2.14.3 adds 135 articles, 863 headwords and 405 links. Across releases 2.14.2 and 2.14.3 the additions are **353 articles, 2,251 headwords, and 1,060 links**. The target currently approved is **4,000 articles and 10,000 headwords**, with verified interim releases published to the normal web and Android Arcade. See [ProjectStatus](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/STATUS.md) for the latest deployment and artifact hashes.

## Verified content and implementation

- The new editable batches are 20–23 in `reference/editorial/`. They cover 42 structures and sound articles, 50 on writing systems, libraries and museums, 43 on wildlife near home, and three everyday vocabulary groups. The approved records are original Work-authored material, separately reviewed for accuracy, age, question fit, word senses and examples. Verified sources are stored in the adult-only editorial register. Coverage records 1,487 source anchors and no outstanding drafts, missing marked terms, broken question targets, ambiguous lookup forms or reading-length warnings.
- Keep ordinary inflections discoverable even when a new headword has the same spelling. “Roots” now resolves to the fuller “root,” “plant roots” to “plant root,” and “ground” includes the past of “grind.” Similar cross-senses preserve “bit,” “saw,” “rose,” “thought,” “opening,” and “icing.” Check exact indexes during each new batch. Unpublished word forms cannot hide approved lookups.
- The 541-file manifest `2.14.3+20261127.1` is 29,180,891 bytes. Deterministic build, exhaustive corpus, 3,957 aliases, 11 catalog cases, all 55 Home routes and the Android wrapper source passed. Actual Chromium offline navigation can open the new call-number article and its inline definition. The corrupted-update test preserves the last working snapshot and bookmark. [Verification report](docs/arcade-stress-test-2.14.3.md).
- The existing Android app loads the hosted catalog. If needed, select **Arcade Settings → Manage Games → Refresh Online**. The previous Windows x64 preview is still 2.14.1. Physical Android and Windows acceptance remain open. Preserve standard Home behavior, all existing game saves and multiplayer, the native Android bridge, and Windows resource isolation.

## Next unfinished inventory

**2,641 articles and 6,969 headwords** remain to the approved milestone. A convenient interim checkpoint of 2,000 articles and 5,000 headwords needs 641 articles and 1,969 headwords. Continue with omitted regional and U.S. places, named animal behaviors and plants, everyday services and jobs, public infrastructure, and additional technology and history profiles. Use missing common school, story and conversation words as the next dictionary priority. Add technical terms with the articles that use them. Maintain distinct answered questions and editorial counts. Keep repeatable cold/warm typo tests and grow the corpus in verified releases. Start from main and the [editorial inventory workflow](reference/editorial/README.md). [Original specification](docs/WORK-HANDOFF-ENCYCLOPEDIA-WINDOWS.md).

---

# Prior Arcade reference release, 2.14.2 (2026-11-27)

The reviewed corpus has **1,224 articles across 42 subjects**, **2,168 unique headwords**, **3,328 senses**, and **3,674 follow-up questions**. The first expansion toward the approved **4,000 articles and 10,000 headwords** adds 218 articles, 1,388 headwords and 655 links. The first dedicated Ecosystems entries are here, alongside familiar mechanisms, geography, landmarks, economics, civics and math. The dictionary emphasizes everyday reading and school vocabulary. See the [verification report](docs/arcade-stress-test-2.14.2.md) and [ProjectStatus](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/STATUS.md) for readiness and delivery.

## Verified and deployable

- Editors wrote original prose in Work and a different reviewer read each batch. The editable records are in `reference/editorial/` batches 15–19. Coverage has 1,290 provenance records, zero drafts, missing marked terms, invalid question links, ambiguity warnings or length warnings. Opened and rechecked the three new contextual flags for ordinary definitions. Keep these safety checks, stable IDs and sources separate from the child runtime.
- Manifest `2.14.2+20261127.1` is **536 files and 28,412,941 bytes**. Only content packs change within the manifest's runtime files. Deterministic rebuild, all published records, 3,552 aliases, lexical tests, Android source and 55 Home routes passed. Chromium passed three input layouts, a fresh offline install and corrupted-update recovery. Checked offline reading of the new fraction article, its linked glossary term and follow-up, and lookup for “borrowed” and “fair.”
- The existing Android app reads the hosted Arcade release and can update its offline copy. Use **Arcade Settings → Manage Games → Refresh Online** when the old edition is showing. The separately distributed Windows preview remains 2.14.1. Physical lower-end Android and Windows acceptance checks remain open.

## Continuation

The approved milestone still needs **2,776 articles and 7,832 headwords**. Write additional reviewed clusters on wildlife close to home, structures and sounds, libraries and languages, and common words still missing from school and everyday reading. Expand each cluster with questions that lead to meaningful distinct answers, and count new headwords separately from new senses and forms. Publish each verified batch to the ordinary web and Android activities. Keep the standard web and Android catalog, existing saves, offline hash verification and Windows child-policy isolation. Track warm and cold searches with real typo queries at larger counts and physical Android when available. See the [editorial workflow](reference/editorial/README.md) and the [governing specification](docs/WORK-HANDOFF-ENCYCLOPEDIA-WINDOWS.md).

---

# Prior Arcade Encyclopedia release, 2.14.1 (2026-11-27)

The offline reference collection ships **1,006 independently approved articles across 41 subjects**, **780 headwords**, **917 senses**, and **3,019 curated question links**. This pass added 879 articles and 509 headwords. All approved articles and definitions are included in the live Arcade, its offline update, and the Windows preview. [PR #16](https://github.com/to-shreds/arcade/pull/16) merged to `main` at `dc5bb66db7acfb6e4d893ef015168d17e646397f`, and [Pages run 46074533481](https://github.com/to-shreds/arcade/actions/runs/46074533481) deployed 2.14.1. See [ProjectStatus](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/STATUS.md) for exact artifact identities and remaining checks.

Encyclopedia and Dictionary are enabled ordinary activities in the [live Arcade](https://to-shreds.github.io/arcade/). The existing Android app uses that same hosted catalog and supports verified offline updates. Open it online or select **Arcade Settings → Manage Games → Refresh Online**, then open either activity from Home. The current Android app can pick up this release without an APK update. Live Chromium touch browsing at 390 × 844 verified both tiles, article search, an inline definition, and return to Home. Physical Android testing remains open.

## Content and verification

- The corpus includes 116 country profiles, a substantially larger animal and fossil collection, space missions and technology, health and genetics basics, world and U.S. history, math and logic, food and farming, and articles in the arts and literature. The eleven new editable batches are `04` through `14` in `reference/editorial/`. The [coverage ledger](reference/editorial/coverage.json) distinguishes counts by subject, safety and term flags, and source records. There are 1,063 provenance records, zero broken question targets, no draft entries, no marked term gaps, and no reading-length warnings. Retain the reviewed prose and use edit history for future corrections.
- Live manifest `2.14.1+20261127.1` covers 528 runtime files and 27,151,057 bytes. Every file downloaded from Pages matched its expected size and SHA-256. The full expanded reference uses 2,217,105 bytes of runtime assets. The build tools reproduce the corpus and validate every mark and link. The browser fixture opens an added architecture article and its definition offline, and confirms the shared definition of “character” contains both literary and computing senses. Chromium passed three reference viewports, the fresh offline install, corruption rejection and retry, and eleven catalog scenarios. [Verification report](docs/arcade-stress-test-2.14.1.md).
- Mobile Mouse Lab drag tests now measure both endpoints after scrolling. Mouse Lab and Train Trouble offline tests check an uncached request before and after disconnection, since Chromium can report a stale `navigator.onLine` after a cached navigation. Focused Mouse Lab, offline and input checks, and the 21 Train/Robot scenarios passed on Chromium 151. The earlier broad PR workflow stopped at the mobile Mouse Lab check.
- Windows packages include the larger corpus in the same child-mode snapshot policy with 19 chosen activities. The embedded asset check, cross-build and 139 portable assertions passed. The public artifact ledger tracks Windows runner evidence separately from the distributed cross-build. Perform the physical Windows and Android acceptance checks before expanding platform claims.

## Next unfinished inventory

The 1,000-article milestone is reached. The first 5,000-headword milestone needs 4,220 additional headwords. Relative to the broader 10,000-article, 25,000-headword, and roughly 50,000-question targets, the remaining counts are 8,994 articles, 24,220 headwords, and about 46,981 links. Expand ecosystem profiles, regional cultures and languages, technological history, and underrepresented species. Add proper terms and natural question aliases with each group. Use sources and independent editorial review before regenerating packs. Keep stable IDs, source-only provenance, child-mode resource isolation, and atomic offline verification.

---

# Arcade expansion preview, 2.14.0 (2026-11-27)

The Encyclopedia, Dictionary, Mouse Lab, and Windows source are in the canonical Arcade repository on `work/arcade-reference-windows`, under [draft PR #16](https://github.com/to-shreds/arcade/pull/16). The verified runtime and Windows workflow source is commit `46052038210b47330d91d2e236f614370d676ac1`. The production branch and Pages remain on the established 2.13.6 baseline. The new scope is **IN PROGRESS**. The approved pilot is usable in the verified web preview. The directly authored collection, Windows UI verification, and full input audit still need expansion. Use [ProjectStatus](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/STATUS.md) for current artifact identities and readiness.

## Controlling source and content state

- [Work specification](docs/WORK-HANDOFF-ENCYCLOPEDIA-WINDOWS.md), [editorial batch workflow and next topics](reference/editorial/README.md), [generated coverage](reference/editorial/coverage.json), [verification report](docs/arcade-stress-test-2.14.0.md), and [per-activity mouse audit](docs/arcade-mouse-audit.md).
- **127 articles, 271 headwords, 405 senses, 382 question links, 13 quizzes.** All counted records passed independent review in Work and are marked approved. There are zero missing marked definitions or dangling question links. Original prose and examples, 244 provenance records, and six context flags reviewed in place. Individual excerpts and representative claims were checked against their sources. Primary author and independent reviewer were separate across each batch. The two small diagrams are original.
- **26 of 42 planned subjects** have approved articles. Natural science 55, people and cultures 56, body/math/engineering/digital safety 16. Core dictionary 219, body/math/engineering/digital safety supplements 52. Source files are the three JSON batches under `reference/editorial/articles/` and the two under `reference/editorial/words/`. Stable IDs, source register and review state remain editable there. The runtime receives generated shards and compact, separate lexical indices. Keep provenance and any review notes out of those packs.
- Remaining to the 1,000/5,000 milestone is **873 articles and 4,729 headwords**. Remaining to 10,000/25,000 and around 50,000 links is **9,873 articles, 24,729 headwords, and around 49,618 links**. Those are scope estimates against the planning targets. Count approved original records only, with a distribution map and claim-review evidence. Start with inventoried topics in the editorial README, especially uncovered space exploration, fungi and microbes, genetics, health, vehicles, infrastructure, conservation, literature and world history. Extend country coverage beyond the ten pilot profiles. Author definitions as new technically meaningful words enter the library. Add diagrams and quizzes when they clarify an article, and expand source-aware review as the corpus grows.

## Software, verification and continuation

- Preview manifest `2.14.0+20261127.1`, **508 runtime files, 25,357,086 bytes**. Build approved packs with `node tools/build-reference.mjs`, verify with `--check` and run `node tools/test-reference-corpus.mjs`. Regenerate the offline manifest when runtime or packs change. Never stage output from `--preview`, which includes pending drafts. Verify file hashes and the resulting archive. The reference search is deterministic and local. Continue testing natural question phrasing, article coverage, ambiguity and larger indices as batches arrive.
- Browser verification on Chromium 158 covered 3 desktop/mobile layouts, keyboard and actual touch, search and word lookup, speech fixtures, navigation and scroll, progress and Home, disconnected fresh offline use and actual corrupted pack rejection/retry with bookmark preservation. Test physical lower-end Android, installed device voices and memory/storage at scale before claiming those gates. Keep all existing save keys, native Android bridge and picker, Comic Library ZIP64 and large book support, Tank arcs and score floats, shared room authority and transport pinning, and atomic verified PWA updates.
- Mouse Lab includes all ten requested exercises. The audit inventories all 52 baseline entries, includes 178 mouse action probes and 36 save reloads, and distinguishes individual interactions covered from paths still needing real mouse, touch or Windows checking. Minesweeper's right button now flags and canceled input preserves a covered cell. Rerun the per-input tests when adjusting the touch or pointer handlers.
- Windows 11 x64 preview uses a bundled trusted Arcade snapshot and a first-run parent password, visible native Exit, parent-controlled offline activity permissions and a deny-by-default WebView2 request policy. The cross-build, embedded snapshot link and 139 portable assertions passed. Nineteen vetted activities are included. The Windows workflow passed the native build and 21 real WebView2 assertions for the reference indices, storage, activity revocation, offline resource policy, and navigation protections. See [Windows run 46065132360](https://github.com/to-shreds/arcade/actions/runs/46065132360). Follow [wrapper acceptance and recovery instructions](windows-wrapper/README.md). Verify wrong and correct password, forgotten-password recovery, close/minimize, focus switching, screens and DPI, sleep/resume, and native mouse/gameplay on Windows. Do not advertise Windows 10, Arm64, a hardened kiosk, automatic updates or a digitally signed installer. Existing web/Android mode remains the normal public Arcade. Changes to Windows isolation require retesting direct links, local assets and every approved capability.
- Baseline detached main `f37d6c1f84391df920fddd14030f1f9daf31546a` passed 21 Train/Robot browser scenarios and both stress modes for all 52 enabled entries locally. Historical CI offline emulation and Monster Dentist failures were checked against their actual logs. Feature-source Worker 229/229, selected model suites 232/232, catalog 11/11, Train/Robot 21/21, and the new focused reference, Mouse Lab and corrupt-update cases passed. The sequential broad feature retry passed all 110 cases for 55 activities. Its earlier concurrent Picnic Heist timeout also passed in the isolated retry and seven-case dedicated suite. Comic Library and Retro Vault CI also passed on the verified source. Check current Actions and actual desktop hardware before expanding readiness claims.

---

# Prior planning benchmark (2026-11-27)

**At this planning benchmark, implementation had not begun.** The approved direction and detailed Work implementation specification are in [docs/WORK-HANDOFF-ENCYCLOPEDIA-WINDOWS.md](docs/WORK-HANDOFF-ENCYCLOPEDIA-WINDOWS.md), committed at `e26e130b403efb876404e233193872dedc2297e3`. Read the complete document before editing. This is the new continuation task, not a separate Arcade fork. First read the canonical [ProjectStatus entry](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/STATUS.md) and confirm current main and active branches.

Build two ordinary Arcade activities (comprehensive offline children's encyclopedia and shared dictionary) geared to age 8–9, with curated content authored directly in Work, clickable follow-up questions, typo-tolerant local search and inline word definitions. No live AI/API, external search, paid runtime dependencies or requirement for the owner to generate content. Targets are 10,000+ articles, 25,000+ headwords, around 50,000 curated questions/links; deliver real verified content incrementally rather than inflated counts or sample-only success. Add simple Windows WebView2 wrapper with visible native password-protected Exit, reversible accidental-exit restrictions, OS emergency recovery, strict child-mode resource/activity allowlist and offline default. Audit every enabled activity for mouse compatibility, retain touch/keyboard support and add Mouse Lab. Keep normal web/Android behavior unchanged. Detailed requirements, safe defaults, content review and acceptance gates are in the Work specification. Use actual results and source evidence, not assumptions. Update this HANDOFF after substantive milestones and ProjectStatus last.

## Reconciled current runtime: Arcade 2.13.6

PR #15 merged at `157e70d757e42e40122b794d2d223b85270b8382`; subsequent verification-doc commit `6887d36d18e4bf7a84326b59b6fd9066306ee7d6`. Runtime manifest `2.13.6+20261116.1`, 439 files, 24,845,655 bytes. See [verification report](docs/arcade-stress-test-2.13.6.md) and [release](https://github.com/to-shreds/arcade/releases/tag/arcade-v2.13.6). Pages deploy 43967288915 and Worker deploy 43967289418 succeeded; doc-commit Pages 43967451906 also succeeded. Main Comic Library and Retro Vault checks passed (43967289386, 43967289393); later Comic Library 43967453388 passed.

Tank Tactics: all 132 weapon IDs retained; 12 former instant beam weapons now launch visible gravity-driven arcs, impact effects land after flight, aiming previews and CPU use the same real physics. Damage floats take 8.4 seconds, survive turns, remain bounded to 64 DOM elements; preserve older saved beam traces and multiplayer authority. Focused Tank/Upwords, model/package, Nearby, shared/competitive and other stress groups passed. **Broad tests not all green:** stress run 43966149573 catalog/offline job failed on enabled-activity stress assertion; broad PR web 43966149444 failed on Train PWA offline crash-video browser assertion; merge-commit broad main run 43967289353 cancelled, subsequent doc-commit main 43967453373 failed Train Trouble/Robot Workshop step. Inspect retained reports/logs and reproduce baseline before attributing regressions or editing. Physical low-end Android tablet and Windows wrapper tests not performed. No runtime modifications made in this planning benchmark.

GitHub release asset `arcade-2.13.6-web.zip`: GitHub reports 16,049,589 bytes, SHA-256 `7498ddc685c84f8e9b9f135e19e85b3b59d9834f5e7aec848ed874d140193706`. Release metadata checked; bytes not independently downloaded/rehashed in this reconciliation. The latest verified Library ZIP listing is 2.13.5; do not describe it as 2.13.6. Current 2.13.6 GitHub release is available separately. Preserve Comic Library large-book support, prior activities and saves, Android picker and native speech, atomic offline manifest and multiplayer transport/authority; historical handoffs below remain controlling for specific constraints.

---

# Comic Library 2.13.5: large CBZ/PDF books without a total file cap (2026-11-16)

Canonical source: `to-shreds/arcade` main, `comic-reader/`.
PR #14 runtime merge `b28e1d449c5381e276ff41f3847af2a1eca84a23`.
Live: https://to-shreds.github.io/arcade/comic-reader/
GitHub bookshelf: https://github.com/to-shreds/Misc/tree/main/cbz

Issue: Comic Library 2.13.3 hard-rejected files over 150 MiB, CBZ archives
exceeding 750 MiB total uncompressed images, and books above 2,000 pages;
JSZip loaded entire archives and PDF.js copied whole documents into
Uint8Array. Those ceilings were arbitrary and made large comics unusable.

Implementation: the 150 MiB and 750 MiB total restrictions are removed;
CBZ reading uses bundled zip.js 2.25.0 ZipReader/BlobReader with ZIP64
and per-page BlobWriter extraction rather than whole-file inflation.
PDF.js uses its Blob-backed PDFDataRangeTransport and demand-based
requestDataRange reads (no eager complete Uint8Array). Browser downloads
use streamed Blobs, and image URLs remain bounded to twelve pages.
An individual decompressed image is guarded at 256 MiB to prevent
malicious ZIP bombs; this is not a total book limit. Offline saves
remain subject to the device's actual browser storage quotas.

For GitHub books over 100 MiB: `comic-reader/split-book.py` cuts
the original CBZ or PDF into 24 MiB *raw byte* parts named
`Title.cbz.001`, `Title.cbz.002`, etc. Parts uploaded into public
`Misc/cbz` are grouped automatically into a single bookshelf item
and reassembled into a composite Blob when opened. Missing middle
parts invalidate the group; downloaded parts are verified against
declared sizes. The updated Misc/cbz/README.md documents it.
Do not use 7-Zip multi-volume compression; keep the original bytes.
GitHub Releases allow individual assets under 2 GiB but are not
auto-listed through this directory; this update does not claim otherwise.
Standard repo website uploads: 25 MiB per file, git pushes: 100 MiB.

Verification: targeted GitHub Actions Comic Library workflow
43962371808 succeeded on branch. Tests included actual CBZ and
PDF.js browser rendering, ZIP entries with nested paths, local CBZ
over 160 MiB (sparse ZIP fixture), file selection, GitHub grouping,
large book unit tests, bookmarking, offline storage and shell Home.
Main deployment workflow 43962723355 succeeded; main Comic
Library run 43962727112 and Retro Vault run 43962727121 succeeded.
Broad web suite 43962727126 was still in progress at handoff time,
so do not report comprehensive project-wide success or actual
physical Android tablet verification.

Verified complete offline ZIP (all 439 entries matched individual
manifest SHA-256/length): `/Arcade/Arcade-2.13.5-Large-Books.zip`
in ChatGPT File Library. 16,044,732 bytes;
SHA-256 `dca6e2641e40c4c4f01373aef24af52213bbed550fbeeb18529415ba3d6a5e85`.
Manifest: `2.13.5+20261116.1`, 439 runtime files,
24,844,361 bytes. Library upload and listing verified.

Do not break Tank Tactics 2.13.4 full-stage terrain/knockback,
its save and multiplayer authority, Monster Forge v2 artwork and
saved creatures, previous Comic Library bookmarks and IndexedDB,
the Android unfiltered file picker, Home navigation, or atomic
offline-manifest hashes. On future edits run
`node --test tools/test-comic-library-core.mjs tools/test-comic-library-large-core.mjs`,
`node tools/test-comic-library-browser.mjs`,
`node tools/test-comic-library-large-browser.mjs`, and
`node tools/test-shell-navigation.mjs`. Next action: test an actual
multi-hundred-MiB local CBZ and a multipart GitHub CBZ on the user's
Android device. Investigate device-specific memory/quotas only with
a reproducible failed file; do not reimpose a whole-book cap.

---

# Tank Tactics 2.13.4: full battlefield and floating hit numbers (2026-11-16)


**Release verified:** runtime merge `98bc4dd3bb5ddff81743a61e41e66595141d0664`;
Pages 43960652900 and Worker 43960653609 succeeded.
Portable release [Arcade v2.13.4](https://github.com/to-shreds/arcade/releases/tag/arcade-v2.13.4)
was built by successful workflow 43960958476 and independently verified
against provenance SHA-256 `b35b5b98a8f67d49fa9e28b847b79f54a8593530290c50967e64f907c424a0f2`.
ZIP: 16,002,353 bytes; manifest `2.13.4+20261116.1`, 437 validated
runtime files, 24,730,449 runtime bytes. The identical archive was
uploaded to and verified accessible in ChatGPT File Library at
`/Arcade/arcade-2.13.4-web.zip`.
The combined project-stress Tanks/Upwords browser job and model/package
checks passed. Broad unrelated browser groups remained in progress
when this release record was written; do not claim the full suite green
without a final result. Low-cost physical tablets remain untested.


Merged source `98bc4dd3bb5ddff81743a61e41e66595141d0664`, PR #10. The 2.13.4 Tank update is in main;
publication and packaged archive are verified separately.

Authoritative changes: movement is clamped to the closest legal boundary
and charged only on actual displacement; per-hit positive damage records
are added to effect traces, including blast, beam and mines; cosmetic
damage numbers float toward the top of the complete screen; and scores,
controls and status are translucent overlays over a full-screen stage.
The camera accounts for all terrain samples and retains proportional
geometry. The permanent weapon loadout was removed from the battlefield,
but the in-match weapon chooser remains available.

Preserve: all 132 weapons and original IDs, shot/scoring rules, knockback,
four deliberate moves, old saves, multiplayer Worker, Arcade Home helper,
Comic Library CBZ picker fix, Monster Forge 2, Retro Vault and other games.
The `damageHits` array is optional for legacy saved traces and must
remain bounded and validated. Overlay numbers are cosmetic; do not
change authoritative scores for visual reasons. The camera must show
both horizontal terrain ends on narrow phones.

Verification: [Tank browser preflight run 43959852413](https://github.com/to-shreds/arcade/actions/runs/43959852413)
passed the dedicated Tanks/Upwords group and model/package checks on
the combined latest source. [Full report](docs/arcade-stress-test-2.13.4.md).
Production GitHub Pages and multiplayer Worker deploy on merge; confirm
their successful run states. Physical low-end Android tablet confirmation
is still outstanding.

Next steps: verify actual low-cost Android tablet performance and
control ergonomics, and inspect any unrelated broad CI failures.
Do not overwrite concurrent Comic Library or Monster Forge edits.

---

# Comic Library 2.13.3: Android CBZ picker repair (2026-11-16)

Canonical: `to-shreds/arcade` main; merged change PR #13,
`0891a74f2c7802b401cb394c8c312032e04f72e1`.
When a local CBZ was selected in Android's file manager, the file was
grayed out before browser JavaScript could receive it, while PDFs
remained selectable. Cause: the HTML file input's `accept` types
included an uncommon CBZ MIME type and PDF types, which Android's
document provider can resolve as a PDF-only filter. The targeted fix
removed only `accept` from Comic Library's local picker. File names
are still checked by the existing `supportedFile` validator for
case-insensitive `.cbz` or `.pdf` after selection, with a clear error
for unsupported files. No Android native code change or APK rebuild is
required for the hosted Arcade. All existing ZIP/PDF reader logic,
bookmarks, offline IndexedDB, Home, Monster Forge 2.0, and other
activities are unchanged.

Verification: branch Comic Library workflow 43818246022 succeeded,
including actual Chromium file chooser invocation and unsupported
`.txt` rejection, real CBZ and PDF page rendering at 320x568,
390x844, 844x390 and desktop sizes, bookmark and offline restore,
unit checks and Arcade shell navigation. Complete portable release
`2.13.3+20261116.1`, with 437 runtime files and 24,718,233 runtime
bytes, was verified for all entries against its manifest.
ZIP SHA-256:
`e657cc9976df7a1c666187461ae4896d50e881d78dbe31a61f431b2dc4d0fb5b`.
Exact ZIP in verified ChatGPT File Library path
`/Arcade/Arcade-2.13.3-CBZ-Picker.zip` (15,994,763 bytes).
Source GitHub folder `to-shreds/Misc/cbz` remains public.
Normal GitHub browser uploads are limited to 25 MiB per file; Git
pushes support up to 100 MiB per file. GitHub Contents API cannot serve
files larger than 100 MiB. This reader does not yet handle Git LFS
pointer assets. For large comics consider a separate asset host, rather
than silently assuming LFS works with the current reader.

Not yet hardware-verified: the Android system file-picker behavior
with the user's specific tablet/phone. Test opening a local CBZ and
then a PDF directly in the hosted Arcade after refreshing offline
content. If the CBZ is still grayed out, investigate the system picker
and Android WebView's `FileChooserParams.createIntent` output using the
real device; do not change CBZ decompression logic without a repro.

---

# Monster Forge 2.0, Arcade 2.13.2 (2026-11-16)

Source: monster-forge/ in this repository. This release adds 50
illustrated anatomical pieces and six fully editable starter creatures.
Existing saved v1 parts retain their original artwork through the
per-piece artVersion field. New pieces have recognizable teeth, claws,
feathers, wing membranes, suckers, joints, tails and robotic details.
The blank drawing canvas remains available. Larger cropped previews
and a separate selected-part panel make size, color, rotation, copy,
flip, mirror-copy and layering accessible without browsing past parts.

Also repaired: incremental live stroke rendering, geometry-based
picking, collection fallback preservation beyond fifty saves, safety
when saving before switching creatures, and 1800x1200 PNG export.
Preserve old storage keys, creature IDs, artVersion=1 rendering,
all existing games, Comic Library and multiplayer behavior.

Verification: tools/test-monster-forge-browser.mjs passed actual
Chromium checks at 320x568, 390x844, 832x384 and 1280x800; all 50
insertions; six starters; mouse/touch drawing; part transforms;
old-save artwork; IndexedDB collection and autosave reload; fallback
save failure protection; PNG dimensions; effects and shell Home.
Shell navigation and Comic Library core/browser regressions passed.
The offline manifest and complete ZIP are generated and validated.
No all-project green or physical Android tablet testing is claimed.
Next: play it on the children's tablets and report any device issue.
ProjectStatus records publication and final artifact fingerprints.

---

# Comic Library 2.13.1: CBZ/PDF reader (2026-11-16)

Canonical source: `to-shreds/arcade` main, `comic-reader/`.
Live: https://to-shreds.github.io/arcade/comic-reader/
Merge PRs #9 and #11; corrected reader runtime merge
`2cb90a836629b43e10fce1ab7cee66f2ad470a50`.
`to-shreds/Misc/cbz` now exists (public, with README); uploading
`.cbz` or `.pdf` on its main branch automatically populates the bookshelf.
Local files use the existing Android WebView/browser file chooser.
The Activity is `Comic Library`, with a house icon and shell-preserving
`ArcadeSave.goHome()`, and does not use the multiplayer Worker.

Reader features: GitHub browsing/refresh/search, local CBZ/PDF selection,
naturally sorted nested CBZ image pages, lazy PDF.js rendering, swipe/tap
page turns, keyboard navigation, pinch zoom/drag, fit page/width,
continuous vertical or landscape two-page mode, direction setting,
page slider, bookmarks and per-book last-page resume. GitHub comics are
downloaded only when opened, and optional offline copies are stored in
local IndexedDB. Local files are not uploaded. The PDF.js 3.2.146 and
JSZip 3.10.2 scripts and PDF.js worker are bundled with the offline
Arcade runtime. Explicit ZIP conversion is not part of this feature.
The GitHub Contents API is unauthenticated, so rate limits and public
file size limits apply; no GitHub personal token is needed.

Verification: 3 core tests and focused real-Chromium browser tests,
including real PDF.js rendering, local CBZ/PDF, nested page numbering,
bookmarks, last-page progress, IndexedDB offline saving, GitHub-library
mock, 320x568, 390x844, 844x390 and desktop layouts. The first CI
run identified a fast navigation race, repaired before PR #9. Broader
`test-shell-navigation` later identified a direct Home fallback,
repaired in PR #11. The corrected focused workflow run
43811283473 passed, including shell-navigation regression test,
offline manifest, packaging. No hardware Android tablet or browser
long-duration storage-quota test performed. Broad Arcade Web
regression tests have previously had unrelated failures; check their
current results before claiming a fully green project.

Offline manifest: `2.13.1+20261116.1`, 436 hashed runtime files,
24,676,360 bytes. Final repaired complete ZIP, internally verified
against all manifest sizes and hashes:
`/Arcade/Arcade-2.13.1-Comic-Library.zip` in ChatGPT File Library,
15,976,562 bytes, SHA-256:
`e1d487946e6ce6a2e638c9ed087b652ad25c46289832800d9c25c0d153149ba6`.
Its Library copy was overwritten and verified present. The unpacked
source and README are under `/Arcade/Comic Library/`.

Do not break: existing Arcade catalog, saved activities, Worker,
local-only content isolation, shell navigation, service-worker
offline manifest/atomic update, or previous games. On future edits,
run `node --test tools/test-comic-library-core.mjs`,
`node tools/test-comic-library-browser.mjs`,
`node tools/test-shell-navigation.mjs`, and manifest/archive
verification. Next action: verify reading a representative large
GitHub CBZ and PDF on a real inexpensive Android tablet; adjust only
if a reproducible device-specific issue appears.

---

# Monster Forge v1, Arcade 2.13.0 (2026-11-16)

Source: `to-shreds/arcade` main, `monster-forge/` directory.
The new creative activity is drawing-first and independent of Silly Face Lab.
It has freehand drawing, 33 draggable/rotatable/resizable parts, fill and
symmetry tools, seven backdrops, 36 prompts, randomized Monster DNA,
local IndexedDB collection, Arcade draft autosaves, metadata, evolutionary
copies, PNG export and an animated test chamber. The Home house icon
calls `ArcadeSave.goHome()` and works in the Arcade shell.
Catalog, versioned offline manifest and service-worker version are updated.
No modification was made to other games, worker authority, saves or controls.

Focused browser checks: mouse/touch drawing, symmetry, undo/redo, parts,
gallery save/reopen, evolution, PNG export, effects, and responsive
320x568, 390x844, 832x384 and 1280x800 views; no JS errors.
Static JS syntax and package integrity verified. Real physical Android
tablets, database persistence across an actual WebView restart, and broad
unrelated regression CI were not directly tested in this environment.
Future work: physical-device feedback, more parts, and optional richer
part rigging if useful. Preserve Monster Forge's namespaced collection and
avoid deleting existing user creations. Source package is in the ChatGPT
File Library under `/Arcade/Monster-Forge-v1.zip`.

---

# Tank Tactics 2.12.1: knockback and precise controls (2026-11-15/16)

Canonical repository: `to-shreds/arcade`, main runtime merge
`0368c43a38a03ee7626234332a1ba34dac087892` from PR #8. Live game:
https://to-shreds.github.io/arcade/tanks/.
The GitHub Pages run 43800413593 and multiplayer Worker run 43800414181
both completed successfully. The verified offline manifest version is
`2.12.1+20261115.1`, with 420 runtime files and 23,099,181 bytes.

Implemented: every new CPU, hotseat, Internet and Nearby Tank battle draws
10 distinct randomized weapons per player from the full 132-weapon roster.
The old Classic and Extra Silly selectors and local saved mix preference are
ignored/removed; no pool selection appears in setup or Settings. The normal
selection among the player's ten remaining weapons is preserved.

The authoritative Tank engine now moves tank x-position when sufficiently
strong hits land, including during armed mine explosions on a voluntary move.
Weapon-family impulse changes the force, small hits have no displacement,
and each shove is capped at 75 world units. Tanks cannot leave the playfield
or cross one another, and always settle onto current terrain. Knockback
does not use any of the four optional player moves. Each changed position
and its visual hop height is recorded in the bounded effect trace. Canvas
replays the position, hop and tilt; scored damage is unchanged. Old saves
without knockback fields still validate and load unchanged.

Both sides of angle, power and movement sliders have one-unit step buttons,
respectively 1 degree, 1 percent and 1 tank length. Existing sliders,
number boxes, movement left/right actions and keyboard behavior remain.
End stops and disabled-turn controls are enforced. In-match weapon picker,
Test Range, local saves, room credentials, 132 original icons, shared menus,
Retro Vault and other Arcade features remain.

Verification: the focused project-stress Tanks/Upwords browser group in
run 43799933209 succeeded; it covers real Internet and Nearby rooms,
CPU and local matches, 132 icon raster checks, terrain replay, 20-shot
games, local save/reload, full viewport geometry, arrow controls and mines.
The new tanks-impact browser report explicitly passed knockback replay,
steppers, saved displaced position, move-triggered mines and four layouts,
with zero JS errors. Tank engine/model tests passed, as did model/package,
Nearby, Bug Squish and stories/TV subgroups. Retro Vault and production
Pages/Worker deployments passed. Broader browser suites have separate
statuses; do not claim them green until confirmed. See
`docs/arcade-stress-test-2.12.1.md`.

Do not break: original weapon IDs, saves and old match inventory, damage
points, height-map terrain, deterministic physics, authoritative room
control, bounded checkpoint size and offline content hash verification.
Both client and Worker must ship `tanks/engine.js` together. Affected
module files: `tanks/engine.js`, `graphics.js`, `game.js`,
`index.html`, and the updated test files. The precision arrows are
`angleMinus/Plus`, `powerMinus/Plus`, and `moveMinus/Plus`;
the JS binds the last two using the `move` prefix, not `moveDistance`.

Next action: confirm the portable web ZIP and provenance hash, upload the ZIP
to the ChatGPT Library, and confirm behavior on the children's actual tablet
when available. The CI browser coverage does not prove physical-tablet
performance. If there is a future reported regression, reproduce it
against the exact current game state and viewport before changing physics.

# Tank Tactics 2.12.0: playable, playful 132-weapon arsenal (2026-11-15/16)

Canonical source: `to-shreds/arcade` main, runtime merge
`e89c35d4ad8d185148c1b19a3c3a4b09e4cef2a5` from PR #7.
Live game: https://to-shreds.github.io/arcade/tanks/.
GitHub Pages deployment 43793967953 and Arcade Worker deployment 43793968401
both passed. Offline snapshot `2.12.0+20261115.1` has 420 files,
23,090,029 runtime bytes, and a SHA-256 manifest verified in CI.

Implemented: the original 84 stable weapon IDs plus 48 new themed weapons
from `tanks/fun-weapons.js`; all 132 are the default for new games and
Internet/Nearby rooms. Exactly 26 classics have more playful display names
and visuals without altered original scoring, damage or excavation physics.
New weapons carry explicit terrain profiles, individual SVG pictograms,
Canvas projectile/impact signatures and light synthesized themed audio.
Additional signatures distinguish all older families and their variants.
Local setup has Original 84 and Extra Silly (seven new plus three classics);
these options never alter existing saves or authoritative room rules.
`tanks/range.html` is an isolated, unlimited-ammunition Test Range.
The existing Arcade Home house icons and Retro Vault stay intact.

Verification: the latest 132-weapon engine and 84-icon compatibility tests
passed, along with the dedicated Tanks browser/terrain/polish suite in
project-stress run 43792746365. That run covers real Internet/Nearby peers,
hotseat/CPU play, exact saves and reloads, six layouts and offline packaging.
Direct module sweeps included 264 deterministic shots and 528 drawing samples.
The full project-stress run 43792746365 passed every group, including
model/transport, Tank/Upwords, menus/tools, catalog/offline, stories/TV,
shared multiplayer, and Heist. Retro Vault and Guess Who also passed.
The separate consolidated Test Arcade Web run 43792746309 passed its
Tank/Worker/packaging steps but failed on both attempts at a Train PWA
`navigator.onLine` assertion after Chromium offline emulation.
Do not describe that entire web workflow as green. See the
[verification report](docs/arcade-stress-test-2.12.0.md).

Do not break: never change the 84 original weapon IDs, save schema,
turn/scoring rules, deterministic terrain timing, mine ownership or room
authority. Client/Worker must ship `tanks/fun-weapons.js` together;
explicit Miniflare test module lists must include it. Preserve the
hash-verified offline manifest, reduced-motion behavior, distinct
return-to-Arcade house icons, and existing 50 activity entries.
The new visual effects are cosmetic: only `engine.js` and
`terrain-rules.js` determine terrain and points.

The portable 2.12.0 ZIP was published and independently verified:
https://github.com/to-shreds/arcade/releases/download/arcade-v2.12.0/arcade-2.12.0-web.zip
(15,528,643 bytes, SHA-256 7c0e09cadb074acacf76439ba4d8c21adae6430348a71c8409d9b42a92f59057).
Its Library copy was uploaded and verified at
`/Arcade/arcade-2.12.0-web.zip`. Release packaging workflow
43794329130 passed; the ZIP checks all 420 runtime-file hashes.
ProjectStatus records final readiness and links. Future device-specific work
should verify performance on a physical low-end Android tablet; the browser
emulator cannot substitute for that device check.

# Arcade house icons for return-home controls (2026-11-15)

The current family Arcade includes 50 enabled activities, including Retro Vault.
Arcade exits now display a recognizable 🏠, without removing their text or
changing the existing click, save, or navigation handlers. Most activities
load `arcade-save.js`, which decorates initial and dynamically inserted
return-home buttons. This also covers the old `← MENU` / `Back to Menu`
controls whose `goToMenu()` action actually leaves for the Arcade. Controls
that open an activity's own menu instead are explicitly excluded after
`data-shared-menu-toggle` is assigned, preserving their ☰ identity.
Arcade Chat's two exits were updated in its standalone HTML; Guess Who already
had recognizable house symbols. Existing 🏠 icons are not duplicated.

Current offline snapshot: `2.11.0+20261115.2`, 417 files, 23,054,706
runtime bytes; updated `offline-manifest.json` SHA-256 and byte counts for
`arcade-save.js`, `chat-room/index.html`, and `sw.js` (worker
`2026-11-15-home-icons-v2`). Original game engines and checkpoint formats
remain unchanged. Browser regression assertions are in
`tools/test-menu-home-browser.mjs`. A real Chromium fixture passed 10
navigation icon and non-home-button cases in each of four layouts
(390x844, 844x390, 320x568, 1440x900), including dynamic menu insertion,
icon replacement and menu-toggle reclassification; existing button click
events were also checked. The full `arcade-save.js` passes JavaScript syntax
validation. Source and manifest checks matched the exact post-change asset
hashes. GitHub Pages published the runtime snapshot, and Retro Vault CI
passed on the runtime snapshot. Full web CI remains a separate check; the
preexisting web test suite had unrelated failures, and the new house-icon
assertions must be assessed with that distinction.

Do not break: home symbols must identify navigation to the main Arcade,
not an internal settings/play menu. Do not intercept or alter the existing
navigation routes. If a game gains a new navigation pattern, add coverage to
the shared recognizer or the game's own visible button, then test on a narrow
phone and in landscape. Next: check the newest `Test Arcade Web` run and
refresh the installed/offline Arcade on Scarlett's device to confirm the
icon is visible in the actual WebView.

# Retro Vault 2.11.0: classic game expansion

Implemented 26 original classic-inspired games in one self-contained `retro-vault/index.html`, with separate launcher tile `Retro Vault` and matching `retro-vault/icon.svg`. The existing 49 activities, shared/competitive games and Nearby transport are unchanged. Modes: 14 action (Snake, Breakout, Pong, Invaders, Asteroids, Flappy, Frog Crossing, Light Cycles, Meteor Dodge, Highway Dash, Ski Slalom, Star Catcher, Missile Defense, Jetpack) and 12 puzzles (Block Drop, 2048-style Merge, Sokoban, Lights Out, Four in a Row, Reversi, Peg Jump, Sliding Puzzle, Flood Fill, Match 3, Sudoku, Pipe Circuit). These are original JS implementations, not original DOS/Windows game binaries or ROMs.

Input: touch buttons, canvas taps, board swipes, keyboard, browser Gamepad API (D-pad/sticks, mapped A/B, mapped Start pause/resume), vault selection by gamepad and per-game localStorage checkpoints. A settings dialog permits action/menu button remapping. When available, ArcadeSave.goHome preserves shell navigation; direct downloads fall back to the hosted Arcade home. Separate group in catalog, no `shared-activity.js`, no online rooms, and no change to existing 49 activities' multiplayer semantics. The new HTML is self-contained; icon and ArcadeSave external script are optional when opened as a standalone download.

Local Chromium testing used content injection where this environment blocks navigation. All 26 engines passed inputs, 40 ticks and drawing in desktop, portrait, narrow portrait and landscape. Browser tests passed saving/reopening all modes, Sudoku/Flood extra selectors, keyboard, touchscreen 2048 swipe, simulated Gamepad API selection/action/start/disconnect, search/filter and screen geometry. There is no physical Bluetooth controller validation yet. `tools/test-retro-vault.mjs` and an independent GitHub Actions workflow give hosted-origin checks; consult workflow results before calling publication fully verified. Preserve canonical offline manifest with SHA-256 hashes, PWA atomic update behavior and the 2.10.2 Time Master clock fix. Do not treat unrelated existing TV/Face Lab stress failures as resolved.

Next: verify retro GitHub CI and broad regression against this branch; publish only after required tests, update ProjectStatus last.

# Time Master clock 2.10.2: mobile geometry repair

Published at https://to-shreds.github.io/arcade/ (runtime merge
3fec6d366dfd4deb95fd06ed50c8cd9e0e94fe20). Full verified web ZIP:
https://github.com/to-shreds/arcade/releases/download/arcade-v2.10.2/arcade-2.10.2-web.zip.
Snapshot 2.10.2+20261108.1, 415 runtime files, 22,971,520 bytes.

Root cause: the previous clock rendering mixed a device-pixel-scaled canvas
bitmap with CSS-pixel drawing geometry. If the drawing context reset (including
in Android WebView), the implicit scaling disappeared and left a tiny dial
drawn in the upper-left of the visible canvas. A separate guessed inline
canvas size also competed with CSS !important phone rules. Fix: CSS now
exclusively owns the displayed canvas size, resize() follows its actual client
dimensions and devicePixelRatio, and drawClock() starts with identity transform
and computes all geometry from actual backing-store dimensions. Phone clock
can be up to 298 px without displacing the keypad; landscape is bounded.
Preserve correct scaled fonts, ticks, pivot, pointer dragging, all three
modes, saved/restored game state, shared room authority, and CSS-owned
canvas sizing. Do not reintroduce ctx.setTransform(DPR) with CSS-space
drawing or independently change inline width/height.

Verified 90 real-browser clock scenarios (six viewports, DPR 1/2/3,
three modes, pointer/context reset, rotation and hidden restore), all PASS
in the 2.10.2 release job 42514388444. Save contract, native keyboard,
Android wrapper source, offline manifest and ZIP packaging checks PASS.
Main Pages deployment run 42514434917 succeeded. PR Test Arcade Web run
42513863079 passed its combined clock, menus and young-kid Trivia step;
its overall result was failure at an unrelated TV seek-preservation assertion,
with no TV runtime changed in this release. Do not call the whole CI green.
Physical Android handset rendering has not been independently observed.
See docs/arcade-stress-test-2.10.2.md and ProjectStatus for exact release
status. Next action for a reported device problem: refresh the live page and
update the hash-verified offline copy, then reproduce on the phone before
changing the drawing geometry again.

# Trolley card update 2.10.1

Track cards now are native choice buttons. Non-route options remain separate.
Local all36 scenarios/73 branches, keyboard/touch, four layouts, observer gate,
seven Train groups and offline hash audit pass. Focused CI and publication
readiness are recorded in ProjectStatus. Existing2.10.0 constraints below apply.

# Arcade continuation handoff

## Current implementation: 2.10.0, verified

Runtime source f55e55ce031b2da65d8a91ed1d3682b71cc6394a. Read-only shared-test
repair 8d96a80793ad6b45150dd5b5b0ac0a1d1c748eef changes no game assets.
ProjectStatus controls final main/publication, package and readiness. Canonical
repository remains to-shreds/arcade. Approved scope: docs/arcade-2.10.0-design.md.
Snapshot 2.10.0+20261107.1: 415 runtime files, 22,969,994 bytes, 49 enabled entries.

Completed: Train Trouble's 28 witnessed dispatcher jobs, generated fresh tracks,
cargo/coupling/repair, brake/signal/route controls, paint unlocks; separate 36-case
Trolley Trouble with seeded disclosed outcomes; three original crash movies in
MP4 and WebM; Robot Workshop's 30 lessons, three endless tiers, free building,
all-input truth checking, alternate solutions, touch/keyboard and saved undo.
Both register native menus, transactional full-state saves and shared adapters.

Verification: preflight42432891781 engines, menus and catalog/offline pass,
including229 Worker,112 transport,25 new models,147 menus,164 Home,18 short-menu/
startup checks,98 all-activity stress cases, PWA and real RTC with both new
adapters. Strict Chrome new-game group passes focused6+7 and20 consolidated
cases, including actual MP4/WebM and offline video. Its only failure was a
spectator-frozen test timer. Focused repair42433406509 passes both actual Worker
flows with Node polling, same predicates/deadlines and a gate proving unchanged
runtime. Do not call the original whole preflight green. Full detail and device
limits: docs/arcade-stress-test-2.10.0.md. No user input is required.

Do not break: trolley choices disclose facts before the decision and show direct
consequences, with no why quizzes or moral scores. Serious outcomes stay off-screen
and separate from safe-occupant crash movies. Check every input combination and
accept equivalent logic. Preserve seeds, full state, undo, private backups,
controller gates and logical clip position on restore/handoff. Use native redraw,
not generic canvas image overlays. Cached movie ranges preserve verified full
responses. Keep the 2.9.0 and earlier constraints below. Generated replay does
not promise infinitely many unique beginner truth functions.

Next action: use ProjectStatus for final publication/package facts. Reproduce any
new issue with its exact activity, mode, viewport, save and room state first.


## Current implementation: 2.9.0, verified

Canonical repository: to-shreds/arcade. Final runtime is the complete review
source `9fe4b6d6185e71687669e94d7ff06280876079ea` plus the Minesweeper startup
repair `409aa89df655b5e2580285861205eca9b7296b46`. Later release documentation
changes do not alter runtime. ProjectStatus controls exact publication, final
main/source commit, live-file checks and downloadable artifact metadata.
Snapshot `2.9.0+20261107.1`: 388 runtime files, 20,195,799 bytes.

Completed changes:
- Bug Squish gains Be the bugs / Picnic Heist for one or two bugs, with crumb
  carrying, hiding, dash, shields, warning swats, shared hearts and harder rounds.
- Chess Moves shows the actual selected board beside/before its controls/list.
  Illegal historical input preserves future moves; branching occurs only when
  a legal move is played, including completed promotion selection.
- Solitaire and Regex Lab now supply the no-argument save callbacks that the
  shared save layer invokes. Failed/incompatible loads retain saved bytes and
  block replacement until retry or an explicit fresh start.
- Nearby rejects damaged shared-room checkpoints before replacing a session.
  Thirteen legacy settings loaders and Chess tolerate unavailable storage.
- Make 10, Jigsaw, Memory and Minesweeper setup controls scroll with native input.
  Minesweeper also guards rendering before its board initializes on window load.
- Forty-eight wording changes across 21 pages replace slogans and technical copy.
  New game ideas were suggestions only and were not implemented.

Verification:
- Final repair CI 42427761898 passed at exact source 409aa89d:225 Worker/model/
  client tests,112 transport tests,18 native menu/startup cases,94 all-activity
  rotation/save/denied-storage cases and full PWA/offline play. Its source gate
  proved the only runtime change after the broad review was the Minesweeper guard.
- Broad preflight 42426873524 passed models, Tanks/Upwords, stories/TV, catalog/
  offline, Heist and shared/competitive groups. Menus/tools failed solely on the
  now-fixed Minesweeper startup race; all its other commands passed. Preserve
  that history rather than calling the original whole run green.
- Actual Nearby pairing/shared play passed job 128566930440; real offline Tanks
  and Upwords peers passed job 128566929672. Guess Who 42426873662 also passed.
- Coverage includes196 visual records,47 enabled entries,42 retained online
  entries plus separate Tanks/Upwords,139 menus,156 Home cases,50 clocks,
 36 kid question mappings, all Typing/Face/TV tools,225/112 final checks,
  six Heist models/seven browser cases and seven Chess layouts. Local PWA and
  desktop/mobile adapter flows passed. See the release report for precise counts.

Do not break:
- Heist lives in bug-squish/heist.js and uses the existing pause/save/shared loop.
  Gate classic input by mode; v2 mode-less saves remain classic. Preserve v3 mode,
  pause, cargo, shields, progression/timers/effects and private room-exit restore.
- Chess history must restore the same board parent/inert state on Done/Escape,
  cancel pending CPU/drag work, retain keyboard/zero-move focus and square boards,
  and preserve online live-only authority. Small-board pieces must fit cells.
- Preserve rejected saves until explicit user choice. Nearby checkpoint import
  remains transactional. Keep transport pinning, local backups, private drafts,
  controller validation, bounded frames/checkpoints and no public Nearby fallback.
- Keep the atomic hash-verified offline snapshot, retained APKs, TV credential
  isolation and earlier feature-specific constraints documented below/in READMEs.

Test qualifications:
- Historical Tanks native Load Saved timed out under concurrent local rendering;
  strict isolated and CI repeats passed 14 families,seven native reloads and six
  layouts without forced clicks or altered GPU settings. Its cause is unproved.
- Orb Slicer’s old ten-second test expired before its deliberate tick 200 spawn.
  The bounded progress-qualified wait retains actual slicing/scoring, observer
  pixels, reconnects and terminal-state preservation; fresh CI passes.
- Local actual RTC is unavailable in this sandbox. Real RTC passes above are from
  GitHub runners. Physical Android/iOS, device voice/notification/OS clipboard
  behavior and personal TorBox-account playback were not tested.

Next action: use ProjectStatus for final release/publication readiness. For a new
issue, reproduce the precise activity, mode, viewport, save and room state first.

## Current state: 2.8.7 TV update

TV defaults to a persisted 480p preference and exposes quality controls in
details and the player. Safe compatible sources take precedence over nominal
quality. Actual source or measured resolution is shown; no transcoding is
implied. Quality changes reuse the video/fullscreen surface and preserve position.

Startup reports lookup, cache, candidate, file, playback-link, loading and
buffering stages. Bounded account-specific metadata/source caches and a
cancellable 300ms selected-episode prefetch remove repeat checks. Prefetch never
prepares or adds torrents, and playback links stay fresh. Preserve cancellation
and token/revision/epoch guards. Successful explicit login clears rejected-copy
memory so one account's failures cannot affect another.

Backend 1.2.11 (main 0713abb6, deployment mirror 611cf0a5) repairs the screenshot's
false identity rejection when a detail hash is omitted, using independent
hash-and-ID proof. Actual conflicts remain blocked. Exact-hash stale-ID repair
is read-only and verifies the replacement independently. TV refreshes ready
sources after failed explicit preparation and only tries cached alternatives.
Permanent mismatch/unsupported exclusions stay separate from transient
per-attempt failures, so explicit Retry works after an outage.

The workspace disconnected before final packaging. Sources were recovered
deterministically from the recorded successful patches against 48e52e48.
This is not claimed as an independent byte comparison with the unavailable
filesystem. GitHub preflight 42422326599 passed on the recovered sources:
33 TV logic checks, 12 focused browser scenarios, eight existing TV integration
scenarios, 112 transport/shell tests, 47-activity native keyboard/Home audits,
offline validation and ZIP CRC/runtime hashes. The seek fixture supports actual
206 byte ranges and retains the strict position assertion.

Verified runtime release commit: 681e3db55187e2e98619cef59ec357e397a8d664.
Pages run 42422477990 succeeded. The runner independently verified the live
snapshot 2.8.7+20261107.1 and SHA-256/size of the four TV assets and service
worker. It also fetched the deployed backend /healthz and verified 1.2.11.
The snapshot has 387 runtime files and 20,164,370 bytes. The 413-entry ZIP is
available in GitHub release arcade-v2.8.7 with provenance, source commit and
checksum. ProjectStatus records exact artifact metadata and readiness.

The user's personal TorBox response/key and physical Android playback were
not available. These tests cover intercepted service responses and synthetic
media, not personal-account availability. A preferred 480p copy is not guaranteed
for every title; actual fallback quality is shown.

All prior 2.8.6 menu, clock, Young Kid Trivia, Typing and Face Lab fixes remain.
The supplementary 2.8.6 broad run 42418533256 failed an unchanged Tank Tactics
terrain test waiting to click Load Saved; its Nearby job succeeded. Do not call
that historical full run green or confuse it with the successful TV preflight.
A supplementary broad run for 2.8.7 is tracked in ProjectStatus separately.

## Current state: 2.8.6

The November 7 follow-up adds Typing font/size choices, Select All and Copy,
and replaces the Face Lab size slider with a size button. All 2.8.5 menu,
clock and picture/voice Trivia changes below remain in this release.

Typing retains its custom keyboard, text/cursor save schema (version 2), native
composition exclusions and grapheme-aware editing. The local toolbar offers
Simple, Rounded, Storybook and Typewriter faces, Auto or 24/32/40/56/72 pixel
sizes, Select All and Copy selected text (or all text when none is selected).
Native selection, Ctrl+A/C, Shift selection and selection replacement preserve
text and cursor expectations. Clipboard failure is reported honestly; the
fallback preserves original text, selection and focus. Appearance preferences
and selection are local UI, excluded from room checkpoints. In-room preferences
stay in memory and persist through the existing restore context on leave,
without weakening shared save guards. Observers can use the local toolbar;
native partial pointer selection remains subject to existing observer guards.

Face Lab's size button cycles 50%-250% in 25-point steps and wraps. Exact
older saved sizes and continuous pinch values remain unchanged until tapped.
Every tap has one undo entry. Stickers, pinch, shared controller permissions,
canvas observer rendering, handoff and local restoration remain intact.

A direct-page Home path was found to navigate twice: the multiplayer bridge
fallback navigated and returned false, then ArcadeSave navigated again. The
bridge-only probe used by ArcadeSave preserves existing default bridge behavior
and native/parent fallbacks while performing one actual navigation. Keep the
strict final URL and visible Arcade checks in the browser audit.

`npm run test:activity-tools` covers the two follow-up controls.
`npm run test:arcade-fixes` retains menu, clock and kid Trivia checks. The new
release uses snapshot 2.8.6+20261107.1 and an updated visible release date.
See docs/arcade-stress-test-2.8.6.md and ProjectStatus for final evidence,
publication and the exact current source/download identities.

## Prior release 2.8.5 benchmark

The November 7 request adds missing Arcade exits, fixes the clock face geometry,
and adds Young Kid Mode to Trivia. Dots had an old global `.back-btn` rule hiding
its header Menu. Its explicit visible header now opens Resume, New Game, Save,
Load and Back to Arcade; CPU work pauses locally while this menu is open, and
online room state continues normally. The menu is not part of saved game state.

`multiplayer/shared-activity.js` adds missing Back to Arcade controls to native
setup/pause menus, marks them as local UI and uses ArcadeSave.goHome. Existing
shared observer navigation, checkpoint exclusions, transport and authority
remain. Chess and Chat gained setup/lobby exits; Checkers and Tic Tac Toe exits
use the clear Back to Arcade label. Preserve direct Home controls elsewhere.

`time/index.html` sets the canvas bitmap from actual client dimensions after CSS
sizing, using device pixel ratio. The face cannot flex-shrink into an oval.
A zero-size guard and ResizeObserver handle hidden shell restores and reveal.
Do not return to a separate guessed bitmap size that disagrees with mobile CSS.

Trivia's `kids` mode uses 36 local picture questions, ArcadeSpeech for the
Android/browser voice, local replay and child-paced next controls. The existing
save/shared schema and answer identities remain; manual saves now retain the
full question display order, score, highlights and answered state. Kid questions
never auto-advance. Normal categories keep their existing automatic advance.
Speech cancels on menus, keyboard menu activation, mute and navigation. The
Listen control is local UI while Next remains controller-only. Device voice
availability is reported honestly; browser/native bridge fixtures are not a
physical-device audio test.

`npm run test:arcade-fixes` covers all menu exits, Dots, clock rendering and kid
Trivia. See docs/arcade-stress-test-2.8.5.md for the actual checks. The current
release is 2.8.5 and the offline snapshot is 2.8.5+20261107.1. ProjectStatus
records the exact published source, deployment result and download identity.

## Prior release 2.8.4 baseline

The canonical project is `to-shreds/arcade`, default branch `main`. Production
web content is served at <https://to-shreds.github.io/arcade/>. The repository
controls implementation and release substance; the applicable entry in
`to-shreds/ProjectStatus` controls readiness and next steps.

The 2.8.4 menu update was explicitly approved for committing, merging and
publication. PR #3 is merged as `2d4830f02fc7b1ce53ace7ca5e7c74f7837a15f4`.
No user-approval step remains for this request. The verified download is already
saved; do not rebuild it merely for publication. Its 387 runtime files remain
unchanged by continuation documentation. Final deployment, current CI and
artifact identities are recorded in ProjectStatus.

Release 2.8.4 removes the floating multiplayer globe from all 34 shared
activities. `multiplayer/shared-activity.js` explicitly maps native menus and
adds an Internet / Multiplayer entry. Where no accessible in-game menu existed,
the original Home control opens local navigation with Resume, multiplayer and
Arcade Home. Music Maker also has a menu on its portrait rotation screen.
Native competitive game controls and Adventure/TV are unchanged.

Menu UI and launcher state must stay out of shared checkpoints. Observers open
local navigation instead of mutating the controller's native menu; only the
current controller can pass controls or change gameplay. Window capture handles
menu activation before legacy Home routing. Keep keyboard isolation, focus
restoration/trapping, invitation auto-open, room/session keys and original save
guards intact. The obsolete globe positioning timer, mutation observer, drag
handlers and preference writes are removed. Existing position keys are ignored
and need no migration or deletion.

`npm run test:menus` verifies all 34 activities at four viewport sizes using
actual mouse/touch menus. Existing gameplay suites use the supported openPanel
API so opening a native pause menu does not itself change their game scenarios.
The production smoke suite uses actual menu navigation. The current verification
and publication results belong in docs/arcade-stress-test-2.8.4.md and ProjectStatus.

Release 2.8.3 fixes board movement during preview/error changes and aligns
hover/release with the floating letter. Keep the feedback frame allocated even
when empty; preview and global notices share that bounded space. Never let
their content resize or reposition the board at a fixed viewport. Touch uses
the visible tile center above the finger for both drawing and hit-testing;
mouse/pen use the pointer center. Spatial browser checks compare actual board
rectangles and target highlighting with the painted ghost.

The 2.8.2 supplementary whole-Arcade run 40993738390 passed Nearby but stopped
in the broad browser stage on an Orb Slicer projectile wait timeout. Its
Upwords-specific preflight passed. No Orb Slicer source was changed here.
Preflight 40998771225 passed all 12 browser scenarios on
dfa93ffec01ca729d7a2619101c341b0ab38d922, including actual touch projection
and fixed board rectangles. All 40 Upwords and 208 Worker/model/client checks
passed. Final publication belongs in ProjectStatus and
docs/arcade-stress-test-2.8.3.md.

Release 2.8.2 gives Upwords more board space with a single compact action row,
small scores and no persistent rules/empty preview. Turn announcements remain
available to screen readers and active score styling shows the current player.
Zoom moved to the header. Rules remain in Help.

`upwords/tile-drag.js` owns mouse/touch/pen gestures; `game.js` owns drop legality.
Only rack indices and unplayed gold tiles move. Keep physical rack indices,
private draft/save behavior, authority intents and scores unchanged. A drag
must remain tied to the same actor, board, rack and draft, and must cancel on
handoff, turn change, modal, pause, lost capture or viewport change. Never mutate
a draft during pointer movement or let a compatibility click take back a drop.
The previous whole-Arcade 2.8.1 run 40971124102 passed both jobs.
2.8.2 preflight 40993361208 passed all 12 browser scenarios on
69c4ff62923b5dfc59227b34b41aac730bde3882, including actual touch stacking.
All 39 Upwords checks and 208 Worker/model/client checks passed. Screenshots
were visually reviewed. Final publication details belong in ProjectStatus and
docs/arcade-stress-test-2.8.2.md.

Release 2.8.1 corrects ten omitted standalone two-letter words, including UN.
The base ESDB list is retained and the reviewed 107-word short-word audit is
recorded in the generator and dictionary metadata. The old dictionary is a
strict subset, so local saves and room checkpoints accept that exact previous
ID and upgrade to the new one. Old clients cannot submit moves under the old
list. Unknown dictionary versions remain rejected.

Upwords now sizes the board from its actual allocated viewport using a resize
observer. Keep the board, rack and all move buttons visible without scrolling.
The word checker and history use optional overlays; deliberate Zoom can scroll
inside the board. Preserve draft privacy and keyboard controls. Dedicated browser preflight 40970825545 passed all ten scenarios on
8bcc5bcf0d0fd601ffbe70916b717a1ca5ff859a, including five viewport sizes and
real Internet/Nearby peers. Screenshots were visually reviewed. Publication
results are recorded in ProjectStatus and docs/arcade-stress-test-2.8.1.md.

Release 2.8.0 adds Upwords in `upwords/`, the 47th enabled activity. Dedicated
preflight run `40965998912` passed all rule, authority, client, real browser,
catalog and offline-shell checks on `3f66791c43677902db53089a485c1a25639bf2a5`.
Actual Internet rooms and offline Nearby RTC both passed. The final promotion
changes only this handoff and the verification report. Consult
`docs/arcade-stress-test-2.8.0.md` and ProjectStatus for the final main commit,
deployment results and supplementary whole-Arcade CI status.

`upwords/engine.js` is the source for local and authoritative play. The fixed
Arcade English list has 127,350 words and ESDB plural metadata. Keep dictionary
words, morphology, ID and notices synchronized through the reproducible build.
Clients send only versioned placement/pass/exchange intent. Opponent racks,
bag order, seed/RNG and exchanged letters must never enter public room views.
Nearby authority checkpoints retain private game state for their trusted host.

Local saves retain draft placement indices and visual rack order separately
from the physical rack. A device handoff must conceal both the rack and draft
board/preview. Entering a room preserves the local game and suppresses autosave;
leaving restores it. An older valid action acknowledgment cannot roll back a
newer socket state or report a false failure. Move dialogs must close when the
authoritative turn or round changes. Preserve all earlier activities and fixes.

Release 2.7.3 replaces the uniform crater heuristic with explicit weapon terrain
profiles. `terrain-rules.js` controls widths/depths/shapes, nonstacking reference
channels, builders, and exact chronological patch playback. `terrainVersion: 1`
on new shot/move traces distinguishes exact patches from legacy animation.
Keep the game schema and all weapon IDs stable; old trace/mines remain readable.
New mines optionally store `weaponId` so later shots cannot change their digging
profile. `flight` is a generator so burst/cluster projectiles advance together
and collide against the same evolving ground. Branching lightning must also
resolve in chronological order. Never sort effects without matching physics.

Terrain sketches use one shared scale, show profiles rather than predictions,
and must not count as weapon icons in the artwork uniqueness test. Fire and
spark visuals must remain separate from explosive blasts. Tunnels are collapsed
height-map channels, not enclosed cavities. Whole-Arcade 2.7.2 CI completed
successfully before this work began. For 2.7.3 verification/publication results
consult `docs/arcade-stress-test-2.7.3.md` and ProjectStatus.

Release 2.7.2 polishes Tank Tactics without changing the game/save schema or
weapon IDs. `weapon-art.js` has 84 distinct geometry compositions, not family
symbols with different badges. `terrain-rules.js` is the shared excavation
source imported by the engine and used to size visual terrain reveals. Damage
radius and damage budgets remain unchanged. Deploy the Internet Worker with
the browser because both authorities must use the updated excavation model.

`battle-view.js` owns only `arcade.tanks.wide.v1`. Fullscreen/rotation requests
must be user-triggered, rejection-safe and cancellation-safe. Unsupported
orientation locking falls back to a wide layout and a rotate-phone hint.
Keep movement distance usable in short landscape and title/actions separate.
Never store display mode in room state or replace the local game on a toggle.

The new checks include 1,764 extreme weapon cases, twelve complete CPU games,
a full shared-authority match, geometry uniqueness, genuine old-save restore,
and six browser layouts. The managed local browser denies navigation, so its
local visual tests used an inline bundle of the actual modules and a storage
fixture. Do not call that native persistence or live multiplayer verification.
`tools/test-tanks-polish-browser.mjs` runs actual modules/native browser reloads
in CI, including display rejection and cancellation cases. The existing real
Tanks Internet/Nearby browser suite is retained. Exact CI/publication results
belong to ProjectStatus and `docs/arcade-stress-test-2.7.2.md`.

Release 2.7.1 makes the shared multiplayer globe draggable with mouse or touch
and movable with arrow keys. Its normalized position is a local preference
saved separately per activity under `arcade.shared.launchPosition.<activity>.v1`.
The existing automatic placement applies until the user chooses a position;
periodic placement, room updates and DOM changes must never undo that choice.
Resize and visual-viewport changes clamp it inside the visible screen.
Dragging suppresses the following click, while ordinary taps and Enter/Space
still open multiplayer. Cancellation restores the previous position. The
original storage writer persists only this UI preference even for spectators;
game-save guards, room checkpoints and control authority remain unchanged.
`tools/test-multiplayer-globe.mjs` verifies real mouse/touch input, no accidental
activation, persistence, rotation, bounds, keyboard, cancellation, per-activity
isolation and blocked storage. All 109 transport/shell tests also pass.

Release 2.7.0 adds Tank Tactics under `tanks/`, the 46th enabled entry. It is a
competitive two-tank artillery game with 84 differentiated weapons, player
colors, flat/hilly/random destructible terrain, and no wind. Each tank receives
ten distinct random consumable weapons and four optional moves of up to five
tank lengths. Damage only adds points; self-hits award the opponent. Both tanks
fire all ten shots, remaining mines resolve, and higher points wins.

`tanks/engine.js` and `weapons.js` are the deterministic gameplay source for
local play and both room authorities. `multiplayer/models/tanks-authority.js`
accepts only configuration, start, move, fire and mutual-rematch intents. The
authority chooses the seed/inventory, validates the turn and computes scores
and terrain. Never accept client snapshots, scores or random seeds. Names stay
bound to room identities, and each player configures only their own color.
Tanks room chat is bounded at 16 KiB to leave headroom under Nearby's 64 KiB
checkpoint cap. The engine's measured largest extreme-shot snapshot was
21,876 bytes; accepted state and animations remain bounded.

Local saves include the resolved game, mines, aim/weapon choices, difficulty
and remaining movement. Save before animation so a reload cannot fire twice.
Network entry preserves the local aim backup and suppresses local autosave;
leaving restores it before autosave resumes. Transport-specific room keys keep
Internet and Nearby credentials separate. Unsubmitted lobby choices must survive
presence, poll and guest-configuration updates. The start button submits the
host's current draft settings before starting.

The responsive camera preserves physics coordinates and keeps both tanks
visible. Short landscape uses the available width; high shots have an offscreen
indicator. Idle scenes do not redraw continuously, the night backdrop is cached,
and active shots draw at a bounded frame rate. A movement animation has no shot
record, so its rendering must never dereference a null shot.

The 2.7.0 local checks include 10 engine tests, a 1,512-shot extreme sweep,
198 Worker/authority checks, nine actual browser cases, all 84 rendered icons,
full local and Internet games, save/reload, reconnect/rematch, four viewports,
109 shell/transport checks, 23 family model checks and complete PWA verification.
The local environment has only loopback and cannot gather a usable Nearby ICE
candidate. The browser test records that as blocked, not passed. LAN-enabled CI
must run the real Tanks RTC case. Exact publication/CI readiness belongs in
ProjectStatus. Snapshot `2.7.0+20261012.1` contains 370 runtime files.
See `docs/arcade-stress-test-2.7.0.md` and `tanks/README.md`.

Release 2.6.5 adds main-menu live search (title/category), default A-Z order and
a Recently used view of ten distinct launches, newest first. History uses only
device/browser localStorage key `arcade.recent.v1`, an ordered array of folder
IDs; blocked storage falls back to this page's memory. Filters intersect both
views. Record successful `ArcadeShell.openGame` calls via `arcade:game-opened`,
including URL/history/invitation launches, and the older native launch fallback.
`arcade:game-closed` refreshes saves/recent tiles after removing the frame;
restore focus to the connected launcher or its replacement `data-arcade-folder`
tile. Do not redraw the launch tile during open and strand the focus target.
Existing Android 2.4.0 remote-first APKs get the same menu without rebuild.
See `docs/arcade-stress-test-2.6.5.md` and the canonical ProjectStatus entry for
verification/publication; all prior activity, save and multiplayer work remains.
Shell events must use `new window.CustomEvent` to preserve the dispatch target's
realm in both real browsers and jsdom. The final snapshot is
`2.6.5+20261011.2`; all 187 Worker checks and the final catalog/offline shell
browser checks passed after that compatibility correction.

Release 2.6.4 restores classic Mad Libs word prompts. All 68 themes
have exactly 12 prompts, 126-150 one-word-template words, 12 short sentences,
and 18-24 blank occurrences. Every supplied word is used. Preserve the original
first twelve prompt positions, story order, categories, and fixed thematic cast.
Avoid asking players to invent the plot, cast, mission, solution, or reward.
The canonical story bank remains inline DATA in `mad-libs/index.html`.

Autosave adapter version 3 tags `storyFormat`. `legacy-stories-v2.js` preserves
the real v1 and v2 templates so completed old stories retain their exact words
and title. Old unfinished entries and Change Words move the first 12 answers
into the current story, with all old answers retained in `legacyAnswers`.
New snapshots with twelve answers must explicitly use `storyFormat: 3`.
The legacy script must be included in offline releases. Intentional story
selection focuses the first word immediately; save/shared restores skip
autofocus so they cannot steal focus during editing. Current checks and
publication belong in ProjectStatus and `docs/arcade-stress-test-2.6.4.md`.

Release 2.6.3 fixes Mad Libs capitalization and both story narrators.
`mad-libs/word-case.js` formats rendered answers without changing raw save/input
values. Keep name/place spelling, ordinary descriptions, sentence and quoted
reply capitalization, and escaping intact. `arcade-speech.js` selects the
existing Android native bridge or browser speech, retains utterances, and
cancels on Stop/navigation/hidden shell. Existing APKs require no rebuild.
Their bridge has no completion events: Adventure reads the current page, and
Mad Libs speaks a <=2000-character story once while Stop remains available.
Oversized native text must report the limit instead of silently truncating;
voice initialization gets a bounded readiness check. Do not infer physical
Android audio testing from the browser bridge fixtures.

The prior CI failure was a Tic Tac Toe browser assertion racing the winning
board's automatic round reset. Preserve the strict recorded-winning-version,
board, score, next-round and reload assertions. The transient sameState wait
was removed only for the final winning move. The full CI run for source commit `2177b1700650eee68cb582ea24a9daed77027a75`
completed successfully (run `38156801638`). Its checks are recorded in
`docs/arcade-stress-test-2.6.3.md`.

Release 2.6.2 adds the requested Mad Libs rewrite to the verified 2.6.1
release. Preserve the original twelve answer positions and 68 story themes for
old saves. That historical format used 18 answers with thematic role and plot prompts.
It is retained only for completed old results. Optional titles, v1 migration,
shared control and real local reloads were tested. See
`mad-libs/README.md` and `docs/arcade-stress-test-2.6.2.md`.

Release 2.6.1 keeps the following 2.6.0 additions and revises Adventure
with grounded prose, 70-word maximum reading pages, and actual progress saves.
Preserve all 124 scene IDs, branch conditions, inventory consequences, 30
choices per complete run, and eight endings. The new progress save is distinct
from recipe-history storage. It includes the director recipe, state, exact
Back history, and word anchor; validated versioned restores must not silently
switch to a different story. Save behavior and checks are described in
`adventure/README.md` and `docs/arcade-stress-test-2.6.1.md`.

The 2.6.0 web release adds two solo catalog entries to the previously verified
2.5.0 release. `adventure/index.html` is now the maintained canonical source for
Logan and Jenkins: Operation Giggle. `Misc/AdventureGame` is a historical import,
not a second maintenance target. Preserve its 124-scene graph, eight endings,
30 decisions per route, exact Back state, age 7-8 prose, measured pagination,
and narration cancellation. Recipe history remains separate from progress saves.

`tv/` is a minimal preset-only TorBox client. It uses the existing
`https://torbox-web-player-key.onrender.com` API, exact title identities, and
browser media playback. Remembered API keys use a TV-specific encrypted
IndexedDB vault; the backend has the key temporarily in process memory. Never
put TV keys/session tokens/media URLs into generic Arcade saves, shared rooms,
logs, archives, or metadata. The owner browser can receive TorBox credentialed
CDN URLs, as in the full player. TV has no multiplayer adapter or search UI.

The TorBox API permits `https://to-shreds.github.io`. Live requests from
`https://arcade.local` and localhost were rejected by its CORS policy. TV must
show the hosted Arcade link for those origins rather than claiming local
archive playback works. The existing Android online mode uses the allowed
web origin. Changing the backend allowlist was not part of this release.
Nearby's no-public-network guard remains intact; disconnect Nearby for TV.
Fullscreen defaults to the screen-filling player, requests native fullscreen
within the Play gesture, and retains a tap-to-play fallback for blocked
browser autoplay. No physical Android/iOS or real TorBox account playback
verification is claimed for 2.6.0.

The enabled catalog now has 45 entries, including the existing 43 online
entries. Source and browser checks for the new activities are described in
`docs/arcade-stress-test-2.6.0.md`; exact publication and artifacts belong in
ProjectStatus. Existing APKs are retained without rebuild.

## Prior release 2.5.0 baseline

The 2.5.0 web release is implemented in this repository. It adds
Internet/Nearby shared play to all 34 previously unsupported activities,
retains the eight competitive multiplayer games, and adds images to Chat.
The enabled catalog has 43 entries. Backyard Baseball remains disabled.
The Worker, shared transport/client, two-browser gameplay, all-catalog visual,
initial-lobby, recovery, and adapter checks have passed. The service-worker
marker is `2026-10-03-arcade-shared-online-v1`; the complete offline manifest
is `2.5.0+20261003.1` with 343 files. Publication readiness, the exact release
commit, deployment results, and the real RTC CI result belong to the canonical
ProjectStatus entry. Do not infer deployment merely from `package.json`.

## Controlling sources

- `catalog.json` and each activity's `game.json`: enabled entries and online mode.
- `multiplayer/arcade-multiplayer.js`: transport bridge, transport pinning,
  authoritative-room observation, invitations, and turn/control alerts.
- `multiplayer/shared-activity.js` and `multiplayer/shared-room-client.js`:
  shared checkpoints, simulation pause, observer rendering, passing/recovery,
  local backup restoration, HTTP/WebSocket acknowledgement, and reconnects.
- `multiplayer/models/`: environment-neutral room models, competitive rule
  validators, shared-activity control validation, and image validation.
- `multiplayer/nearby-room-service.js` and the Nearby session/protocol modules:
  host authority, locked identities, bounded RPC/socket delivery, and recovery.
- `cloudflare/chess-worker/src/index.js`: production Internet room service.
- `arcade-save.js` and game-specific adapters: local saves and shared restoration.
- `README.md`, `CHANGELOG.md`, and
  `docs/arcade-stress-test-2.5.0.md`: behavior, release scope, verification, and limits.
- `sw.js`, `offline-manifest.json`, and
  `tools/generate-offline-manifest.mjs`: complete versioned offline release.
- `.github/workflows/test-arcade-web.yml` and
  `.github/workflows/deploy-arcade-worker.yml`: CI and production Worker rollout.

## Completed work

Shared rooms have one controller, up to eight members, observer state/animation
delivery, explicit passing, controller-loss recovery, and restoration of the
browser's local activity on exit. Make 10, Blackjack, Shuffleboard, and Bowling
can hand controls off automatically when their configured player roster matches
the room. Shared play is not simultaneous independent control and does not
award competitive Arcade Stars.

Dedicated adapters preserve Simon phase/input, Hangman private drafts, Jigsaw
media/completed state, Make 10 and Trivia progress, and Music Maker notes,
compact shared loops, and local audio state. Accepted checkpoints and canvas
frames remain bounded. Music Maker retains full-quality local recordings.

Competitive repairs cover pending-action input, stale-response and
acknowledgement races, reconnect/presence updates, Sorry visible-card/no-move
phases, and Monopoly animated-roll/Jail transitions. Responsive repairs cover
narrow portrait and short landscape boards, headers, setup panes, controls,
Bowling, and native Typing cursor/emoji behavior.

Chat supports selected/pasted/dropped images, compression, preview/remove,
captions, image-only messages, an accessible larger viewer, retained reconnect
history, and idempotent retries. Limits are 24 KiB per attachment, 1280 pixels
per dimension, and 48 KiB/100 messages in recent history. Raster type and
dimensions are validated by the shared authority. Existing chimes and desktop
notifications remain intact.

The Chat suite passed 17 tests and its real Chromium/Miniflare two-client flow
passed actual upload/compression, WebSocket delivery, viewer, reload/resume,
lost-response retry, paste/drop, and four viewport layouts. The final
two-browser competitive/shared run passed 42/42 entries with no page errors.
The complete Worker regression suite passed 187/187 tests after fixing a queued
initial Chat scroll that could override a reader's newer scroll position. The
combined transport/client check passed 116 tests. Generated evidence is under
`test-results/`. The verified visual sweep passed 180/180 records across 45
catalog/shell pages and four viewport sizes, with no JavaScript errors,
failed/missing assets, or interaction failures. Remaining final results belong
in the release test report.

## Verification and publication

Local evidence includes 187 passing Worker tests, 108 shared transport/client
tests, 42 competitive/shared online flows, Chat image flows at four sizes,
180 visual/interaction records, 34 untouched shared lobbies, seven adversarial
recovery cases, and six physics control transfers. Dedicated adapters passed
at desktop and mobile sizes. Offline hashes, complete browser download/reload,
Paint launch, Home navigation, native input, and Android wrapper source checks
passed. Test scripts and release packaging are committed; generated evidence
is under `test-results/` and CI retains browser artifacts.

GitHub Actions tests the release and deploys Pages and the existing Worker.
Use ProjectStatus and the Actions history for the exact per-commit publication
result. The optional `tools/test-production-browser.mjs` checks public Typing
and Chat rooms without substituting local endpoints and cleans its memberships.

Actual Nearby RTC cannot gather interfaces in the managed local sandbox
(`uv_interface_addresses` returns `EPERM`). Its real browser check is configured
in CI. Preserve the distinction between that CI result and local model/session
verification. No physical iOS or Android hardware was tested during this run.

## Do-not-break constraints

- The active room remains pinned to its original Internet or Nearby authority.
  Loss of Nearby must never send the room or saved token to Cloudflare.
- Pairing is managed once by the persistent Arcade shell, not as a new game mode.
  Direct activity links remain usable with Internet rooms.
- Preserve existing local/CPU modes, local saves, preferences, statistics, and
  private unsubmitted drafts. Shared observations cannot overwrite local saves.
- Only the accepted turn/controller can change shared game state. Observers
  must not independently run random choices, animation resolution, or timers.
- A control transfer must drain pending state acknowledgement and apply the
  accepted checkpoint before the receiving device starts its simulation.
- Retain competitive rule validation, Guess Who secret privacy, and exact
  Memory reveals. Shared control validation is not full competitive-rule validation.
- Keep frame/request limits and decompression bounds. Oversized state must fail
  clearly rather than partially synchronize. Chat images require no new storage.
- Keep Nearby runtime offline: no public STUN/TURN, signaling service, media
  relay, silent Cloudflare fallback, or new paid dependency.
- Preserve the atomic, hash-verified last-known-good offline snapshot and the
  retained APK releases. Deployment credentials remain outside the repository.

## Next action

Read the canonical ProjectStatus entry and the current commit’s Actions before
reporting publication readiness. For a new device-specific issue, refresh the
offline copy, reproduce on the affected devices, and retain local saves while
collecting the exact room, browser, viewport, and disconnect behavior.
