# Arcade CPU difficulty update

- Dots now has ten levels. The computer gets better at spotting boxes, avoiding giveaways, and handling chains as you move up. Each level has a short description.
- Chess keeps ten levels. Checkers, Tic-Tac-Toe, Sorry!, Tank Tactics, and Upwords now use five steps.
- In Retro Vault, tap the CPU button in Pixel Pong, Light Cycles, Four in a Row, or Reversi to pick a level from 1 to 5. Each game remembers its own setting.

# Automation Lab web candidate

- Added a touch and keyboard workflow editor, shared variables, nested expressions, events, timers, reusable workflows, a customizable playground and a step debugger.
- Added 15 Learn demonstrations, 50 behavior-graded challenges, 15 Fix It exercises and 12 executable examples.
- Added a revision-protected local project library and portable JSON, plus offline web and locked Windows child-mode support.

# 2.15.0 Tank Tactics update

- Rebalanced Easy, Normal, and Hard, and added an opening suggestion on
  Easy. The computer can reposition, and Hard can plan with mines and
  terrain. Computer planning runs in a background worker.
- Added retries with the same battlefield and weapon draws, three short
  solo challenges, an optional Test Range guide, and direct battle resume.
- Improved narrow-screen controls, movement previews, weapon browsing,
  shot replays, mine labels, and room navigation.
- Fixed held-key double firing and surfaced saves that could not be written.

# 2.15.0 usability update

- Made Home search more forgiving, added one-tap filter recovery, and left a
  visible Home action while an activity opens or shows a load error.
- Reviewed first-use controls across the catalog. Fixed touch, keyboard,
  responsive layout, undo, timing, and first-move issues where reproduced.
- Added local question and answer narration to Young Kid Trivia for devices
  without a working speech voice.
- Added a ZIP download in Arcade Settings. The web package includes the
  activity review and instructions for opening the extracted files.

# 2.15.0

- Added Retro Gaming Center with an automatically indexed GitHub ROM folder,
  local file loading, exact ROM checksums, search, favorites, and recent games.
- Added four controller ports with Bluetooth gamepad polling, per-controller
  mapping, calibration, keyboard, touch controls, and N64 analog C buttons.
- Added private WebRTC rooms to the existing Cloudflare Worker. One device
  emulates the game and streams video/audio; guests supply assigned inputs.
- Added searchable licensed cheat titles, GameShark/Game Genie/native code
  entry, disabled imports, exact-ROM preferences, and pre-cheat save backups.
- Added save-state slots, portable checked save exports/imports, in-game save
  restoration, and verified per-game/per-console offline downloads.
- Preserved the existing Arcade, Retro Vault, Nearby behavior, and Android APK.

# 2.14.4

- Added 322 articles, including a profile for every U.S. state, and expanded
  coverage of plants, space missions, community jobs, and inventions.
- Added 1,513 dictionary headwords. The shared reference collection now has
  1,681 articles, 4,544 headwords, and 5,046 follow-up questions.

# 2.14.3

- Added 135 Encyclopedia articles on familiar wildlife, how buildings work,
  sound, instruments, writing systems, libraries and museums.
- Added 863 Dictionary headwords, including more everyday words and linked
  terms from the new topics. The total is now 1,359 articles and 3,031 headwords.

# 2.14.2

- Added 218 Encyclopedia articles on habitats, wildlife, everyday machines,
  geography, landmarks, community life, and hands-on math. Browse the new
  Ecosystems category or follow questions between related articles.
- Added 1,388 Dictionary headwords, including everyday vocabulary, common
  phrases, and terms taught by the new articles. Look up forms such as
  “borrowed” and “hesitated” alongside the main entries.

# 2.14.1

- Added 879 independently reviewed Encyclopedia articles and 2,637 related
  questions. The full offline collection has 1,006 articles in 41 subjects.
- Added 509 dictionary headwords used by the expanded collection. The shared
  lexicon now has 780 headwords and 917 senses.
