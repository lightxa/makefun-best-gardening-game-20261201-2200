// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between four screens:
// title, play, paused and season end.
//
// ?seed=N fixes the garden's luck. ?shot=cover|planting|harvest|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, CANVAS_HEIGHT, CANVAS_WIDTH, STEP, TOOL_HARVEST, TOOL_HOE, TOOL_PLANT, TOOL_WATER } from './config.js';
import { createRandom } from './random.js';
import {
  buySeed,
  buyUpgrade,
  createGarden,
  endDay,
  harvestPlot,
  hoePlot,
  plantSeed,
  suggestedSeed,
  tickDayTimer,
  waterPlot,
  EVENT_DENIED,
  EVENT_HARVESTED,
  EVENT_OVER,
  EVENT_PLANTED,
  EVENT_WATERED,
} from './garden.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, hitAt, plotAtPoint, plotRect, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

const ui = {
  tool: TOOL_PLANT,
  seed: suggestedSeed(garden),
  mouse: { x: -1, y: -1 },
  hover: -1,
  muted: false,
};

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function playSound(event) {
  if (event === EVENT_PLANTED) audio.plant();
  else if (event === EVENT_WATERED) audio.water();
  else if (event === EVENT_HARVESTED) audio.harvest();
  else if (event === EVENT_DENIED) audio.denied();
  else if (event === 'bought' || event === 'cleared') audio.clear();
}

function applyTool(plotIndex) {
  let event = EVENT_DENIED;
  if (ui.tool === TOOL_PLANT) event = plantSeed(garden, plotIndex, ui.seed);
  else if (ui.tool === TOOL_WATER) event = waterPlot(garden, plotIndex);
  else if (ui.tool === TOOL_HARVEST) event = harvestPlot(garden, plotIndex);
  else if (ui.tool === TOOL_HOE) event = hoePlot(garden, plotIndex);
  playSound(event);
  return event;
}

function runShot(name) {
  const scene = stageShot(name, garden);
  ui.tool = scene.tool;
  ui.seed = scene.seed;
  ui.hover = scene.hover;
  if (scene.hover >= 0) {
    const rect = plotRect(scene.hover);
    ui.mouse = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  } else {
    ui.mouse = { x: -1, y: -1 };
  }
  let painted = 0;
  function paint() {
    renderer.draw(garden, scene.screen, ui, readBest());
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
  let moveCooldown = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    const fresh = createGarden(createRandom(Math.floor(Math.random() * 4294967296)));
    Object.assign(garden, fresh);
    ui.tool = TOOL_PLANT;
    ui.seed = suggestedSeed(garden);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant a seed, water it, harvest when ripe.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (garden.earned > best) {
      best = garden.earned;
      saveBest(best);
    }
    audio.over();
    announce(`Season over. Final score ${garden.earned}. Best ${best}.`);
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const hit = hitAt(click.x, click.y);
    if (hit.kind === 'plot') {
      applyTool(hit.plot);
    } else if (hit.kind === 'pickSeed') {
      ui.seed = hit.seed;
      ui.tool = TOOL_PLANT;
    } else if (hit.kind === 'buySeed') {
      playSound(buySeed(garden, hit.seed));
    } else if (hit.kind === 'pickTool') {
      ui.tool = hit.tool;
      if (hit.tool === TOOL_PLANT && (garden.seeds[ui.seed] ?? 0) <= 0) ui.seed = suggestedSeed(garden);
    } else if (hit.kind === 'buyUpgrade') {
      playSound(buyUpgrade(garden, hit.name));
    } else if (hit.kind === 'endDay') {
      const event = endDay(garden);
      if (event === EVENT_OVER) endGame();
      else audio.day();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      ui.muted = audio.toggleMute();
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_TITLE)) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_PLAY && ui.hover >= 0) {
      applyTool(ui.hover);
    }
    if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) {
      const event = endDay(garden);
      if (event === EVENT_OVER) endGame();
      else audio.day();
    }
  }

  function handleKeys() {
    const request = input.takeToolRequest();
    if (request.tool) {
      ui.tool = request.tool;
      if (request.seed) ui.seed = request.seed;
      if (request.tool === TOOL_PLANT && (garden.seeds[ui.seed] ?? 0) <= 0) ui.seed = suggestedSeed(garden);
    }
  }

  function handleKeyboardCursor(dt) {
    moveCooldown -= dt;
    const step = input.moveStep();
    if ((step.x !== 0 || step.y !== 0) && moveCooldown <= 0 && screen === SCREEN_PLAY) {
      moveCooldown = 0.16;
      const current = ui.hover >= 0 ? ui.hover : 0;
      const bed = Math.floor(current / 4);
      const within = current % 4;
      // Global grid: 3 beds across, 2 down, each bed 2 plots across and 2 down.
      const col = (bed % 3) * 2 + (within % 2);
      const row = Math.floor(bed / 3) * 2 + Math.floor(within / 2);
      const nextCol = Math.min(5, Math.max(0, col + step.x));
      const nextRow = Math.min(3, Math.max(0, row + step.y));
      const nextBed = Math.floor(nextRow / 2) * 3 + Math.floor(nextCol / 2);
      ui.hover = nextBed * 4 + (nextRow % 2) * 2 + (nextCol % 2);
      const rect = plotRect(ui.hover);
      ui.mouse = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    if (screen !== SCREEN_PLAY) return;
    const event = tickDayTimer(garden, STEP);
    if (event === EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleKeys();
    handleClick();
    const mouse = input.mouse();
    ui.mouse = mouse;
    ui.hover = plotAtPoint(mouse.x, mouse.y);
    if (screen === SCREEN_PLAY) handleKeyboardCursor(dt);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(garden, screen, ui, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunpetal Acres. Press Space or click to start.');
  requestAnimationFrame(frame);
}

// The live game and its tests share one handle.
window.__game = { garden, ui, get screen() { return 'live'; } };

if (shot) runShot(shot);
else runGame();
