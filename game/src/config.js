// Every tuning number, colour and team name in one place. The canvas is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Original teams, colours and names throughout.
export const STEP = 1 / 60;
export const CANVAS = { width: 1280, height: 720 };

// Pitch rectangle (crowd sits in the border around it, HUD above it).
export const PITCH = { x: 72, y: 84, width: 1136, height: 556 };
export const GOAL = { width: 26, height: 150 };
export const BALL_R = 9;

export const TEAMS = [
  { name: 'Ember Foxes', short: 'FOX', colour: '#ff7a1a', dark: '#c85a00', trim: '#ffffff', attack: 1 },
  { name: 'Harbor Blues', short: 'HAR', colour: '#2f7fe0', dark: '#1c4f9e', trim: '#bfe0ff', attack: -1 },
];

// 5-a-side formations, in pitch fractions (x along the pitch, y across it).
// Team 0 attacks right, team 1 attacks left.
export const FORMATIONS = [
  [
    { role: 'GK', x: 0.04, y: 0.5 },
    { role: 'DF', x: 0.22, y: 0.22 },
    { role: 'DF', x: 0.22, y: 0.78 },
    { role: 'MF', x: 0.48, y: 0.5 },
    { role: 'FW', x: 0.68, y: 0.5 },
  ],
  [
    { role: 'GK', x: 0.96, y: 0.5 },
    { role: 'DF', x: 0.78, y: 0.22 },
    { role: 'DF', x: 0.78, y: 0.78 },
    { role: 'MF', x: 0.52, y: 0.5 },
    { role: 'FW', x: 0.32, y: 0.5 },
  ],
];

export const PLAYER = {
  radius: 15,
  walkSpeed: 205,
  sprintSpeed: 305,
  accel: 1500,
  friction: 0.86,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 15,
  tackleCooldown: 1.1,
  tackleLunge: 430,
};

export const BALL = {
  friction: 0.985,
  stopSpeed: 6,
  dribbleSpeed: 235,
  passSpeed: 520,
  shotSpeed: 640,
  maxShotSpeed: 880,
  controlRadius: 26,
};

export const MATCH = {
  lengths: [60, 120, 180], // selectable match lengths, seconds
  defaultLength: 120,
  goalFreeze: 2.6, // seconds the GOAL banner holds before kick-off
  halftimeFreeze: 3.0,
  foulFreeze: 2.2,
};

export const PALETTE = {
  backdrop: '#0e1a12',
  crowdA: '#e8b4b8',
  crowdB: '#a8c8e8',
  crowdC: '#f2d38a',
  crowdD: '#b8e6b0',
  pitchLight: '#3da33d',
  pitchDark: '#379637',
  line: 'rgba(255,255,255,0.85)',
  hud: '#10231a',
  hudEdge: '#1e4d33',
  text: '#f4f7f2',
  muted: '#b9cbbd',
  banner: '#ffb020',
  ball: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'ember-foxes-soccer.best';