- Verified search, reading, linked definitions and corrupted-update recovery
  using the expanded offline files.

# 2.14.0 preview

- Added offline Encyclopedia and Dictionary with a shared search index,
  127 reviewed articles, 271 headwords, 405 senses, 382 questions and 13
  quizzes. Added inline definitions, saved collections and local narration.
- Added Mouse Lab with ten mouse exercises and alternatives for touch and
  keyboard. Fixed Minesweeper right-click flagging and canceled input.
- Added a Windows x64 WebView2 wrapper preview with native parent settings
  and password-protected Exit.

# 2.13.6

- All 12 energy (beam-family) weapons now fire visible gravity-affected arcing projectiles instead of instantaneous straight rays. Their ranges still affect arc launch speed, and the impacts keep distinctive damage, sparks, and excavation. Cutting Ray now carves its trench only after the projectile lands.
- Aiming dots and computer targeting use exactly the same arcing flight model as actual shots. Electrical aftershocks use curved visuals; old direct-ray save records remain readable.
- Individual floating score labels rise four times more slowly: 8.4 seconds instead of 2.1. They are not erased by the next shot and remain capped for mobile performance. Reduced-motion labels still appear briefly without movement.
- Preserve all 132 weapons and stable IDs, scoring, knockback, saves, full-screen terrain HUD, Multiplayer, Comic Library, Monster Forge, and offline support.

# 2.13.4

- Tank movement stops at the safe edge of the battlefield or opposing tank, consuming a move only if actual movement occurs.
- Record each scoring hit and display a floating point value rising toward the screen ceiling, including cluster impacts, beams, mines and self-hits.
- Battlefield occupies the full screen, with compact translucent overlays and no permanent weapon loadout panel. Camera fits the full terrain without stretching it.
- Preserve 132 weapons, knockback, precise sliders, multiplayer, existing saves, Monster Forge, Comic Library and offline support.

# 2.12.1

- Removed selectable weapon-pool modes. Every new Tank Tactics match now randomly draws ten weapons for each player from the complete 132-weapon catalogue.
- Added deterministic impact knockback. Strong hits can push a tank and briefly bounce it into the air; the final position changes gameplay, remains inside battlefield boundaries, and survives saves and multiplayer sync.
- Added precise left/right step buttons beside angle, power and movement-distance sliders, with 1-degree, 1-percent and 1-tank-length steps. Original sliders and number inputs remain.
- Preserved legacy saved ammunition, the four player-controlled moves, scores, mine ownership and the other Arcade games. Expanded tests cover motion, boundaries, old saves, UI controls, mobile layout and real multiplayer.

# 2.12.0

- Expanded Tank Tactics from 84 to 132 weapons. All 132 are included by default in new games and multiplayer matches.
- Added 48 kid-friendly weapons in eight collections: food, school, toys, sports, backyard, household, gross-out and science.
- Made 26 original weapons more playful with new display names, icons, descriptions and effects while retaining their saved-game IDs, damage and trajectories.
- Added weapon-specific and family-specific Canvas projectile/impact signatures, lightweight themed particles, varied synthesized sounds and distinct terrain profiles for the 48 additions.
- Added a Test Range with unlimited practice shots and Reset Terrain, plus optional Original 84 and Extra Silly mixes for new local matches.
- Preserved save and room formats, engine determinism, existing 84 weapons' mechanics, and the 2.11.0 Arcade house icons and Retro Vault.
- Validated 132 weapon drawings, deterministic terrain and scoring, genuine saves, mobile/desktop layouts, Internet/Nearby play and offline manifest checks. See [2.12.0 test report](docs/arcade-stress-test-2.12.0.md).

# 2.11.0

- Added Retro Vault: 26 original classic-inspired browser games, including 14 action games and 12 puzzle games. The existing 49 activities remain present.
- Added Bluetooth/USB gamepad controls through the browser Gamepad API, with vault selection, directional movement, A/B actions, Start pause/resume and user-remappable buttons.
- Added touch D-pad, action buttons, swipe controls for board games, keyboard equivalents, responsive desktop/mobile play and local saved progress per game.
- Added offline manifest entries and an independent real-browser retro QA workflow. No proprietary game data, ROMs, or external runtime requests are included.

