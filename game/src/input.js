// EMBER REACH — input: keyboard thrust and scan, mouse nav-target picking and
// the on-screen SCAN button, so every control has both a key and a tap path.
// One clear job: turn raw events into { tx, ty, scan } plus clicks the game
// acts on. The renderer owns the SCAN button's rectangle; input asks it.
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_SCAN = 'scan';

/** Create input state for a canvas. `onAction(name)` fires for discrete keys. */
export function createInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false };
  let scanHeld = false;
  let scanButtonRect = null;

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  function onKeyDown(event) {
    const key = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key);
    if (key === 'Enter' || key === ' ') onAction(ACTION_CONFIRM);
    if (key === 'p' || key === 'Escape') onAction(ACTION_PAUSE);
    if (key === 'm') onAction(ACTION_MUTE);
  }

  function onKeyUp(event) {
    keys.delete(keyName(event));
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_HEIGHT,
    };
  }

  function onMouseDown(event) {
    const point = canvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.down = true;
    if (scanButtonRect
      && point.x >= scanButtonRect.x && point.x <= scanButtonRect.x + scanButtonRect.w
      && point.y >= scanButtonRect.y && point.y <= scanButtonRect.y + scanButtonRect.h) {
      scanHeld = true;
    }
  }

  function onMouseUp(event) {
    mouse.down = false;
    scanHeld = false;
    const point = canvasPoint(event);
    // A click (not a drag) on the SCAN button also counts as a scan tap.
    if (scanButtonRect
      && point.x >= scanButtonRect.x && point.x <= scanButtonRect.x + scanButtonRect.w
      && point.y >= scanButtonRect.y && point.y <= scanButtonRect.y + scanButtonRect.h) {
      onAction(ACTION_SCAN);
    }
  }

  function onMouseMove(event) {
    const point = canvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('mousemove', onMouseMove);

  return {
    /** Thrust vector and scan state for this frame. */
    read() {
      let tx = 0;
      let ty = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) tx -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) tx += 1;
      if (keys.has('w') || keys.has('ArrowUp')) ty -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) ty += 1;
      const scan = keys.has('e') || keys.has(' ') || scanHeld;
      return { tx, ty, scan };
    },
    /** The last mouse position in game coordinates. */
    mouse() {
      return { x: mouse.x, y: mouse.y, down: mouse.down };
    },
    /** The renderer tells input where the SCAN button is each frame. */
    setScanButton(rect) {
      scanButtonRect = rect;
    },
    /** True while a movement key is held. */
    get steering() {
      return keys.has('w') || keys.has('a') || keys.has('s') || keys.has('d')
        || keys.has('ArrowUp') || keys.has('ArrowDown') || keys.has('ArrowLeft') || keys.has('ArrowRight');
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('mousemove', onMouseMove);
    },
  };
}
