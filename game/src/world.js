// The game's rules and state, with no drawing and no browser in it: ten players
// on two teams, ball physics (including a shot that rises), passing, shooting,
// slide tackles and fouls, goalkeeper saves, throw-ins, kick-offs, a match clock
// with halftime and full time, stamina, and simple team tactics. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react
// (sounds, banners) without the world knowing about screens or sound.
import { BALL, FORMATIONS, GOAL, MATCH, PITCH, PLAYER, STEP, TEAMS } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_PASS = 2;
export const EVENT_KICK = 4;
export const EVENT_FOUL = 8;
export const EVENT_SAVE = 16;
export const EVENT_HALFTIME = 32;
export const EVENT_FULLTIME = 64;
export const EVENT_WHISTLE = 128;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function pitchPoint(frac, team) {
  const f = FORMATIONS[team][frac];
  return { x: PITCH.x + f.x * PITCH.width, y: PITCH.y + f.y * PITCH.height };
}
function goalCentre(teamAttacking) {
  // teamAttacking 0 attacks the right goal, 1 attacks the left goal.
  const x = teamAttacking === 0 ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: PITCH.y + PITCH.height / 2 };
}
function ownGoalCentre(team) {
  const x = team === 0 ? PITCH.x : PITCH.x + PITCH.width;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

export function createWorld(random, matchLength) {
  const length = matchLength || MATCH.defaultLength;
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let i = 0; i < 5; i += 1) {
      const home = pitchPoint(i, team);
      players.push({
        team, idx: i, role: FORMATIONS[team][i].role, number: i + 1,
        x: home.x, y: home.y, vx: 0, vy: 0, homeX: home.x, homeY: home.y,
        stamina: PLAYER.staminaMax, face: team === 0 ? 0 : Math.PI,
        tackleTimer: 0, slideTimer: 0, slideX: 0, slideY: 0, sprinting: false,
        aiShootTimer: 0, aiPassTimer: 0, holdTimer: 0,
      });
    }
  }
  const ball = { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 0 };
  const state = {
    players, ball, score: [0, 0], timeLeft: length, matchLength: length, half: 1,
    phase: 'play', phaseTimer: 0, banner: '', bannerSub: '',
    crowd: 0.25, controlled: 4, shotPower: 0, charging: false,
    stats: { shots: [0, 0], passes: [0, 0], fouls: [0, 0], saves: [0, 0] },
    lastGoalTeam: -1, winner: -1, kickoffTeam: 0,
  };

  function resetPositions(kickoffTeam) {
    for (const p of players) {
      const home = pitchPoint(p.idx, p.team);
      p.x = home.x; p.y = home.y; p.vx = 0; p.vy = 0;
      p.homeX = home.x; p.homeY = home.y;
      p.tackleTimer = 0; p.slideTimer = 0; p.holdTimer = 0;
      p.face = p.team === 0 ? 0 : Math.PI;
    }
    const fw = players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = PITCH.y + PITCH.height / 2;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    ball.owner = fw;
    ball.lastTouch = kickoffTeam;
    state.kickoffTeam = kickoffTeam;
  }

  function reset() {
    state.score = [0, 0];
    state.timeLeft = length;
    state.half = 1;
    state.phase = 'play';
    state.phaseTimer = 0;
    state.banner = '';
    state.bannerSub = '';
    state.crowd = 0.25;
    state.stats = { shots: [0, 0], passes: [0, 0], fouls: [0, 0], saves: [0, 0] };
    state.lastGoalTeam = -1;
    state.winner = -1;
    state.controlled = 4;
    state.shotPower = 0;
    state.charging = false;
    for (const p of players) p.stamina = PLAYER.staminaMax;
    resetPositions(0);
  }

  function setBanner(text, sub, phase, timer) {
    state.banner = text;
    state.bannerSub = sub || '';
    state.phase = phase;
    state.phaseTimer = timer;
  }

  function nearestPlayer(team, x, y, excludeRole) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team) continue;
      if (excludeRole && p.role === excludeRole) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function movePlayer(p, tx, ty, dt, sprint) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; p.sprinting = false; return; }
    const wantSprint = sprint && p.stamina > 8;
    const speed = (wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * (0.72 + 0.28 * (p.stamina / PLAYER.staminaMax));
    p.sprinting = wantSprint;
    if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
    const ax = (dx / d) * PLAYER.accel;
    const ay = (dy / d) * PLAYER.accel;
    p.vx = clamp(p.vx + ax * dt, -speed, speed);
    p.vy = clamp(p.vy + ay * dt, -speed, speed);
    // Steer velocity toward the target direction so players do not orbit.
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > speed) { p.vx = (p.vx / sp) * speed; p.vy = (p.vy / sp) * speed; }
    p.face = Math.atan2(p.vy, p.vx);
  }

  function integratePlayer(p, dt) {
    p.x = clamp(p.x + p.vx * dt, PITCH.x + 14, PITCH.x + PITCH.width - 14);
    p.y = clamp(p.y + p.vy * dt, PITCH.y + 14, PITCH.y + PITCH.height - 14);
    if (p.slideTimer > 0) {
      p.slideTimer -= dt;
      p.x = clamp(p.x + p.slideX * dt, PITCH.x + 14, PITCH.x + PITCH.width - 14);
      p.y = clamp(p.y + p.slideY * dt, PITCH.y + 14, PITCH.y + PITCH.height - 14);
    }
    if (p.tackleTimer > 0) p.tackleTimer -= dt;
  }

  function giveBall(p) {
    ball.owner = p;
    ball.lastTouch = p.team;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  }

  function looseBall(vx, vy, vz) {
    ball.owner = null;
    ball.vx = vx; ball.vy = vy; ball.vz = vz || 0;
  }

  function passBall(from, aimX, aimY) {
    // Pick the most open teammate ahead of the passer (or toward the aim point).
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== from.team || mate === from) continue;
      const dx = mate.x - from.x;
      const dy = mate.y - from.y;
      const d = Math.hypot(dx, dy);
      if (d < 40) continue;
      let open = 0;
      for (const opp of players) {
        if (opp.team === from.team) continue;
        open += Math.hypot(opp.x - mate.x, opp.y - mate.y);
      }
      let aimBonus = 0;
      if (aimX !== undefined) {
        const adx = aimX - from.x;
        const ady = aimY - from.y;
        const al = Math.hypot(adx, ady) || 1;
        aimBonus = ((dx * adx + dy * ady) / (d * al)) * 120;
      }
      const forward = TEAMS[from.team].attack * dx;
      const score = forward * 0.9 + open * 0.35 + aimBonus - d * 0.25;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    if (!best) return false;
    const dx = best.x - from.x;
    const dy = best.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const lead = 0.35;
    const tx = best.x + best.vx * lead;
    const ty = best.y + best.vy * lead;
    const tdx = tx - from.x;
    const tdy = ty - from.y;
    const td = Math.hypot(tdx, tdy) || 1;
    looseBall((tdx / td) * BALL.passSpeed, (tdy / td) * BALL.passSpeed, 0);
    ball.x = from.x + (dx / d) * 20;
    ball.y = from.y + (dy / d) * 20;
    ball.lastTouch = from.team;
    state.stats.passes[from.team] += 1;
    return true;
  }

  function shootBall(from, aimX, aimY, power) {
    const goal = goalCentre(from.team);
    let tx = goal.x;
    let ty = goal.y;
    if (aimX !== undefined && aimY !== undefined) {
      // Aim where the player pointed, but keep shots roughly goal-bound.
      tx = aimX; ty = aimY;
      const gy = PITCH.y + PITCH.height / 2;
      ty = clamp(ty, gy - GOAL.height * 0.9, gy + GOAL.height * 0.9);
    } else {
      ty = goal.y + (random() - 0.5) * GOAL.height * 0.7;
    }
    const dx = tx - from.x;
    const dy = ty - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = BALL.shotSpeed * (0.55 + 0.45 * power) + 60 * power;
    looseBall((dx / d) * Math.min(speed, BALL.maxShotSpeed), (dy / d) * Math.min(speed, BALL.maxShotSpeed), 70 + 130 * power);
    ball.x = from.x + (dx / d) * 22;
    ball.y = from.y + (dy / d) * 22;
    ball.lastTouch = from.team;
    state.stats.shots[from.team] += 1;
    return EVENT_KICK;
  }

  function doGoal(team) {
    state.score[team] += 1;
    state.lastGoalTeam = team;
    state.crowd = 1;
    const name = TEAMS[team].name;
    setBanner('GOAL!', `${name} score — ${state.score[0]} : ${state.score[1]}`, 'goal', MATCH.goalFreeze);
    return EVENT_GOAL;
  }

  function doFoul(offender, spotX, spotY) {
    const victimTeam = 1 - offender.team;
    state.stats.fouls[offender.team] += 1;
    state.crowd = Math.max(state.crowd, 0.55);
    const victim = nearestPlayer(victimTeam, spotX, spotY, 'GK');
    // Place the ball for a free kick and hand it to the fouled team.
    for (const p of players) {
      const home = pitchPoint(p.idx, p.team);
      p.x = home.x; p.y = home.y; p.vx = 0; p.vy = 0;
    }
    ball.x = clamp(spotX, PITCH.x + 60, PITCH.x + PITCH.width - 60);
    ball.y = clamp(spotY, PITCH.y + 60, PITCH.y + PITCH.height - 60);
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    if (victim) { victim.x = ball.x - TEAMS[victimTeam].attack * 24; victim.y = ball.y; giveBall(victim); }
    setBanner('FOUL!', `Free kick — ${TEAMS[victimTeam].name}`, 'freekick', MATCH.foulFreeze);
    return EVENT_FOUL;
  }

  function restartOutOfBounds() {
    // Throw-in / goal kick: the team that did NOT touch it last takes it.
    const team = 1 - ball.lastTouch;
    const taker = nearestPlayer(team, ball.x, ball.y, 'GK');
    ball.x = clamp(ball.x, PITCH.x + 40, PITCH.x + PITCH.width - 40);
    ball.y = clamp(ball.y, PITCH.y + 40, PITCH.y + PITCH.height - 40);
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    if (taker) giveBall(taker);
    state.banner = ball.y <= PITCH.y + 45 || ball.y >= PITCH.y + PITCH.height - 45
      ? `Throw-in — ${TEAMS[team].name}` : `Goal kick — ${TEAMS[team].name}`;
    state.bannerSub = '';
    state.phase = 'restart';
    state.phaseTimer = 0.9;
  }

  function aiThink(p, dt) {
    if (p.role === 'GK') {
      const goal = ownGoalCentre(p.team);
      const cy = PITCH.y + PITCH.height / 2;
      const tx = goal.x + TEAMS[p.team].attack * 26;
      // A shot coming at the goal: stay on the line and track its height —
      // chasing the ball itself leaves the keeper trailing behind it.
      const headingAtGoal = ball.owner === null && Math.sign(ball.vx) === -TEAMS[p.team].attack
        && Math.hypot(ball.vx, ball.vy) > 200 && Math.hypot(ball.x - goal.x, ball.y - goal.y) < 340;
      if (headingAtGoal) {
        movePlayer(p, tx, clamp(ball.y, cy - 68, cy + 68), dt, false);
        return;
      }
      if (ball.owner && ball.owner.team !== p.team && Math.hypot(ball.x - goal.x, ball.y - goal.y) < 150) {
        movePlayer(p, ball.x, ball.y, dt, true);
        return;
      }
      if (ball.owner === null && Math.hypot(ball.x - p.x, ball.y - p.y) < 90) {
        movePlayer(p, ball.x, ball.y, dt, true);
        return;
      }
      const ty = clamp(ball.y, cy - 70, cy + 70);
      movePlayer(p, tx, ty, dt, false);
      return;
    }
    const hasBall = ball.owner && ball.owner.team === p.team;
    const isCarrier = ball.owner === p;
    const shift = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.22;
    const homeX = clamp(p.homeX + shift * TEAMS[p.team].attack, PITCH.x + 30, PITCH.x + PITCH.width - 30);
    const homeY = clamp(p.homeY + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.18, PITCH.y + 30, PITCH.y + PITCH.height - 30);
    if (isCarrier) {
      const goal = goalCentre(p.team);
      const dGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
      p.aiShootTimer -= dt;
      p.aiPassTimer -= dt;
      const nearestOpp = nearestPlayer(1 - p.team, p.x, p.y, null);
      const pressed = nearestOpp && Math.hypot(nearestOpp.x - p.x, nearestOpp.y - p.y) < 46;
      if (dGoal < 300 && p.aiShootTimer <= 0) {
        shootBall(p, undefined, undefined, 0.55 + random() * 0.35);
        p.aiShootTimer = 2.5 + random() * 2;
        return;
      }
      if (pressed && p.aiPassTimer <= 0) {
        if (passBall(p)) { p.aiPassTimer = 2 + random() * 2; return; }
      }
      // Dribble toward goal, veering away from the nearest opponent.
      let tx = goal.x;
      let ty = goal.y + (p.y < PITCH.y + PITCH.height / 2 ? -40 : 40);
      if (nearestOpp) {
        const away = Math.atan2(p.y - nearestOpp.y, p.x - nearestOpp.x);
        tx = p.x + Math.cos(away) * 60 + TEAMS[p.team].attack * 120;
        ty = p.y + Math.sin(away) * 60;
      }
      movePlayer(p, clamp(tx, PITCH.x + 20, PITCH.x + PITCH.width - 20), clamp(ty, PITCH.y + 20, PITCH.y + PITCH.height - 20), dt, dGoal > 200);
      return;
    }
    if (hasBall) {
      // Support run: push up-field and spread out from the carrier.
      const carrier = ball.owner;
      const ahead = TEAMS[p.team].attack * 130;
      movePlayer(p, clamp(homeX + ahead * 0.5, PITCH.x + 30, PITCH.x + PITCH.width - 30),
        clamp(homeY + (p.idx % 2 === 0 ? -70 : 70), PITCH.y + 30, PITCH.y + PITCH.height - 30), dt, false);
      if (carrier) { /* support spacing handled by home shift */ }
      return;
    }
    if (ball.owner === null) {
      // Loose ball: the two nearest outfielders chase, the rest hold shape.
      const chasers = players
        .filter((q) => q.team === p.team && q.role !== 'GK')
        .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
      if (chasers[0] === p || chasers[1] === p) { movePlayer(p, ball.x, ball.y, dt, true); return; }
      movePlayer(p, homeX, homeY, dt, false);
      return;
    }
    // Opponent has the ball: nearest presser chases the carrier, others drop goal-side.
    const carrier = ball.owner;
    const pressers = players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y));
    if (pressers[0] === p) { movePlayer(p, carrier.x, carrier.y, dt, true); return; }
    const gx = ownGoalCentre(p.team).x;
    movePlayer(p, clamp(homeX - TEAMS[p.team].attack * 40 + (gx - homeX) * 0.15, PITCH.x + 30, PITCH.x + PITCH.width - 30), homeY, dt, false);
  }

  function trySteal(tackler, carrier) {
    if (!carrier || tackler.team === carrier.team) return 0;
    const d = Math.hypot(tackler.x - carrier.x, tackler.y - carrier.y);
    if (d > 30) return 0;
    // A clean steal knocks the ball loose; a clumsy one from behind is a foul.
    const behind = (carrier.x - tackler.x) * TEAMS[carrier.team].attack > 0;
    if (random() < 0.10 && behind) return doFoul(tackler, carrier.x, carrier.y);
    if (random() < 0.55) {
      looseBall((random() - 0.5) * 260, (random() - 0.5) * 260, 0);
      ball.x = carrier.x;
      ball.y = carrier.y;
      return EVENT_KICK;
    }
    return 0;
  }

  function step(dt, ctrl) {
    let events = 0;
    state.crowd = Math.max(0.25, state.crowd - dt * 0.12);

    if (state.phase === 'goal' || state.phase === 'freekick' || state.phase === 'restart' || state.phase === 'halftime') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        if (state.phase === 'goal') { resetPositions(1 - state.lastGoalTeam); state.phase = 'play'; state.banner = ''; }
        else if (state.phase === 'halftime') {
          state.half = 2;
          resetPositions(1 - state.kickoffTeam);
          state.phase = 'play';
          state.banner = '';
          events |= EVENT_WHISTLE;
        } else { state.phase = 'play'; state.banner = ''; }
      }
      // Players still drift back to shape during a freeze; the ball stays put.
      for (const p of players) integratePlayer(p, dt);
      return events;
    }
    if (state.phase === 'fulltime') return events;

    // Clock.
    state.timeLeft -= dt;
    if (state.half === 1 && state.timeLeft <= state.matchLength / 2) {
      state.timeLeft = state.matchLength / 2;
      setBanner('HALF TIME', `${TEAMS[0].name} ${state.score[0]} : ${state.score[1]} ${TEAMS[1].name}`, 'halftime', MATCH.halftimeFreeze);
      return EVENT_HALFTIME | EVENT_WHISTLE;
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.phase = 'fulltime';
      state.banner = '';
      state.bannerSub = state.score[0] === state.score[1]
        ? 'It ends level — a draw under the lights'
        : `${TEAMS[state.score[0] > state.score[1] ? 0 : 1].name} win ${state.score[0]} : ${state.score[1]}`;
      state.winner = state.score[0] === state.score[1] ? -1 : (state.score[0] > state.score[1] ? 0 : 1);
      return EVENT_FULLTIME | EVENT_WHISTLE;
    }

    const controlled = players[state.controlled];
    // Auto-switch control to the orange outfielder nearest the ball when the
    // other team has it, or when the current player is far from the play.
    if (ball.owner && ball.owner.team === 0 && ball.owner.role !== 'GK' && ball.owner !== controlled) {
      state.controlled = players.indexOf(ball.owner);
    } else if (!ball.owner) {
      const nearest = nearestPlayer(0, ball.x, ball.y, 'GK');
      if (nearest && Math.hypot(nearest.x - ball.x, nearest.y - ball.y) < 130) state.controlled = players.indexOf(nearest);
    }

    // --- Controlled player ---
    const cp = players[state.controlled];
    if (ctrl) {
      if (ctrl.tackle && cp.tackleTimer <= 0 && cp.slideTimer <= 0) {
        cp.tackleTimer = PLAYER.tackleCooldown;
        cp.slideTimer = 0.22;
        const dir = Math.hypot(ctrl.mx, ctrl.my) > 0.1
          ? Math.atan2(ctrl.my, ctrl.mx)
          : Math.atan2(ball.y - cp.y, ball.x - cp.x);
        cp.slideX = Math.cos(dir) * PLAYER.tackleLunge;
        cp.slideY = Math.sin(dir) * PLAYER.tackleLunge;
        if (ball.owner && ball.owner.team === 1 && Math.hypot(ball.owner.x - cp.x, ball.owner.y - cp.y) < 46) {
          // Slide in: ball first is a clean steal, body first is a foul.
          const ballFirst = Math.hypot(ball.x - cp.x, ball.y - cp.y) < 30;
          if (!ballFirst && random() < 0.7) {
            events |= doFoul(cp, ball.owner.x, ball.owner.y);
          } else {
            looseBall((random() - 0.5) * 300, (random() - 0.5) * 300, 0);
            events |= EVENT_KICK;
          }
        }
      }
      if (ball.owner === cp) {
        if (ctrl.pass) {
          if (passBall(cp, ctrl.aimX, ctrl.aimY)) events |= EVENT_PASS;
        } else if (ctrl.shootRelease) {
          events |= shootBall(cp, ctrl.aimX, ctrl.aimY, state.shotPower || 0.6);
          state.shotPower = 0;
          state.charging = false;
        } else if (ctrl.shootHeld) {
          state.charging = true;
          state.shotPower = Math.min(1, state.shotPower + dt / 0.8);
        } else {
          state.shotPower = 0;
          state.charging = false;
        }
      } else {
        state.shotPower = 0;
        state.charging = false;
      }
      const mx = ctrl.mx || 0;
      const my = ctrl.my || 0;
      if (mx !== 0 || my !== 0) {
        const wantSprint = !!ctrl.sprint && cp.stamina > 8;
        const speed = (wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * (0.72 + 0.28 * (cp.stamina / PLAYER.staminaMax));
        cp.sprinting = wantSprint;
        if (wantSprint) cp.stamina = Math.max(0, cp.stamina - PLAYER.sprintDrain * dt);
        else cp.stamina = Math.min(PLAYER.staminaMax, cp.stamina + PLAYER.staminaRegen * dt);
        cp.vx = mx * speed;
        cp.vy = my * speed;
        cp.face = Math.atan2(my, mx);
      } else {
        cp.vx *= 0.82;
        cp.vy *= 0.82;
        cp.sprinting = false;
        cp.stamina = Math.min(PLAYER.staminaMax, cp.stamina + PLAYER.staminaRegen * dt);
      }
    }

    // --- AI for everyone else ---
    for (const p of players) {
      if (p === cp) continue;
      if (p.role === 'GK' && ball.owner === p) {
        // Goalkeeper holds, then clears upfield.
        p.holdTimer += dt;
        if (p.holdTimer > 0.7) {
          p.holdTimer = 0;
          const mate = players.find((q) => q.team === p.team && q.role === 'MF');
          if (mate) passBall(p, mate.x, mate.y);
        }
        continue;
      }
      aiThink(p, dt);
    }

    // Pressing steals (AI and controlled player bumping the carrier).
    if (ball.owner && ball.owner.team === 1) {
      for (const p of players) {
        if (p.team !== 0 || p === cp) continue;
        const ev = trySteal(p, ball.owner);
        if (ev) { events |= ev; break; }
      }
    }
    if (ball.owner && ball.owner.team === 0 && ball.owner !== cp) {
      for (const p of players) {
        if (p.team !== 1) continue;
        const ev = trySteal(p, ball.owner);
        if (ev) { events |= ev; break; }
      }
    }
    // Controlled player shoulder-to-shoulder: running into the carrier can win it.
    if (ball.owner && ball.owner.team === 1 && cp.slideTimer <= 0) {
      const d = Math.hypot(cp.x - ball.owner.x, cp.y - ball.owner.y);
      if (d < 20 && random() < dt * 1.4) {
        looseBall((random() - 0.5) * 240, (random() - 0.5) * 240, 0);
        events |= EVENT_KICK;
      }
    }

    // --- Integrate players ---
    for (const p of players) integratePlayer(p, dt);

    // --- Ball ---
    if (ball.owner) {
      const o = ball.owner;
      const bx = o.x + Math.cos(o.face) * 20;
      const by = o.y + Math.sin(o.face) * 20;
      ball.x = clamp(bx, PITCH.x + 6, PITCH.x + PITCH.width - 6);
      ball.y = clamp(by, PITCH.y + 6, PITCH.y + PITCH.height - 6);
      ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
      // Goalkeeper with the ball stays put (cleared by aiThink above).
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.vx *= Math.pow(BALL.friction, dt * 60);
      ball.vy *= Math.pow(BALL.friction, dt * 60);
      if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) { ball.vx = 0; ball.vy = 0; }
      // Shot height: rises, then falls back to the grass.
      if (ball.z > 0 || ball.vz > 0) {
        ball.z += ball.vz * dt;
        ball.vz -= 520 * dt;
        if (ball.z <= 0) { ball.z = 0; ball.vz = 0; if (Math.hypot(ball.vx, ball.vy) > 200) events |= EVENT_KICK; }
      }
      // Goal? Crossed a goal line inside the mouth, below the bar.
      const cy = PITCH.y + PITCH.height / 2;
      const inMouth = Math.abs(ball.y - cy) < GOAL.height / 2;
      if (ball.x <= PITCH.x && inMouth && ball.z < 46) { events |= doGoal(1); return events; }
      if (ball.x >= PITCH.x + PITCH.width && inMouth && ball.z < 46) { events |= doGoal(0); return events; }
      // Posts and crossbar: bounce off the goal frame.
      if (ball.x <= PITCH.x + 4 && !inMouth && ball.x > PITCH.x - 30) { ball.x = PITCH.x + 4; ball.vx = Math.abs(ball.vx) * 0.6; }
      if (ball.x >= PITCH.x + PITCH.width - 4 && !inMouth && ball.x < PITCH.x + PITCH.width + 30) { ball.x = PITCH.x + PITCH.width - 4; ball.vx = -Math.abs(ball.vx) * 0.6; }
      if (ball.x < PITCH.x - 6 || ball.x > PITCH.x + PITCH.width + 6) { restartOutOfBounds(); return events; }
      if (ball.y < PITCH.y - 6 || ball.y > PITCH.y + PITCH.height + 6) { restartOutOfBounds(); return events; }
      // Pick-up: a player close to a slow ball takes it. A goalkeeper reaches
      // further and can parry a fast shot instead of catching it.
      if (ball.z < 18) {
        let best = null;
        let bestD = BALL.controlRadius;
        for (const p of players) {
          const reach = p.role === 'GK' ? 32 : BALL.controlRadius;
          const d = Math.hypot(p.x - ball.x, p.y - ball.y);
          if (d < reach && d < bestD + (p.role === 'GK' ? 16 : 0)) { bestD = d; best = p; }
        }
        if (best && Math.hypot(ball.vx, ball.vy) < 420) {
          giveBall(best);
        } else if (best && best.role === 'GK' && Math.hypot(ball.vx, ball.vy) >= 420) {
          // Parry: a stretched save (ball at the edge of reach) only comes off
          // half the time; a clean one deflects the ball wide and away.
          const dSave = Math.hypot(best.x - ball.x, best.y - ball.y);
          if (dSave > 20 && random() < 0.5) { /* beaten — the shot goes in */ }
          else {
            state.stats.saves[best.team] += 1;
            state.crowd = Math.max(state.crowd, 0.6);
            looseBall(-ball.vx * 0.6, (random() - 0.5) * 620, 50);
            ball.x = best.x + TEAMS[best.team].attack * 24;
            events |= EVENT_SAVE;
          }
        }
      }
    }
    return events;
  }

  reset();
  return { state, reset, resetPositions, step, giveBall, doGoal };
}