# 2.10.2

- Fixed Time Master's shrunken, top-left clock drawing by rendering in the
  actual canvas backing coordinates even after a graphics-context reset.
- Enlarged the analog dial on phones and removed competing JS/CSS face sizes.
- Added real-browser geometry and context-reset checks across phone, desktop,
  landscape and high-density displays.

# 2.10.1

- Made Trolley Trouble track cards directly selectable and removed duplicate route buttons. Extra choices such as the emergency brake and random draw remain available.

# 2.10.0

- Added Train Trouble with 28 dispatcher jobs, generated fresh tracks, signals,
  coupling, repair stops, cargo routes, route assistance and engine paint.
- Added three bundled cartoon crash movies with sound, Skip and Replay controls,
  plus MP4 and WebM formats for offline playback across browser codecs.
- Added Trolley Trouble as a separate mode, with 36 dilemmas that change the
  facts before each choice and show its consequence without moral scores or
  follow-up questionnaires.
- Added Robot Workshop with 30 logic missions, three generated difficulty levels
  and free building. Tap, drag or use the keyboard to connect AND, OR, NOT and
  XOR gates; all switch combinations are checked and equivalent circuits pass.
- Preserved full new-game state, undo, progress and private local saves through
  reloads and shared Internet/Nearby control transfers.
- Added correct byte-range responses when seeking cached offline movie files.
- Expanded activity, menu, Worker, transport and offline checks for 49 activities.

# 2.9.0

- Added Picnic Heist under Bug Squish's new Be the bugs option, with one or
  two bugs, crumb carrying, hiding, warning swats, dash, shields and new picnics.
- Fixed Solitaire and Regex Lab callbacks that prevented Arcade autosaves.
- Kept rejected or incompatible saves intact and offered Retry or Start Fresh,
  instead of reporting success and replacing them with a fresh game.
- Kept legacy games and Chess playable when browser storage is unavailable.
- Made Chess move history show the selected board position alongside its move
  controls and list, with layouts for phones and wide screens.
- Preserved later Chess moves when an attempted move from a past position is
  illegal; branching now starts only when a legal move is played.
- Made setup menus scroll on short screens in Make 10, Jigsaw, Memory and
  Minesweeper so their lower controls remain reachable.
- Prevented a Minesweeper startup resize from rendering an uninitialized grid,
  preserving the initialized board through subsequent rotation.
- Added validation when Nearby restores saved shared-activity rooms, preserving
  the current session when a damaged checkpoint is rejected.
- Replaced slogans and implementation wording with useful instructions across
  21 activity pages.
- Expanded browser and model stress checks for all enabled activities, saved
  progress, control races, room membership changes, full Tank Tactics matches
  and repeated save/reload cycles.

# 2.8.7

- TV defaults to a 480p preference and remembers quality settings, with actual resolution shown.
- Added startup stages, candidate progress, playback-link and buffering messages.
- Reused short-lived account-specific metadata/source checks and prefetched selected episodes without adding torrents.
- After failed preparation, refreshed ready copies and tried another verified copy of the same title/episode without adding another uncached torrent.
- Preserved retry after transient failures and all 2.8.6 game changes; refreshed the offline release.

# 2.8.6

- Added font size and font face controls, Select All and Copy to Typing.
- Prevented duplicate direct-page Home navigation while preserving native and persistent-shell routes.
- Replaced the Face Lab size slider with a size button, preserving existing saved sizes, undo and pinch sizing.
- Retained the published Dots/menu fixes, centered clock and Young Kid Trivia; refreshed the offline release and Arcade update date.

# 2.8.5

