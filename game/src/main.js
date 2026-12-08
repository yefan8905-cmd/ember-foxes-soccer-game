// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between title, play, paused and
// full-time screens; match length is picked on the title screen with 1/2/3.
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, MATCH, STEP } from './config.js';
import { createRandom } from './random.js';
import { createSound } from './audio.js';
import { createWorld, EVENT_FOUL, EVENT_FULLTIME, EVENT_GOAL, EVENT_HALFTIME, EVENT_KICK, EVENT_PASS, EVENT_SAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT_PRESS, ACTION_SHOOT_RELEASE, ACTION_TACKLE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const sound = createSound();
let matchLength = MATCH.defaultLength;
const world = createWorld(createRandom(seed), matchLength);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 12.5, world.state.matchLength);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    // Rebuild the world at the chosen match length so the clock is right.
    const fresh = createWorld(createRandom(Math.floor(Math.random() * 4294967296)), matchLength);
    world.state = fresh.state;
    // Keep the same object identity the renderer reads: copy state fields in.
    Object.assign(world, fresh);
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.unlock();
    sound.crowdStart();
    sound.whistle(1);
    announce(`Playing. Ember Foxes versus Harbor Blues, ${Math.round(matchLength / 60)} minutes.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    sound.whistle(3);
    const won = world.state.winner === 0;
    if (won && world.state.score[0] > best) {
      best = world.state.score[0];
      saveBest(best);
    }
    announce(`Full time. Foxes ${world.state.score[0]}, Blues ${world.state.score[1]}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) { sound.goalCheer(); sound.crowdExcite(1); announce(`Goal! ${world.state.score[0]} : ${world.state.score[1]}.`); }
    if (events & EVENT_SAVE) { sound.save(); announce('Saved by the keeper!'); }
    if (events & EVENT_FOUL) { sound.foul(); sound.whistle(1); announce('Foul! Free kick.'); }
    if (events & EVENT_HALFTIME) { sound.whistle(2); announce('Half time.'); }
    if (events & EVENT_FULLTIME) { endGame(); return; }
    if (events & EVENT_PASS) sound.pass();
    else if (events & EVENT_KICK) sound.kick(0.5);
  }

  function handleActions(actions) {
    if (screen === SCREEN_TITLE) {
      // 1 / 2 / 3 pick the match length on the title screen.
      if (window.__titleLengthPick) { matchLength = window.__titleLengthPick; window.__titleLengthPick = 0; }
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_OVER) { startGame(); return; }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  // Title-screen match-length keys (1, 2, 3) — kept out of input.js so the
  // in-play keys stay clean.
  window.addEventListener('keydown', (event) => {
    if (screen !== SCREEN_TITLE) return;
    if (event.code === 'Digit1') { matchLength = MATCH.lengths[0]; announce('Match length 1 minute.'); }
    if (event.code === 'Digit2') { matchLength = MATCH.lengths[1]; announce('Match length 2 minutes.'); }
    if (event.code === 'Digit3') { matchLength = MATCH.lengths[2]; announce('Match length 3 minutes.'); }
  });

  function stepWorld(actions) {
    const move = input.move();
    const mouse = input.mouse();
    const ctrl = {
      mx: move.x,
      my: move.y,
      sprint: input.sprint(),
      shootHeld: input.shootHeld(),
      shootRelease: !!(actions & ACTION_SHOOT_RELEASE),
      pass: !!(actions & ACTION_PASS),
      tackle: !!(actions & ACTION_TACKLE),
      aimX: mouse.x,
      aimY: mouse.y,
    };
    // A mouse click is a shot toward the click point; a click near a teammate
    // is a pass instead — the world picks the receiver from the aim point.
    if (actions & ACTION_SHOOT_PRESS && world.state.ball.owner === world.state.players[world.state.controlled]) {
      ctrl.shootHeld = true;
    }
    const events = world.step(STEP, ctrl);
    handleEvents(events);
    return events;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += dt;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        stepWorld(actions);
        accumulator -= STEP;
        if (world.state.phase === 'fulltime' && screen === SCREEN_PLAY) {
          // endGame is called from handleEvents on EVENT_FULLTIME.
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, time, matchLength);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Foxes versus Harbor Blues. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
