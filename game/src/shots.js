// Screenshot scenes behind ?shot=start|battle|map|end. Each one plays the real
// rules forward with the autopilot from a fixed seed, so the frame is a true
// moment of a true run: the battle scene stops mid-turn with a damage number
// in the air, the map scene after three ledges, the end scene at the summit.

import {
  SCREEN, autopilotBattle, autopilotNode, autopilotPlay, autopilotReward, autopilotRun,
  endTurn, enterNode, newRun, nodeById, playCard, restHeal, shrineSupplies, takeReward,
} from './run.js';

/** Resolve whatever screen the autopilot is standing on, back to the map. */
function settleToMap(run) {
  let guard = 0;
  while (run.screen !== SCREEN.MAP && guard < 12) {
    guard += 1;
    if (run.screen === SCREEN.BATTLE) autopilotBattle(run);
    else if (run.screen === SCREEN.REWARD) takeReward(run, autopilotReward(run));
    else if (run.screen === SCREEN.REST) restHeal(run);
    else if (run.screen === SCREEN.SHRINE) shrineSupplies(run);
    else break;
  }
}
import { cardDef } from './cards.js';
import { enemyPos, tickCosmetics } from './render.js';

/** Settle cosmetic timers so the staged frame looks alive but composed. */
function compose(run, seconds) {
  run.time = 0;
  tickCosmetics(run, seconds);
  if (run.battle) {
    for (const enemy of run.battle.enemies) { enemy.flash = 0; enemy.lunge = 0; }
    run.battle.shake = 0;
  }
}

/** Play `turns` full turns of the current battle, then open the next one. */
function playTurns(run, turns) {
  for (let t = 0; t < turns; t += 1) {
    let guard = 0;
    let index = autopilotPlay(run);
    while (index >= 0 && guard < 20 && run.screen === SCREEN.BATTLE) {
      playCard(run, index);
      guard += 1;
      index = autopilotPlay(run);
    }
    if (run.screen !== SCREEN.BATTLE) return;
    endTurn(run);
  }
}

/**
 * Build the run for a screenshot scene and return it frozen at a good frame.
 * Scenes: start (title), battle (turn 3, mid-swing), map (after 3 ledges),
 * end (the summit, autopilot victory).
 */
export function stageShot(name, seed) {
  const run = newRun(seed);
  if (name === 'battle') {
    run.screen = SCREEN.MAP;
    // Climb until a hard fight: two spirits, or a golem high on the mountain.
    let staged = false;
    for (let ledge = 0; ledge < 6 && !staged; ledge += 1) {
      enterNode(run, autopilotNode(run));
      if (run.screen !== SCREEN.BATTLE) { settleToMap(run); continue; }
      const node = nodeById(run, run.at);
      const hard = run.battle.enemies.length >= 2 || (node && node.row >= 3);
      if (!hard) { settleToMap(run); continue; }
      playTurns(run, 1);
      if (run.screen !== SCREEN.BATTLE) { settleToMap(run); continue; }
      // Turn two: land exactly one blow, so the hand stays full, energy
      // remains, and the damage number hangs mid-air over the spirit.
      const b = run.battle;
      let index = b.hand.findIndex((card) => {
        const def = cardDef(card);
        return def.dmg && def.cost <= b.energy;
      });
      if (index < 0) index = autopilotPlay(run);
      const hpBefore = b.enemies.reduce((sum, e) => sum + Math.max(0, e.hp), 0);
      if (index >= 0) playCard(run, index);
      const hpAfter = b.enemies.reduce((sum, e) => sum + Math.max(0, e.hp), 0);
      staged = run.screen === SCREEN.BATTLE;
      if (!staged) { settleToMap(run); continue; }
      compose(run, 3.4);
      const target = b.enemies.find((e) => e.hp > 0);
      if (target) {
        target.flash = 0.4;
        target.slash = 0.75;
        b.playerLunge = 0.65;
        const dealt = hpBefore - hpAfter;
        if (dealt > 0) {
          b.floaters.push({ x: enemyPos(run, target).x, y: 372, text: `-${dealt}`, colour: dealt >= 12 ? '#ff7a6b' : '#ffd166', born: run.time - 0.3, size: 42 });
        }
      }
      return run;
    }
    compose(run, 3.4);
    return run;
  }
  if (name === 'map') {
    run.screen = SCREEN.MAP;
    for (let ledge = 0; ledge < 3; ledge += 1) {
      enterNode(run, autopilotNode(run));
      settleToMap(run);
      if (run.screen !== SCREEN.MAP) break;
    }
    run.message = '';
    compose(run, 2.2);
    return run;
  }
  if (name === 'end') {
    autopilotRun(run);
    compose(run, 5.0);
    return run;
  }
  compose(run, 2.6);
  return run;
}

/** Mark the staged frame ready for the screenshot tool. */
export function setupShots(run) {
  run.frozen = true;
  window.__shotReady = true;
}
