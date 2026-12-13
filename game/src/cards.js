// The card pool: nineteen cards the mountain offers, plus the three the climber
// starts with. A card definition is plain data; run.js reads the effect fields
// (dmg, hits, block, draw, energy, heal, vuln, weak, str, ward, all, exhaust)
// and applies them. `up` holds the upgraded numbers a campfire can forge in.

export const TYPE = { ATTACK: 'attack', SKILL: 'skill', POWER: 'power' };

/** Rarity dressing: frame colour, gem pips and the word printed on the card. */
export const RARITY = {
  starter: { label: 'Starter', colour: '#8fa3c8', pips: 0 },
  common: { label: 'Common', colour: '#aebfe0', pips: 1 },
  uncommon: { label: 'Uncommon', colour: '#2ee6c8', pips: 2 },
  rare: { label: 'Rare', colour: '#f2c94c', pips: 3 },
};

export const CARDS = {
  // --- The starting deck -------------------------------------------------
  strike: {
    name: 'Ice Axe', type: TYPE.ATTACK, cost: 1, rarity: 'starter', icon: 'axe',
    text: 'Deal 6 damage.', dmg: 6, up: { dmg: 9, text: 'Deal 9 damage.' },
  },
  defend: {
    name: 'Brace', type: TYPE.SKILL, cost: 1, rarity: 'starter', icon: 'shield',
    text: 'Gain 5 Block.', block: 5, up: { block: 8, text: 'Gain 8 Block.' },
  },
  gust: {
    name: 'Gust Step', type: TYPE.ATTACK, cost: 0, rarity: 'starter', icon: 'wind',
    text: 'Deal 3 damage. Draw 1 card.', dmg: 3, draw: 1,
    up: { dmg: 5, text: 'Deal 5 damage. Draw 1 card.' },
  },

  // --- Common rewards ----------------------------------------------------
  ridge: {
    name: 'Ridge Slash', type: TYPE.ATTACK, cost: 1, rarity: 'common', icon: 'axe',
    text: 'Deal 9 damage.', dmg: 9, up: { dmg: 13, text: 'Deal 13 damage.' },
  },
  twin: {
    name: 'Twin Peaks', type: TYPE.ATTACK, cost: 1, rarity: 'common', icon: 'peaks',
    text: 'Deal 4 damage twice.', dmg: 4, hits: 2,
    up: { dmg: 6, text: 'Deal 6 damage twice.' },
  },
  frostbite: {
    name: 'Frostbite', type: TYPE.ATTACK, cost: 1, rarity: 'common', icon: 'snow',
    text: 'Deal 5 damage. Apply 2 Vulnerable.', dmg: 5, vuln: 2,
    up: { dmg: 8, vuln: 3, text: 'Deal 8 damage. Apply 3 Vulnerable.' },
  },
  icewall: {
    name: 'Ice Wall', type: TYPE.SKILL, cost: 1, rarity: 'common', icon: 'wall',
    text: 'Gain 9 Block.', block: 9, up: { block: 13, text: 'Gain 13 Block.' },
  },
  breath: {
    name: 'Second Wind', type: TYPE.SKILL, cost: 1, rarity: 'common', icon: 'wind',
    text: 'Gain 6 Block. Draw 1 card.', block: 6, draw: 1,
    up: { block: 9, draw: 2, text: 'Gain 9 Block. Draw 2 cards.' },
  },
  thinair: {
    name: 'Thin Air', type: TYPE.SKILL, cost: 0, rarity: 'common', icon: 'wind',
    text: 'Draw 2 cards.', draw: 2, up: { draw: 3, text: 'Draw 3 cards.' },
  },
  rockfall: {
    name: 'Rockfall', type: TYPE.ATTACK, cost: 1, rarity: 'common', icon: 'peaks',
    text: 'Deal 3 damage 3 times.', dmg: 3, hits: 3,
    up: { dmg: 4, text: 'Deal 4 damage 3 times.' },
  },

  // --- Uncommon rewards --------------------------------------------------
  avalanche: {
    name: 'Avalanche', type: TYPE.ATTACK, cost: 2, rarity: 'uncommon', icon: 'peaks',
    text: 'Deal 14 damage. Apply 1 Weak.', dmg: 14, weak: 1,
    up: { dmg: 19, weak: 2, text: 'Deal 19 damage. Apply 2 Weak.' },
  },
  hailstorm: {
    name: 'Hailstorm', type: TYPE.ATTACK, cost: 2, rarity: 'uncommon', icon: 'snow',
    text: 'Deal 6 damage to ALL enemies.', dmg: 6, all: true,
    up: { dmg: 9, text: 'Deal 9 damage to ALL enemies.' },
  },
  summitguard: {
    name: 'Summit Guard', type: TYPE.SKILL, cost: 2, rarity: 'uncommon', icon: 'shield',
    text: 'Gain 14 Block.', block: 14, up: { block: 19, text: 'Gain 19 Block.' },
  },
  surge: {
    name: 'Adrenal Surge', type: TYPE.SKILL, cost: 0, rarity: 'uncommon', icon: 'bolt',
    text: 'Gain 1 Energy. Exhaust.', energy: 1, exhaust: true,
    up: { energy: 2, text: 'Gain 2 Energy. Exhaust.' },
  },
  exposure: {
    name: 'Exposure', type: TYPE.ATTACK, cost: 1, rarity: 'uncommon', icon: 'snow',
    text: 'Deal 4 damage. Enemy loses 2 Strength.', dmg: 4, strDown: 2,
    up: { dmg: 7, strDown: 3, text: 'Deal 7 damage. Enemy loses 3 Strength.' },
  },
  crampons: {
    name: 'Crampons', type: TYPE.POWER, cost: 1, rarity: 'uncommon', icon: 'bolt',
    text: 'Gain 1 Strength.', str: 1, up: { str: 2, text: 'Gain 2 Strength.' },
  },
  aurora: {
    name: 'Aurora Veil', type: TYPE.POWER, cost: 1, rarity: 'uncommon', icon: 'aurora',
    text: 'Gain 1 Strength. At the start of your turn, gain 2 Block.', str: 1, ward: 2,
    up: { str: 2, ward: 3, text: 'Gain 2 Strength. At the start of your turn, gain 3 Block.' },
  },

  // --- Rare rewards --------------------------------------------------------
  stormward: {
    name: 'Storm Ward', type: TYPE.POWER, cost: 2, rarity: 'rare', icon: 'shield',
    text: 'At the start of your turn, gain 4 Block.', ward: 4,
    up: { ward: 6, text: 'At the start of your turn, gain 6 Block.' },
  },
  finalpush: {
    name: 'Final Push', type: TYPE.ATTACK, cost: 3, rarity: 'rare', icon: 'axe',
    text: 'Deal 24 damage. Exhaust.', dmg: 24, exhaust: true,
    up: { dmg: 32, text: 'Deal 32 damage. Exhaust.' },
  },
  basecamp: {
    name: 'Base Camp', type: TYPE.SKILL, cost: 2, rarity: 'rare', icon: 'tent',
    text: 'Heal 7 HP. Gain 5 Block. Exhaust.', heal: 7, block: 5, exhaust: true,
    up: { heal: 11, block: 8, text: 'Heal 11 HP. Gain 8 Block. Exhaust.' },
  },
  whiteout: {
    name: 'Whiteout', type: TYPE.ATTACK, cost: 2, rarity: 'rare', icon: 'snow',
    text: 'Deal 8 damage to ALL. Apply 1 Vulnerable to ALL.', dmg: 8, all: true, vuln: 1,
    up: { dmg: 11, vuln: 2, text: 'Deal 11 damage to ALL. Apply 2 Vulnerable to ALL.' },
  },
  hottea: {
    name: 'Hot Tea', type: TYPE.SKILL, cost: 1, rarity: 'rare', icon: 'cup',
    text: 'Heal 5 HP. Draw 2 cards. Exhaust.', heal: 5, draw: 2, exhaust: true,
    up: { heal: 8, text: 'Heal 8 HP. Draw 2 cards. Exhaust.' },
  },
};

/** The ten cards every climb starts with. */
export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike', 'strike',
  'defend', 'defend', 'defend', 'defend',
  'gust',
];

/** Reward pools by rarity (starter cards are never offered). */
export const POOLS = {
  common: ['ridge', 'twin', 'frostbite', 'icewall', 'breath', 'thinair', 'rockfall'],
  uncommon: ['avalanche', 'hailstorm', 'summitguard', 'surge', 'exposure', 'crampons', 'aurora'],
  rare: ['stormward', 'finalpush', 'basecamp', 'whiteout', 'hottea'],
};

/** The definition a card instance plays by (upgraded numbers folded in). */
export function cardDef(instance) {
  const base = CARDS[instance.id];
  if (!instance.up) return base;
  return { ...base, ...base.up, up: base.up };
}

/** A fresh card instance with a unique id for animation and upgrades. */
let nextUid = 1;
export function makeCard(id) {
  nextUid += 1;
  return { id, uid: nextUid, up: false };
}

/** Does this card need a chosen enemy when several are alive? */
export function needsTarget(instance) {
  const def = cardDef(instance);
  return def.type === TYPE.ATTACK && !def.all;
}