- Added a Dots pause menu with Resume, New Game, Save, Load and Back to Arcade.
- Added missing Back to Arcade choices in game setup and pause menus, preserving the current game and persistent shell navigation.
- Matched the clock drawing buffer to the displayed face so it stays centered and correctly sized on phones, rotation and saved-game restores.
- Added Young Kid Mode to Trivia with 36 spoken picture questions, replay, spoken feedback and a large next-question arrow; no reading is needed to answer.
- Retained existing trivia categories, saves and Internet/Nearby play, and refreshed the offline release.

# 2.8.4

- Removed the floating multiplayer globe from all 34 shared games and activities.
- Added Internet / Multiplayer to existing menus and a compact menu on the existing Home control where no in-game menu existed.
- Kept multiplayer accessible to observers without changing the controller's setup, pause state or game, including while reconnecting.
- Added keyboard focus, Escape and Resume handling, and a menu on Music Maker's portrait rotation screen.
- Preserved Internet/Nearby room routing, saves, competitive games and Upwords board/drag fixes; regenerated the offline snapshot.

# 2.8.3

- Kept the Upwords board fixed while draft previews and error messages change.
- Matched drag highlighting and release to the visible tile center, including the tile displayed above a touch pointer.

# 2.8.2

- Enlarged the Upwords board by removing persistent rules and empty preview text, shrinking scores and consolidating Play, Undo, Clear, Swap and Pass into one compact row.
- Added mouse/touch/pen dragging from rack to board, repositioning unplayed tiles, returning them to the rack, and rearranging the rack. Canceled and invalid drops preserve the draft.

# 2.8.1

- Corrected ten omitted two-letter words, including UN, using a reproducible short-word audit. Upgraded existing saves and rooms to the expanded dictionary.
- Fitted Upwords board, rack and move controls to phone and landscape viewports. Word checker and recent turns open as overlays.

# Changelog

## 2.8.0 - 2026-10-29

- Added Upwords with 10x10 letter stacking, seven-tile racks, all-crossword
  validation, score previews, Qu and seven-tile bonuses, swaps and passes.
- Bundled a pinned 127,350-word Arcade English dictionary with listed
  inflections, reproducible source generation and redistribution notices.
- Added computer difficulty choices, local pass-and-play with a rack privacy
  screen, draft-preserving saves, rack shuffle, keyboard input and board zoom.
- Added authoritative two-player Internet/Nearby rooms with private racks,
  versioned dictionary checks, reconnects, turn alerts and mutual rematches.
- Preserved local games across room entry/exit and protected against stale
  network replies, outdated move dialogs and hidden hotseat draft disclosure.
- Updated the catalog, offline snapshot, Worker deployment dependencies and
  engine, client, multiplayer and actual-browser verification.

## 2.7.3 - 2026-10-13

- Added explicit weapon-specific excavation profiles instead of a shared scaled crater.
- Corrected continuous tunnel/carver depth, single-charge drill behavior, beam soil penetration, and delayed mine terrain ownership.
- Replayed exact per-effect ground changes and simulated burst/cluster shells and branching lightning chronologically.
- Added same-scale terrain profiles in the weapon picker; fire and electrical effects no longer mimic explosive soil removal.
- Preserved old saves, all weapon IDs, scores, movement limits, landscape and multiplayer.

## 2.7.2 - 2026-10-13

- Replaced repeated weapon-family symbols with 84 individually composed drawings;
  shape uniqueness is tested without labels or color differences.
- Increased explosion excavation independently of damage, with deeper, wider
  craters, exposed-earth scars, larger impact effects, debris and recoil.
- Fixed projectile-trail interpolation and tank support during animation. Added
  a short power-sensitive aiming guide without giving away the landing point.
- Added a Landscape/fullscreen button, graceful rotation-lock fallback and a
  saved local wide-view preference. Keep movement distance available in narrow
  landscape and prevent header overlap on phones.
- Preserve existing weapon IDs, scores, ammunition, local saves, authoritative
  Internet/Nearby rules, all other activities and the movable multiplayer globe.

## 2.7.1 - 2026-10-13

- Made the multiplayer globe draggable with mouse and touch, with arrow-key
  movement and normal tap/Enter/Space activation preserved.
