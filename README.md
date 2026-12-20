# Family Arcade

**Android APK 2.5.0:** [Download the signed APK](releases/Arcade-v2.5.0.apk). Install over 2.4.0 once. In the native app's Arcade Settings → Manage Games, pinning is now optional, Refresh Online checks native APK updates, and Install / Update APK Shelf downloads the latest stable Shelf from the APK library. [Android wrapper details](android-wrapper/README.md).

The production arcade is served from this repository at
[to-shreds.github.io/arcade](https://to-shreds.github.io/arcade/).

To keep a copy of the web files, open **Arcade Settings → Download Arcade
files** or use the [Arcade ZIP](https://codeload.github.com/to-shreds/arcade/zip/refs/heads/main).
Extract the ZIP, serve the extracted folder over HTTP, and open its home page.
For example, run `python3 -m http.server 8787` in that folder and open
`http://localhost:8787/`. To play offline on the same device, use the Offline
button in the hosted Arcade before disconnecting.

GitHub is the content source of truth. Each game lives in a self-contained
folder with its entry page, icon, and `game.json` metadata. `catalog.json`
powers the central menu, and the generated offline manifest describes the
complete web release.

## Automation Lab

Open Automation Lab on Arcade Home to build a small program with blocks, run it on a playground, and inspect each step. Start with **Free Build → Add Display**, or try one of the 15 Learn experiments. Your saved projects, 50 challenges, 15 debugging exercises and 12 examples are available in the activity.

See the [activity guide](automation-lab/README.md) and [verification report](docs/automation-lab/verification.md).

## Release 2.15.0

**Emulator City!** adds browser emulation, a game library built from
[`to-shreds/Misc/ROMs`](https://github.com/to-shreds/Misc/tree/main/ROMs),
local Bluetooth controllers, private remote-play invitations, saved progress,
and console-specific native cheats. N64 is the primary verified system.
The host runs one emulator; guests receive its video and sound and send their
controller inputs. The existing Retro Vault remains a separate activity.

Open **Emulator City!** on Arcade Home. Pair controllers through the
device’s Bluetooth settings, press a button on each, and assign player slots
in the Retro menu. Use **Download for offline** for each ROM and its console
engine before going offline. Private Retro rooms require Internet access.

See the [Retro guide](retro/README.md) for ROM folders, GameShark/Game Genie,
BIOS files, supported engines, and current device limitations, and the
[verification report](docs/arcade-stress-test-2.15.0.md) for measured coverage.

## Release 2.14.4

The offline **Encyclopedia** has **1,681 reviewed articles**, including each
U.S. state and expanded coverage of wildlife, community jobs, spaceflight,
and inventions. The **Dictionary** shares **4,544 headwords** with article
definitions. Both are on Arcade Home in the web and existing Android app.
See the [verification report](docs/arcade-stress-test-2.14.4.md).

## Release 2.14.3

The offline **Encyclopedia** has **1,359 reviewed articles**. This edition
expands habitats, wildlife, machines, geography, structures, sound, language,
libraries and museums. The **Dictionary** has **3,031 headwords** shared with
article definitions. Find both activities on Arcade Home in the web and
existing Android app. See the [verification report](docs/arcade-stress-test-2.14.3.md).

## Release 2.14.2

The offline **Encyclopedia** has **1,224 reviewed articles**, including a new
Ecosystems category and more on familiar machines, places, and math. The shared
**Dictionary** has **2,168 headwords**, with common vocabulary and phrases as
well as terms from articles. Both activities are available from Arcade Home on
the web and in the existing Android app. See the
[verification report](docs/arcade-stress-test-2.14.2.md).

## Release 2.14.1

The offline **Encyclopedia** now has **1,006 reviewed articles in 41 subjects**,
including 116 country profiles. It covers topics such as marine wildlife,
space missions, food science, computing, world history, art, music and
everyday machines. The shared **Dictionary** has 780 headwords and 917
definitions. The collection contains 3,019 questions that lead to related
articles. The web preview and Windows wrapper use the same offline collection.
See the [verification report](docs/arcade-stress-test-2.14.1.md).

## Release 2.14.0 preview

**Encyclopedia** and **Dictionary** share an offline reference collection for
ages 8–9. The first reviewed collection contains 127 articles, 271 headwords,
382 follow-up questions, and 13 quizzes. Search accepts questions, terms, and
many common spelling errors. Browse by topic or letter, look up a word
without leaving an article, and save favorites and words on the device.
Read-aloud requires a suitable device voice. This pilot is the start of the
larger collection described in the [work specification](docs/WORK-HANDOFF-ENCYCLOPEDIA-WINDOWS.md).

**Mouse Lab** teaches clicks, holding, dragging, drawing, scrolling and
simulated desktop tasks. It includes touch and keyboard alternatives and
saves lesson progress locally. Minesweeper supports right-click flagging.
See the [mouse audit](docs/arcade-mouse-audit.md) for tested paths and gaps.

The [Windows preview](windows-wrapper/README.md) packages vetted offline
activities and puts parent settings and password-protected Exit in a native
toolbar. Its package and policy checks were built from source. Windows
desktop acceptance is tracked separately in the handoff.

## Release 2.13.6

**Tank Tactics** now makes every weapon launch along a visible gravity-driven
arc. All twelve energy weapons that formerly fired instant straight rays now
lob glowing payloads; their special effects happen on landing. Their original
IDs, individual ranges, and distinct impact/terrain characteristics remain.
Aiming previews and CPU opponents use the same arcing physics.

Individual damage numbers drift upward in 8.4 seconds instead of 2.1 seconds,
and continue moving even when the next turn begins. All 132 weapons, full
battlefield HUD, saved matches and multiplayer remain supported. Comic Library
large-file support, Monster Forge, and the rest of Arcade remain unchanged.
See [Tank verification](docs/arcade-stress-test-2.13.6.md).

## Release 2.13.5

**Comic Library** no longer rejects CBZ and PDF files at 150 MB or
CBZ archives exceeding 750 MB of total expanded images. A ZIP64-capable
random-access reader now opens CBZ files by extracting only selected pages;
PDF.js reads Blob byte ranges instead of copying the entire PDF into memory.
Larger-than-GitHub-limit books can be uploaded as consecutive raw 24 MiB
parts to `Misc/cbz` and appear as one volume in the bookshelf. The
included `split-book.py` helper produces the parts. Existing bookmarks,
offline files, Android picker, Arcade menus, Tank Tactics 2.13.4 and all
other game saves remain intact. See `comic-reader/README.md`.

## Release 2.13.4

**Tank Tactics** now stops overlong movement at the battlefield edge or the other
tank, rather than discarding the requested move. Each scoring impact produces
its own floating damage number, including cluster hits and mines. The entire
terrain fits inside a battlefield-first full-screen stage, while translucent
score and control overlays keep the controls accessible. The 132 weapons,
knockback, precise aim steppers, multiplayer saves, Comic Library and Monster
Forge stay intact. See [verification](docs/arcade-stress-test-2.13.4.md).

## Release 2.13.3

**Comic Library** now opens the Android file picker without a restrictive MIME
filter, allowing local CBZ files to be selected even if Android does not
recognize their file type. The reader still checks CBZ/PDF extensions after
selection and rejects unrelated files. Existing PDF behavior, reading progress,
offline copies and games are unchanged. Browser checks now exercise the actual
Open File button and verify invalid files are rejected.

## Release 2.13.2

Monster Forge now has 50 illustrated parts and six editable starter
creatures, larger previews, direct part editing and smoother drawing.
Existing monsters retain their original artwork. Mix new anatomy,
draw over it, save a collection and export 1800x1200 pictures.
See monster-forge/README.md for controls and compatibility details.

## Release 2.13.1

**Comic Library** adds a CBZ and PDF bookshelf to Arcade. It discovers public
books in `to-shreds/Misc/cbz` and opens locally selected CBZ and PDF files.
Both formats share full-screen page navigation, pinch zoom, fit page/width,
vertical reading, optional two-page landscape layout, bookmarks, last-page
resume, and per-book optional offline copies. Progress and saved books stay
on the device. The reader bundles its JSZip and PDF.js engines, does not upload
local books, and introduces no changes to shared games or multiplayer.
See [Comic Library](comic-reader/README.md) for use and limitations.

## Release 2.13.0

**Monster Forge** adds a full-screen creature-creation activity for Logan,
distinct from Silly Face Lab. Draw on a canvas with brush colors, optional
mirrored strokes and filled areas. Add, drag, rotate, resize, recolor and
layer 33 monster parts, or generate a surprise starting creature.
Use seven illustrated habitats and 36 drawing challenges, then name and save
creatures to a local collection. Evolve them into new variants or animate
them in a test chamber with roar, flames, slime, stomp and dance.
The activity is self-contained and uses Arcade's standard draft autosave,
with its monster collection stored locally in IndexedDB (or a smaller-capacity
localStorage fallback). The source is in [monster-forge](monster-forge/).
This release changes no existing game rules, saves, or multiplayer services.

## Release 2.12.1

**Tank Tactics** no longer asks players which weapon collection to use.
Every new match draws ten random weapons per player from all 132.
Strong explosions and other impacts can throw a tank sideways and make it
bounce; the resulting position matters for future turns and is preserved
in saves and multiplayer. Small impacts generally do not move tanks.
One-step arrow buttons next to angle, power and movement sliders make
precise aiming easier on mobile devices, without replacing the sliders
or the numeric angle/power inputs.

## Release 2.12.0

**Tank Tactics** now has 132 weapons. New matches use the whole arsenal by
default, with 48 food, school, toy, sports, backyard, household, gross-out and
science additions. Twenty-six originals have more playful names and visuals
without changing their damage or saved identities. Different shells, beams,
rollers, drills, mines, waves, builders and carvers get matching Canvas
projectiles, impacts and debris. The game retains its existing competitive
rules, autosaves, online rooms and offline support.

The Tank Tactics setup also offers Original 84 and Extra Silly for local
matches. The separate [Test Range](tanks/range.html) lets players try any
weapon without ammunition or turn limits. The [weapon catalogue](tanks/WEAPONS.md)
and [2.12.0 verification report](docs/arcade-stress-test-2.12.0.md) explain
the mechanics and test results.

## Release 2.10.2

**Time Master** now keeps the clock dial centered and full-size even when an
Android WebView resets the canvas drawing context. Phone layouts use a larger
dial without pushing the answer keypad off-screen. The drawing uses the real
bitmap dimensions at every render and CSS exclusively controls its screen size.
Existing modes, touch setting, saves and shared rooms are unchanged.

## Release 2.10.0

**Train Trouble** puts you in charge of junctions, signals and engines. Its 28
jobs build from a first delivery to cargo stops, coupling and workshop visits.
Fresh tracks generates more checked jobs. Pause, slow time, preview routes or
ask the game to set one. Finishing jobs earns engine colors. Crashes play short,
extravagant cartoon movies with visibly safe occupants, bundled for offline use.

Its separate **Trolley Trouble** mode offers 36 choices with changing facts,
including familiarity, responsibility, uncertainty and serious consequences.
Every relevant fact appears before the decision. There are no moral scores or
follow-up questionnaires.

**Robot Workshop** teaches wires and logic gates through 30 machine-building
missions. Build AND, OR, NOT and XOR circuits by tapping, dragging or using the
keyboard. Machines respond to the switches, and a complete test checks every
combination. Equivalent solutions work. Three endless difficulty levels and a
free workshop offer more building after the campaign.

Both games save progress and use Arcade's existing shared Internet/Nearby
controls. See the [release checks](docs/arcade-stress-test-2.10.0.md),
[Train Trouble](train-trouble/README.md) and [Robot Workshop](robot-workshop/README.md).

## Release 2.9.0

Bug Squish now lets you **Be the bugs** in Picnic Heist. Steer one bug or work
together with two, carry crumbs home, hide beneath leaves and dash away from
the swatter. The original squishing game is still available in the same menu.

This release also fixes Solitaire and Regex Lab autosaves and strengthens
saved-game recovery. Plain instructions replace slogans and technical wording
across 21 activities. Chess shows the board together with move history, and
short-screen setup menus keep their lower controls reachable.
The project-wide checks cover every enabled activity,
shared rooms, competitive games, saves, phone layouts and the offline package.
See the [release checks](docs/arcade-stress-test-2.9.0.md) for exact results and
the limits of device and account testing.

## Release 2.8.7

TV prefers 480p by default. Quality settings can be changed before or during
playback, and the selected or measured resolution is shown. Startup now shows
its actual stage, and the selected episode's source checks are prefetched while
browsing without starting downloads. Short-lived account-specific checks are
reused. Failed verification refreshes ready copies and tries another verified
copy of the same title/episode. See the
[release checks](docs/arcade-stress-test-2.8.7.md).

## Release 2.8.6

Typing has font size and font face choices, Select All and Copy controls.
Face Lab uses a size button instead of a slider. Existing text, saved faces,
shared play and the 2.8.5 menu, clock and kid Trivia fixes remain available.
See the [release checks](docs/arcade-stress-test-2.8.6.md).

## Release 2.8.5

Dots has a pause menu with Resume, New Game, Save, Load and Back to Arcade.
Game setup and pause menus now include their missing Arcade exits. Clock faces
use the actual displayed size, including phone layouts and saved-game restores.

Trivia's Young Kid Mode asks simple questions aloud and offers four picture
answers. Tap the speaker to hear the question again and the large arrow to
continue after an answer. It includes animals, familiar objects, colors, shapes
and counts up to four. Sound must be on and a device voice must be available;
the existing Android wrapper's voice bridge is supported. Existing trivia
categories, saves and shared play remain available. See the
[release checks](docs/arcade-stress-test-2.8.5.md).

## Release 2.8.4

Internet / Multiplayer now lives inside each shared activity's menu. Existing
menus gain an item; activities without a menu use their existing Home control
to open a compact menu with Resume, multiplayer and Arcade Home. Music Maker's
portrait rotation screen also exposes the menu. The floating globe is removed.

Room creation, joining, rejoining, passing controls and leaving still use the
current Arcade Internet or Nearby connection. Observers can open a local menu
without changing the controller's game. Menu navigation preserves local saves
and the persistent Arcade shell. See the [release checks](docs/arcade-stress-test-2.8.4.md).
Refresh Arcade and update its offline copy after publication.

## Release 2.8.0

**Upwords** adds a stacking word game with a 10x10 board, seven-tile racks,
stacks up to five high, and a preview of every word and its score. Play against
the computer, pass the device between two players, or use the existing
Internet/Nearby rooms. Online racks stay private. Local saves retain the board,
racks, bag, scores and unsubmitted move; room seats can be resumed.

The built-in **Arcade English** dictionary contains 127,350 listed words,
including inflections, and checks every crossing word without an Internet
lookup. The same fixed list and rules apply to both players. A word checker is
available in the game. See [Upwords](upwords/README.md) for rules, dictionary
provenance and controls, and [release checks](docs/arcade-stress-test-2.8.0.md)
for verification status. Refresh Arcade and update its offline copy after
publication. Existing Android wrappers use the web release without a rebuild.

## Release 2.7.3

Tank Tactics now connects weapon behavior to explicit terrain profiles: narrow
shafts, continuous trenches, shallow surface effects, deep craters and distinct
earth-building shapes. Actual terrain changes animate at their own impact times.
Cluster/burst shells share one simulation clock. Same-scale terrain sketches and
plain descriptions explain the result before choosing a weapon. Existing IDs,
saves, landscape mode, multiplayer and all other activities are retained.
See [Tank Tactics](tanks/README.md) and [checks](docs/arcade-stress-test-2.7.3.md).

## Release 2.7.2

Tank Tactics now has 84 distinct weapon drawings, much stronger terrain
excavation, visible exposed-earth craters, debris, recoil and improved shot
animation. The Landscape button prioritizes the battlefield and requests
fullscreen/rotation when supported; on a narrow phone it is the screen icon.
Existing saves, scoring rules, multiplayer and the draggable globe remain.
See [Tank Tactics](tanks/README.md) and the
[release checks](docs/arcade-stress-test-2.7.2.md) for details and test limits.

## Release 2.7.1

Drag the multiplayer globe out of the way with your finger or mouse. Its
position is remembered separately for each activity and kept on screen after
rotation or resizing. A normal tap still opens multiplayer. Keyboard users
can focus the globe and move it with arrow keys, then press Enter or Space.
The automatic placement no longer overrides a position you choose.

## Release 2.7.0

**Tank Tactics** adds a two-tank artillery game with 84 different weapons and
matching selector icons, projectile trails and impact effects. Choose tank
colors and flat, hilly or random destructible terrain. There is no wind.
Each tank receives ten distinct random single-use weapons. Adjust angle and
power, then fire; each player also has four optional moves of up to five tank
lengths. Movement keeps the turn and does not use ammunition.

Damage adds points. A self-hit adds points to the other player. Both tanks fire
all ten weapons, then the higher score wins; equal scores draw. Mines resolve
before the final score. Play against the computer, with two players on one
device, or in an Internet/Nearby room. Local games save terrain, ammunition,
scores and remaining moves; multiplayer rooms retain the accepted game and
reconnect identity. Room shots are calculated by the shared authority, and
rematches need both players. Existing turn sounds and desktop alerts apply.

See [the game rules](tanks/README.md), [weapon catalog](tanks/WEAPONS.md) and
[release checks](docs/arcade-stress-test-2.7.0.md). Refresh Arcade and update its
offline copy to get the new game. Existing Android wrappers use the same web
release without an APK rebuild.

## Release 2.6.5

The main menu starts in alphabetical order. Search updates the tiles as you
type and matches activity names and categories, alongside the existing type,
player-count and category filters. Clear search with the × button.

Choose **Recently used** from the order menu to see the last ten distinct games
or activities opened on this device, newest first. History stays in this app or
browser, survives restarts and works offline. Opening an activity again moves
it to the top. If storage is unavailable, history works for the current session.
Search and filters also apply to the recent list.

These changes reach the current Android app through its normal web update;
an APK reinstall is not needed. Refresh Arcade while online and update its
offline copy. For a manually selected local folder, extract the updated web
release into that folder. See [the 2.6.5 checks](docs/arcade-stress-test-2.6.5.md).

## Release 2.6.4

Mad Libs restores ordinary word prompts: nouns, adjectives, adverbs and verbs,
with familiar categories such as names, places, numbers and foods. Each of the
68 stories is longer, with 12 words to supply and blanks throughout. Players
no longer have to invent a cast, mission, solution or reward.

Completed older stories and answers remain available through versioned saves.
Unfinished old stories retain the first twelve words. All original answers
remain backed up in the save. The capitalization and narration fixes remain.
See [the Mad Libs notes](mad-libs/README.md) and
[the 2.6.4 checks](docs/arcade-stress-test-2.6.4.md).

## Release 2.6.3

Mad Libs now formats ordinary answers in lowercase within sentences, while
preserving names and places and capitalizing sentence starts. Entered words
and saved answers retain their original spelling for editing.

Adventure and Mad Libs use the Android wrapper's native text-to-speech engine
when available, with browser speech synthesis on supported browsers. Stop and
navigation cancel narration. Existing Android installations can read without
an APK reinstall. See [the 2.6.3 checks](docs/arcade-stress-test-2.6.3.md)
for compatibility details and verification limits.

## Release 2.6.2

All 68 Mad Libs stories now have shorter plots around familiar situations.
Every sentence has blanks, with less fixed text and choices for the cast, goal,
solution, reward, and final line. Ideas match each story. Original saved
answers and shared play remain supported; an optional title is also saved.
See [the Mad Libs notes](mad-libs/README.md) and
[the 2.6.2 checks](docs/arcade-stress-test-2.6.2.md).

## Release 2.6.1

Adventure now uses shorter, simpler scenes and dry family humor. Jenkins still
makes questionable plans, but the trouble comes from lost shoes, stuck drawers,
spilled supplies, and keeping Scarlett's surprise under wraps. The same 124
scenes, 30 decisions per run, and eight endings remain.

Reading pages contain at most 70 words and can be shorter to fit the screen.
Progress saves automatically, including the story recipe, inventory, exact Back
history, and reading position. Reopening offers Continue or New Adventure.
The save also participates in Arcade's saved-activity system. If browser
storage is unavailable, the game says so and keeps working for that session.
See [the 2.6.1 checks](docs/arcade-stress-test-2.6.1.md).

This release includes the Adventure and TV additions below.

## Release 2.6.0

Two solo entries join the existing 43 online games and activities:

- **Logan and Jenkins**: the reviewed Operation Giggle adventure from
  `Misc/AdventureGame`, now maintained in `adventure/index.html` here. It keeps
  the 124-scene story, eight happy endings, exact Back behavior, measured text
  pages, and optional narration. It works offline after the Arcade copy is
  prepared. Story recipe history stays local; it does not save an unfinished run.
- **TV**: a simple alphabetized preset list with Shows and Movies, season and
  episode choices, fullscreen playback by default, and automatic next episodes.
  The four original requested series use fixed identities to avoid remakes.
  The movie presets cover Disney animation, Pixar, Disney animated sequels,
  Jumanji (1995), and the Night at the Museum films. See `tv/README.md` for the
  exact catalog scope and playback behavior.

TV reuses the existing TorBox Web Player service for catalog/source preparation
and direct TorBox playback. Enter the API key in a password field. Optional
Remember encrypts it in a separate browser vault using a non-extractable device
key; Forget removes the saved key and ends the TV session. The service holds
an active key in process memory. Keys are excluded from Arcade rooms, saves,
exports, source code, and release archives. Browser encryption does not protect
against malicious code running on the same origin or someone using an unlocked
browser. TorBox can include account credentials in the owner browser's media
URL, as it does in the full player.

TV requires Internet and the hosted Arcade at
<https://to-shreds.github.io/arcade/>. The current TorBox service permits this
web origin. Downloaded localhost copies and the Android wrapper's local archive
origin are not authorized by that service; TV offers the hosted Arcade link.
The existing Android online mode uses the permitted web origin. Nearby's
no-public-network guarantee is preserved: disconnect Nearby to use TV.
Fullscreen and autoplay honor browser permissions; a screen-filling player and
an explicit play button handle browsers that reject those requests.

The 2.5.0 multiplayer behavior, saves, notifications, and retained APKs are
unchanged. The catalog now has 45 enabled entries, of which 43 have online rooms.
See [the 2.6.0 checks](docs/arcade-stress-test-2.6.0.md).

## Existing release 2.5.0

All 43 enabled catalog entries can use Internet or Nearby rooms. Eight games
retain their competitive multiplayer rules, 34 activities use shared controls,
and Arcade Chat provides a multi-user conversation. Backyard Baseball remains
disabled and is excluded from the supported release.

| Online mode | Entries | How people play |
| --- | ---: | --- |
| Competitive | 8 | Chess, Checkers, Dots, Guess Who, Memory, Monopoly, Sorry, and Tic Tac Toe use their existing seats, turns, and game rules. |
| Shared activity | 34 | One person controls the activity while the others see its state and animation. Players can pass controls without starting over. |
| Chat | 1 | Everyone can send text or compressed images to the same room. |

See [the release test report](docs/arcade-stress-test-2.5.0.md) for the complete
catalog mapping, reproducible checks, and the distinction between automated
browser coverage and physical-device testing.

### Shared activities

Open an activity and choose **Online multiplayer**. Create a
room, share its six-character code, and let other players join. The panel shows
who has controls and lets that person choose another member and **Pass
controls**. Rooms support up to eight members. The same UI automatically uses
Nearby while the Arcade's paired-device session is active.

Games marked **Co-op** accept simultaneous input from separate devices.
Balloons uses stable balloon IDs so two taps can only pop a balloon once.
Bug Squish (including two-bug Picnic Heist), Firefighter Frenzy, Monster
Dentist, Orb Slicer, Paint Lab, Emoji Jigsaw, Music Maker pads and Minesweeper
also accept guest gestures. Hold to flag a square. The room owner runs the
simulation and controls settings. Choose **Online multiplayer** to create or
join a room. All players should refresh the Arcade before using this feature.

Other **Shared** activities still pass controls between players. The current
controller's disconnected game also pauses until authority is recovered. A
connected member can take available controls when the prior controller is
offline. Leaving restores that browser's previous local activity and saves.

Make 10, Blackjack, Shuffleboard, and Bowling can hand controls to the next
player automatically when their local game has multiple players and that
player count matches the room roster. Seat order follows the room's player
list. Otherwise players pass controls themselves. Canvas observers receive
compressed images at the room's update cadence, so network animation can be
less sharp or fluid than the controller's local display.

Shared checkpoints have a 50 KiB encoded transport budget and an 8 MiB decoded
budget. Gzip and smaller canvas previews keep typical games within those
bounds. A drawing or media-heavy activity that cannot fit reports an error
instead of silently desynchronizing. Shared rooms protect control ownership,
activity identity, state versions, and transport bounds; they do not award
competitive Arcade Stars or independently verify every activity's rules.

Music Maker shares note events, backing selections, and compact recorded loops.
Its shared voice-loop copy uses up to six seconds of 4 kHz, four-bit audio; the
local autosave keeps the original recording. Audio playback still depends on
the receiving browser's media permission and user interaction.

### Chat images

Arcade Chat accepts an image from the **+** button, clipboard paste, or drag and
drop. Preview or remove it before sending, and optionally add a caption. Each
member receives the same image in the room history and can open a larger view.
Images use the existing room transport and require no upload service.

The browser accepts JPEG, PNG, WebP, GIF, and AVIF input, then compresses it to a
validated raster attachment of at most 24 KiB and 1280 pixels per dimension.
GIFs become still images. Source files must be at most 12 MiB and 40
megapixels. Recent chat history is bounded by 100 messages and 48 KiB overall,
so older text or images expire as new messages arrive. Reloading or reconnecting
restores the history that the room still retains. A retry after a lost response
does not duplicate an already committed message. Existing message chimes and
background desktop notifications also cover image-only messages.

## Nearby Arcade

Nearby Arcade connects browsers once at the main Arcade and keeps that
connection while players move among games. It is a transport for each game's
existing **Multiplayer** choice, not another game mode.

1. Put the prepared devices on the same Wi-Fi network or phone hotspot.
2. On the main Arcade, choose **Connect Devices**, then start or join Nearby
   Arcade and choose a nickname and avatar.
3. Scan the host invitation, then scan the guest response. The Arcade confirms
   when the devices are connected.
4. Open any enabled activity. Competitive games use their normal multiplayer
   setup; shared activities use **Play together**; Chat uses its room controls.
   Pairing is not repeated when players return home and open another game.

Internet is not needed during Nearby play. Each browser must first visit the
Arcade and complete **Make Available Offline** while it has Internet access. A
device that has never downloaded a website cannot open that site while offline.

Nearby transport is integrated with the 43 online catalog entries, using the
online modes described above. Local same-device play and CPU modes remain
available. Direct links such as `/chess/` also remain usable; without the
persistent Arcade shell they use Internet multiplayer through Cloudflare.

## Guess Who

Guess Who is a two-player game using the same Arcade rooms, connection bridge,
and visual theme as the other multiplayer games. Open its tile, create a room,
and share the six-character code. After the second player joins, the host starts
and each player privately locks a character. An existing Nearby connection is
used automatically; otherwise the room runs through Cloudflare.

Ask a built-in question for an automatic answer, or send a custom yes/no question
to your opponent. Flip cards manually, undo your last flip, inspect a larger
portrait, or enable automatic elimination from your built-in clues. A final
guess uses your turn, and a wrong guess loses the round. Rematches require both
players to agree, preserve the room's score, and alternate the starting player.

Names and secret choices cannot change during a round. The room authority keeps
both secrets, while each device receives only its own secret until the round
ends. In Nearby play, the host device is the trusted authority. Room credentials
and private card notes are saved in the browser; the **Resume saved room** button
restores the seat and asks the room authority for its current state.

The game uses the existing `ARCADE_ROOMS` Durable Object binding. Deploy the
updated Worker together with the web release; no new binding, migration, or
service account is needed. See [Guess Who implementation notes](guess-who/README.md)
for the protocol and test commands.

## Repository layout

- `index.html`, `arcade-shell.js`, and `arcade-shell.css`: persistent web shell
- `multiplayer/`: shared bridge, Nearby session, QR/WebRTC, room authority, and
  environment-neutral room models
- `catalog.json` and shared `arcade-*` files: catalog and common web behavior
- game folders: self-contained games and activities
- `android-wrapper/`: Android wrapper source and reproducible build helper
- `cloudflare/chess-worker/`: Arcade multiplayer Worker and Durable Object source
- `tools/`: release and offline-manifest utilities
- `releases/`: intentionally retained, installable release APKs
- `licenses/`: project and third-party notices
- `CHANGELOG.md`: release history and user-visible changes

## Persistent shell and shared multiplayer transport

`index.html` remains the top-level document after a game opens. The shell shows
the selected game in a same-origin, full-viewport iframe, so the Nearby WebRTC
connections, player list, invitations, and session score remain alive. Arcade
Home and browser Back close the game viewport without destroying the shell.
Games remain separate HTML applications and keep direct-link behavior.

`multiplayer/arcade-multiplayer.js` is the small game-side bridge. Inside the
shell it exchanges bounded, validated messages only with the same-origin parent
and routes the existing Arcade room HTTP and WebSocket operations through the
shell. Outside the shell, the existing Cloudflare requests continue normally.
The bridge also supplies the locked Nearby identity, connection status,
invitations, completion reporting, and shell-aware Home behavior.

Transport selection happens when a multiplayer room is created, joined, or
resumed:

- With an active Nearby Arcade session, room traffic uses `NearbyTransport`.
- Without Nearby Arcade, room traffic uses `CloudflareTransport` exactly as it
  did before this release.
- The chosen transport is pinned for the active room. A lost Nearby connection
  is reported and retried locally; the room is never silently moved to
  Cloudflare. An active Cloudflare room is likewise never migrated into Nearby.
- A saved Internet room is not resumed while Nearby is active, because doing so
  would make an Internet request from a Nearby game frame. The saved room and
  token remain intact, and the player can disconnect Nearby to resume it.
- Leaving the room clears that pin, so a future room uses the transport that is
  active at that time.

No game has separate Online and Nearby buttons. A small read-only status may
say `Nearby Arcade · 3 connected` or `Internet`, but connection management
belongs to the main Arcade.

### Multiplayer turn alerts

Competitive games and shared activities use the shared multiplayer bridge for
turn or control-transfer alerts. The bridge observes only a room snapshot
that the game has accepted from its authoritative room service. It dings when
turn ownership changes from another player to the local player, including the
first turn after a lobby starts. In a shared activity, the alert means that the
device has received controls. Reconnect replays, stale or duplicate
snapshots, and multi-step actions that retain the same player do not alert
again.

Turn sound is enabled by default and is primed by normal pointer or keyboard
interaction so it works under browser and Android WebView media policies. The
Arcade gear opens **Arcade Settings**, where turn sound can be muted and desktop
notifications can be enabled. Browser notification permission is requested
only from that explicit control (or the one-time prompt shown after joining a
multiplayer game). Desktop notifications appear only while Arcade is
hidden or unfocused and use fixed game/status text rather than player-supplied
content; room join codes are not shown on the lock screen. Browser permission,
Windows notification settings, and Focus Assist can still suppress an
operating-system notification. The Arcade page must remain open: this is a live
room alert, not Web Push, and a browser or mobile OS may suspend a backgrounded
page.

## Nearby design

Nearby Arcade uses data-only WebRTC with an authoritative host and a star
topology. Each guest connects to the host, and the host routes canonical room
state to the other participants. Peer connections use local host candidates
with an empty ICE server list, so Nearby runtime does not contact public STUN,
TURN, Cloudflare, or another signaling service.

Signaling is fully offline. The host and guest exchange a short-lived,
secret-bearing WebRTC offer and answer through QR codes. Payloads use compact,
URL-safe serialization and protocol `arcade-nearby` version 1. When a payload is
too large for one reliable QR code, the display rotates through numbered frames
and the scanner reassembles and verifies them automatically. QR generation and
the `jsQR` fallback decoder are bundled locally; `BarcodeDetector` is only an
optional fast path. Camera scanning, image import, and copy/paste fallbacks use
the same validated payload format.

One Nearby Arcade session contains members and zero or more game rooms. The
session persists while players switch activities. A Chess room, Sorry room, or
Chat room can start and finish without ending the underlying peer connection.
Friendly invitations let another paired device join a room without repeatedly
typing a room code.

The host binds each peer connection to a browser identity. The browser keeps a
cryptographically random identity and reconnect secret in IndexedDB, and proves
that identity when rejoining the same live session. Nicknames are normalized,
unique, and locked with the chosen avatar after admission. Games and Chat use
that host-owned member record and cannot override it with a `username` field.
Removed and disconnected identities remain reserved for the session. This is
normal family-room integrity, not an account system: clearing all site storage
allows a browser to appear as a new device.

The Nearby host is authoritative for membership, seat ownership, room status,
turn ownership, bounded actions, state versions, reconnection, and canonical
broadcasts. Chess runs the shared Chess engine and validates legal moves,
castling, en passant, promotion, endings, resignation, draw, and undo rules.
Memory, Tic Tac Toe, Dots, and Checkers validate each exact board transition.
Sorry validates the canonical deck and card consumption plus legal single,
split-7, switch, bump, Fire, and Ice resolutions. Monopoly uses explicit action
intents and validates its cash, deed, building, card, debt, auction, trade,
bankruptcy, turn, and completion ledgers. Nested player labels come from the
locked Nearby membership rather than peer-supplied names. The Nearby host also
originates Sorry's opening shuffle and Monopoly's opening decks, deeds, dice,
and card-specific rolls instead of accepting a player's chosen randomness.

The deployed Cloudflare generic-room service retains its compatible snapshot
contract for Internet play. The additional semantic validators run in the
Nearby host, before the shared room model commits or broadcasts a candidate.
An explicit player departure safely abandons an active generic Nearby game
instead of leaving an impossible turn or stale roster; the underlying Nearby
Arcade session remains available for the next game.

## Browser PWA and offline operation

The installable browser PWA uses `manifest.webmanifest` and a versioned service
worker snapshot. **Make Available Offline** downloads every file in the
generated `offline-manifest.json`, verifies its byte count and SHA-256 digest,
and reports progress. The new snapshot becomes active only after the whole
manifest validates. An interrupted or invalid update leaves the prior complete
snapshot available, and obsolete caches are removed only after a successful
replacement. The shell requests persistent storage where supported, but browser
storage can still be evicted by the operating system.

While Nearby or explicit offline mode is active, supported same-origin Arcade
requests are served cache-first and no Cloudflare room request is made. QR
libraries, icons, scripts, styles, and all supported game assets are included in
the generated snapshot rather than fetched from a CDN.

The Android app ordinarily opens the GitHub Pages production site, so web game
updates do not require a new APK. It also stages and validates a complete
app-managed snapshot of the site. Only a fully downloaded, hash-verified
snapshot becomes the last-known-good offline copy. If Pages is unreachable,
the connection is captive, or an update fails partway through, the wrapper
falls back to the previous complete snapshot while preserving WebView storage,
game saves, preferences, and statistics.

The generated manifest must be refreshed whenever deployable web content
changes:

```sh
node tools/generate-offline-manifest.mjs --version 2.6.0+20261008.1
```

## Practical browser limitations

- Camera scanning requires a secure HTTPS or installed PWA context and browser
  permission. Image import and copy/paste remain available when camera access is
  unavailable.
- Some Safari versions request Local Network permission. Guest, school, and
  hotel Wi-Fi may isolate devices from one another; a phone hotspot usually
  works better.
- With no public STUN or TURN service, pairing is deliberately limited to local
  network paths that the browsers expose. Browser privacy features may represent
  local candidates with mDNS names. Signaling rejects public, relay, and
  server-reflexive candidates; the supported paths are private IPv4,
  link-local addresses, IPv6 unique-local addresses, and mDNS host candidates.
  A network that exposes only globally routed IPv6 candidates is therefore not
  a supported Nearby path.
- A WebRTC connection cannot survive a full browser restart. The Arcade keeps
  session identity and host checkpoints, then offers a friendly re-pair flow.
  It does not attempt distributed host election or automatic host migration.
- Mobile browsers may suspend a backgrounded page. The host requests Screen
  Wake Lock while active where supported, but this is best effort.

## Android operation

Nearby Arcade is a browser feature and does not require the Android wrapper.
The wrapper supports the same persistent shell, camera permission for QR
scanning, shell-aware Back/Home behavior, and remote-first/archive-fallback
architecture.

## Building Android

See `android-wrapper/README.md`. Private signing keys and passwords are never
stored in this public repository. `releases/` retains previous installable
wrapper releases. This web release does not require a new APK because the
wrapper loads the current site and stages its validated offline snapshot.

## Cloudflare multiplayer

The browser contains no Cloudflare credential. It connects only to the public
Worker endpoint. The Worker keeps Chess authoritative and provides reusable,
versioned rooms, presence, reconnection, seat ownership, and room chat for the
other Internet games. Backend source, tests, and safe Wrangler configuration
live under `cloudflare/chess-worker/`; deployment credentials remain in
Cloudflare or the operator's environment. Nearby identities, messages, game
state, reactions, and Arcade Stars stay on the paired devices and are not
uploaded to the Worker.
