// Stormpeak entry point: the frame loop, screen flow, and click handling.
// All rules live in run.js; this file only routes input and sound.

import { BEST_KEY, FIELD } from './config.js';
import {
  SCREEN, endTurn, enterNode, newRun, nodeById, playCard, reachable, restHeal,
  restUpgrade, score, shrineLeave, shrineOffer, shrineSupplies, takeReward,
} from './run.js';
import { cardDef, needsTarget } from './cards.js';
import {
  DECK_RECT, END_TURN_RECT, REST_HEAL_RECT, REST_UP_RECT, SHRINE_RECTS, SKIP_RECT, enemyPos,
  handRects, nodePos, render, rewardRects, tickCosmetics, upgradeRects,
} from './render.js';
import { attachInput, inside } from './input.js';
import { sfx } from './audio.js';
import { setupShots, stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const ui = {
  hover: -1, hoverEnd: false, hoverReward: -1, hoverSkip: false,
  hoverShrine: -1, hoverUpgrade: -1, restMode: false, showDeck: false,
  best: Number(localStorage.getItem(BEST_KEY) || 0),
};

let run = shot ? stageShot(shot, seed) : newRun(seed);
let runSeed = seed;

function announce(text) { if (statusEl) statusEl.textContent = text; }

function saveBest() {
  const s = score(run);
  if (s > ui.best) {
    ui.best = s;
    try { localStorage.setItem(BEST_KEY, String(s)); } catch { /* private mode */ }
  }
}

function freshRun() {
  runSeed = (runSeed * 1103515245 + 12345) % 2147483648;
  run = newRun(runSeed);
  ui.restMode = false;
  run.screen = SCREEN.MAP;
  announce('A new climb begins. Choose your first ledge.');
}

function confirm() {
  if (run.screen === SCREEN.TITLE) {
    sfx.click();
    run.screen = SCREEN.MAP;
    announce('Choose your first ledge.');
  } else if (run.screen === SCREEN.VICTORY || run.screen === SCREEN.DEFEAT) {
    sfx.click();
    freshRun();
  }
}

/** Play hand card `index`, or select it first when a target must be chosen. */
function useCard(index) {
  const b = run.battle;
  if (!b || run.screen !== SCREEN.BATTLE) return;
  const card = b.hand[index];
  if (!card) return;
  const alive = b.enemies.filter((e) => e.hp > 0);
  if (needsTarget(card) && alive.length > 1 && b.selected !== index) {
    b.selected = index;
    sfx.click();
    announce(`${cardDef(card).name} selected. Click a spirit.`);
    return;
  }
  const before = run.hp;
  const result = playCard(run, index);
  if (result === 'poor') { sfx.hurt(); return; }
  if (result !== 'played') return;
  const def = cardDef(card);
  if (def.dmg) sfx.hit();
  else if (def.block) sfx.block();
  else if (def.heal) sfx.heal();
  else if (def.type === 'power') sfx.power();
  else sfx.card();
  afterAction(before);
}

function afterAction(hpBefore) {
  if (run.screen === SCREEN.REWARD) { sfx.reward(); announce('The spirits scatter. Choose a card.'); }
  else if (run.screen === SCREEN.VICTORY) { sfx.win(); saveBest(); announce('Summit reached!'); }
  else if (run.screen === SCREEN.DEFEAT) { sfx.lose(); saveBest(); announce('The mountain wins this time.'); }
  else if (run.hp < hpBefore) sfx.hurt();
}

function doEndTurn() {
  if (run.screen !== SCREEN.BATTLE) return;
  const before = run.hp;
  const result = endTurn(run);
  sfx.turn();
  if (result === 'defeat') afterAction(before);
  else if (run.hp < before) sfx.hurt();
  announce(`Turn ${run.battle ? run.battle.turn : ''}.`);
}

function clickBattle(x, y) {
  const b = run.battle;
  if (ui.showDeck) { ui.showDeck = false; sfx.click(); return; }
  if (inside(x, y, DECK_RECT)) { ui.showDeck = true; sfx.click(); return; }
  if (inside(x, y, END_TURN_RECT)) { doEndTurn(); return; }
  // enemy click: set target, or strike with the selected card
  for (const enemy of b.enemies) {
    if (enemy.hp <= 0) continue;
    const p = enemyPos(run, enemy);
    const r = enemy.boss ? 130 : 80;
    if (Math.abs(x - p.x) < r && y > p.y - (enemy.boss ? 340 : 210) && y < p.y + 40) {
      b.target = b.enemies.indexOf(enemy);
      if (b.selected >= 0) useCard(b.selected);
      else sfx.click();
      return;
    }
  }
  const rects = handRects(run, ui);
  for (let i = rects.length - 1; i >= 0; i -= 1) {
    if (inside(x, y, rects[i])) { useCard(i); return; }
  }
  b.selected = -1;
}

function clickMap(x, y) {
  for (const node of reachable(run)) {
    const p = nodePos(run, node);
    if (Math.hypot(x - p.x, y - p.y) < 34) {
      sfx.step();
      enterNode(run, node);
      ui.restMode = false;
      announce(`Altitude ${node.row + 1}.`);
      return;
    }
  }
}

function click(x, y) {
  if (run.frozen) return;
  switch (run.screen) {
    case SCREEN.TITLE:
    case SCREEN.VICTORY:
    case SCREEN.DEFEAT:
      confirm();
      break;
    case SCREEN.MAP:
      clickMap(x, y);
      break;
    case SCREEN.BATTLE:
      clickBattle(x, y);
      break;
    case SCREEN.REWARD: {
      const rects = rewardRects();
      const hit = rects.find((r) => inside(x, y, r));
      if (hit) { sfx.reward(); takeReward(run, hit.index); }
      else if (inside(x, y, SKIP_RECT)) { sfx.heal(); takeReward(run, -1); }
      break;
    }
    case SCREEN.REST:
      if (!ui.restMode) {
        if (inside(x, y, REST_HEAL_RECT)) { sfx.heal(); restHeal(run); }
        else if (inside(x, y, REST_UP_RECT)) { sfx.click(); ui.restMode = true; }
      } else {
        const hit = upgradeRects(run).find((r) => inside(x, y, r));
        if (hit && restUpgrade(run, hit.index)) { sfx.power(); ui.restMode = false; }
      }
      break;
    case SCREEN.SHRINE: {
      const hit = SHRINE_RECTS.find((r) => inside(x, y, r));
      if (!hit) break;
      if (hit.id === 'offer') { if (shrineOffer(run)) sfx.power(); }
      else if (hit.id === 'supplies') { sfx.heal(); shrineSupplies(run); }
      else { sfx.click(); shrineLeave(run); }
      break;
    }
    default:
      break;
  }
}

function hover(x, y) {
  ui.hover = -1; ui.hoverEnd = false; ui.hoverReward = -1;
  ui.hoverSkip = false; ui.hoverShrine = -1; ui.hoverUpgrade = -1;
  if (run.screen === SCREEN.BATTLE) {
    ui.hoverEnd = inside(x, y, END_TURN_RECT);
    const rects = handRects(run, ui);
    for (let i = rects.length - 1; i >= 0; i -= 1) {
      if (inside(x, y, rects[i])) { ui.hover = i; break; }
    }
  } else if (run.screen === SCREEN.REWARD) {
    const hit = rewardRects().find((r) => inside(x, y, r));
    ui.hoverReward = hit ? hit.index : -1;
    ui.hoverSkip = inside(x, y, SKIP_RECT);
  } else if (run.screen === SCREEN.SHRINE) {
    const hit = SHRINE_RECTS.findIndex((r) => inside(x, y, r));
    ui.hoverShrine = hit;
  } else if (run.screen === SCREEN.REST && ui.restMode) {
    const hit = upgradeRects(run).find((r) => inside(x, y, r));
    ui.hoverUpgrade = hit ? hit.index : -1;
  }
  canvas.style.cursor = 'pointer';
}

attachInput(canvas, {
  click,
  hover,
  confirm,
  endTurn: doEndTurn,
  back() {
    if (ui.showDeck) ui.showDeck = false;
    else if (run.screen === SCREEN.REST && ui.restMode) ui.restMode = false;
    else if (run.battle) run.battle.selected = -1;
  },
  toggleDeck() {
    if (run.screen === SCREEN.BATTLE) { ui.showDeck = !ui.showDeck; sfx.click(); }
  },
  cardKey(index) { useCard(index); },
  cycleTarget() {
    const b = run.battle;
    if (!b) return;
    const alive = b.enemies.map((e, i) => (e.hp > 0 ? i : -1)).filter((i) => i >= 0);
    if (!alive.length) return;
    const pos = alive.indexOf(b.target);
    b.target = alive[(pos + 1) % alive.length];
    sfx.click();
  },
});

function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = Math.floor(FIELD.width * scale);
  canvas.height = Math.floor(FIELD.height * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!run.frozen) tickCosmetics(run, dt);
  const scale = canvas.width / FIELD.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  render(ctx, run, ui);
  if (shot && !window.__shotReady) setupShots(run);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