- Remember its position separately per activity, prevent automatic placement
  from overriding it, and keep it within the visible viewport after resizing
  or rotation. Preserve room authority and local-save protection.

## 2.7.0 - 2026-10-12

- Added Tank Tactics: destructible flat, hilly or random terrain, chosen tank
  colors, no wind, adjustable angle and power, and 84 differentiated weapons
  with matching icons and animated projectile/impact effects.
- Deal ten distinct random single-use weapons per tank. Damage increases scores;
  self-hits award the opponent. Higher points after ten shots each wins.
- Added four optional moves per tank, each up to five tank lengths, without
  using a shot. Mines and terrain changes remain part of the saved game.
- Added computer and same-device play, exact local autosaves, and dedicated
  authoritative Internet/Nearby rooms with reconnects and mutual rematches.
- Extended the catalog, shell invitations and offline release while preserving
  the existing activities, saved games, transports and Android wrappers.

## 2.6.5 - 2026-10-11

- Alphabetized the game and activity menu by default in web and Android.
- Added live search by name or category, combined with existing menu filters.
- Added Recently used: the last ten distinct activities opened on this device,
  newest first, with restart/offline persistence and a session-only fallback
  when storage is unavailable. Shell links and invitations also count.
- Preserved Home focus after refreshing or reordering the menu and refreshed
  the verified offline release. No Android rebuild is required.

## 2.6.4 - 2026-10-11

- Expanded all 68 Mad Libs stories while keeping blanks in every sentence.
- Replaced character, helper, goal, solution and reward requests with normal
  parts-of-speech prompts. Each story now uses 12 supplied words.
- Added versioned story compatibility so completed old stories retain their
  answers and unfinished stories keep compatible words without treating old
  mission phrases as adjectives or nouns. Retained capitalization/read-aloud.
- Prevent restored stories from moving the cursor back to the first word during editing.

## 2.6.3 - 2026-10-11

- Fixed Mad Libs answer case in the generated story, including sentence and
  quote starts, ordinary character descriptions, and preserved names/places.
  Raw entered answers and old saves remain intact.
- Connected Mad Libs and Adventure narration to the existing Android native
  speech bridge as well as browser speech, with cancellation on Stop/exit.
- Fixed the Tic Tac Toe browser test's winning-round reset race. Winning
  board, score, next-round and reconnect assertions remain enforced.

## 2.6.2 - 2026-10-11

- Rewrote all 68 Mad Libs plots around more familiar situations. Each sentence
  includes blanks, and fixed prose is about 65% shorter overall.
- Added six choices per story for characters, goals, fixes, rewards and final
  lines, with contextual Ideas and an optional title.
- Preserved old saved answers, tested actual reloads and shared control, and
  fixed long-answer wrapping on small screens. Refreshed the offline release.

## 2.6.1 - 2026-10-08

- Rewrote all Adventure scenes in simpler, shorter prose with grounded
  household problems and deadpan dialogue. Preserved the branch graph,
  inventory effects, 30 decisions per run, and eight endings.
- Limited reading pages to 70 words while retaining measured screen fit.
- Added automatic progress saves, Continue/New Adventure, confirmed restarts,
  exact run/history restore, and Arcade save integration. Storage failures and
  incompatible/corrupt saves are reported without blocking play.
- Added source and actual browser save/reload checks and refreshed the complete
  offline snapshot and downloadable web release.

## 2.6.0 - 2026-10-08

- Added Logan and Jenkins: Operation Giggle and made Arcade its canonical
  maintained source. Reviewed story continuity, branching, Back behavior,
  narration, mobile pagination, and lifecycle before integrating it.
- Added TV with fixed alphabetized show/movie presets, season/episode selection,
  automatic next episodes, fullscreen playback and a screen-filling fallback.
- Reused the existing TorBox service and isolated browser-encrypted remembered
  keys from Arcade saves and rooms. Added Forget and clear offline/unsupported
  origin feedback. TV requires Internet; the story remains fully offline.
