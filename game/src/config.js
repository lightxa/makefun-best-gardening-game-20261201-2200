// Sunpetal Acres: every fixed number the garden runs on. One place, so tuning the game
// never means hunting through the world or the renderer.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;

// Layout: header on top, seed and tool panel on the left, the beds fill the rest,
// the day controls and messages sit in the footer.
export const HEADER_HEIGHT = 64;
export const PANEL_WIDTH = 208;
export const GARDEN_X = 224;
export const GARDEN_Y = 80;
export const GARDEN_WIDTH = 1040;
export const GARDEN_HEIGHT = 608;
export const FOOTER_Y = 704;

export const BEDS_ACROSS = 3;
export const BEDS_DOWN = 2;
export const PLOTS_ACROSS = 2;
export const PLOTS_DOWN = 2;
export const PLOT_COUNT = BEDS_ACROSS * BEDS_DOWN * PLOTS_ACROSS * PLOTS_DOWN;

export const DAYS_PER_SEASON = 5;
export const SEASON_COUNT = 4;
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASON_COUNT;
export const DAY_LENGTH_SECONDS = 75;

export const START_COINS = 20;
export const START_HEARTS = 3;
export const CAN_MAX = 12;
export const CAN_REFILL_PER_DAY = 12;
export const BIG_CAN_MAX = 20;
export const BIG_CAN_COST = 15;
export const COMPOST_COST = 20;
export const COMPOST_GROWTH_MULTIPLIER = 1.5;

export const TOOL_PLANT = 'plant';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';
export const TOOL_HOE = 'hoe';

export const STEP = 1 / 60;
export const BEST_KEY = 'sunpetal-acres-best';
