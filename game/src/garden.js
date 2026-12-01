// The garden itself: 6 beds of 4 plots, the season calendar, the seed pouch, the water
// can and the hearts. Every rule lives here; the renderer only paints this state and
// the input only calls these verbs.
import {
  BEDS_ACROSS,
  BEDS_DOWN,
  BIG_CAN_COST,
  BIG_CAN_MAX,
  CAN_MAX,
  CAN_REFILL_PER_DAY,
  COMPOST_COST,
  COMPOST_GROWTH_MULTIPLIER,
  DAY_LENGTH_SECONDS,
  DAYS_PER_SEASON,
  PLOTS_ACROSS,
  PLOTS_DOWN,
  PLOT_COUNT,
  START_COINS,
  START_HEARTS,
  TOTAL_DAYS,
} from './config.js';
import { CROPS, CROP_MOONBERRY, CROP_ORDER, SEASONS, sellValueOf } from './crops.js';

export const EVENT_NONE = '';
export const EVENT_PLANTED = 'planted';
export const EVENT_WATERED = 'watered';
export const EVENT_HARVESTED = 'harvested';
export const EVENT_CLEARED = 'cleared';
export const EVENT_DENIED = 'denied';
export const EVENT_BOUGHT = 'bought';
export const EVENT_DAY = 'day';
export const EVENT_OVER = 'over';