- Preserved the prior 43 online entries and updated the verified offline bundle.


## 2.5.0 - 2026-10-03

- Added Internet and Nearby shared rooms to the 34 activities that lacked an
  online mode. All 43 enabled entries now have an online path: eight competitive
  games, 34 shared activities, and Arcade Chat. Backyard Baseball stays disabled.
- Added one-controller shared play with room codes, live accepted checkpoints,
  visual updates, explicit control passing, offline-controller recovery, and
  restoration of each browser's local activity when it leaves the room.
- Added automatic control handoff to Make 10, Blackjack, Shuffleboard, and
  Bowling when their configured local players match the room roster. Other
  shared activities use explicit passing. Observers see the controller's moves
  and animation without running a competing simulation.
- Bounded and compressed shared checkpoints and canvas previews. Music Maker
  now shares live note events, backing selections, and compact voice-loop copies
  while preserving full-quality local recordings and local audio preferences.
- Added image attachments to Arcade Chat through file selection, clipboard
  paste, and drag/drop, with adaptive compression, preview/remove, captions,
  image-only messages, an accessible larger viewer, and reconnect history.
- Validated chat raster signatures and dimensions, bounded image/history sizes,
  rejected SVG and external image URLs, and deduplicated retries after a lost
  HTTP response. Image-only messages retain incoming sounds and notifications.
- Repaired competitive-room acknowledgement and stale-response races, disabled
  competing input while an online move is pending, and preserved authoritative
  state across reconnects and presence-only updates.
- Made Sorry card/no-move boundaries visible to other players and extended
  Nearby validation for those phases. Repaired Monopoly validation for animated
  rolls and chained movement to Jail.
- Kept Sorry destination markers above overlapping pawns so valid move targets
  remain tappable on desktop and touch screens.
- Added shared adapters for Simon, Hangman, Jigsaw, Make 10, Trivia, and Music
  Maker to preserve phase, accepted input, completed states, private drafts,
  audio, and compact media during observation and control transfer.
- Repaired narrow portrait and short landscape layouts, controls, boards, and
  keyboard handling across the Arcade, including Chat, Chess, Make 10, Math,
  Maze, Time, Monopoly, Sorry, Bowling, and Typing. Added native desktop typing,
  cursor editing, and complete-emoji deletion regressions.
- Repositioned shared-play/settings controls to avoid game controls, including
  final collision fixes in Checkers, Maze, Simon, and Mini Golf.
- Preserved shared canvas aspect ratios and rendered Shuffleboard checkpoints
  at each observer's own viewport size, with a readable Home/title layout.
- Kept decorative confetti out of shared canvas previews and preserved the
  visible Make 10 celebration, Balloons scenery, and Orb Slicer status display.
- Preserved completed rounds and zero lives when Orb Slicer, Bounce Boxes, and
  Shuffleboard pass control or reload, including visible game-over menus and
  winner announcements on observers.
- Repaired the Chat sound/notification button spacing in short landscape views.
- Separated Typing's character count from its title on narrow screens, including
  long counts, while keeping the keyboard and editing area accessible.
- Initialized each Nearby data channel once, preventing a duplicate native-open
  callback from disconnecting a newly paired player through replay protection.
- Added repeatable desktop/mobile browser tests against actual Worker
  HTTP/WebSocket rooms, shared-state and recovery checks, image tests, an
  all-catalog visual sweep, and CI coverage for local WebRTC without Internet
  signaling. Browser evidence is retained by CI.
- Final release validation, refreshed offline snapshot, and deployment checks
  are recorded in `docs/arcade-stress-test-2.5.0.md`.

## 2.4.2 - 2026-09-17

- Fixed online Memory so all players see each card as it is flipped, including
  non-matching pairs and three-card attempts, before the cards turn back over.
- Kept scoring and turn changes at the end of the attempt. Only the current
  player resolves it; other devices cannot advance the game or double-count it.
