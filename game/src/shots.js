// Screenshot scenes behind ?shot=start|play|goal|end (with &seed=N). Each scene
// plays the real rules forward from a fresh world, steered by a simple
// autopilot (the controlled Fox dribbles toward the Blues' goal and shoots when
// close; everyone else plays by the world's own AI), so every frame is what a
// real match looks like and the same seed always gives the same frame.
// ?shot=goal forces a Foxes goal and holds the celebration; ?shot=end plays a
// short match to the whistle. After painting twice, window.__shotReady is set.
import { STEP } from './config.js';
import { EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function autopilotControl(world) {
  const s = world.state;
  const cp = s.players[s.controlled];
  const ball = s.ball;
  const goalX = 1208;
  const goalY = 362;
  if (ball.owner === cp) {
    const dGoal = Math.hypot(goalX - cp.x, goalY - cp.y);
    if (dGoal < 260) return { mx: 0, my: 0, sprint: false, shootHeld: false, shootRelease: true, aimX: goalX, aimY: goalY };
    const mx = (goalX - cp.x) / (dGoal || 1);
    const my = (goalY - cp.y) / (dGoal || 1);
    return { mx, my, sprint: dGoal > 200, shootHeld: false, shootRelease: false };
  }
  if (!ball.owner) {
    const d = Math.hypot(ball.x - cp.x, ball.y - cp.y) || 1;
    return { mx: (ball.x - cp.x) / d, my: (ball.y - cp.y) / d, sprint: true, shootHeld: false, shootRelease: false };
  }
  // Opponent has it: chase the carrier.
  const carrier = ball.owner;
  const d = Math.hypot(carrier.x - cp.x, carrier.y - cp.y) || 1;
  return { mx: (carrier.x - cp.x) / d, my: (carrier.y - cp.y) / d, sprint: true, shootHeld: false, shootRelease: false };
}

function runSeconds(world, seconds) {
  let events = 0;
  for (let i = 0; i < seconds / STEP; i += 1) {
    events |= world.step(STEP, autopilotControl(world));
    if (world.state.phase === 'fulltime') break;
  }
  return events;
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'goal') {
    // Play until the Foxes score (or 90 seconds of trying), then hold the
    // celebration banner for the screenshot.
    for (let t = 0; t < 90; t += 1) {
      const events = runSeconds(world, 1);
      if (events & EVENT_GOAL) break;
      if (world.state.phase === 'fulltime') break;
    }
    if (world.state.phase !== 'goal') {
      // Fallback: stage a goal directly so the shot still shows a celebration.
      world.doGoal(0);
      world.state.bannerSub = `${'Ember Foxes'} score — ${world.state.score[0]} : ${world.state.score[1]}`;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'play') {
    runSeconds(world, 34);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // A short match: shrink the clock, then play it out to the whistle.
    world.state.timeLeft = 18;
    world.state.matchLength = 18;
    runSeconds(world, 40);
    if (world.state.phase !== 'fulltime') {
      world.state.timeLeft = 0;
      world.step(STEP, autopilotControl(world));
    }
    return { screen: SCREEN_OVER, best: 0 };
  }
  // start: kick-off, just after the whistle — the play screen itself, so the
  // cover shows the pitch, both goals, both teams, the ball and the scoreboard.
  runSeconds(world, 2);
  return { screen: SCREEN_PLAY, best: 0 };
}
