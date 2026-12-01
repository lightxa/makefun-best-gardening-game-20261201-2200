// The screenshot scenes behind ?shot=cover|planting|harvest|end. Each one plays the real
// rules forward from a fresh garden for a fixed number of days, steered by a simple
// autopilot gardener (harvest ripe crops, scare pests, pull weeds, water the thirsty,
// plant the season's best seed), so the frame is what a real game looks like and the
// same seed always gives the same frame.
import { STEP, TOOL_HARVEST, TOOL_HOE, TOOL_PLANT, TOOL_WATER } from './config.js';
import { CROP_ORDER, SEASONS } from './crops.js';
import {
  buySeed,
  buyUpgrade,
  endDay,
  harvestPlot,
  hoePlot,
  plantSeed,
  seasonIndexOf,
  suggestedSeed,
  waterPlot,
} from './garden.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The crop worth most right now: the season bonus first, then the quickest earner. */
function bestSeedFor(garden) {
  const bonus = SEASONS[seasonIndexOf(garden.day)].bonus;
  if ((garden.seeds[bonus] ?? 0) > 0) return bonus;
  const daysLeftInSeason = 5 - ((garden.day - 1) % 5);
  for (const kind of CROP_ORDER) {
    if ((garden.seeds[kind] ?? 0) <= 0) continue;
    if (kind === 'pumpkin' && daysLeftInSeason < 5) continue;
    return kind;
  }
  return suggestedSeed(garden);
}

/** Plot order that fills one plot in each bed before a second in any bed, so every bed
 *  reads as planted even while the can cannot water the whole garden at once. */
const SPREAD_ORDER = [
  0, 4, 8, 12, 16, 20,
  1, 5, 9, 13, 17, 21,
  2, 6, 10, 14, 18, 22,
  3, 7, 11, 15, 19, 23,
];

/** One full day of sensible gardening: harvest, clear, water, plant, then end the day. */
function playOneDay(garden) {
  // Harvest everything ripe first, so nothing is lost to a pest overnight.
  for (const plot of garden.plots) {
    if (plot.crop && plot.crop.growth >= 1) harvestPlot(garden, plot.index);
  }
  // Clear pests and weeds before they do damage.
  for (const plot of garden.plots) {
    if (plot.crop && (plot.crop.pest || plot.crop.weed)) hoePlot(garden, plot.index);
  }
  // Water every dry crop the can allows; a crop at moisture 1 still has a wet day.
  for (const plot of garden.plots) {
    if (plot.crop && plot.crop.moisture === 0 && garden.water > 0) waterPlot(garden, plot.index);
  }
  // Fill empty plots with the best seed on hand, buying more when rich, but never
  // plant what the can cannot water: a thirsty crop is a lost heart.
  for (const index of SPREAD_ORDER) {
    const plot = garden.plots[index];
    if (plot.crop) continue;
    if (garden.water < 2) break;
    let seed = bestSeedFor(garden);
    if ((garden.seeds[seed] ?? 0) <= 0 && garden.coins >= 3) {
      buySeed(garden, seed);
    }
    if ((garden.seeds[seed] ?? 0) > 0) {
      plantSeed(garden, plot.index, seed);
      if (garden.water > 0) waterPlot(garden, plot.index);
    }
  }
  // Spend spare coins on the can once the garden is filling up.
  if (garden.coins >= 15 && !garden.upgrades.bigCan && garden.planted >= 8) buyUpgrade(garden, 'bigCan');
  if (garden.coins >= 25 && !garden.upgrades.compost) buyUpgrade(garden, 'compost');
  endDay(garden);
}

function playDays(garden, days) {
  for (let day = 0; day < days && !garden.over; day += 1) playOneDay(garden);
}

/** A day of tending only: no harvest, so the next morning's beds stand full of ripe crops. */
function playGrowDay(garden) {
  for (const plot of garden.plots) {
    if (plot.crop && (plot.crop.pest || plot.crop.weed)) hoePlot(garden, plot.index);
  }
  for (const plot of garden.plots) {
    if (plot.crop && plot.crop.moisture === 0 && garden.water > 0) waterPlot(garden, plot.index);
  }
  for (const index of SPREAD_ORDER) {
    const plot = garden.plots[index];
    if (plot.crop) continue;
    if (garden.water < 2) break;
    const seed = bestSeedFor(garden);
    if ((garden.seeds[seed] ?? 0) > 0) {
      plantSeed(garden, plot.index, seed);
      if (garden.water > 0) waterPlot(garden, plot.index);
    }
  }
  endDay(garden);
}

/**
 * Set `garden` to the named scene and return the screen to draw over it, the tool the
 * gardener is holding, the seed selected and the plot the cursor rests on.
 */
export function stageShot(name, garden) {
  if (name === 'planting') {
    // Day 2 of Spring: a few sprouts in the ground, pouch open, planting tool in hand.
    playOneDay(garden);
    return { screen: SCREEN_PLAY, tool: TOOL_PLANT, seed: 'sunpetal', hover: 0, mouse: null };
  }
  if (name === 'harvest') {
    // Day 16 of Winter: thirteen working days, then two days of tending only, so the
    // beds stand full of ripe crops with the basket in hand.
    playDays(garden, 13);
    playGrowDay(garden);
    playGrowDay(garden);
    let ripe = -1;
    for (const plot of garden.plots) {
      if (plot.crop && plot.crop.growth >= 1) {
        ripe = plot.index;
        break;
      }
    }
    return { screen: SCREEN_PLAY, tool: TOOL_HARVEST, seed: 'carrot', hover: ripe >= 0 ? ripe : 0, mouse: null };
  }
  if (name === 'end') {
    // The whole season: all 20 days played out to the Harvest Festival.
    playDays(garden, 20);
    return { screen: SCREEN_OVER, tool: TOOL_PLANT, seed: 'sunpetal', hover: -1, mouse: null };
  }
  // Cover: day 8 of Summer, beds at every stage, a pest or two, can in hand.
  playDays(garden, 7);
  let waterTarget = -1;
  for (const plot of garden.plots) {
    if (plot.crop && plot.crop.moisture < 2 && plot.crop.growth < 1) {
      waterTarget = plot.index;
      break;
    }
  }
  return { screen: SCREEN_PLAY, tool: TOOL_WATER, seed: 'moonberry', hover: waterTarget >= 0 ? waterTarget : 0, mouse: null };
}

export { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, STEP };