- Preserved in-progress reveals on reconnect, handled slow acknowledgements,
  and added an explicit tap-to-retry path after an interrupted resolution.
- Extended the Nearby Memory validator and browser regressions to cover live
  reveals, illegal flips, recovery, guest turns, and matching through completion.
- Refreshed the hash-verified offline snapshot and service-worker release.

## 2.4.1 - 2026-09-07

- Added two-player Guess Who with 24 original illustrated characters, the shared
  Arcade theme, and automatic Internet or Nearby multiplayer transport.
- Kept secret character choices with the room authority. Public HTTP, WebSocket,
  and Nearby snapshots expose only the viewer's own choice until the round ends.
- Added 21 canonical yes/no questions, custom questions with Yes/No/Not sure
  replies, manual card elimination, local undo, portrait inspection, and optional
  automatic elimination from the player's own built-in clues.
- Added server-checked turns and guesses, wrong-guess losses, resignation,
  shared scores, and mutually approved rematches with alternating starters.
- Added locked names and choices, browser-local seat/notebook recovery,
  reconnect/polling fallback, and safe handling of simultaneous choices/votes.
- Integrated the catalog, Nearby invitations and session scores, turn chimes,
  notification controls, and the hash-verified offline snapshot.
- Added model, Nearby, Durable Object HTTP/WebSocket, client regression, and
  two-browser responsive-layout tests without changing other games' rules.

## 2.4.0 - 2026-09-01

- Turned the Arcade index into a persistent, same-origin shell that opens games
  in a full-viewport iframe while keeping the player session and WebRTC peer
  connections alive across Arcade Home, browser Back, and game changes.
- Added the shared `ArcadeMultiplayer` bridge and automatic transport selection.
  Existing Multiplayer choices use Cloudflare normally and use Nearby Arcade
  while an index-level connection is active. Active rooms stay pinned to their
  original authority and never silently migrate after a connection failure.
- Added browser-only Nearby Arcade for up to eight reserved members using a
  host-authoritative WebRTC DataChannel star topology with no STUN, TURN,
  Cloudflare, Android-native API, or Internet signaling dependency.
- Added fully offline offer/answer pairing with bundled QR generation and
  decoding, camera and image scanning, copy/paste fallback, expiring secret
  tokens, protocol version checks, and automatically reassembled sequential QR
  frames for large signaling payloads.
- Added persistent cryptographic browser identities, host-locked unique
  nicknames and emoji avatars, reconnect proofs, reserved departed identities,
  presence, joining locks, host removal controls, and session checkpoints.
- Kept Nearby Arcade sessions separate from individual game rooms. Paired
  devices can accept friendly invitations and move among Chess, Sorry,
  Monopoly, Memory, Tic Tac Toe, Dots, Checkers, and Arcade Chat without
  pairing again or adding a per-game Nearby mode.
- Reused strict authoritative Chess rules in the Nearby host and added exact
  semantic transition validation for Memory, Tic Tac Toe, Dots, Checkers,
  Sorry, and Monopoly, including locked nested identities, turns, legal game
  actions, completion, bounded state, compare-and-swap versions, presence, and
  reconnection. Nearby Sorry and Monopoly randomness is host-originated rather
  than accepted from the acting player.
- Added an incoming-message chime to Arcade Chat with a persistent mute control,
  plus gesture-enabled desktop notifications for new messages while Chat is in
  the background. History, reconnect replay, and a player's own messages do not
  trigger duplicate alerts.
- Added Arcade-wide multiplayer turn alerts for Chess, Sorry, Monopoly, Memory,
  Tic Tac Toe, Dots, and Checkers. A two-note chime plays only when canonical
  room authority newly passes to the local player; retained multi-step turns,
  reconnects, stale snapshots, and duplicate HTTP/WebSocket updates stay
  silent. Arcade Settings provides a persistent sound toggle and explicit,
  background-only Windows/desktop notification opt-in. Direct game links use
  the same shared alert service.
- Advanced the PWA service-worker release so already-prepared browsers
  automatically stage the new hash-verified offline snapshot on their next
  update check while keeping the previous snapshot safe until validation.
