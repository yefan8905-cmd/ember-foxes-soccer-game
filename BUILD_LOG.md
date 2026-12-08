# Build log — Ember Foxes vs Harbor Blues (make.fun best-soccer-game-20261207-1600)

Deadline: 2026-12-09 00:00 Beijing (2026-12-08 16:00 UTC). Built 2026-12-08
afternoon (Asia/Shanghai), Node v24.22.1.

## Steps taken
1. Downloaded the kit from https://make.fun/c/best-soccer-game-20261207-1600/kit,
   read RULES.txt / kit.json / competition.yaml and the starter (main.ts,
   serve.ts, game/, shots.json, vendor/makefun-game.ts). Kit moved to
   /tmp/makefun-kit after copying the starter files in — it is NOT in the repo.
2. Built the game from scratch (original teams, art, sounds, names):
   game/src/config.js, random.js, audio.js, input.js, world.js, render.js,
   shots.js, main.js + game/index.html. main.ts / serve.ts / LICENSE /
   vendor/makefun-game.ts are the kit starter's copies (vendor unchanged).
3. Balance tuning via headless Node simulation of world.js (seed 7, autopilot):
   - first run: shots sailed over the bar (vz too high) — Blues 0 goals.
   - lowered shot rise (vz 130+260p -> 70+130p): 29 goals in a match, GK
     chasing the ball instead of holding his line.
   - GK now holds his line and tracks the shot's height at walk pace, parries
     stretched saves only half the time: final sim 4–5, 9 goals, 3 fouls,
     saves 1–33, match reaches full time.
4. Screenshots: installed Playwright Chromium (npx playwright install
   chromium; the --with-deps apt step stalled, so installed the browser only
   and ran with --no-sandbox). First attempt failed on a wrong serve path
   (/tmp/game) — fixed, re-ran. All 4 shots are real renders via
   ?shot=start|play|goal|end (&seed=1, end &seed=2), window.__shotReady.
5. Visual review of all 4 screenshots found and fixed:
   - HUD text overlapping (score/HAR/clock/help) — redesigned scoreboard,
     help text removed from the HUD (controls are on the title screen).
   - Start shot showed a FOUL! banner 1 second in (autopilot slide-tackle)
     — autopilot no longer tackles in staged shots.
   - Full-time banner collided with the full-time overlay — world no longer
     sets a banner at full time.
   - Controlled player hidden under an opponent at the same spot — renderer
     now draws the controlled player last.
   - End shot was a 0–0 draw — re-staged with seed 2: Foxes win 1–0.
6. Interactive browser test (Playwright, seed 42): title screen, Space to
   kick off, WASD movement, Space charge-and-shoot, X pass, P pause/resume —
   zero page errors, zero console errors.

## Verification results
- `node --check` (as .mjs) passes for all 8 game/src/*.js files.
- Node simulation: match completes to full time (halftime at 60 s, full time
  at 0:00), goals, fouls, saves and restarts all occur.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0, twice, byte-identical
  outputs (deterministic). Dossier 501,180 bytes (< 1.5 MiB cap).
  out/ = dossier.json + game/ (9 files, 76 KiB) + screenshots/ (4 files).
- Screenshots: 1280×720 JPEG each, 63–96 KiB (cap 256 KiB), 3–4 files, first
  by name (1-start.jpg) is the cover.
- game/ has no network references: no http(s) URLs, no fetch/XHR, no dynamic
  import, no external scripts/fonts/images. Sounds are WebAudio synthesis.
  Only localStorage use is the best-score record, wrapped in try/catch —
  the game plays fine without it.
- No local grade exists for this competition (RULES: "There is no local
  grade of this competition: the server grades every entry"). Docker is not
  installed, so grade-local's docker driver is unavailable. The kit's
  `check` command needs a transcripts bundle and was not run (see below).

## NOT done (needs the user / parent agent)
- No GitHub repository created. No submission made. No account, wallet or
  keypair created or used. No money spent.
- The user still has to: register on make.fun with Google, link GitHub,
  create a Phantom wallet and give his public Solana address. Then the repo
  must be created under his GitHub account AFTER the competition opened
  (2026-12-07 16:00 UTC), with .makefun/owner.json if the GitHub owner is
  not his linked login, and submitted with the transcripts bundle
  (`makefun check` then submit via the kit CLI).
- Transcript-gate note: this build was done by a Muse subagent session, so
  the parent agent must bundle this session's records together with its own
  and attach Muse usage rows before submitting; a handed-over session alone
  is ranked but takes no paid place under this competition's policy.
