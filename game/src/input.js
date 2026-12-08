// Keyboard and mouse input. Held keys give a movement vector; one-shot presses
// (shoot, pass, tackle, pause, confirm) are queued as flags and taken once by
// the loop, so a press between two frames is never lost or counted twice.
// Mouse: click shoots toward the click point (or passes if the click is near a
// teammate); the click point is also the shot aim while Space is held.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_TACKLE = 8;
export const ACTION_SHOOT_PRESS = 16;
export const ACTION_SHOOT_RELEASE = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const SHOOT = new Set(['Space']);
const PASS = new Set(['KeyX', 'KeyE']);
const TACKLE = new Set(['KeyC', 'KeyQ']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, down: false };
  let shootHeld = false;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / Math.max(1, rect.width);
    const scaleY = 720 / Math.max(1, rect.height);
    return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)
      || SPRINT.has(event.code) || SHOOT.has(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (PASS.has(event.code)) actions |= ACTION_PASS;
    else if (TACKLE.has(event.code)) actions |= ACTION_TACKLE;
    else if (SHOOT.has(event.code)) { actions |= ACTION_SHOOT_PRESS; shootHeld = true; }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (SHOOT.has(event.code)) { actions |= ACTION_SHOOT_RELEASE; shootHeld = false; }
  });
  window.addEventListener('blur', () => { keys.clear(); shootHeld = false; });
  canvas.addEventListener('pointermove', (event) => { mouse = { ...canvasPoint(event), down: mouse.down }; });
  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPoint(event);
    mouse = { ...p, down: true };
    actions |= ACTION_SHOOT_PRESS;
    shootHeld = true;
  });
  window.addEventListener('pointerup', () => {
    if (shootHeld) actions |= ACTION_SHOOT_RELEASE;
    shootHeld = false;
    mouse.down = false;
  });

  function hasAny(set) {
    for (const code of set) if (keys.has(code)) return true;
    return false;
  }

  return {
    /** Movement vector, normalised, from WASD / arrow keys. */
    move() {
      const x = (hasAny(RIGHT) ? 1 : 0) - (hasAny(LEFT) ? 1 : 0);
      const y = (hasAny(DOWN) ? 1 : 0) - (hasAny(UP) ? 1 : 0);
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprint() { return hasAny(SPRINT); },
    shootHeld() { return shootHeld; },
    mouse() { return mouse; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
