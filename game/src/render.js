// Everything the player sees: the beds and their crops, the season calendar, the seed
// pouch, the water can, the harvest basket and the screens. Pure canvas drawing, no
// images, so the game loads nothing and the screenshots show exactly what a player sees.
import {
  BEDS_ACROSS,
  BEDS_DOWN,
  BIG_CAN_COST,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COMPOST_COST,
  FOOTER_Y,
  GARDEN_HEIGHT,
  GARDEN_WIDTH,
  GARDEN_X,
  GARDEN_Y,
  HEADER_HEIGHT,
  PANEL_WIDTH,
  PLOTS_ACROSS,
  PLOTS_DOWN,
  TOOL_HARVEST,
  TOOL_HOE,
  TOOL_PLANT,
  TOOL_WATER,
  TOTAL_DAYS,
} from './config.js';
import { CROPS, CROP_ORDER, SEASONS, growthStage, sellValueOf } from './crops.js';
import { seasonDayOf, seasonIndexOf } from './garden.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const BED_GAP = 16;
const BED_PAD = 12;
const BED_PAD_TOP = 26;
const PLOT_GAP = 8;
const PANEL_X = 8;

function bedSize() {
  return {
    width: (GARDEN_WIDTH - (BEDS_ACROSS - 1) * BED_GAP) / BEDS_ACROSS,
    height: (GARDEN_HEIGHT - (BEDS_DOWN - 1) * BED_GAP) / BEDS_DOWN,
  };
}

export function bedRect(bed) {
  const size = bedSize();
  const col = bed % BEDS_ACROSS;
  const row = Math.floor(bed / BEDS_ACROSS);
  return {
    x: GARDEN_X + col * (size.width + BED_GAP),
    y: GARDEN_Y + row * (size.height + BED_GAP),
    width: size.width,
    height: size.height,
  };
}

export function plotRect(plotIndex) {
  const bed = Math.floor(plotIndex / (PLOTS_ACROSS * PLOTS_DOWN));
  const within = plotIndex % (PLOTS_ACROSS * PLOTS_DOWN);
  const px = within % PLOTS_ACROSS;
  const py = Math.floor(within / PLOTS_ACROSS);
  const bedBox = bedRect(bed);
  const width = (bedBox.width - BED_PAD * 2 - (PLOTS_ACROSS - 1) * PLOT_GAP) / PLOTS_ACROSS;
  const height = (bedBox.height - BED_PAD_TOP - BED_PAD - (PLOTS_DOWN - 1) * PLOT_GAP) / PLOTS_DOWN;
  return {
    x: bedBox.x + BED_PAD + px * (width + PLOT_GAP),
    y: bedBox.y + BED_PAD_TOP + py * (height + PLOT_GAP),
    width,
    height,
  };
}

/** The plot under a canvas point, or -1. */
export function plotAtPoint(x, y) {
  for (let index = 0; index < 24; index += 1) {
    const rect = plotRect(index);
    if (x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height) return index;
  }
  return -1;
}

export function seedRowRect(index) {
  return { x: PANEL_X + 8, y: 108 + index * 50, width: PANEL_WIDTH - 16, height: 46 };
}

export function seedBuyRect(index) {
  const row = seedRowRect(index);
  return { x: row.x + row.width - 52, y: row.y + 7, width: 44, height: 32 };
}

export function toolRowRect(index) {
  return { x: PANEL_X + 8, y: 332 + index * 38, width: PANEL_WIDTH - 16, height: 34 };
}

export function upgradeRect(name) {
  return name === 'bigCan'
    ? { x: PANEL_X + 8, y: 546, width: PANEL_WIDTH - 16, height: 34 }
    : { x: PANEL_X + 8, y: 586, width: PANEL_WIDTH - 16, height: 34 };
}

export function endDayButtonRect() {
  return { x: CANVAS_WIDTH - 220, y: FOOTER_Y + 22, width: 200, height: 48 };
}

function inRect(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
}

