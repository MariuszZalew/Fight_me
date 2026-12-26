# Fight_me

**Cinder Ring** is a 3D arena fighter for the browser, built with [Three.js](https://threejs.org).
Fight the CPU, a second player on the same keyboard, or a friend online. The first fighter to win
two rounds wins.

## Run

You need Node.js 22.22.2 or later, 24.15.0 or later, or 26 and newer (`engines` in `package.json`).

```sh
npm install
npm run dev      # development server
npm test         # tests
npm run build    # one file: dist/Cinder_Ring.html
```

`npm run build` creates the single-file game `dist/Cinder_Ring.html`. Open it with a double click,
no server needed.

## Controls

| Action              | 1P, online      | 2P: player 1 | 2P: player 2      |
| ------------------- | --------------- | ------------ | ----------------- |
| Move                | A / D, arrows   | A / D        | Left / Right      |
| Jump                | W, Up, Space    | W            | Up                |
| Guard (hold)        | S, Down         | S            | Down              |
| Light chain         | J, Z            | F            | J                 |
| Heavy launcher      | K, X            | G            | K                 |
| Ember Wave (30)     | L, C            | H            | L                 |
| Overdrive (100)     | U, V            | R            | U                 |
| Dash (or tap twice) | Shift           | Left Shift   | Right Shift, `.`  |

Esc or P pauses, M mutes, Space or Enter starts a match and a rematch.
Touch devices get on-screen buttons (1P and online). Tap Guard just before a hit to parry.

## Play online

1. Both players select **Online 1v1** on the title screen.
2. One player selects **Create room** and sends the five-character code to the other player.
3. The other player enters the code and selects **Join**. The match starts on its own.

The player who creates the room is KAI, the other player is RAZ. Esc opens the menu, but the fight
goes on. A rematch starts when both players ask for it. The fight waits while the tab of a player is
hidden, and ends after 30 seconds.

The browsers connect to each other with [PeerJS](https://peerjs.com) and its public servers, so both
players need internet access. The input travels directly between the players, or through a PeerJS
relay when no direct path exists. Some company networks block such connections.

## Architecture

Imports only go downwards:

```
main -> app -> ui, render, audio, input
        app -> net -> input, config, core
        app -> match -> combat -> config, core
```

| Path          | Content                                                            |
| ------------- | ------------------------------------------------------------------ |
| `index.html`  | Static markup of the HUD and menus                                  |
| `src/main.js` | Boot and WebGL fallback                                             |
| `src/app/`    | Wiring, frame loop, save data, combat feedback, `window.__game`     |
| `src/match/`  | Round flow: intro, fight, KO, time up, best of three, pause         |
| `src/net/`    | Online play: PeerJS connection, messages, lockstep, session         |
| `src/combat/` | Fighters, movement, attacks, hits, projectiles, CPU                 |
| `src/config/` | Moves, fighters, difficulties, key bindings, tuning values          |
| `src/core/`   | Seeded random numbers and maths helpers                             |
| `src/render/` | Three.js scene, arena, fighter rigs, poses, effects, camera         |
| `src/audio/`  | Synthesised sound effects and music                                 |
| `src/input/`  | Input state, keyboard and touch listeners                           |
| `src/ui/`     | HUD, menus, popups, announcements, result screen                    |
| `src/styles/` | CSS, one file per screen area, loaded in the order of `index.html`  |
| `tests/`      | Vitest tests, one folder per layer                                  |

`config`, `core`, `combat` and `match` do not use the DOM, Three.js or audio. They report what
happened through `match.feedback`, so the whole fight runs in tests without a browser.

### How online play works

Both browsers run the same `Match` in lockstep. They exchange only the input of each 60 Hz tick, and
a tick runs when the input of both players is there. The local input takes effect 3 to 12 ticks
later, which hides the travel time. The host measures the connection and sets this delay.

The fight rules must therefore give the same result in every browser:

- Do not use `Math.random`, the clock or the frame time in `src/combat` and `src/match`. `match.rng`
  is for the CPU only.
- Use `decay` from `src/core/math.js` and not `Math.exp`, which browsers may round differently.
- After a change of the rules or the messages, increase `PROTOCOL_VERSION` in `src/net/protocol.js`,
  so that players with different versions get a clear message.

Every 60 ticks the browsers compare a hash of the fight. If it differs, the match ends.

## How to extend

### Add a move

1. Add the frame data to `MOVES` in `src/config/moves.js`. `id` repeats the key. `anim` names the
   animation, and an existing one will do.
2. For a new animation, add a windup and a strike pose to `src/render/poses.js` and map the `anim`
   name to them in `ATTACK_POSES` in `src/render/pose-selector.js`.
3. To put the move in the light chain, set `next` of the previous move to its key. The input
   follows `next`, so no other change is needed. The CPU follows it too, for at most two moves
   after the first. A chained move is not checked for fury.

To give the move its own button instead of a place in the chain, do this after steps 1 and 2:

1. Add the action with its keys to all three layouts in `src/config/key-bindings.js`. Add the keys
   to `GAME_KEYS` if the browser uses them.
2. Add the action to the action list in `pushBoundActions` in `src/input/keyboard.js` and to
   `ACTIONS` in `src/net/protocol.js`, or online play drops it.
3. In `src/combat/fighter-controller.js`, add the action to `NEUTRAL_ACTIONS` and start the move in
   `startBufferedAction`. The order of the list is the priority.
4. To allow it out of a dash and out of another attack, add the action to `ATTACK_ACTIONS` in the
   same file, and start the move both in `tryStartAction` in `src/combat/actions.js` (dash) and in
   `chainPlayer` in `src/combat/fighter-controller.js` (attack).
5. If the move has a `cost`, compare it with `fighter.fury` in each of these places. `startMove`
   takes the fury but does not check it.
6. Add the key to the lists in `src/ui/controls-help.js`. For touch, add a button with
   `data-touch="<action>"` to `index.html` and its place in the grid to `src/styles/touch.css`.
7. The CPU uses the button only if a plan in `src/combat/cpu.js` pushes the action.

### Change a fighter

Edit `FIGHTER_PROFILES` in `src/config/fighters.js` (name, titles, colours, rig look).
The names and titles in the HUD are written out in `index.html`, and the gradients of the health
bars in `src/styles/hud.css`.

### Add a difficulty

1. Add an entry to `DIFFICULTIES` in `src/config/difficulties.js`.
2. Add a button with class `diff-btn` and `data-diff="<key>"` to `index.html`.

### Add an effect for a combat event

Every event has a method in `src/app/feedback.js`. Add the particles, sound or shake there.

For a new event:

1. Add its name to `FEEDBACK_METHODS` in `src/match/null-feedback.js`.
2. Call `match.feedback.<name>(...)` where it happens in `src/combat/` or `src/match/`.
3. Implement it in `src/app/feedback.js`. A test fails while a method is missing.

### Change the balance

`tests/golden` replays recorded matches and fails when any state differs, which a new chained move
can cause too. After a deliberate change, run `UPDATE_GOLDEN=1 npx vitest run tests/golden`: it
replays the same inputs and rewrites the expected states in `tests/golden/fixtures`. Check the diff
before you commit it, and correct by hand the unit tests that name the old values.
