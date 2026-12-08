// Everything drawn on the canvas: striped pitch with marked areas, two goals
// with nets, the crowd around the pitch (it jumps when the crowd is excited),
// readable kits with numbers, a ball that reads at speed (with a shadow that
// shrinks as a shot rises), the scoreboard and clock, stamina and shot-power
// bars, banners, and the title / halftime / full-time screens.
import { BALL_R, CANVAS, GOAL, PALETTE, PITCH, TEAMS } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS.width;
  canvas.height = CANVAS.height;
  // Deterministic crowd dots, placed once.
  const crowd = [];
  let seed = 12345;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 420; i += 1) {
    const side = i % 4;
    let x = 0;
    let y = 0;
    if (side === 0) { x = 8 + rnd() * (CANVAS.width - 16); y = 6 + rnd() * 52; }
    else if (side === 1) { x = 8 + rnd() * (CANVAS.width - 16); y = PITCH.y + PITCH.height + 8 + rnd() * 44; }
    else if (side === 2) { x = 6 + rnd() * 52; y = PITCH.y + rnd() * PITCH.height; }
    else { x = PITCH.x + PITCH.width + 8 + rnd() * 52; y = PITCH.y + rnd() * PITCH.height; }
    crowd.push({ x, y, r: 3 + rnd() * 3.5, c: [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD][i % 4], ph: rnd() * Math.PI * 2 });
  }
  const confetti = [];
  for (let i = 0; i < 90; i += 1) {
    confetti.push({ x: rnd() * CANVAS.width, y: rnd() * 300, vx: (rnd() - 0.5) * 60, vy: 60 + rnd() * 120, c: ['#ff7a1a', '#2f7fe0', '#ffd23d', '#ffffff', '#ff5d8f'][i % 5], s: 4 + rnd() * 5 });
  }

  function drawCrowd(state, time) {
    const excite = state.crowd;
    for (const dot of crowd) {
      const jump = excite > 0.5 ? Math.abs(Math.sin(time * 6 + dot.ph)) * 7 * excite : 0;
      ctx.fillStyle = dot.c;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchLight : PALETTE.pitchDark;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + PITCH.height / 2 - 130, 150, 260);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + PITCH.height / 2 - 70, 62, 140);
      ctx.beginPath();
      ctx.arc(x0 + dir * 105, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Goals with nets, drawn outside the pitch lines.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x - GOAL.width : PITCH.x + PITCH.width;
      const gy = PITCH.y + PITCH.height / 2 - GOAL.height / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(gx, gy, GOAL.width, GOAL.height);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(gx, gy, GOAL.width, GOAL.height);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath(); ctx.moveTo(gx, gy + (GOAL.height * i) / 4); ctx.lineTo(gx + GOAL.width, gy + (GOAL.height * i) / 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gx + (GOAL.width * i) / 4, gy); ctx.lineTo(gx + (GOAL.width * i) / 4, gy + GOAL.height); ctx.stroke();
      }
    }
  }

  function drawPlayer(p, isControlled, time) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 13, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isControlled) {
      ctx.strokeStyle = '#ffd23d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 22 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Body: shirt circle, shorts stripe, head.
    ctx.fillStyle = p.role === 'GK' ? '#ffd23d' : team.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = team.trim;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.face) * 19, p.y + Math.sin(p.face) * 19);
    ctx.stroke();
    if (p.slideTimer > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBall(ball) {
    const shadowScale = Math.max(0.45, 1 - ball.z / 220);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 8, BALL_R * shadowScale + 2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - ball.z * 0.55;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(ball.x - 2, by - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x + 4, by + 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(state) {
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(0, 0, CANVAS.width, 64);
    ctx.fillStyle = PALETTE.hudEdge;
    ctx.fillRect(0, 64, CANVAS.width, 3);
    const cx = CANVAS.width / 2;
    // Left: team names.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[0].colour;
    ctx.fillText(`● ${TEAMS[0].name}`, 24, 24);
    ctx.fillStyle = TEAMS[1].colour;
    ctx.fillText(`● ${TEAMS[1].name}`, 24, 48);
    // Centre: FOX score HAR.
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[0].colour;
    ctx.fillText(TEAMS[0].short, cx - 150, 32);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${state.score[0]}  :  ${state.score[1]}`, cx, 32);
    ctx.fillStyle = TEAMS[1].colour;
    ctx.fillText(TEAMS[1].short, cx + 150, 32);
    // Right: clock and half, clear of the centre score.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(fmtClock(state.timeLeft), CANVAS.width - 24, 26);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(state.phase === 'fulltime' ? 'FULL TIME' : `${state.half === 1 ? '1st' : '2nd'} HALF`, CANVAS.width - 24, 52);
  }

  function drawBottomBar(state) {
    const cp = state.players[state.controlled];
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, CANVAS.height - 44, CANVAS.width, 44);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23d';
    ctx.fillText(`YOU: #${cp.number} ${cp.role} — ${TEAMS[0].name}`, 24, CANVAS.height - 22);
    // Stamina bar.
    ctx.fillStyle = '#223';
    ctx.fillRect(330, CANVAS.height - 32, 180, 18);
    ctx.fillStyle = cp.stamina > 35 ? '#37d67a' : '#ff5d5d';
    ctx.fillRect(330, CANVAS.height - 32, 180 * (cp.stamina / 100), 18);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('STAMINA', 520, CANVAS.height - 22);
    // Shot power bar (only while charging).
    if (state.charging) {
      ctx.fillStyle = '#223';
      ctx.fillRect(640, CANVAS.height - 32, 180, 18);
      ctx.fillStyle = '#ffb020';
      ctx.fillRect(640, CANVAS.height - 32, 180 * state.shotPower, 18);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText('SHOT POWER — release to shoot!', 830, CANVAS.height - 22);
    } else if (state.ball.owner === cp) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('You have the ball — hold Space to charge a shot, X to pass', 640, CANVAS.height - 22);
    } else {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Shots ${state.stats.shots[0]}–${state.stats.shots[1]}   Passes ${state.stats.passes[0]}–${state.stats.passes[1]}   Fouls ${state.stats.fouls[0]}–${state.stats.fouls[1]}`, 640, CANVAS.height - 22);
    }
  }

  function drawBanner(state, time) {
    if (!state.banner) return;
    const pulse = 1 + Math.sin(time * 6) * 0.03;
    ctx.save();
    ctx.translate(CANVAS.width / 2, 300);
    ctx.scale(pulse, pulse);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText(state.banner, 0, 0);
    ctx.fillStyle = PALETTE.banner;
    ctx.fillText(state.banner, 0, 0);
    if (state.bannerSub) {
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeText(state.bannerSub, 0, 64);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(state.bannerSub, 0, 64);
    }
    ctx.restore();
    if (state.phase === 'goal') {
      for (const c of confetti) {
        ctx.fillStyle = c.c;
        ctx.fillRect((c.x + time * c.vx) % CANVAS.width, (c.y + time * c.vy) % 320, c.s, c.s * 0.6);
      }
    }
  }

  function drawOverlay(title, lines, hint) {
    ctx.fillStyle = 'rgba(6,18,12,0.72)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(title, CANVAS.width / 2, 190);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    lines.forEach((line, i) => ctx.fillText(line, CANVAS.width / 2, 270 + i * 36));
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23d';
    ctx.fillText(hint, CANVAS.width / 2, 270 + lines.length * 36 + 44);
  }

  function draw(state, screen, best, time, matchLength) {
    ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    drawCrowd(state, time || 0);
    drawPitch();
    // The controlled player is drawn last, so it is never hidden under an
    // opponent standing on the same spot (a tackle for the ball).
    const ordered = [...state.players].sort((a, b) => (state.players.indexOf(a) === state.controlled ? 1 : 0) - (state.players.indexOf(b) === state.controlled ? 1 : 0));
    for (const p of ordered) drawPlayer(p, state.players.indexOf(p) === state.controlled && screen === SCREEN_PLAY, time || 0);
    drawBall(state.ball);
    drawScoreboard(state);
    if (screen === SCREEN_PLAY) drawBottomBar(state);
    drawBanner(state, time || 0);

    if (screen === SCREEN_TITLE) {
      drawOverlay('EMBER FOXES  vs  HARBOR BLUES', [
        'A 5-a-side football game under the lights.',
        'You are the orange Foxes — the yellow ring is your player.',
        'Move with WASD or arrows · hold Shift to sprint (stamina drains)',
        'Hold Space to charge a shot, release to shoot · X passes · C slide-tackles',
        `Match length: ${Math.round((matchLength || 120) / 60)} min in-game (1 / 2 / 3 on the title screen)`,
        'First to the final whistle wins. Best result so far: ' + (best > 0 ? `won ${best}` : 'none yet'),
      ], 'Press Space or click to kick off');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('PAUSED', ['Take a breath. The clock is stopped.', 'The crowd is waiting.'], 'Press P or Space to resume');
    } else if (screen === SCREEN_OVER) {
      const won = state.winner === 0;
      const drew = state.winner === -1;
      drawOverlay(
        drew ? 'FULL TIME — DRAW' : won ? 'FULL TIME — FOXES WIN!' : 'FULL TIME — BLUES WIN',
        [
          `${TEAMS[0].name} ${state.score[0]} : ${state.score[1]} ${TEAMS[1].name}`,
          `Shots ${state.stats.shots[0]}–${state.stats.shots[1]}   Passes ${state.stats.passes[0]}–${state.stats.passes[1]}   Fouls ${state.stats.fouls[0]}–${state.stats.fouls[1]}   Saves ${state.stats.saves[0]}–${state.stats.saves[1]}`,
          drew ? 'Honours even. Run it back?' : won ? 'The Foxes take it — the crowd loved that.' : 'The Blues take it. Rematch?',
        ],
        'Press Space or click to play again',
      );
    }
  }

  return { draw, fmtClock };
}