export function seasonIndexOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function seasonDayOf(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** A fresh garden: 24 empty plots, a starter pouch of seeds and a full can. */
export function createGarden(random) {
  const plots = [];
  for (let index = 0; index < PLOT_COUNT; index += 1) {
    const bed = Math.floor(index / (PLOTS_ACROSS * PLOTS_DOWN));
    const within = index % (PLOTS_ACROSS * PLOTS_DOWN);
    plots.push({
      index,
      bed,
      bedX: within % PLOTS_ACROSS,
      bedY: Math.floor(within / PLOTS_ACROSS),
      crop: null,
    });
  }
  return {
    random,
    day: 1,
    coins: START_COINS,
    earned: 0,
    harvested: 0,
    planted: 0,
    lost: 0,
    water: CAN_MAX,
    canMax: CAN_MAX,
    hearts: START_HEARTS,
    seeds: { sunpetal: 4, moonberry: 3, carrot: 2, pumpkin: 1 },
    basket: { sunpetal: 0, moonberry: 0, carrot: 0, pumpkin: 0 },
    upgrades: { bigCan: false, compost: false },
    plots,
    message: 'Welcome to Sunpetal Acres. Plant a seed, water it, harvest when ripe.',
    lastEvent: EVENT_NONE,
    over: false,
    overReason: '',
    dayTimeLeft: DAY_LENGTH_SECONDS,
  };
}

function setMessage(garden, text, event) {
  garden.message = text;
  garden.lastEvent = event;
}

/** Plant the selected seed on an empty plot. Returns the event the action caused. */
export function plantSeed(garden, plotIndex, kind) {
  const plot = garden.plots[plotIndex];
  const crop = CROPS[kind];
  if (garden.over) return EVENT_DENIED;
  if (!plot || plot.crop) {
    setMessage(garden, plot && plot.crop ? 'That plot is already planted.' : 'No plot there.', EVENT_DENIED);
    return EVENT_DENIED;
  }
  if ((garden.seeds[kind] ?? 0) <= 0) {
    setMessage(garden, `No ${crop.name} seeds left. Buy more from the pouch.`, EVENT_DENIED);
    return EVENT_DENIED;
  }
  garden.seeds[kind] -= 1;
  garden.planted += 1;
  plot.crop = { kind, growth: 0, moisture: 0, dryDays: 0, weed: false, pest: false };
  setMessage(garden, `${crop.name} planted. Water it so it grows.`, EVENT_PLANTED);
  return EVENT_PLANTED;
}

/** Pour one unit of water on a planted plot. Moisture carries into the next days. */
export function waterPlot(garden, plotIndex) {
  const plot = garden.plots[plotIndex];
  if (garden.over) return EVENT_DENIED;
  if (!plot || !plot.crop) {
    setMessage(garden, 'Nothing to water there. Plant a seed first.', EVENT_DENIED);
    return EVENT_DENIED;
  }
  if (garden.water <= 0) {
    setMessage(garden, 'The can is empty. It refills a little every morning.', EVENT_DENIED);
    return EVENT_DENIED;
  }
  if (plot.crop.moisture >= 2) {
    setMessage(garden, 'That soil is already soaked.', EVENT_DENIED);
    return EVENT_DENIED;
  }
  garden.water -= 1;
  plot.crop.moisture = 2;
  plot.crop.dryDays = 0;
  setMessage(garden, `Watered the ${CROPS[plot.crop.kind].name}. It will grow overnight.`, EVENT_WATERED);
  return EVENT_WATERED;
}

/** Pick a ripe crop and sell it. The season's crop pays double. */
export function harvestPlot(garden, plotIndex) {
  const plot = garden.plots[plotIndex];
  if (garden.over) return EVENT_DENIED;
  if (!plot || !plot.crop) {
    setMessage(garden, 'Nothing to harvest there.', EVENT_DENIED);
    return EVENT_DENIED;
  }
  if (plot.crop.growth < 1) {
    setMessage(garden, `Not ripe yet. ${CROPS[plot.crop.kind].name} still needs time.`, EVENT_DENIED);
    return EVENT_DENIED;
  }
  const value = sellValueOf(plot.crop.kind, seasonIndexOf(garden.day));
  const bonus = SEASONS[seasonIndexOf(garden.day)].bonus === plot.crop.kind;
  garden.coins += value;
  garden.earned += value;
  garden.harvested += 1;
  garden.basket[plot.crop.kind] += 1;
  setMessage(
    garden,
    bonus
      ? `Harvested ${CROPS[plot.crop.kind].name} for ${value} coins. Season bonus!`
      : `Harvested ${CROPS[plot.crop.kind].name} for ${value} coins.`,
    EVENT_HARVESTED,
  );
  plot.crop = null;
  return EVENT_HARVESTED;
}

/** Hoe a plot: pull its weed, or scare a pest away before it eats the crop. */
export function hoePlot(garden, plotIndex) {
  const plot = garden.plots[plotIndex];
  if (garden.over) return EVENT_DENIED;
  if (!plot || !plot.crop) {
    setMessage(garden, 'Nothing to clear there.', EVENT_DENIED);
    return EVENT_DENIED;
  }
  if (plot.crop.pest) {
    plot.crop.pest = false;
    setMessage(garden, 'Nibbler scared off. The crop is safe.', EVENT_CLEARED);
    return EVENT_CLEARED;
  }
  if (plot.crop.weed) {
    plot.crop.weed = false;
    setMessage(garden, 'Weed pulled. The crop can breathe again.', EVENT_CLEARED);
    return EVENT_CLEARED;
  }
  setMessage(garden, 'Nothing to clear on this plot.', EVENT_DENIED);
  return EVENT_DENIED;
}

/** Buy one seed of a kind with coins. */
export function buySeed(garden, kind) {
  const crop = CROPS[kind];
  if (garden.over) return EVENT_DENIED;
  if (garden.coins < crop.seedCost) {
    setMessage(garden, `Not enough coins for a ${crop.name} seed. Harvest something first.`, EVENT_DENIED);
    return EVENT_DENIED;
  }
  garden.coins -= crop.seedCost;
  garden.seeds[kind] += 1;
  setMessage(garden, `Bought a ${crop.name} seed for ${crop.seedCost} coins.`, EVENT_BOUGHT);
  return EVENT_BOUGHT;
}

/** Buy a one-time upgrade with coins. */
export function buyUpgrade(garden, name) {
  if (garden.over) return EVENT_DENIED;
  if (name === 'bigCan') {
    if (garden.upgrades.bigCan) return EVENT_DENIED;
    if (garden.coins < BIG_CAN_COST) {
      setMessage(garden, 'Not enough coins for the Big Can.', EVENT_DENIED);
      return EVENT_DENIED;
    }
    garden.coins -= BIG_CAN_COST;
    garden.upgrades.bigCan = true;
    garden.canMax = BIG_CAN_MAX;
    setMessage(garden, 'Big Can bought. The can now holds 20 water.', EVENT_BOUGHT);
    return EVENT_BOUGHT;
  }
  if (name === 'compost') {
    if (garden.upgrades.compost) return EVENT_DENIED;
    if (garden.coins < COMPOST_COST) {
      setMessage(garden, 'Not enough coins for Rich Compost.', EVENT_DENIED);
      return EVENT_DENIED;
    }
    garden.coins -= COMPOST_COST;
    garden.upgrades.compost = true;
    setMessage(garden, 'Rich Compost bought. Crops grow half again as fast.', EVENT_BOUGHT);
    return EVENT_BOUGHT;
  }
  return EVENT_DENIED;
}

function plantedPlots(garden) {
  return garden.plots.filter((plot) => plot.crop);
}

function spawnPests(garden) {
  const season = seasonIndexOf(garden.day);
  const count = 1 + (season === 1 ? 1 : 0) + Math.floor((garden.day - 1) / 7);
  const candidates = garden.random.shuffled(plantedPlots(garden).filter((plot) => !plot.crop.pest));
  // Nibblers prefer Moonberries, the fast crop that pays soon.
  candidates.sort((a, b) => (b.crop.kind === CROP_MOONBERRY ? 1 : 0) - (a.crop.kind === CROP_MOONBERRY ? 1 : 0));
  for (let index = 0; index < Math.min(count, candidates.length); index += 1) {
    candidates[index].crop.pest = true;
  }
  return Math.min(count, candidates.length);
}

function spawnWeeds(garden) {
  const count = 1 + Math.floor(garden.day / 6);
  const candidates = garden.random.shuffled(plantedPlots(garden).filter((plot) => !plot.crop.weed));
  for (let index = 0; index < Math.min(count, candidates.length); index += 1) {
    candidates[index].crop.weed = true;
  }
  return Math.min(count, candidates.length);
}

/**
 * End the day: watered crops grow, dry ones crawl, pests eat, thirsty crops wilt, then
 * the calendar turns, the can refills and new pests and weeds arrive. Returns EVENT_DAY,
 * or EVENT_OVER when the festival ends or the garden fades.
 */
export function endDay(garden) {
  if (garden.over) return EVENT_OVER;
  const season = seasonIndexOf(garden.day);
  let wilted = 0;
  let eaten = 0;
  for (const plot of garden.plots) {
    const crop = plot.crop;
    if (!crop) continue;
    if (crop.pest) {
      plot.crop = null;
      garden.lost += 1;
      eaten += 1;
      continue;
    }
    const watered = crop.moisture > 0;
    const rate = (1 / CROPS[crop.kind].daysToRipe)
      * (watered ? 1 : 0.35)
      * (crop.weed ? 0.5 : 1)
      * (garden.upgrades.compost ? COMPOST_GROWTH_MULTIPLIER : 1);
    crop.growth = Math.min(1, crop.growth + rate);
    crop.moisture = Math.max(0, crop.moisture - 1);
    crop.dryDays = crop.moisture > 0 ? 0 : crop.dryDays + 1;
    if (crop.dryDays >= 3) {
      plot.crop = null;
      garden.lost += 1;
      wilted += 1;
    }
  }
  garden.day += 1;
  garden.dayTimeLeft = DAY_LENGTH_SECONDS;
  if (garden.day > TOTAL_DAYS) {
    garden.over = true;
    garden.overReason = 'festival';
    setMessage(garden, `Harvest Festival! Final score ${garden.earned} coins.`, EVENT_OVER);
    return EVENT_OVER;
  }
  // A bad day costs at most one heart, however many crops were lost in it: the
  // garden fades over a season of neglect, not in a single afternoon.
  if (wilted > 0 || eaten > 0) garden.hearts -= 1;
  if (garden.hearts <= 0) {
    garden.hearts = 0;
    garden.over = true;
    garden.overReason = 'faded';
    setMessage(garden, 'The garden faded. Too many crops were lost.', EVENT_OVER);
    return EVENT_OVER;
  }
  garden.water = Math.min(garden.canMax, garden.water + CAN_REFILL_PER_DAY);
  const pests = spawnPests(garden);
  const weeds = spawnWeeds(garden);
  const seasonName = SEASONS[seasonIndexOf(garden.day)].name;
  let note = `Day ${garden.day} of ${TOTAL_DAYS}. ${seasonName}. The can refilled.`;
  if (eaten > 0) note += ` Nibblers ate ${eaten} crop${eaten > 1 ? 's' : ''}.`;
  if (wilted > 0) note += ` ${wilted} crop${wilted > 1 ? 's' : ''} wilted from thirst.`;
  if (pests > 0) note += ` ${pests} nibbler${pests > 1 ? 's' : ''} in the beds.`;
  if (weeds > 0) note += ` ${weeds} weed${weeds > 1 ? 's' : ''} sprouted.`;
  setMessage(garden, note, EVENT_DAY);
  return EVENT_DAY;
}

/** The day's sun dial: when it runs out the day ends on its own. */
export function tickDayTimer(garden, dt) {
  if (garden.over) return EVENT_NONE;
  garden.dayTimeLeft -= dt;
  if (garden.dayTimeLeft <= 0) return endDay(garden);
  return EVENT_NONE;
}

/** The seed a new player should reach for first in this season. */
export function suggestedSeed(garden) {
  const bonus = SEASONS[seasonIndexOf(garden.day)].bonus;
  if ((garden.seeds[bonus] ?? 0) > 0) return bonus;
  for (const kind of CROP_ORDER) {
    if ((garden.seeds[kind] ?? 0) > 0) return kind;
  }
  return bonus;
}
