// The climb itself: map, battles, rewards — pure rules, no drawing. render.js
// reads this state, input.js calls these functions, and shots.js plays them
// with an autopilot, so a screenshot is a real moment of a real run.

import { MAP, PLAYER, REWARD, REST, SCORE, SHRINE } from './config.js';
import { makeRng } from './random.js';
import { CARDS, POOLS, STARTER_DECK, cardDef, makeCard } from './cards.js';
import { currentIntent, encounterFor, intentDamage, makeEnemy } from './enemies.js';

export const SCREEN = {
  TITLE: 'title', MAP: 'map', BATTLE: 'battle', REWARD: 'reward',
  REST: 'rest', SHRINE: 'shrine', VICTORY: 'victory', DEFEAT: 'defeat',
};

export const NODE = { BATTLE: 'battle', ELITE: 'elite', REST: 'rest', SHRINE: 'shrine', BOSS: 'boss' };

/** A fresh run: full HP, the starter deck, and a newly drawn mountain. */
export function newRun(seed) {
  const rng = makeRng(seed);
  const run = {
    seed,
    rng,
    screen: SCREEN.TITLE,
    hp: PLAYER.maxHp,
    maxHp: PLAYER.maxHp,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    map: buildMap(rng),
    at: null,
    battle: null,
    reward: null,
    stats: { kills: 0, floors: 0, elites: 0, turns: 0, cardsTaken: 0 },
    log: [],
    message: '',
    messageUntil: 0,
    time: 0,
  };
  return run;
}

/** Rows of nodes from base camp to the boss, each wired to the row above. */
function buildMap(rng) {
  const rows = [];
  let id = 0;
  for (let r = 0; r < MAP.rows; r += 1) {
    const last = r === MAP.rows - 1;
    const cols = last ? 1 : rng.int(MAP.minCols, MAP.maxCols);
    const row = [];
    for (let c = 0; c < cols; c += 1) {
      id += 1;
      row.push({ id, row: r, col: c, type: nodeType(r, last, rng), edges: [], visited: false });
    }
    rows.push(row);
  }
  for (let r = 0; r < MAP.rows - 1; r += 1) {
    const below = rows[r];
    const above = rows[r + 1];
    for (const node of below) {
      const reach = above.filter((n) => Math.abs(n.col - node.col) <= 1);
      const chosen = reach.length ? reach : [above[Math.min(node.col, above.length - 1)]];
      for (const target of chosen) {
        if (chosen.length === 1 || rng.chance(0.75)) node.edges.push(target.id);
      }
      if (!node.edges.length) node.edges.push(chosen[0].id);
    }
    // No orphaned ledges: every node above must be reachable from somewhere.
    for (const target of above) {
      if (!below.some((n) => n.edges.includes(target.id))) {
        const nearest = below.reduce((a, b) => (Math.abs(b.col - target.col) < Math.abs(a.col - target.col) ? b : a));
        nearest.edges.push(target.id);
      }
    }
  }
  return rows;
}

function nodeType(row, last, rng) {
  if (last) return NODE.BOSS;
  if (row === 0) return NODE.BATTLE;
  if (MAP.restRows.includes(row)) return rng.chance(0.7) ? NODE.REST : NODE.BATTLE;
  if (row >= MAP.eliteFromRow && rng.chance(0.28)) return NODE.ELITE;
  if (rng.chance(MAP.eventChance)) return NODE.SHRINE;
  return NODE.BATTLE;
}

/** Every node flattened, for lookups. */
export function allNodes(run) {
  return run.map.flat();
}

export function nodeById(run, id) {
  return allNodes(run).find((n) => n.id === id) || null;
}

/** Nodes the climber may step to next: row 0 at the start, else the edges up. */
export function reachable(run) {
  if (!run.at) return run.map[0].slice();
  const here = nodeById(run, run.at);
  return here.edges.map((id) => nodeById(run, id)).filter(Boolean);
}

