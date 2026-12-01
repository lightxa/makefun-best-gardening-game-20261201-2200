// The four crops of Sunpetal Acres. Each pays off on its own schedule, so the choice is
// always what to plant now against what the season rewards: fast Moonberries pay soon
// and draw pests, slow Goldpumpkins pay big if the season lasts long enough.
export const CROP_SUNPETAL = 'sunpetal';
export const CROP_MOONBERRY = 'moonberry';
export const CROP_CARROT = 'carrot';
export const CROP_PUMPKIN = 'pumpkin';

export const CROPS = {
  [CROP_SUNPETAL]: {
    kind: CROP_SUNPETAL,
    name: 'Sunpetal',
    seedCost: 2,
    sellValue: 6,
    daysToRipe: 3,
    flower: '#ffd23f',
    leaf: '#3f9e4d',
    fruit: '#ffcf3f',
    blurb: 'Quick yellow blooms',
  },
  [CROP_MOONBERRY]: {
    kind: CROP_MOONBERRY,
    name: 'Moonberry',
    seedCost: 3,
    sellValue: 7,
    daysToRipe: 2,
    flower: '#b388ff',
    leaf: '#5b7bc0',
    fruit: '#7b2fbe',
    blurb: 'Fast, but pests love it',
  },
  [CROP_CARROT]: {
    kind: CROP_CARROT,
    name: 'Ember Carrot',
    seedCost: 4,
    sellValue: 12,
    daysToRipe: 4,
    flower: '#ff8c42',
    leaf: '#2e8b57',
    fruit: '#f4842c',
    blurb: 'Steady autumn root',
  },
  [CROP_PUMPKIN]: {
    kind: CROP_PUMPKIN,
    name: 'Goldpumpkin',
    seedCost: 5,
    sellValue: 16,
    daysToRipe: 5,
    flower: '#ffb703',
    leaf: '#4c956c',
    fruit: '#ff9f1c',
    blurb: 'Slow, worth the wait',
  },
};

export const CROP_ORDER = [CROP_SUNPETAL, CROP_MOONBERRY, CROP_CARROT, CROP_PUMPKIN];

/** The four seasons, each five days, each doubling the value of one crop. */
export const SEASONS = [
  { name: 'Spring', color: '#7ec850', dark: '#3f7a2e', bonus: CROP_SUNPETAL },
  { name: 'Summer', color: '#f2b705', dark: '#8a6d00', bonus: CROP_MOONBERRY },
  { name: 'Autumn', color: '#e07b39', dark: '#7a3f16', bonus: CROP_CARROT },
  { name: 'Winter', color: '#7fb3d5', dark: '#33566e', bonus: CROP_PUMPKIN },
];

/** Growth stage 0 to 3 from a growth fraction: seed, sprout, growing, ripe. */
export function growthStage(growth) {
  if (growth >= 1) return 3;
  if (growth >= 0.66) return 2;
  if (growth >= 0.3) return 1;
  return 0;
}

/** Coins a ripe crop sells for on this season's market (doubled for the season's crop). */
export function sellValueOf(kind, seasonIndex) {
  const crop = CROPS[kind];
  return SEASONS[seasonIndex].bonus === kind ? crop.sellValue * 2 : crop.sellValue;
}

/** Whole days a crop still needs at its current growth, for the tooltip. */
export function daysLeft(kind, growth) {
  const crop = CROPS[kind];
  return Math.max(0, Math.ceil((1 - growth) * crop.daysToRipe));
}
