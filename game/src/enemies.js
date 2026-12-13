// The storm spirits. Each enemy walks a fixed intent cycle, so the bubble over
// its head always tells the truth: read it, then decide how much Block you need.
// Intent kinds: attack (dmg, maybe hits), defend (block), buff (strength),
// debuff (weakens the climber), charge (a heavy attack next turn).

export const ENEMIES = {
  wisp: {
    name: 'Gale Wisp', hp: 30, sprite: 'wisp',
    intents: [
      { kind: 'attack', dmg: 6, label: 'Gust Slash' },
      { kind: 'attack', dmg: 4, hits: 2, label: 'Twin Gusts' },
      { kind: 'buff', str: 2, label: 'Gather Wind' },
    ],
  },
  raven: {
    name: 'Storm Raven', hp: 26, sprite: 'raven',
    intents: [
      { kind: 'attack', dmg: 5, label: 'Peck' },
      { kind: 'debuff', weak: 1, label: 'Screech' },
      { kind: 'attack', dmg: 9, label: 'Dive' },
    ],
  },
  golem: {
    name: 'Frost Golem', hp: 48, sprite: 'golem',
    intents: [
      { kind: 'attack', dmg: 10, label: 'Slam' },
      { kind: 'defend', block: 9, dmg: 4, label: 'Ice Armour' },
      { kind: 'charge', label: 'Raising Fists' },
      { kind: 'attack', dmg: 16, label: 'Avalanche Fist' },
    ],
  },
  maw: {
    name: 'The Tempest Maw', hp: 118, sprite: 'maw', boss: true,
    intents: [
      { kind: 'attack', dmg: 12, label: 'Storm Bite' },
      { kind: 'attack', dmg: 6, hits: 3, label: 'Lightning Flurry' },
      { kind: 'defend', block: 12, str: 2, label: 'Eye of the Storm' },
      { kind: 'charge', label: 'Inhaling the Sky' },
      { kind: 'attack', dmg: 22, label: 'Tempest Devour' },
    ],
  },
};

/** Encounters by map row: pairs appear as the climb steepens. */
export function encounterFor(row, elite, rng) {
  if (elite) return row >= 5 ? ['golem', 'wisp'] : ['golem'];
  if (row <= 0) return ['wisp'];
  if (row <= 2) return [rng.pick(['wisp', 'raven'])];
  if (row <= 4) return rng.chance(0.5) ? ['wisp', 'raven'] : [rng.pick(['golem', 'raven'])];
  return rng.chance(0.6) ? ['golem', 'raven'] : ['wisp', 'wisp'];
}

/** A live enemy from a definition, scaled a little by depth. */
export function makeEnemy(kind, row) {
  const def = ENEMIES[kind];
  const bonus = def.boss ? 0 : Math.floor(row * 1.5);
  return {
    kind,
    name: def.name,
    sprite: def.sprite,
    boss: Boolean(def.boss),
    hp: def.hp + bonus,
    maxHp: def.hp + bonus,
    block: 0,
    str: 0,
    vuln: 0,
    weak: 0,
    intentIdx: 0,
    flash: 0,
    lunge: 0,
  };
}

/** The intent an enemy will act on this turn. */
export function currentIntent(enemy) {
  return ENEMIES[enemy.kind].intents[enemy.intentIdx % ENEMIES[enemy.kind].intents.length];
}

/** Total damage an attack intent threatens (after strength and weak). */
export function intentDamage(enemy) {
  const intent = currentIntent(enemy);
  if (!intent.dmg) return 0;
  const per = Math.max(0, intent.dmg + enemy.str);
  const scaled = enemy.weak > 0 ? Math.floor(per * 0.75) : per;
  return scaled * (intent.hits || 1);
}