- Added session-level reactions with rate limiting, Arcade Stars, friendly room
  names and mascots, joining feedback, multiplayer game invitations, and
  Surprise Me selection without creating accounts or public matchmaking.
- Added an installable browser PWA and an Offline Ready flow backed by the
  generated hash manifest. New snapshots are staged and verified completely
  before activation, interrupted updates retain the last working snapshot, and
  Nearby/offline operation blocks required Internet traffic.
- Bundled all QR dependencies locally, extended the generated offline archive
  to include the shell and Nearby modules, and added browser-facing status,
  progress, network mode, and storage-persistence handling.
- Updated the Android wrapper for persistent-shell Back/Home behavior, QR camera
  permission, exact archive-bound offline readiness, and archive networking
  that pauses throughout Nearby sessions, while keeping Nearby available to
  ordinary browsers without the APK.

## 2.3.0 - 2026-08-31

### Web update - 2026-09-01

- Restored the normal Windows and Android system keyboard for text entry across
  the Arcade, removing the shared and Sorry-specific HTML keyboards.
- Reworked online Chess joining into a dedicated, responsive room-code pane
  with a large native input and submit-time validation that preserves IME input
  order.
- Corrected Chess startup so the Local, CPU, and Online choices always appear
  before any saved online room is resumed. Saved rooms now require an explicit
  Resume Room selection.
- Removed Backyard Baseball from the published catalog and offline archive.
- Made Chess opponent pieces face the opposite player by default only in local
  same-device PvP. CPU and online play now default to upright pieces, with a
  separate persistent override retained for every mode.
- Added reconnecting online rooms to Sorry, Monopoly, Memory, Tic Tac Toe,
  Dots, and Checkers while preserving their existing local play modes.
- Added Arcade Chat, a live multi-user room with nicknames, room codes,
  presence, reconnect support, and safe real-time messages.
- Extended the Cloudflare Worker with reusable, versioned multiplayer rooms,
  durable seat ownership, presence, bounded state, and reconnect tokens.
- Added a source-controlled GitHub Actions release workflow so tested Worker
  changes deploy automatically without storing Cloudflare credentials in the
  repository.

- Made the Android wrapper GitHub Pages first, with a complete staged,
  hash-validated, atomic last-known-good offline archive and fast failure
  fallback.
- Improved Arcade menu title sizing and two-line layout across realistic phone
  portrait and landscape sizes.
- Redesigned Blackjack as a quicker, polished casino table, repaired its
  landscape layout, and added persistent player-approved loans with per-round
  compound interest and partial repayment.
- Reworked Face Lab into a responsive, touch-friendly customization studio.
- Added server-authoritative, reconnecting online Chess through the project's
  Cloudflare Worker and Durable Object, while retaining local PvP and every CPU
  difficulty.
- Simplified Chess setup, moved secondary options into Settings, and added a
  persistent opponent-piece orientation preference.
- Made Sorry card and pawn interactions direct and discoverable, including
  interactive 7 splits, 11 swaps, Sorry bumps, and the positive-card start
  house rule.
- Added Solitaire Parlor with Klondike draw 1/3, Spider 1/2/4 suits,
  FreeCell, Pyramid, hints, undo, statistics, and autosave.
- Added Regex Lab with Match Hunt, Pattern Forge, Repair Shop, and timed Regex
  Rush across four generative difficulty levels.
- Established a new Android release signing identity. Devices with an older
  differently signed build require a one-time uninstall before installing
  2.3.0; retained signing credentials allow normal in-place updates afterward.
- Updated release, backend, build, metadata, and operational documentation.

## 2.2.0 - 2026-08-29

- Switched the Android wrapper to load the GitHub Pages arcade by default.
- Added site-wide service-worker caching for offline recovery.

## 2.1.0

- Added native offline text-to-speech support and WebView recovery hardening.

## 2.0.1

- Added external-folder recovery and WebView lifecycle hardening.