export function hitAt(x, y) {
  for (let index = 0; index < 4; index += 1) {
    if (inRect(seedBuyRect(index), x, y)) return { kind: 'buySeed', seed: CROP_ORDER[index] };
    if (inRect(seedRowRect(index), x, y)) return { kind: 'pickSeed', seed: CROP_ORDER[index] };
  }
  const tools = [TOOL_PLANT, TOOL_WATER, TOOL_HARVEST, TOOL_HOE];
  for (let index = 0; index < 4; index += 1) {
    if (inRect(toolRowRect(index), x, y)) return { kind: 'pickTool', tool: tools[index] };
  }
  if (inRect(upgradeRect('bigCan'), x, y)) return { kind: 'buyUpgrade', name: 'bigCan' };
  if (inRect(upgradeRect('compost'), x, y)) return { kind: 'buyUpgrade', name: 'compost' };
  if (inRect(endDayButtonRect(), x, y)) return { kind: 'endDay' };
  const plot = plotAtPoint(x, y);
  if (plot >= 0) return { kind: 'plot', plot };
  return { kind: 'none' };
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, weight, align) {
  ctx.fillStyle = color;
  ctx.font = `${weight ?? 'bold'} ${size}px Trebuchet MS, Verdana, sans-serif`;
  ctx.textAlign = align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function heart(ctx, x, y, size, filled) {
  ctx.fillStyle = filled ? '#e63946' : '#5a4632';
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.35);
  ctx.bezierCurveTo(x - size * 0.55, y - size * 0.25, x - size * 0.2, y - size * 0.7, x, y - size * 0.2);
  ctx.bezierCurveTo(x + size * 0.2, y - size * 0.7, x + size * 0.55, y - size * 0.25, x, y + size * 0.35);
  ctx.fill();
}

function coinIcon(ctx, x, y, radius) {
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, '¢', x, y + radius * 0.45, radius, '#8a6d00', 'bold', 'center');
}

function droplet(ctx, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.bezierCurveTo(x + size * 0.8, y - size * 0.1, x + size * 0.7, y + size * 0.7, x, y + size * 0.7);
  ctx.bezierCurveTo(x - size * 0.7, y + size * 0.7, x - size * 0.8, y - size * 0.1, x, y - size);
  ctx.fill();
}

/** The season calendar: four chips, the current one lit, with the day of the season. */
function drawCalendar(ctx, garden) {
  const shownDay = Math.min(garden.day, TOTAL_DAYS);
  const season = seasonIndexOf(shownDay);
  const chipWidth = 118;
  const chipHeight = 40;
  const startX = (CANVAS_WIDTH - chipWidth * 4 - 30) / 2;
  text(ctx, 'SEASON', startX - 8, 26, 11, '#7a6a55', 'bold', 'right');
  for (let index = 0; index < SEASONS.length; index += 1) {
    const info = SEASONS[index];
    const x = startX + index * (chipWidth + 10);
    const y = 12;
    const current = index === season;
    roundRect(ctx, x, y, chipWidth, chipHeight, 10);
    ctx.fillStyle = current ? info.color : '#e8dcc3';
    ctx.fill();
    ctx.strokeStyle = current ? info.dark : '#c9b896';
    ctx.lineWidth = current ? 3 : 1.5;
    ctx.stroke();
    text(ctx, info.name, x + chipWidth / 2, y + 17, 13, current ? '#1d2b12' : '#6b5a44', 'bold', 'center');
    text(
      ctx,
      current ? `Day ${seasonDayOf(shownDay)} of 5` : `Bonus: ${CROPS[info.bonus].name}`,
      x + chipWidth / 2,
      y + 33,
      10,
      current ? '#1d2b12' : '#8a7a5f',
      'bold',
      'center',
    );
  }
  text(ctx, `Day ${shownDay} of ${TOTAL_DAYS}`, startX + chipWidth * 4 + 38, 38, 14, '#4a3f30', 'bold');
}

function drawHeader(ctx, garden, best) {
  ctx.fillStyle = '#f7ead0';
  ctx.fillRect(0, 0, CANVAS_WIDTH, HEADER_HEIGHT);
  ctx.fillStyle = '#d9c49a';
  ctx.fillRect(0, HEADER_HEIGHT - 3, CANVAS_WIDTH, 3);
  text(ctx, '☀ SUNPETAL ACRES', 16, 40, 26, '#3f7a2e', 'bold');
  drawCalendar(ctx, garden);
  const rightX = CANVAS_WIDTH - 16;
  coinIcon(ctx, rightX - 228, 30, 13);
  text(ctx, `${garden.coins}`, rightX - 210, 34, 18, '#4a3f30', 'bold');
  text(ctx, `Score ${garden.earned}`, rightX - 152, 34, 13, '#7a6a55', 'bold');
  for (let index = 0; index < 3; index += 1) {
    heart(ctx, rightX - 68 + index * 22, 32, 14, index < garden.hearts);
  }
  text(ctx, `Best ${best}`, rightX - 8, 58, 11, '#7a6a55', 'bold', 'right');
}

