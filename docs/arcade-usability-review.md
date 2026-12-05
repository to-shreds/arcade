# Arcade usability review

December 5, 2026

## Home and downloads

- Search accepts ordinary punctuation, extra spaces, and terms in any order. Pressing Enter opens a single match. Clear filters restores the full list in one step. If the catalog is unavailable, Try again reloads it from Home.
- Nearby and Offline have distinct icons on phones. The Nearby banner uses less vertical space, and the Home button stays available while a game is opening or after the browser reports a load error.
- **Arcade Settings → Download Arcade files** downloads the current source ZIP in the browser. The Android app displays its copyable ZIP link. The separate web package contains the web runtime, its offline manifest, and `START-HERE.txt` with local serving instructions.

## Activity review

The review focuses on getting started, seeing and reaching controls, making the first move, recovering from mistakes, and finding Home. The catalog includes 56 enabled activities and a disabled Backyard Baseball entry. TV, private libraries, and multiplayer can still need an account, a local file, another player, or Internet access.

| Activity | Finding and result |
| --- | --- |
| Make 10 | Cards show selection and retain keyboard focus. A failed deck load now has visible feedback. |
| Balloons | Uses one pointer path for touch and mouse. Pops track the visible balloons even when the canvas is offset. |
| Backyard Baseball | Reviewed the direct page. The previously disabled entry stays excluded from the playable catalog and web package. |
| Blackjack | Setup explains the goal, and the Double action is spelled out. |
| Checkers | Checked mode selection, first move, and Home. The existing controls support the first-use path. |
| Chess | Checked the start, board controls, and Home. The existing controls support the first-use path. |
| Arcade Chat | The invitation screen puts nickname and room code together so a guest can see what both fields are for. |
| Time | Added independent hour and minute adjustments and made answer feedback visible. |
| Dots | Put board size beside the play options and explain how to connect adjacent dots. Missing saves get visible feedback. |
| Hangman | Improved keyboard play and the handoff for entering a private custom word. |
| Solitaire Parlor | Setup has its own Home button. Leaving a shared game restores the chooser if no local hand was dealt. An invalid Pyramid pair preserves selection, and tapping the selected card deselects it. |
| Guess Who | Room setup says when it is creating or joining a room. Hidden game controls stay out of the keyboard tab order during setup. |
| Tank Tactics | Angle and power can be typed without replacing a partially entered value. Values are brought into range when the field is left. |
| Upwords | The board has one Tab stop with arrow navigation between squares. Rack focus stays where expected. |
| Insultinator | Mode controls work with the keyboard and keep focus on the relevant choice. |
| Build My Joke | Choosing an option preserves the current choice and scroll position. |
| Emoji Jigsaw | The board fits the available area, the tray is easier to navigate, and selected pieces stay put through responsive layout changes. |
| Robot Codebreaker | Feedback shows both clue counts with shapes and fits on short phone screens. |
| Math | Added desktop answer keys and blocked duplicate answer scoring. Rechecked all 14 Grade 2 level entries. |
| Picture Spelling | Keyboard input and repeat submissions work consistently. Removed an unusable key. |
| Maze | Touch and keyboard arrows work consistently, and the levels screen can resume a game. |
| Memory | The bottom row fits in landscape. Card labels expose whether a card is face down, revealed, or matched. |
| Minesweeper | A visible Reveal/Flag toggle replaces the need to discover a long press. The hard board fits in portrait and landscape. |
| Mini Golf | A straight vertical drag produces a vertical shot. |
| Orb Slicer | The game uses elapsed time so rounds and motion run at a consistent pace on different refresh rates. |
| Two Truths & a Lie | Statements stay readable in portrait and can be read aloud where device speech is available. |
| Paint Lab | Undo can recover the last drawing change or a cleared page. |
| Patterns | Excludes answers that look identical because of symmetry or size rounding. If an older puzzle was in progress, it is regenerated while the score is kept. |
| Bounce Boxes | A wall follows one captured touch through the drawing gesture, including when the finger leaves the canvas. |
| Shuffleboard | Pull distance is capped consistently and a second finger can’t take over the shot. Home remains reachable in the short landscape menu. |
| Simon Says | Early or repeated taps during round playback and after a mistake no longer submit an extra input. |
| Regex Lab | Changing the selected exercise keeps keyboard focus. |
| Tic Tac Toe | Board squares are native buttons, so they can be selected by tap or keyboard. |
| Trail | Names the drawing tools plainly and asks before switching tools, mirror lines, or stencils would erase the drawing. |
| Trivia | Young Kid mode can play all pictured questions and answers using bundled audio when device speech is missing or fails. |
| Typing | Makes it easy to get back from the emoji picker, edits multi-character emoji together, and protects Clear with a second tap. |
| Contraption Maker | Puzzle mode shows the pieces available for that puzzle and disables pieces that run out. The short landscape layout fits the controls. |
| Mad Libs | Categories scroll on narrow screens, and the read-aloud control is easier to reach at the result. |
| Logan and Jenkins | Checked how to start, choose a path, go back, and save. The existing story controls cover those paths. |
| Silly Face Lab | The lower toolbar clears the screen when there is no piece it can move, resize, or remove. |
| TV | A failed title lookup has a Retry action. Returning to the list puts focus back on the selected title. |
| Sorry! Fire & Ice | The narrow setup fits the important play choices on screen. |
| Bug Squish | Each mode explains its objective before play and has a start label that matches it. |
| Firefighter Frenzy | Setup says to hold and drag the spray. A big fire tells a solo player to keep holding. |
| Monster Dentist | The start screen explains solo play in plain terms. Paused play skips canvas redraws. |
| Music Maker | Plays in portrait as well as landscape. Fast first taps are retained while audio loads, and the keys work from the keyboard. |
| Neon Bowling | Gives setup a Home button and keeps the current player and score visible on short screens. |
| Monopoly | Full board fits all 40 squares. Keyboard focus on a square outside the zoomed view switches to the overview. |
| Train Trouble | The mission chooser jumps to the next unfinished mission and the help panel handles keyboard focus. |
| Robot Workshop | Finishing a drag no longer swallows the next click. |
| Retro Vault | Empty filter results have a reset action and restore focus to search. |
| Monster Forge | Reviewed entry, creator, and return controls. The existing flow covers those paths. |
| Comic Library | Clear filters recovers an empty library view. Returning from reading restores focus to the book, and the storage form can scroll in short landscape. |
| Mouse Lab | Checked exercises, input modes, and first actions. The existing prompts guide the first interaction. |
| Encyclopedia | An article’s fact can be read aloud using supported device speech. |
| Dictionary | A definition can be read aloud using supported device speech. |
| Emulator City! | Empty search results offer a reset action. |

## Verification

The current build passed a compact-phone launch check for every catalog entry, including the disabled activity’s direct page. The library and Home flows were also checked on desktop, regular phones, and short landscape layouts. Focused tests exercised the updated touch, keyboard, save, narration, and download behavior. Browser tests used simulated phone and Android environments. Actual child play sessions and physical Android hardware were not part of this pass.
