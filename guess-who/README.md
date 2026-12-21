# Guess Who

Two players use separate devices. Create a room, share its code, and start when
both players have joined. Each player privately chooses one of 24 characters dealt from 120. The choice locks for the round, and both players may choose the
same character.

New rooms use facePool 1. The room stores a shuffled deck and shares only the
24 current portrait indices. The original IDs identify board slots. A cycle
covers all 120 faces in five rounds, with no consecutive repeats across cycles.
Old rooms keep their board. Clients without pool support must refresh before
joining shuffled rooms. Keep the order of FACE_NAMES and the five sheets stable.

The host taps Start Game when both players are present. Both devices show
the full roster. Once both choices lock, play begins automatically. Each
player sees their secret throughout the round. Type a question directly, choose a preset below it, or tap Random Question to send an unused preset immediately. Suggested and typed questions
both use the text question path. Answer Yes, No, or Not sure by looking at the
portrait, then ask your own question. Only the players flip or restore cards.

The magnifier offers Fit all, Fit remaining, and three to five cards across.
Fit remaining hides flipped cards. Undo or switch to Fit all to restore cards.
The size is local to this device. Both players should refresh before joining
because older clients still send automatic trait questions and show older art.

A correct guess wins. A miss records No and passes the turn without revealing the secret.
Resignation awards the round to the other player. Leaving ends an active round
without a score. Both players must approve a rematch; scores carry forward and
the starting player alternates. The first round's starting player is randomized.

## Shared framework

The page loads `arcade-ui.css` and `arcade-multiplayer.js`. It uses the existing
`/api/arcade/rooms` endpoints and `ARCADE_ROOMS` Durable Object binding with
`game: "guess-who"`. Nearby invitations, persistent shell navigation, transport
pinning, turn sounds, and notification permission use the existing bridge.
There is no new backend service or Durable Object migration.

`multiplayer/models/guess-who-data.js` supplies the same roster and trait
questions to the renderer and room authority. `guess-who-authority.js` handles
intents inside `GenericRoomModel` on both Cloudflare and Nearby. It validates
`start`, `choose`, `ask`, `answer`, `guess`, `resign`, and `rematch`; clients cannot
submit replacement game state, results, secret maps, or turn owners. Every
non-chat/non-leave action uses the framework's exact `expectedVersion` check.
The frontend may refresh and safely retry a same-round choice or rematch vote
once after a version conflict. It never replays questions or guesses.

Public state is explicitly whitelisted for each viewer before HTTP responses
and WebSocket/Nearby broadcasts. Only that viewer's character is included until
an ordinary scored round ends. An abandoned round does not reveal the other
character. The Nearby host holds both secrets and must be trusted; this does
not hide secrets from a person controlling the host device or the Worker.

The browser saves its reconnect token and card notebook, not a private room
snapshot. Internet and Nearby saves use separate keys. Closing or returning to
Arcade preserves the seat; explicit Leave removes it after the authority
accepts the departure. Clearing browser storage removes that browser's recovery
credentials. Questions and game progress are retained by the room authority.

## Deployment and offline use

Publish the updated web files. The existing room Worker needs no change. The
repository's Worker deployment workflow covers changes to the shared room
models. Refresh the PWA snapshot with the new offline manifest. Internet play
requires the Worker; offline play requires both devices to have prepared the
updated Arcade and established a Nearby connection at the main menu.

The game is part of the full Arcade distribution. Opening its HTML alone from
`file://` is not a supported multiplayer deployment: its shared files, secure
origin, and the Worker's existing allowed-origin rules still apply.

## Verification

From the repository root:

```sh
npm ci --prefix cloudflare/chess-worker
npm test --prefix cloudflare/chess-worker
node --test multiplayer/test/*.test.mjs
node tools/test-offline-runtime.mjs
```

For actual two-browser interaction and responsive screenshots, install Python
Playwright 1.57.0 and its Chromium browser, run `node guess-who/test-server.mjs`,
then run `python guess-who/test-browser.py` in another terminal. The test maps
only the production Worker address to the real local Miniflare Worker. Game
rules and room state are not mocked. Screenshots go to
`test-results/guess-who`. Test helpers are excluded from offline packaging.