function drawSeedIcon(ctx, kind, x, y, size) {
  const crop = CROPS[kind];
  ctx.fillStyle = crop.leaf;
  ctx.beginPath();
  ctx.ellipse(x - size * 0.3, y, size * 0.32, size * 0.55, -0.5, 0, Math.PI * 2);
  ctx.ellipse(x + size * 0.3, y, size * 0.32, size * 0.55, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = crop.flower;
  ctx.beginPath();
  ctx.arc(x, y - size * 0.25, size * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

function drawPanel(ctx, garden, ui) {
  ctx.fillStyle = '#efe3c2';
  roundRect(ctx, PANEL_X, 72, PANEL_WIDTH, 628, 12);
  ctx.fill();
  ctx.strokeStyle = '#d9c49a';
  ctx.lineWidth = 2;
  ctx.stroke();

  text(ctx, 'SEED POUCH', PANEL_X + 16, 96, 13, '#4a3f30', 'bold');
  text(ctx, 'click a row to plant it', PANEL_X + 16, 110, 10, '#8a7a5f', 'bold');
  for (let index = 0; index < CROP_ORDER.length; index += 1) {
    const kind = CROP_ORDER[index];
    const crop = CROPS[kind];
    const row = seedRowRect(index);
    const selected = ui.tool === TOOL_PLANT && ui.seed === kind;
    roundRect(ctx, row.x, row.y, row.width, row.height, 8);
    ctx.fillStyle = selected ? '#ffe9a8' : '#f7ead0';
    ctx.fill();
    ctx.strokeStyle = selected ? '#e0a800' : '#d9c49a';
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.stroke();
    drawSeedIcon(ctx, kind, row.x + 22, row.y + 24, 15);
    text(ctx, crop.name, row.x + 44, row.y + 19, 13, '#3a2f22', 'bold');
    text(ctx, `${crop.seedCost}c - ${crop.sellValue}c · x${garden.seeds[kind]}`, row.x + 44, row.y + 36, 11, '#7a6a55', 'bold');
    const buy = seedBuyRect(index);
    roundRect(ctx, buy.x, buy.y, buy.width, buy.height, 6);
    ctx.fillStyle = garden.coins >= crop.seedCost ? '#3f9e4d' : '#b0a284';
    ctx.fill();
    text(ctx, 'BUY', buy.x + buy.width / 2, buy.y + 21, 11, '#ffffff', 'bold', 'center');
  }

  text(ctx, 'TOOLS', PANEL_X + 16, 322, 13, '#4a3f30', 'bold');
  const tools = [
    { tool: TOOL_PLANT, label: 'Plant seeds', key: '1-4' },
    { tool: TOOL_WATER, label: 'Watering can', key: '5' },
    { tool: TOOL_HARVEST, label: 'Harvest basket', key: '6' },
    { tool: TOOL_HOE, label: 'Hoe pests & weeds', key: '7' },
  ];
  for (let index = 0; index < tools.length; index += 1) {
    const row = toolRowRect(index);
    const selected = ui.tool === tools[index].tool;
    roundRect(ctx, row.x, row.y, row.width, row.height, 8);
    ctx.fillStyle = selected ? '#cfe8c0' : '#f7ead0';
    ctx.fill();
    ctx.strokeStyle = selected ? '#3f7a2e' : '#d9c49a';
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.stroke();
    text(ctx, tools[index].label, row.x + 12, row.y + 23, 13, '#3a2f22', 'bold');
    text(ctx, tools[index].key, row.x + row.width - 12, row.y + 23, 11, '#7a6a55', 'bold', 'right');
  }

  text(ctx, 'WATER CAN', PANEL_X + 16, 498, 13, '#4a3f30', 'bold');
  const gauge = { x: PANEL_X + 16, y: 504, width: PANEL_WIDTH - 32, height: 14 };
  roundRect(ctx, gauge.x, gauge.y, gauge.width, gauge.height, 7);
  ctx.fillStyle = '#d9c49a';
  ctx.fill();
  const filled = Math.max(0, (garden.water / garden.canMax) * gauge.width);
  if (filled > 0) {
    roundRect(ctx, gauge.x, gauge.y, filled, gauge.height, 7);
    ctx.fillStyle = '#3a9bd4';
    ctx.fill();
  }
  text(ctx, `${garden.water} / ${garden.canMax} water`, PANEL_X + 16, 538, 11, '#4a3f30', 'bold');
  const bigCan = upgradeRect('bigCan');
  roundRect(ctx, bigCan.x, bigCan.y, bigCan.width, bigCan.height, 8);
  ctx.fillStyle = garden.upgrades.bigCan ? '#b0a284' : garden.coins >= BIG_CAN_COST ? '#3f9e4d' : '#c9b896';
  ctx.fill();
  text(ctx, garden.upgrades.bigCan ? 'BIG CAN OWNED' : 'BUY BIG CAN - 15c', bigCan.x + bigCan.width / 2, bigCan.y + 22, 12, '#ffffff', 'bold', 'center');
  const compost = upgradeRect('compost');
  roundRect(ctx, compost.x, compost.y, compost.width, compost.height, 8);
  ctx.fillStyle = garden.upgrades.compost ? '#b0a284' : garden.coins >= COMPOST_COST ? '#3f9e4d' : '#c9b896';
  ctx.fill();
  text(ctx, garden.upgrades.compost ? 'COMPOST OWNED' : 'BUY COMPOST - 20c', compost.x + compost.width / 2, compost.y + 22, 12, '#ffffff', 'bold', 'center');

  text(ctx, 'HARVEST BASKET', PANEL_X + 16, 636, 13, '#4a3f30', 'bold');
  let basketX = PANEL_X + 16;
  for (const kind of CROP_ORDER) {
    drawSeedIcon(ctx, kind, basketX + 10, 656, 11);
    text(ctx, `x${garden.basket[kind]}`, basketX + 24, 660, 12, '#3a2f22', 'bold');
    basketX += 48;
  }
  text(ctx, `Total picked: ${garden.harvested}`, PANEL_X + 16, 682, 11, '#7a6a55', 'bold');
}

/** One crop at its growth stage, drawn as bold flat shapes a player reads at a glance. */
function drawCrop(ctx, kind, growth, rect) {
  const crop = CROPS[kind];
  const cx = rect.x + rect.width / 2;
  const base = rect.y + rect.height - 16;
  const stage = growthStage(growth);
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  if (stage === 0) {
    ctx.fillStyle = '#6b4a2f';
    ctx.beginPath();
    ctx.ellipse(cx, base, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.fruit;
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.arc(cx + dx, base - 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  const height = stage === 1 ? 26 : stage === 2 ? 44 : 58;
  ctx.beginPath();
  ctx.moveTo(cx, base);
  ctx.quadraticCurveTo(cx + 4, base - height / 2, cx, base - height);
  ctx.stroke();
  ctx.fillStyle = crop.leaf;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * 14, base - height * 0.45, 13, 7, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (stage === 1) return;
  ctx.fillStyle = crop.flower;
  ctx.beginPath();
  ctx.arc(cx, base - height - 6, stage === 2 ? 7 : 10, 0, Math.PI * 2);
  ctx.fill();
  if (stage < 3) return;
  ctx.fillStyle = crop.fruit;
  if (kind === 'pumpkin') {
    ctx.beginPath();
    ctx.ellipse(cx, base - 16, 22, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c96a00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 8, base - 30);
    ctx.quadraticCurveTo(cx - 6, base - 8, cx - 8, base - 2);
    ctx.moveTo(cx + 8, base - 30);
    ctx.quadraticCurveTo(cx + 6, base - 8, cx + 8, base - 2);
    ctx.stroke();
  } else if (kind === 'carrot') {
    ctx.beginPath();
    ctx.moveTo(cx - 9, base - 34);
    ctx.lineTo(cx + 9, base - 34);
    ctx.lineTo(cx, base - 4);
    ctx.closePath();
    ctx.fill();
  } else {
    for (const [dx, dy] of [[-12, -8], [10, -14], [0, -2], [-2, -20]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, base + dy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, base - 18, 34, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPest(ctx, rect) {
  const cx = rect.x + rect.width - 26;
  const cy = rect.y + 24;
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 12, 8, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e63946';
  ctx.beginPath();
  ctx.arc(cx - 10, cy - 4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b2118';
  ctx.lineWidth = 2;
  for (const dy of [-6, 0, 6]) {
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy + dy * 0.6);
    ctx.lineTo(cx + 10, cy + dy);
    ctx.stroke();
  }
  text(ctx, '!', cx + 16, cy - 8, 16, '#e63946', 'bold');
}

function drawWeed(ctx, rect) {
  const x = rect.x + 18;
  const y = rect.y + rect.height - 22;
  ctx.strokeStyle = '#2f6b2f';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [dx, height] of [[-8, 14], [-2, 20], [5, 16], [11, 12]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y);
    ctx.quadraticCurveTo(x + dx + 3, y - height, x + dx + 8, y - height - 4);
    ctx.stroke();
  }
}

function drawPlot(ctx, garden, plot) {
  const rect = plotRect(plot.index);
  const wet = plot.crop && plot.crop.moisture > 0;
  roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 10);
  ctx.fillStyle = wet ? '#5a3d24' : '#7a5233';
  ctx.fill();
  ctx.strokeStyle = '#4a3f30';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = wet ? '#4a3018' : '#8a6242';
  ctx.lineWidth = 2;
  for (let row = 1; row <= 2; row += 1) {
    const y = rect.y + (rect.height / 3) * row;
    ctx.beginPath();
    ctx.moveTo(rect.x + 10, y);
    ctx.lineTo(rect.x + rect.width - 10, y);
    ctx.stroke();
  }
  if (plot.crop) {
    drawCrop(ctx, plot.crop.kind, plot.crop.growth, rect);
    if (plot.crop.dryDays >= 1) {
      text(ctx, 'DRY', rect.x + 8, rect.y + 18, 11, '#ffd23f', 'bold');
    }
    if (plot.crop.weed) drawWeed(ctx, rect);
    if (plot.crop.pest) drawPest(ctx, rect);
  }
}

function drawGarden(ctx, garden) {
  ctx.fillStyle = '#8fb573';
  ctx.fillRect(GARDEN_X - 8, GARDEN_Y - 8, GARDEN_WIDTH + 16, GARDEN_HEIGHT + 16);
  for (let bed = 0; bed < 6; bed += 1) {
    const rect = bedRect(bed);
    roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 14);
    ctx.fillStyle = '#a8d08a';
    ctx.fill();
    ctx.strokeStyle = '#6b9e52';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, `BED ${bed + 1}`, rect.x + 14, rect.y + 15, 11, '#3f6b2e', 'bold');
  }
  for (const plot of garden.plots) drawPlot(ctx, garden, plot);
}

function drawCursor(ctx, garden, ui) {
  if (ui.mouse.x < 0 || ui.mouse.y < 0) return;
  const plot = plotAtPoint(ui.mouse.x, ui.mouse.y);
  if (plot >= 0) {
    const rect = plotRect(plot);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    roundRect(ctx, rect.x - 2, rect.y - 2, rect.width + 4, rect.height + 4, 12);
    ctx.stroke();
    ctx.strokeStyle = '#3f7a2e';
    ctx.lineWidth = 1.5;
    roundRect(ctx, rect.x - 5, rect.y - 5, rect.width + 10, rect.height + 10, 14);
    ctx.stroke();
  }
  if (ui.tool === TOOL_WATER) {
    const x = ui.mouse.x;
    const y = ui.mouse.y;
    ctx.fillStyle = '#3a9bd4';
    roundRect(ctx, x - 4, y - 26, 26, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#2b7cb0';
    ctx.fillRect(x + 18, y - 20, 16, 5);
    droplet(ctx, x + 38, y - 8, 5, '#3a9bd4');
    droplet(ctx, x + 30, y + 2, 4, '#7cc4ea');
  } else if (ui.tool === TOOL_HARVEST) {
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ui.mouse.x, ui.mouse.y - 8, 12, 0, Math.PI);
    ctx.stroke();
  }
  if (plot >= 0) {
    const crop = garden.plots[plot].crop;
    const label = crop
      ? crop.growth >= 1
        ? `${CROPS[crop.kind].name} ripe - sells ${sellValueOf(crop.kind, seasonIndexOf(garden.day))}c`
        : `${CROPS[crop.kind].name} - ${Math.round(crop.growth * 100)}% grown${crop.moisture > 0 ? ' - watered' : ' - dry'}`
      : 'Empty plot - plant a seed';
    ctx.font = 'bold 13px Trebuchet MS, Verdana, sans-serif';
    const labelWidth = ctx.measureText(label).width;
    const pillX = Math.min(ui.mouse.x + 16, CANVAS_WIDTH - labelWidth - 24);
    const pillY = ui.mouse.y + 14;
    roundRect(ctx, pillX, pillY, labelWidth + 16, 24, 8);
    ctx.fillStyle = 'rgba(253, 246, 227, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#3f7a2e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, label, pillX + 8, pillY + 17, 13, '#1d2b12', 'bold');
  }
}

function drawFooter(ctx, garden, ui) {
  ctx.fillStyle = '#f7ead0';
  ctx.fillRect(0, FOOTER_Y, CANVAS_WIDTH, CANVAS_HEIGHT - FOOTER_Y);
  ctx.fillStyle = '#d9c49a';
  ctx.fillRect(0, FOOTER_Y, CANVAS_WIDTH, 3);
  const dial = { x: 16, y: FOOTER_Y + 18, width: 180, height: 12 };
  roundRect(ctx, dial.x, dial.y, dial.width, dial.height, 6);
  ctx.fillStyle = '#e8dcc3';
  ctx.fill();
  const sunLeft = Math.max(0, (garden.dayTimeLeft / 75) * dial.width);
  roundRect(ctx, dial.x, dial.y, sunLeft, dial.height, 6);
  ctx.fillStyle = '#f2b705';
  ctx.fill();
  text(ctx, 'day ends soon', dial.x, dial.y + 30, 11, '#7a6a55', 'bold');
  text(ctx, garden.message, 220, FOOTER_Y + 44, 14, '#3a2f22', 'bold');
  const button = endDayButtonRect();
  roundRect(ctx, button.x, button.y, button.width, button.height, 10);
  ctx.fillStyle = '#e07b39';
  ctx.fill();
  ctx.strokeStyle = '#8a4d16';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'END DAY  (E)', button.x + button.width / 2, button.y + 30, 15, '#ffffff', 'bold', 'center');
  text(ctx, 'Space act - E end day - 1-4 seeds - 5 water - 6 harvest - 7 hoe - P pause - R restart', 220, FOOTER_Y + 68, 12, '#8a7a5f', 'bold');
  if (ui.muted) text(ctx, 'Muted (M)', CANVAS_WIDTH - 16, FOOTER_Y + 68, 12, '#8a7a5f', 'bold', 'right');
}

function drawOverlay(ctx, title, lines, footnote) {
  ctx.fillStyle = 'rgba(29, 43, 18, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  roundRect(ctx, 340, 150, 600, 470, 18);
  ctx.fillStyle = '#fdf6e3';
  ctx.fill();
  ctx.strokeStyle = '#3f7a2e';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, title, 640, 220, 34, '#3f7a2e', 'bold', 'center');
  let y = 268;
  for (const line of lines) {
    text(ctx, line, 640, y, 16, '#3a2f22', 'bold', 'center');
    y += 30;
  }
  if (footnote) {
    text(ctx, footnote, 640, 580, 15, '#e07b39', 'bold', 'center');
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;

  function draw(garden, screen, ui, best) {
    ctx.fillStyle = '#cfe8c0';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    drawHeader(ctx, garden, best);
    drawPanel(ctx, garden, ui);
    drawGarden(ctx, garden);
    drawFooter(ctx, garden, ui);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawCursor(ctx, garden, ui);
    if (screen === SCREEN_TITLE) {
      drawOverlay(ctx, 'SUNPETAL ACRES', [
        'Six beds, four seasons, one garden to keep alive.',
        'Plant seeds, water them, scare off nibblers,',
        'pull weeds, and harvest ripe crops for coins.',
        'Each season doubles one crop. Mind the water.',
        '',
        'Click a seed, then a plot. Water it. Harvest when ripe.',
      ], 'Click or press Space to start');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay(ctx, 'PAUSED', ['The garden waits for you.', '', 'Press P or Space to keep gardening.'], '');
    } else if (screen === SCREEN_OVER) {
      const reason = garden.overReason === 'festival'
        ? 'The Harvest Festival is here.'
        : 'The garden faded before the festival.';
      drawOverlay(ctx, garden.overReason === 'festival' ? 'HARVEST FESTIVAL' : 'GARDEN FADED', [
        reason,
        '',
        `Final score: ${garden.earned} coins`,
        `Crops harvested: ${garden.harvested}    Crops lost: ${garden.lost}`,
        `Best score: ${best}`,
        '',
        'Seasons played: ' + SEASONS.map((season) => season.name).join(' - '),
      ], 'Press R to plant a new garden');
    }
  }

  return { draw };
}