/** Step onto a node and open whatever waits there. */
export function enterNode(run, node) {
  node.visited = true;
  run.at = node.id;
  run.stats.floors = Math.max(run.stats.floors, node.row + 1);
  if (node.type === NODE.BOSS) startBattle(run, ['maw'], true);
  else if (node.type === NODE.ELITE) startBattle(run, encounterFor(node.row, true, run.rng), false, true);
  else if (node.type === NODE.REST) run.screen = SCREEN.REST;
  else if (node.type === NODE.SHRINE) run.screen = SCREEN.SHRINE;
  else startBattle(run, encounterFor(node.row, false, run.rng), false);
  return run.screen;
}

// --- Battle ---------------------------------------------------------------

function startBattle(run, kinds, boss, elite = false) {
  const node = nodeById(run, run.at);
  const row = node ? node.row : 0;
  run.battle = {
    enemies: kinds.map((kind) => makeEnemy(kind, row)),
    drawPile: run.rng.shuffled(run.deck),
    hand: [],
    discard: [],
    exhaust: [],
    energy: PLAYER.energy,
    block: 0,
    str: 0,
    weak: 0,
    ward: 0,
    turn: 1,
    target: 0,
    selected: -1,
    boss,
    elite,
    floaters: [],
    shake: 0,
    playerLunge: 0,
    over: false,
  };
  run.screen = SCREEN.BATTLE;
  drawCards(run, PLAYER.handSize);
  log(run, boss ? 'The Tempest Maw fills the sky!' : 'Storm spirits block the path!');
}

function log(run, text) {
  run.log.push(text);
  if (run.log.length > 5) run.log.shift();
}

export function say(run, text) {
  run.message = text;
  run.messageUntil = run.time + 3.2;
}

function drawCards(run, count) {
  const b = run.battle;
  for (let i = 0; i < count; i += 1) {
    if (b.hand.length >= PLAYER.maxHand) break;
    if (!b.drawPile.length) {
      if (!b.discard.length) break;
      b.drawPile = run.rng.shuffled(b.discard);
      b.discard = [];
    }
    b.hand.push(b.drawPile.pop());
  }
}

function floater(run, x, y, text, colour, size = 30) {
  run.battle.floaters.push({ x, y, text, colour, born: run.time, size });
}

/** Damage through block; returns the HP actually lost. */
function dealDamage(run, enemy, raw) {
  let dmg = raw;
  if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  const lost = dmg - blocked;
  enemy.hp -= lost;
  enemy.flash = 1;
  enemy.slash = 1;
  return lost;
}

function hurtPlayer(run, raw) {
  const b = run.battle;
  const blocked = Math.min(b.block, raw);
  b.block -= blocked;
  const lost = raw - blocked;
  run.hp -= lost;
  b.shake = 1;
  return lost;
}

/** Play the hand card at `index` on the current target. Returns an event word. */
export function playCard(run, index) {
  const b = run.battle;
  if (!b || b.over) return 'none';
  const card = b.hand[index];
  if (!card) return 'none';
  const def = cardDef(card);
  if (def.cost > b.energy) { say(run, 'Not enough energy.'); return 'poor'; }
  b.energy -= def.cost;
  b.hand.splice(index, 1);
  b.selected = -1;
  if (def.exhaust || def.type === 'power') b.exhaust.push(card);
  else b.discard.push(card);

  const targets = def.all ? b.enemies.filter((e) => e.hp > 0) : [livingTarget(run)];
  if (def.dmg) b.playerLunge = 1;
  if (def.dmg) {
    for (const enemy of targets) {
      if (!enemy) continue;
      const hits = def.hits || 1;
      for (let h = 0; h < hits; h += 1) {
        let dmg = def.dmg + b.str;
        if (b.weak > 0) dmg = Math.floor(dmg * 0.75);
        const lost = dealDamage(run, enemy, dmg);
        floater(run, enemyX(run, enemy), 348, `-${lost}`, lost >= 12 ? '#ff7a6b' : '#ffd166', lost >= 12 ? 44 : 36);
      }
      if (def.vuln) enemy.vuln += def.vuln;
      if (def.weak) enemy.weak += def.weak;
      if (def.strDown) enemy.str = Math.max(-3, enemy.str - def.strDown);
    }
  }
  if (def.block) { b.block += def.block; floater(run, 300, 360, `+${def.block} Block`, '#7fd4ff'); }
  if (def.draw) drawCards(run, def.draw);
  if (def.energy) b.energy += def.energy;
  if (def.heal) { run.hp = Math.min(run.maxHp, run.hp + def.heal); floater(run, 300, 330, `+${def.heal} HP`, '#6fe3a5'); }
  if (def.str) b.str += def.str;
  if (def.ward) b.ward += def.ward;
  log(run, `Played ${def.name}.`);
  settleBattle(run);
  return 'played';
}

