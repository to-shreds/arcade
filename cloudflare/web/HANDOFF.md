## Guess Who 2.17.8 | December 20, 2026 ET

[Room Worker](https://github.com/to-shreds/arcade/actions/runs/50728424349) ae8a724 on main, ed2a94e2-ed2c-40d0-8794-8f87458c092f. [Arcade web](https://github.com/to-shreds/arcade/actions/runs/50728600630) 3988090 on migration/arcade-cloudflare. Next publish guards are 68d9d3eb-cebf-40fd-9308-b728582054bd and 2.17.8-turns.1-cf-78d9a74901c1a80d (696 files). Previous web 45b421ef-def9-4f13-943c-f70509825683 and room Worker 0bd9cfb9-bd62-4b5e-a3dc-cb01ca236479.

Refresh both devices. Keep the board fitted, turn separate from the clue, and My card visible. Tap to flip either way, hold to inspect, or confirm a guess. Only Yes and No are accepted. Vibration is opt-in where supported. Only the remaining total is shared, never card identities. Count updates validate the round and increment revision without advancing the action version. Preserve the shared 120-face deck, name checks and room expiry.

289 Worker tests passed. Paired browser checks covered counts, guesses, manual responses, a rematch, reconnect, and four screen sizes. [HTML archive](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/artifacts/Arcade-Guess-Who-2.17.8.html). No new APK needed.

## Online names and Guess Who 2.17.7 | December 20, 2026 ET

[Room Worker](https://github.com/to-shreds/arcade/actions/runs/50702575495) 4215481 on main, 52512bcd-5e01-4a88-8d45-06355909fa80. [Arcade web](https://github.com/to-shreds/arcade/actions/runs/50702670621) b29e5d3 on migration/arcade-cloudflare. Next web publish guards are 45b421ef-def9-4f13-943c-f70509825683 and 2.17.7-names.1-cf-5b8ac46dc36c80b6 (696 files). Previous web 3cf1ee6f-7494-4a84-82ff-ce3b09d22a7f and Worker 293a757a-cd0e-44fc-b843-4a857f215aa5. Keep client and room admission rules aligned.

Refresh both devices. Ask for a name on each fresh Internet join, including links, Home, party invitations, Chess, shared play, and Retro. Preserve saved seat reconnects and locked Nearby names. Guess Who misses record No and pass the turn without scoring or revealing secrets. Custom questions come first, presets below, and Random Question sends one unused preset immediately. Keep the 13 replacement portraits in faces-clear.webp and the shared 120-face deck from 2.17.5.

Verified 281 Worker tests, Home and invite flows, standalone two-player play, and live checks. [HTML archive](https://github.com/to-shreds/ProjectStatus/blob/main/projects/arcade/artifacts/Arcade-Guess-Who-2.17.7.html). No new APK needed.

## Guess Who 2.17.5 | December 20, 2026 ET

[Room Worker](https://github.com/to-shreds/arcade/actions/runs/50696124014) b1ef075 on main, 293a757a-cd0e-44fc-b843-4a857f215aa5, supports facePool 1. [Arcade web](https://github.com/to-shreds/arcade/actions/runs/50696250337) ae035b2 on migration/arcade-cloudflare. Next web publish guards are a70af334-5836-4533-abb2-ca84979afb8d and 2.17.5-guess-pool.1-cf-b7cf7946d9f00c52 (695 files). Roll back web to dd362a92-2357-4b3e-bd3c-801909d96934 before considering any room rollback. Preserve active shuffled rooms.

Refresh both clients and create a new room. Old rooms keep their original board. The room deals the same 24 slots to both players, keeps the remaining deck private, and exhausts all 120 faces over five rounds. Adjacent rounds never overlap. Keep portrait sheet order aligned with FACE_NAMES. Never use automatic trait answers on a shuffled board.

Passed 281 main tests, 17 focused tests including 15 rounds of deck checks, paired Chromium with resume and rematch, bundled HTML and offline verification. Live manifest, five sheets, HTML, renderer, game and roster matched. Two live browser sessions verified matching deals, private cards, manual answer, final guess, reveals and a rematch with zero repeated faces. Physical devices untested.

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

## Restyle reverted: classic Arcade look | December 20, 2026 ET

Jon asked to undo the crossword restyle of the Arcade hub, Emulator City and every game (toshreds.com keeps its new look). PR 59 (merge 77bf2aa) reverted restyle PRs 50, 52, 53 and 55, kept the kid-friendly start screens, Comic Library sources, simultaneous co-op and the Automation Lab script changes, dropped `automation-lab/ui/fit.css` (built on the restyle), and kept Memory's red miss shake, regular score text and two-line hand-off on its original look. Publish run 50599084208 deployed 7796d30d-97ff-420c-8086-10a6589375be as 2.16.0-classic.1-cf-f6555641dc2f3914, which left out `arcade-theme.css`. PR 61 (5caf956) lists it in the manifest generator again; publish run 50599316619 deployed 7d25f797-014c-436d-8ad5-f56143c88ec3 as 2.16.0-classic.2-cf-dbf8914053bb17da (683 files), checked live in the cloud browser (hub, Memory, Emulator City).

This classic release became the rollback target for 2.17.0.

## Automation Lab fit and finish | December 20, 2026 ET

Release 2.16.0-lab-fit.1 fixes Automation Lab after the restyle. The owner reported oversized, cramped screens, blank color squares, an unusable Edit Light dialog and an invisible button bar in the variable dialog. Cause: the restyle block in `automation-lab/index.html` made every button transparent (so the color swatches and starting squares lost their fill) and painted `.ed-form-actions` and `.ed-expression` dark inside the white dialog with dark button text. The new `automation-lab/ui/fit.css`, linked after that block, restores swatch colors, fills the chosen starting square, keeps dialog actions on a white sticky footer with a yellow primary, makes value boxes white, gives fields visible borders, and tightens type and spacing. Kid mode now uses the medium text size and puts Run in a bar across the top instead of the narrow rail. The starting-square picker shows the object's own icon on its chosen square. Touch targets stay at least 44 px; grown-up tools keep their compact rows.

Guards for this publish: version fd7ea395-32f4-465d-b85d-cfde26c8684a and manifest 2.16.0-team-play.1-cf-bfc56206289b338d. Built on top of the simultaneous co-op release. Pull request 58 merged as 99f1b83 after every check passed. Publish run 50597351945 passed its guards and deployed version 54aae438-71c2-4a19-93d1-4a5eb37c33bd; the live manifest matched the build (2.16.0-lab-fit.1-cf-2594348801005ab4). Physical phone check by the owner is still open.

The next publish guards are version 54aae438-71c2-4a19-93d1-4a5eb37c33bd and manifest 2.16.0-lab-fit.1-cf-2594348801005ab4. Unit (318), kid, browser, storage, library, offline runtime and shell navigation checks passed locally; phone, landscape and desktop screenshots were reviewed.

## Simultaneous co-op | December 20, 2026 ET

The live release 2.16.0-team-play.1-cf-bfc56206289b338d has 686 files. Server cdc16ea on main deployed through run 50592838338. The web release on migration/arcade-cloudflare includes 84bb82f and cd4d76e. Run 50593092282 verified host and guest scoring against an Internet room in Chrome, deployed and matched the live manifest. The next publish guards are fd7ea395-32f4-465d-b85d-cfde26c8684a and 2.16.0-team-play.1-cf-bfc56206289b338d.

Co-op games use simultaneous playfield gestures with one simulation owner. Keep turn passing, saves, owner-only settings and hidden-state controls intact. Use tools/team-input.test.mjs for authorization checks and tools/test-team-live.mjs with the web build served on 127.0.0.1:8787 for the Internet smoke test. Poll from outside the game to avoid frozen guest timers. All nine games exercised in paired Firefox sessions with a local test relay. Physical tablets and Nearby pairing remain unverified. Next check sustained gestures and control handoff on tablets.

## Arcade restyle, batches 3 to 6 (every remaining game) | December 20, 2026 ET

Release 2.16.0-restyle-all.1-cf-19cd1602048305d8 (686 offline files) restyles the remaining games in one release: the action and canvas games, the creative labs, the big apps (Automation Lab, Chat, Music Maker, Upwords, Tank Tactics, Monopoly, Trivia, Guess Who), Adventure, Comic Library (keeping the Local files and Google Drive picker) and Retro Vault. Pull request 55 merged as 7f6c4f2 with 17 of 18 checks passing; the main test job stopped on a timing failure in the Encyclopedia offline case, which this release does not touch and which passes locally, and the steps it skipped were run locally and passed. Publish run 50589232978 (commit a5c9ad5) passed its guards and deployed version 6a27ad83-8d7c-497b-b4d5-d371f141825a; the live manifest matched the build. Balloons, Monopoly and Regex Lab were checked in a browser at 06:07 UTC.

The next publish guards are version 6a27ad83-8d7c-497b-b4d5-d371f141825a and manifest 2.16.0-restyle-all.1-cf-19cd1602048305d8.

## Comic Library live | December 19, 2026 ET

Publish 50580987854 from 3a8af38 passed both deployment guards and exact manifest comparison. The next guards are Worker version 0428beb3-32f2-44de-86cc-2b1ffbc02fcc and manifest 2.16.0-comic-sources.1-cf-23576b4d16e3efcd. Confirm live again before changing the release workflow.

This release changes four runtime files under comic-reader only. Merge these into subsequent restyle branches, keeping the picker and the batch 6 style block once, and regenerate the manifest after merging. The previous manifest was 2.16.0-word-learning.2-cf-a07cf8bf885fd0ec, version 1108a419-c953-4f6f-810f-7a5cae152816. The live page, manifest and phone-size browser test with fixture books passed. The Google Drive device provider still needs physical verification.

## Arcade restyle, batch 2 (word and learning games) | December 19, 2026

Release 2.16.0-word-learning.2-cf-a07cf8bf885fd0ec (686 offline files) restyles Make 10, Hangman, Math and its Grade 2 page, Time, Typing, Patterns, Mad Libs, Insultinator, Build My Joke, Two Truths & a Lie, Robot Codebreaker, Picture Spelling, Dictionary and Encyclopedia. Pull request 53 merged as ddab040 after every check passed except catalog-and-offline, which fails on every pull request because Comic Library gets a 404 from `to-shreds/Misc/contents/cbz`. Publish run 50575382725 (commit fb3ef1c) passed its guards and deployed version 1108a419-c953-4f6f-810f-7a5cae152816; the live manifest matched the build. Make 10, Hangman and Dictionary were checked in a browser at 03:25 UTC on December 20.

The next publish guards are version 1108a419-c953-4f6f-810f-7a5cae152816 and manifest 2.16.0-word-learning.2-cf-a07cf8bf885fd0ec.

## Arcade restyle, batch 1 (board and card games) | December 19, 2026

Release 2.16.0-board-card.3-cf-484a353435b4db1e (686 offline files) restyles Tic Tac Toe, Checkers, Dots, Chess, Memory, Minesweeper, Blackjack, Solitaire Parlor and Sorry! on top of the kid-friendly start screens. Pull request 52 merged as a7536c5; publish commit 820d252, run 50550594703, deployed Worker version 43d921b9-1bff-4b71-88db-045a98ef15ee. The live manifest was read back. For the next release, set the deployment guard to 43d921b9-1bff-4b71-88db-045a98ef15ee and the manifest guard to `2.16.0-board-card.3-cf-484a353435b4db1e`, after confirming both are still live. The catalog-and-offline preflight fails on this and the previous two pull requests because Comic Library's request for `api.github.com/repos/to-shreds/Misc/contents/cbz` returns 404 in the full-catalog audit (reproduced locally); it is unrelated to styling.

## Kid-friendly start screens | December 19, 2026

Release 2.16.0-tiles-kidux.1-cf-69985ce7f8c17071 (685 offline files) publishes the kid-friendly start screens: one Online multiplayer button per start screen, easier starts and phone layout fixes across the games (see the root HANDOFF.md). Pull request 51 merged as b0480b5; publish commit 0d9fc7e, run 50544612982, deployed Worker version a6b28e79-72e5-43bb-b153-55a87fe2289e. The live manifest and theme were read back. For the next release, set the deployment guard to a6b28e79-72e5-43bb-b153-55a87fe2289e and the manifest guard to `2.16.0-tiles-kidux.1-cf-69985ce7f8c17071`, after confirming both are still live. PR 51 merged with the same two known red checks as PR 50: catalog-and-offline (also red on main since December 18) and the project stress timing failure (Trail, then Tank Tactics on rerun; passes locally).

## Arcade restyle, hub and Emulator City | December 19, 2026

Release 2.16.0-tiles.1-cf-5f4bf01e1d42ede1 (685 offline files) publishes the restyled hub, Emulator City and the shared theme (`arcade-theme.css`, the Bitter font in `fonts/`, `arcade-ui.css`, `arcade-save.js`). Pull request 50 merged as 29dfcb5; the publish run 50539048599 deployed Worker version 5f55a751-9cc6-4ca9-a2b9-1571abc6b89c. For the next release, set the deployment guard to that version and the manifest guard to `2.16.0-tiles.1-cf-5f4bf01e1d42ede1`, after confirming both are still live. The project stress check failed twice on Trail during this release, a timing failure that also happened on December 8 before the restyle and passes locally; a test-only fix is queued.

## Family library download retry | December 19, 2026

Release 2.15.0-library-retry.1 retries failed browser transfers through the Arcade Worker. The pinned Workers runtime rejects redirect mode error before sending a subrequest. Use manual and reject all non-200 responses without following redirects. Verified in workerd. Keep the ARCADE_STORAGE service binding to r2-webdav for the retry. Keep direct access first, device authorization, version and ETag checks, no redirects, and private no-store responses. The phone failure was simulated in Chromium. Check ProjectStatus for production results. Use the existing guarded web workflow on this branch for future authorized releases while standard runners are free. Refresh both prior-version checks before publishing.

## Touch controls and beginner rules | December 18, 2026

Release 2.15.0-word-coach.2-cf-8007090380933918 has 682 assets. It adds upwords/word-marks.js for live word feedback and updates local Easy and Casual rules. The publish guard expects the prior 8124c627-fc3b-4ccc-9033-b6759c0237f3 deployment. Verify the current Worker version and live manifest before a later deployment. Keep both origins in the multiplayer allowlist, the Cloudflare TV client on this branch and coach secrets in the Worker.

## Arcade coach | December 18, 2026

The new site build contains 681 validated assets. The Worker now routes /api/arcade/coach to coach.mjs. Credentials belong only in the toshreds-arcade Worker secret ONEPLUS_API_KEY, using a dedicated Local AI key from the private OnePlus API guide. Renew it on expiration. Missing keys return 503. Device approval uses the existing library device-status route. Only the two Arcade origins can call the five fixed tasks. Responses use private per-isolate caching and throttling. Browser play and reference lookup are independent of the phone. Local Wrangler asset checks, aliases, save transfer and 17 endpoint tests passed. Verify the deployed version, an approved device request, and Nearby hardware before declaring live AI or Nearby acceptance.

# Arcade and Emulator City on Cloudflare

The public Worker `toshreds-arcade` serves [Arcade](https://arcade.toshreds.com/arcade/) and [Emulator City](https://arcade.toshreds.com/arcade/retro/). Version `a707ccaf-53c3-4957-8a2f-c4f0f6b3e21a` uses `2.15.0-save-transfer.1-cf-63b1837fc7afbd57`. On December 18, 2026, the production manifest and all 674 files matched the candidate by SHA-256, totaling 37,622,441 bytes. Live Chromium opened the 57-tile hub, launched Emulator City, and returned. The new transfer page and original Pages bridge copied a synthetic binary save and favorites, retained an existing controller profile, left credentials behind, and skipped all duplicates on retry. The [original host](https://to-shreds.github.io/arcade/) must remain reachable until browser copies finish. Native WebViews need a separate upgrade and acceptance.

Run `python3 cloudflare/web/build.py` in the Arcade checkout. The builder checks each source byte against the Git-tracked manifest, changes hosts only in the generated Cloudflare copy, regenerates hashes and the version, and packages the web runtime. Never upload the source tree. The generated ZIP excludes Android releases and repository internals. Leave HTML handling disabled so explicit index paths remain valid for integrity checks. The original Pages pairing route only opens the transfer for a separate, fixed fragment and the exact trusted recipient. Preserve offline snapshots, game identity, card and storage settings, and family-only authorization.

For testing, install the pinned root dependencies, run `node tools/test-offline-runtime.mjs`, then start `wrangler dev --local -c cloudflare/web/wrangler.toml --ip 127.0.0.1 --port 8357` and run `node cloudflare/web/test.mjs`. Set CHROMIUM_PATH to a local Chromium when required. To deploy, verify the active version and custom domain before running `wrangler deploy -c cloudflare/web/wrangler.toml`. Keep Cloudflare previews disabled. For a web regression, restore the last known good Worker version and avoid changes to existing databases or device credentials. The existing multiplayer Worker is separate. Only add the new origin to the live allowed origins while retaining the original and current bindings.

Local tests passed 224 model and client checks, 23 pairing and authorization checks, phone and TV layout tests, pairing recovery, native fallback, and controller checks. Chromium ran a public-domain N64 test game, saved 16,793,440 bytes, and captured live video and audio tracks. An original NES fixture produced sound and verified cheat toggling. The environment offered zero ICE candidates between local peers, so remote WebRTC playback remains unverified. Test a real device, saved games, and two-player streaming before retiring the original host. The Windows child wrapper already ships an offline snapshot under an isolated local origin.
