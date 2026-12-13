// Stormpeak tuning: every number and colour the game needs, in one place.
// The playfield is a fixed 1280x720 logical stage; the renderer scales it to
// the window, so no rule depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The climber: hit points, hand size, energy per turn. */
export const PLAYER = {
  maxHp: 72,
  energy: 3,
  handSize: 5,
  maxHand: 8,
};

/** The mountain: map rows from base camp (row 0) to the summit boss (last row). */
export const MAP = {
  rows: 8,
  minCols: 2,
  maxCols: 3,
  eliteFromRow: 3,
  restRows: [2, 5],
  eventChance: 0.22,
};

/** Card rarity weights when a reward offers three choices. */
export const REWARD = {
  choices: 3,
  rareChance: 0.18,
  uncommonChance: 0.42,
  skipHeal: 6,
  eliteHeal: 8,
};

/** Resting at a camp: heal this share of max HP, or upgrade one card instead. */
export const REST = { healShare: 0.3 };

/** The frozen shrine event: pay hit points for a rare card, or take supplies. */
export const SHRINE = { hpCost: 8, heal: 12 };

/** Score: what the victory and defeat screens add up. */
export const SCORE = {
  kill: 100,
  floor: 150,
  elite: 150,
  boss: 1000,
  hpLeft: 10,
  perTurn: -2,
};

export const PALETTE = {
  skyTop: '#0d1230',
  skyMid: '#27335f',
  skyLow: '#7a5a7e',
  horizon: '#e8a06a',
  sun: '#ffd9a0',
  ridgeFar: '#3a4470',
  ridgeMid: '#2a3054',
  ridgeNear: '#1a1f3a',
  snow: '#eef2fb',
  snowShade: '#c3cdea',
  ground: '#232a4a',
  ink: '#10142a',
  panel: 'rgba(16,20,42,0.88)',
  panelEdge: '#4a5a96',
  text: '#f2f4ff',
  muted: '#a7b1d8',
  gold: '#f2c94c',
  goldDeep: '#c99327',
  hp: '#e5534b',
  hpBack: '#4a2430',
  block: '#7fd4ff',
  energy: '#ffd166',
  attack: '#e5534b',
  skill: '#4f9dd8',
  power: '#b07fe8',
  good: '#6fe3a5',
  bad: '#ff7a6b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const TITLE_FONT = 'Georgia, "Times New Roman", serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'stormpeak.best';
