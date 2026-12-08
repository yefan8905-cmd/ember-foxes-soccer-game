[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/yefan8905-cmd/ember-foxes-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/yefan8905-cmd/ember-foxes-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Ember Foxes vs Harbor Blues — 5-a-side Soccer

An original 5-a-side soccer game for the make.fun bounty
"Make the best soccer game" ([best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600)).
All art, sounds, names and code are original; no commercial game is copied.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and open
http://localhost:8080). It plays offline — no network requests.

- You are the orange **Ember Foxes** (the yellow ring marks your player).
  The blue team is the **Harbor Blues**.
- **WASD / arrow keys** — move. **Shift** — sprint (drains stamina, shown
  at the bottom; it regenerates when you stop sprinting).
- **Hold Space** — charge a shot (power bar appears), **release** — shoot.
  Aim with the movement direction, or **click** to shoot toward the mouse.
- **X** — pass to the most open teammate ahead of you.
- **C** — slide tackle. Win the ball cleanly and play goes on; take the
  player first and it is a foul — a free kick for the other team.
- **P / Esc** — pause. **1 / 2 / 3** on the title screen — match length
  (1, 2 or 3 in-game minutes; default 2).
- Control switches automatically to the Fox nearest the ball.

## What is in the game

- Full match: kick-off, 2-minute clock with halftime, full-time screen,
  scoreboard (score, clock, half) always visible.
- Ball physics: friction, bouncing off the posts, shots that rise, and a
  goalkeeper who tracks shots on his line and parries stretched saves.
- Team tactics: AI teammates make support runs, opponents press the ball
  carrier, pass when pressed and shoot when in range; goalkeepers hold the
  ball and clear it upfield.
- Fouls and restarts: slide-tackle fouls (free kick), throw-ins and goal
  kicks when the ball goes out, kick-off after every goal.
- Feel: WebAudio whistle, kick, pass, save and a crowd that swells and
  jumps on a goal, plus a GOAL! banner with confetti.
- Screenshots are staged by `game/src/shots.js` (`?shot=start|play|goal|end`
  with `&seed=N`): each plays the real rules forward with an autopilot, so
  every screenshot is a real render of the game.

## Files

- `main.ts` — the hand-in program (kit starter, unchanged in structure):
  copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with `vendor/makefun-game.ts`.
- `game/index.html`, `game/src/config.js` (tuning, teams, pitch),
  `random.js` (seeded RNG), `input.js` (keyboard + mouse),
  `world.js` (rules, physics, AI, fouls, clock),
  `render.js` (pitch, crowd, kits, scoreboard, banners),
  `audio.js` (synthesised WebAudio sounds), `shots.js` (screenshot scenes),
  `main.js` (game loop and screens).
- `vendor/makefun-game.ts` — the kit's copy, unchanged.
- `screenshots/` — 1-start.jpg (cover), 2-play.jpg, 3-goal.jpg, 4-end.jpg.
- `serve.ts` — local static server for testing (`node serve.ts`).

## Status

Built locally and verified (see BUILD_LOG.md). Submitted to the make.fun
"Make the best soccer game" bounty from this repository:
https://github.com/yefan8905-cmd/ember-foxes-soccer-game