/** The enemy attacks land on: the chosen one while it lives, else the first. */
export function livingTarget(run) {
  const b = run.battle;
  const chosen = b.enemies[b.target];
  if (chosen && chosen.hp > 0) return chosen;
  return b.enemies.find((e) => e.hp > 0) || null;
}

function enemyX(run, enemy) {
  const alive = run.battle.enemies;
  const idx = alive.indexOf(enemy);
  return 760 + idx * 230 + (alive.length === 1 ? 110 : 0);
}

/** End the player's turn: spirits act on their intents, then a new turn dawns. */
export function endTurn(run) {
  const b = run.battle;
  if (!b || b.over) return 'none';
  b.discard.push(...b.hand);
  b.hand = [];
  b.selected = -1;
  for (const enemy of b.enemies) {
    if (enemy.hp <= 0) continue;
    enemy.block = 0;
    const intent = currentIntent(enemy);
    enemy.lunge = 1;
    if (intent.dmg) {
      const per = Math.max(0, intent.dmg + enemy.str);
      const scaled = enemy.weak > 0 ? Math.floor(per * 0.75) : per;
      let total = 0;
      for (let h = 0; h < (intent.hits || 1); h += 1) total += hurtPlayer(run, scaled);
      floater(run, 300, 300, `-${total}`, '#ff7a6b');
      log(run, `${enemy.name} used ${intent.label} for ${total}.`);
    }
    if (intent.block) enemy.block += intent.block;
    if (intent.str) enemy.str += intent.str;
    if (intent.weak) { b.weak += intent.weak; log(run, `${enemy.name} screeches — you are Weak.`); }
    if (intent.kind === 'charge') log(run, `${enemy.name} is charging a heavy blow!`);
    enemy.intentIdx += 1;
    if (run.hp <= 0) break;
  }
  if (run.hp <= 0) { run.hp = 0; b.over = true; run.screen = SCREEN.DEFEAT; return 'defeat'; }
  // New turn: block falls away, statuses tick down, fresh energy and cards.
  b.block = b.ward;
  b.energy = PLAYER.energy;
  b.turn += 1;
  run.stats.turns += 1;
  if (b.weak > 0) b.weak -= 1;
  for (const enemy of b.enemies) {
    if (enemy.vuln > 0) enemy.vuln -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
  }
  drawCards(run, PLAYER.handSize);
  return 'turn';
}

/** After any card: count the fallen, and end the battle when the sky clears. */
function settleBattle(run) {
  const b = run.battle;
  for (const enemy of b.enemies) {
    if (enemy.hp <= 0 && !enemy.counted) {
      enemy.counted = true;
      run.stats.kills += 1;
      floater(run, enemyX(run, enemy), 260, 'Slain!', '#6fe3a5');
    }
  }
  if (b.enemies.every((e) => e.hp <= 0)) {
    b.over = true;
    if (b.elite) run.stats.elites += 1;
    if (b.boss) {
      run.screen = SCREEN.VICTORY;
    } else {
      run.reward = { choices: rollReward(run, b.elite), elite: b.elite };
      if (b.elite) run.hp = Math.min(run.maxHp, run.hp + REWARD.eliteHeal);
      run.screen = SCREEN.REWARD;
    }
  }
}

