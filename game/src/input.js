// Keyboard and mouse, read fresh every frame. The game never trusts a held key: each
// press is one action, and the mouse reports where it is and what it just clicked.
import { TOOL_HARVEST, TOOL_HOE, TOOL_PLANT, TOOL_WATER } from './config.js';
import { CROP_ORDER } from './crops.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_RESTART = 8;
export const ACTION_MUTE = 16;

/** Keys 1 to 4 pick a seed (and the planting tool); 5 water, 6 harvest, 7 hoe. */
const SEED_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };

export function createInput(canvas) {
  let mouseX = -1;
  let mouseY = -1;
  let clicked = false;
  let clickX = 0;
  let clickY = 0;
  let hoverPlot = -1;
  let toolRequest = '';
  let seedRequest = '';
  let actions = 0;
  const held = new Set();

  function press(action) {
    actions |= action;
  }

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    clickX = mouseX;
    clickY = mouseY;
    clicked = true;
  });
  canvas.addEventListener('mouseleave', () => {
    mouseX = -1;
    mouseY = -1;
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') {
      press(ACTION_CONFIRM);
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') press(ACTION_PAUSE);
    else if (event.code === 'KeyR') press(ACTION_RESTART);
    else if (event.code === 'KeyM') press(ACTION_MUTE);
    else if (event.code === 'KeyE' || event.code === 'Tab') {
      press(ACTION_END_DAY);
      event.preventDefault();
    } else if (SEED_KEYS[event.code] !== undefined) {
      seedRequest = CROP_ORDER[SEED_KEYS[event.code]];
      toolRequest = TOOL_PLANT;
    } else if (event.code === 'Digit5') toolRequest = TOOL_WATER;
    else if (event.code === 'Digit6') toolRequest = TOOL_HARVEST;
    else if (event.code === 'Digit7') toolRequest = TOOL_HOE;
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });

  return {
    /** Where the pointer is in canvas pixels, or -1 when it left the page. */
    mouse() {
      return { x: mouseX, y: mouseY };
    },
    /** The plot the pointer is hovering, set by the caller each frame. */
    setHoverPlot(index) {
      hoverPlot = index;
    },
    hoverPlot() {
      return hoverPlot;
    },
    /** One click since the last call, with its canvas position, or null. */
    takeClick() {
      if (!clicked) return null;
      clicked = false;
      return { x: clickX, y: clickY };
    },
    /** Tool and seed requests queued by key presses since the last call. */
    takeToolRequest() {
      const request = { tool: toolRequest, seed: seedRequest };
      toolRequest = '';
      seedRequest = '';
      return request;
    },
    /** One-shot actions queued by key presses since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Held movement keys, as a plot step (-1, 0, 1) each way. */
    moveStep() {
      const left = held.has('ArrowLeft') || held.has('KeyA');
      const right = held.has('ArrowRight') || held.has('KeyD');
      const up = held.has('ArrowUp') || held.has('KeyW');
      const down = held.has('ArrowDown') || held.has('KeyS');
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
  };
}