function rollReward(run, elite) {
  const out = [];
  const guard = new Set();
  while (out.length < REWARD.choices) {
    let pool = 'common';
    const roll = run.rng.next();
    if (elite || roll < REWARD.rareChance) pool = 'rare';
    else if (roll < REWARD.rareChance + REWARD.uncommonChance) pool = 'uncommon';
    if (elite && out.length === 0) pool = 'rare';
    const id = run.rng.pick(POOLS[pool]);
    if (guard.has(id)) continue;
    guard.add(id);
    out.push(makeCard(id));
  }
  return out;
}

/** Take a reward card (or skip for a breather) and return to the map. */
export function takeReward(run, index) {
  if (index >= 0 && run.reward && run.reward.choices[index]) {
    run.deck.push(run.reward.choices[index]);
    run.stats.cardsTaken += 1;
    say(run, `${CARDS[run.reward.choices[index].id].name} added to your deck.`);
  } else {
    run.hp = Math.min(run.maxHp, run.hp + REWARD.skipHeal);
    say(run, `You catch your breath. +${REWARD.skipHeal} HP.`);
  }
  run.reward = null;
  run.battle = null;
  run.screen = SCREEN.MAP;
}

/** Rest at camp: heal, or upgrade the deck card at `index`. */
export function restHeal(run) {
  const amount = Math.floor(run.maxHp * REST.healShare);
  run.hp = Math.min(run.maxHp, run.hp + amount);
  say(run, `Warm food and dry socks. +${amount} HP.`);
  run.screen = SCREEN.MAP;
}

export function restUpgrade(run, index) {
  const card = run.deck[index];
  if (!card || card.up) return false;
  card.up = true;
  say(run, `${CARDS[card.id].name} upgraded.`);
  run.screen = SCREEN.MAP;
  return true;
}

/** The frozen shrine: trade blood for a rare card, take supplies, or walk on. */
export function shrineOffer(run) {
  if (run.hp <= SHRINE.hpCost) { say(run, 'You have too little blood to give.'); return false; }
  run.hp -= SHRINE.hpCost;
  const card = makeCard(run.rng.pick(POOLS.rare));
  run.deck.push(card);
  run.stats.cardsTaken += 1;
  say(run, `The shrine accepts. ${CARDS[card.id].name} joins your deck.`);
  run.screen = SCREEN.MAP;
  return true;
}

export function shrineSupplies(run) {
  run.hp = Math.min(run.maxHp, run.hp + SHRINE.heal);
  say(run, `Dried berries and a spare rope. +${SHRINE.heal} HP.`);
  run.screen = SCREEN.MAP;
}

export function shrineLeave(run) {
  say(run, 'You leave the shrine to the snow.');
  run.screen = SCREEN.MAP;
}

/** The run's score so far. */
export function score(run) {
  const s = run.stats;
  let total = s.kills * SCORE.kill + s.floors * SCORE.floor + s.elites * SCORE.elite
    + s.turns * SCORE.perTurn;
  if (run.screen === SCREEN.VICTORY) total += SCORE.boss + run.hp * SCORE.hpLeft;
  return Math.max(0, total);
}

/** Incoming damage next enemy turn, for the HUD warning. */
export function incoming(run) {
  if (!run.battle) return 0;
  return run.battle.enemies.filter((e) => e.hp > 0).reduce((sum, e) => sum + intentDamage(e), 0);
}

// --- The autopilot (screenshot scenes + balance tests) ---------------------

/** One sensible card play, or -1 to end the turn. */
export function autopilotPlay(run) {
  const b = run.battle;
  if (!b || b.over) return -1;
  const threat = incoming(run);
  const playable = b.hand
    .map((card, index) => ({ card, def: cardDef(card), index }))
    .filter((p) => p.def.cost <= b.energy);
  if (!playable.length) return -1;
  const byDamage = (p) => (p.def.dmg || 0) * (p.def.hits || 1) * (p.def.all ? b.enemies.filter((e) => e.hp > 0).length : 1);
  // Powers and free draw first: they make every later turn stronger.
  const power = playable.find((p) => p.def.type === 'power');
  if (power) return power.index;
  const draw = playable.find((p) => p.def.draw && !p.def.dmg);
  if (draw) return draw.index;
  // Block when the sky is about to fall on us.
  if (threat > b.block + 2) {
    const guard = playable.filter((p) => p.def.block).sort((x, y) => y.def.block - x.def.block)[0];
    if (guard) return guard.index;
  }
  // Otherwise hit the weakest spirit as hard as possible.
  const target = b.enemies.filter((e) => e.hp > 0).sort((x, y) => x.hp - y.hp)[0];
  if (target) b.target = b.enemies.indexOf(target);
  const attack = playable.filter((p) => p.def.dmg).sort((x, y) => byDamage(y) - byDamage(x))[0];
  if (attack) return attack.index;
  const heal = playable.find((p) => p.def.heal && run.hp < run.maxHp - 6);
  if (heal) return heal.index;
  const anyBlock = playable.find((p) => p.def.block);
  if (anyBlock && threat > 0) return anyBlock.index;
  return -1;
}

/** Play a whole battle with the autopilot; returns 'won', 'lost' or 'stuck'. */
export function autopilotBattle(run, maxTurns = 60) {
  let guard = 0;
  while (run.screen === SCREEN.BATTLE && guard < maxTurns * 20) {
    guard += 1;
    const index = autopilotPlay(run);
    if (index < 0) {
      if (endTurn(run) === 'defeat') return 'lost';
    } else {
      playCard(run, index);
    }
  }
  if (run.screen === SCREEN.DEFEAT) return 'lost';
  return run.screen === SCREEN.BATTLE ? 'stuck' : 'won';
}

/** The autopilot's map choice: rest when hurt, elites when strong, else up. */
export function autopilotNode(run) {
  const options = reachable(run);
  if (!options.length) return null;
  const hurt = run.hp < run.maxHp * 0.45;
  const rest = options.find((n) => n.type === NODE.REST);
  if (hurt && rest) return rest;
  const elite = options.find((n) => n.type === NODE.ELITE);
  if (!hurt && elite && run.hp > run.maxHp * 0.6) return elite;
  const shrine = options.find((n) => n.type === NODE.SHRINE);
  if (shrine && run.hp > 30) return shrine;
  return options.find((n) => n.type === NODE.BATTLE) || options[0];
}

/** Autopilot reward pick: the strongest card on offer (damage, then block). */
export function autopilotReward(run) {
  if (!run.reward) return -1;
  let best = -1;
  let bestValue = 0;
  run.reward.choices.forEach((card, index) => {
    const def = cardDef(card);
    const value = (def.dmg || 0) * (def.hits || 1) + (def.block || 0) * 0.8
      + (def.str || 0) * 8 + (def.ward || 0) * 6 + (def.heal || 0) + (def.draw || 0) * 3;
    if (value > bestValue) { bestValue = value; best = index; }
  });
  return best;
}

/** Play an entire run with the autopilot; used by the victory scene and tests. */
export function autopilotRun(run) {
  run.screen = SCREEN.MAP;
  let guard = 0;
  while (guard < 400) {
    guard += 1;
    if (run.screen === SCREEN.MAP) {
      const node = autopilotNode(run);
      if (!node) break;
      enterNode(run, node);
    } else if (run.screen === SCREEN.BATTLE) {
      if (autopilotBattle(run) === 'lost') break;
    } else if (run.screen === SCREEN.REWARD) {
      takeReward(run, autopilotReward(run));
    } else if (run.screen === SCREEN.REST) {
      if (run.hp < run.maxHp * 0.55) restHeal(run);
      else {
        const idx = run.deck.findIndex((c) => !c.up && cardDef(c).dmg);
        if (idx >= 0) restUpgrade(run, idx);
        else restHeal(run);
      }
    } else if (run.screen === SCREEN.SHRINE) {
      if (run.hp > 34) shrineOffer(run);
      else shrineSupplies(run);
    } else break;
  }
  return run.screen;
}
