// Drawing Stormpeak: a dusk mountain, a climber in a red parka, and the storm
// spirits above the ledge. Everything is canvas paths — no images, no fonts
// beyond the system stack — so the game runs offline from static files.
// Geometry helpers are exported so input.js clicks exactly what is drawn.

import { FIELD, FONT, PALETTE, PLAYER, TITLE_FONT } from './config.js';
import { RARITY, TYPE, cardDef } from './cards.js';
import { currentIntent, intentDamage } from './enemies.js';
import { NODE, SCREEN, incoming, livingTarget, nodeById, reachable, score } from './run.js';

const W = FIELD.width;
const H = FIELD.height;
export const GROUND_Y = 486;
export const CARD_W = 148;
export const CARD_H = 208;

/** Where an enemy stands (matches run.js floater positions). */
export function enemyPos(run, enemy) {
  const list = run.battle.enemies;
  const idx = list.indexOf(enemy);
  const x = 760 + idx * 230 + (list.length === 1 ? 110 : 0);
  return { x, y: GROUND_Y };
}

export const PLAYER_POS = { x: 296, y: GROUND_Y };

/** Hand card rectangles, fanned along the bottom. */
export function handRects(run, ui) {
  const b = run.battle;
  if (!b) return [];
  const n = b.hand.length;
  const gap = Math.min(158, 640 / Math.max(1, n));
  const startX = 640 - (gap * (n - 1)) / 2 - CARD_W / 2;
  return b.hand.map((card, i) => {
    const lift = ui.hover === i || b.selected === i ? 26 : 0;
    return { x: startX + i * gap, y: H - CARD_H + 34 - lift, w: CARD_W, h: CARD_H, index: i };
  });
}

export const END_TURN_RECT = { x: 1072, y: 512, w: 168, h: 58 };
export const DECK_RECT = { x: 24, y: H - 118, w: 92, h: 104 };
export const DISCARD_RECT = { x: W - 116, y: H - 118, w: 92, h: 104 };

/** Map node centre for a node (rows climb upward, boss at the summit). */
export function nodePos(run, node) {
  const rowCount = run.map[node.row].length;
  const spread = 210;
  const x = 560 + (node.col - (rowCount - 1) / 2) * spread;
  const y = 628 - node.row * 74;
  return { x, y };
}

/** Reward card rectangles. */
export function rewardRects() {
  return [0, 1, 2].map((i) => ({ x: 300 + i * 240, y: 236, w: 190, h: 266, index: i }));
}
export const SKIP_RECT = { x: 540, y: 540, w: 200, h: 52 };

/** Rest screen buttons and the upgrade grid. */
export const REST_HEAL_RECT = { x: 270, y: 300, w: 320, h: 150 };
export const REST_UP_RECT = { x: 690, y: 300, w: 320, h: 150 };
export function upgradeRects(run) {
  return run.deck.map((card, i) => ({
    x: 190 + (i % 6) * 152, y: 190 + Math.floor(i / 6) * 216, w: 140, h: 196, index: i,
  }));
}

/** Shrine choice buttons. */
export const SHRINE_RECTS = [
  { x: 240, y: 420, w: 250, h: 64, id: 'offer' },
  { x: 515, y: 420, w: 250, h: 64, id: 'supplies' },
  { x: 790, y: 420, w: 250, h: 64, id: 'leave' },
];

// --- small drawing helpers --------------------------------------------------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align = 'center', weight = '600', font = FONT) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, size, colour) {
  ctx.font = `500 ${size}px ${FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  return lines.length;
}

/** A deterministic pseudo-random in [0,1) from an integer (for stars/snow). */
function hash01(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawSky(ctx, run, warm = false) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (warm) {
    g.addColorStop(0, '#2b2a5e'); g.addColorStop(0.45, '#8a5a8e');
    g.addColorStop(0.75, '#e88a5a'); g.addColorStop(1, '#ffd9a0');
  } else {
    g.addColorStop(0, PALETTE.skyTop); g.addColorStop(0.5, PALETTE.skyMid);
    g.addColorStop(0.8, PALETTE.skyLow); g.addColorStop(1, PALETTE.horizon);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Stars fading toward the horizon.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 90; i += 1) {
    const x = hash01(i * 3 + 1) * W;
    const y = hash01(i * 7 + 2) * 330;
    ctx.globalAlpha = 0.25 + hash01(i * 5 + 3) * 0.6 * (1 - y / 380);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Moon with a soft halo.
  const moon = ctx.createRadialGradient(1086, 104, 8, 1086, 104, 120);
  moon.addColorStop(0, 'rgba(255,240,200,0.85)');
  moon.addColorStop(0.25, 'rgba(255,240,200,0.28)');
  moon.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(940, 0, 300, 260);
  ctx.fillStyle = '#fdf3d8';
  ctx.beginPath(); ctx.arc(1086, 104, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(200,180,140,0.5)';
  ctx.beginPath(); ctx.arc(1074, 96, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1096, 116, 5, 0, Math.PI * 2); ctx.fill();
}

function ridge(ctx, baseY, amp, colour, seedOff, snowLine) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, H);
  let peakX = 0;
  let peakY = baseY;
  for (let x = 0; x <= W; x += 40) {
    const y = baseY - (hash01(seedOff + x) * amp + Math.sin(x * 0.008 + seedOff) * amp * 0.4);
    ctx.lineTo(x, y);
    if (y < peakY) { peakY = y; peakX = x; }
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  if (snowLine) {
    ctx.fillStyle = 'rgba(238,242,251,0.9)';
    ctx.beginPath();
    ctx.moveTo(peakX - 26, peakY + 16);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(peakX + 26, peakY + 16);
    ctx.lineTo(peakX + 10, peakY + 10);
    ctx.lineTo(peakX, peakY + 18);
    ctx.lineTo(peakX - 12, peakY + 10);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSnowfall(ctx, time, storm = false) {
  ctx.fillStyle = '#ffffff';
  const count = storm ? 160 : 80;
  for (let i = 0; i < count; i += 1) {
    const speed = 26 + hash01(i * 11) * 40;
    const x = (hash01(i * 13) * W + time * (storm ? 90 : 22) * (0.5 + hash01(i))) % (W + 20) - 10;
    const y = (hash01(i * 17) * H + time * speed) % (H + 10) - 5;
    ctx.globalAlpha = 0.35 + hash01(i * 19) * 0.5;
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + hash01(i * 23) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGround(ctx) {
  const g = ctx.createLinearGradient(0, GROUND_Y, 0, H);
  g.addColorStop(0, '#93a8d4');
  g.addColorStop(0.1, PALETTE.ground);
  g.addColorStop(1, '#141a33');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y + 14);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, GROUND_Y + Math.sin(x * 0.01) * 6);
  ctx.lineTo(W, H); ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 40; i += 1) {
    ctx.fillRect(hash01(i * 29) * W, GROUND_Y + 8 + hash01(i * 31) * 60, 3, 2);
  }
}

function drawBackdrop(ctx, run, warm = false) {
  drawSky(ctx, run, warm);
  ridge(ctx, 430, 150, PALETTE.ridgeFar, 3, true);
  ridge(ctx, 486, 120, PALETTE.ridgeMid, 41, true);
  ridge(ctx, 540, 90, PALETTE.ridgeNear, 97, false);
  drawGround(ctx);
  drawSnowfall(ctx, run.time, run.screen === SCREEN.BATTLE && run.battle && run.battle.boss);
}

// --- sprites ----------------------------------------------------------------

function drawClimber(ctx, x, y, time, hurt, swing = 0) {
  const bob = Math.sin(time * 2.2) * 2;
  ctx.save();
  ctx.translate(x + swing * 46, y + bob - swing * 4);
  if (hurt > 0.4) ctx.translate(-6 * hurt, 0);
  if (swing > 0.05) ctx.rotate(swing * 0.08);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 4, 44, 9, 0, 0, Math.PI * 2); ctx.fill();
  // legs + boots
  ctx.fillStyle = '#2c3a5e';
  ctx.fillRect(-20, -46, 15, 42); ctx.fillRect(6, -46, 15, 42);
  ctx.fillStyle = '#171d33';
  ctx.fillRect(-23, -8, 20, 8); ctx.fillRect(4, -8, 20, 8);
  // backpack
  ctx.fillStyle = '#2e8f86';
  rr(ctx, -46, -118, 26, 52, 7); ctx.fill();
  ctx.fillStyle = '#f2c94c';
  rr(ctx, -46, -126, 26, 12, 5); ctx.fill();
  // parka body
  const parka = ctx.createLinearGradient(0, -130, 0, -40);
  parka.addColorStop(0, '#e5534b'); parka.addColorStop(1, '#b23a34');
  ctx.fillStyle = parka;
  ctx.beginPath();
  ctx.moveTo(-26, -42); ctx.lineTo(-30, -108); ctx.quadraticCurveTo(0, -124, 30, -108);
  ctx.lineTo(26, -42); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7c2622';
  ctx.fillRect(-27, -62, 54, 8);
  ctx.fillStyle = '#f2c94c';
  ctx.fillRect(-5, -62, 10, 8);
  // arm + ice axe (the axe chops down mid-lunge)
  const chop = swing * 26;
  ctx.strokeStyle = '#c9453e';
  ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(24, -100); ctx.lineTo(46 + chop * 0.4, -72 + chop * 0.5); ctx.stroke();
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(46 + chop * 0.4, -84 + chop * 0.5); ctx.lineTo(52 + chop * 0.6, -52 + chop); ctx.stroke();
  ctx.strokeStyle = '#dfe7f5'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(38 + chop * 0.4, -86 + chop * 0.5); ctx.quadraticCurveTo(50 + chop * 0.5, -92 + chop * 0.6, 60 + chop * 0.6, -84 + chop * 0.8); ctx.stroke();
  if (swing > 0.25) {
    // axe swoosh arc
    ctx.strokeStyle = `rgba(234,242,255,${swing * 0.75})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(38, -78, 34, -0.9 + swing * 0.6, 0.7 + swing * 0.6);
    ctx.stroke();
  }
  // scarf, flowing in the wind
  ctx.fillStyle = '#f59e42';
  const wave = Math.sin(time * 5) * 5;
  ctx.beginPath();
  ctx.moveTo(-6, -122);
  ctx.quadraticCurveTo(-34, -116 + wave, -52, -102 + wave * 1.6);
  ctx.quadraticCurveTo(-32, -104 + wave, -8, -110);
  ctx.closePath(); ctx.fill();
  // head + hood
  ctx.fillStyle = '#f2c09a';
  ctx.beginPath(); ctx.arc(0, -132, 17, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#eef2fb'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(0, -134, 20, Math.PI * 0.9, Math.PI * 2.05); ctx.stroke();
  ctx.fillStyle = '#22304f';
  ctx.fillRect(-15, -140, 30, 7);
  ctx.fillStyle = '#7fd4ff';
  ctx.fillRect(-13, -139, 11, 5); ctx.fillRect(2, -139, 11, 5);
  ctx.restore();
}

function drawWisp(ctx, x, y, time, scale = 1) {
  ctx.save();
  ctx.translate(x, y - 86 + Math.sin(time * 2.6) * 7);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 88, 34, 7, 0, 0, Math.PI * 2); ctx.fill();
  for (let ring = 3; ring >= 1; ring -= 1) {
    ctx.strokeStyle = `rgba(127,212,255,${0.16 + ring * 0.12})`;
    ctx.lineWidth = 9 - ring;
    ctx.beginPath();
    ctx.arc(0, 0, ring * 15, time * (1.6 + ring * 0.5), time * (1.6 + ring * 0.5) + Math.PI * 1.5);
    ctx.stroke();
  }
  const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  core.addColorStop(0, '#eaf9ff'); core.addColorStop(0.5, '#7fd4ff'); core.addColorStop(1, 'rgba(79,157,216,0.25)');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#10203a';
  ctx.beginPath(); ctx.arc(-9, -3, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(9, -3, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#10203a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 9, 7, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  ctx.restore();
}

function drawRaven(ctx, x, y, time, scale = 1) {
  ctx.save();
  ctx.translate(x, y - 104 + Math.sin(time * 3.1) * 6);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 106, 36, 7, 0, 0, Math.PI * 2); ctx.fill();
  const flap = Math.sin(time * 6) * 0.35;
  ctx.fillStyle = '#232946';
  ctx.save();
  ctx.rotate(-0.5 - flap);
  ctx.beginPath(); ctx.ellipse(-34, -6, 38, 13, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.rotate(0.4 + flap * 0.7);
  ctx.beginPath(); ctx.ellipse(34, -4, 36, 12, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#2e3560';
  ctx.beginPath(); ctx.ellipse(0, 0, 30, 22, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b2142';
  ctx.beginPath();
  ctx.moveTo(16, 8); ctx.lineTo(46, 22); ctx.lineTo(20, 24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#39406e';
  ctx.beginPath(); ctx.arc(-22, -12, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath();
  ctx.moveTo(-36, -12); ctx.lineTo(-54, -7); ctx.lineTo(-35, -4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(-26, -15, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(127,212,255,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-6, 2, 16, 0.4, 2.4); ctx.stroke();
  ctx.restore();
}

function drawGolem(ctx, x, y, time, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 4, 56, 10, 0, 0, Math.PI * 2); ctx.fill();
  const rock = (pts, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath(); ctx.fill();
  };
  rock([[-30, 0], [-34, -44], [-12, -52], [-6, 0]], '#39466a');
  rock([[8, 0], [12, -52], [34, -44], [30, 0]], '#333f61');
  rock([[-40, -48], [-44, -100], [-16, -116], [18, -116], [44, -100], [40, -48], [0, -38]], '#46557c');
  rock([[-44, -100], [-16, -116], [-20, -92], [-38, -84]], '#55679a');
  // head rock with a heavy brow
  rock([[-17, -116], [-14, -140], [14, -140], [17, -116], [0, -108]], '#4f6196');
  ctx.fillStyle = '#333f61';
  ctx.fillRect(-15, -134, 30, 6);
  // ice spikes
  ctx.fillStyle = '#bfe9ff';
  [[-38, -110], [-24, -120], [26, -118], [40, -106]].forEach(([px, py]) => {
    ctx.beginPath();
    ctx.moveTo(px - 6, py + 10); ctx.lineTo(px, py - 14); ctx.lineTo(px + 6, py + 10);
    ctx.closePath(); ctx.fill();
  });
  // arms + fists
  const raise = Math.sin(time * 1.4) * 3;
  rock([[-44, -100], [-66, -66 + raise], [-54, -52 + raise], [-38, -84]], '#4a5878');
  rock([[44, -100], [66, -66 - raise], [54, -52 - raise], [38, -84]], '#42506e');
  ctx.fillStyle = '#39466a';
  ctx.beginPath(); ctx.arc(-60, -56 + raise, 13, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(60, -56 - raise, 13, 0, Math.PI * 2); ctx.fill();
  // glowing core + eyes
  const pulse = 0.75 + Math.sin(time * 3) * 0.25;
  ctx.fillStyle = `rgba(127,212,255,${pulse})`;
  ctx.beginPath();
  ctx.moveTo(0, -96); ctx.lineTo(10, -78); ctx.lineTo(0, -60); ctx.lineTo(-10, -78);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#aee6ff';
  ctx.fillRect(-12, -126, 8, 5); ctx.fillRect(5, -126, 8, 5);
  ctx.restore();
}

function drawMaw(ctx, x, y, time) {
  ctx.save();
  ctx.translate(x, y - 190 + Math.sin(time * 1.6) * 8);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 192, 90, 12, 0, 0, Math.PI * 2); ctx.fill();
  // storm cloud body
  const puffs = [[-70, 20, 46], [-30, -16, 58], [24, -22, 62], [70, 14, 48], [0, 26, 66], [-46, 34, 40], [48, 36, 42]];
  for (const [px, py, r] of puffs) {
    const g = ctx.createRadialGradient(px, py - 10, 6, px, py, r);
    g.addColorStop(0, '#4a5484'); g.addColorStop(1, '#232946');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  }
  // jagged mouth
  ctx.fillStyle = '#0b0e22';
  ctx.beginPath();
  ctx.ellipse(0, 34, 52, 26 + Math.sin(time * 2.4) * 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eef2fb';
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 14 - 6, 16); ctx.lineTo(i * 14, 30); ctx.lineTo(i * 14 + 6, 16);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(i * 14 - 6, 54); ctx.lineTo(i * 14, 42); ctx.lineTo(i * 14 + 6, 54);
    ctx.closePath(); ctx.fill();
  }
  // lightning eyes
  ctx.fillStyle = '#ffd166';
  ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(-30, -18, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(30, -18, 7, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  // crackling bolts
  ctx.strokeStyle = 'rgba(255,209,102,0.85)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const bx = -70 + i * 70 + Math.sin(time * 7 + i * 2) * 6;
    ctx.beginPath();
    ctx.moveTo(bx, 52); ctx.lineTo(bx - 8, 76); ctx.lineTo(bx + 3, 76); ctx.lineTo(bx - 6, 100);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnemy(ctx, run, enemy, time) {
  const { x, y } = enemyPos(run, enemy);
  const lungeX = -enemy.lunge * 34;
  ctx.save();
  if (enemy.flash > 0) ctx.globalAlpha = 1;
  if (enemy.sprite === 'wisp') drawWisp(ctx, x + lungeX, y, time);
  else if (enemy.sprite === 'raven') drawRaven(ctx, x + lungeX, y, time);
  else if (enemy.sprite === 'golem') drawGolem(ctx, x + lungeX, y, time);
  else drawMaw(ctx, x + lungeX, y, time);
  if (enemy.flash > 0.05) {
    ctx.globalAlpha = enemy.flash * 0.16;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x + lungeX, y - (enemy.boss ? 190 : 84), enemy.boss ? 110 : 46, enemy.boss ? 92 : 58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // name + HP bar
  const barW = enemy.boss ? 220 : 150;
  const barY = y + 16;
  text(ctx, enemy.name, x, barY - 14, 15, PALETTE.text);
  ctx.fillStyle = PALETTE.hpBack;
  rr(ctx, x - barW / 2, barY, barW, 14, 7); ctx.fill();
  ctx.fillStyle = PALETTE.hp;
  const share = Math.max(0, enemy.hp / enemy.maxHp);
  if (share > 0) { rr(ctx, x - barW / 2, barY, barW * share, 14, 7); ctx.fill(); }
  text(ctx, `${Math.max(0, enemy.hp)} / ${enemy.maxHp}`, x, barY + 8, 12, '#ffffff');
  // status chips
  const chips = [];
  if (enemy.block > 0) chips.push([`Block ${enemy.block}`, PALETTE.block]);
  if (enemy.str !== 0) chips.push([`Str ${enemy.str > 0 ? '+' : ''}${enemy.str}`, PALETTE.gold]);
  if (enemy.vuln > 0) chips.push([`Vuln ${enemy.vuln}`, '#ff9d5c']);
  if (enemy.weak > 0) chips.push([`Weak ${enemy.weak}`, '#b07fe8']);
  chips.forEach(([label, colour], i) => {
    const cx = x - (chips.length - 1) * 34 + i * 68;
    ctx.fillStyle = 'rgba(16,20,42,0.85)';
    rr(ctx, cx - 32, barY + 22, 64, 20, 10); ctx.fill();
    text(ctx, label, cx, barY + 33, 11, colour);
  });
  // slash impact: bright cuts across the body while the hit lands
  if (enemy.slash > 0.04) {
    const s = enemy.slash;
    const cy = y - (enemy.boss ? 190 : 84);
    const spread = enemy.boss ? 90 : 44;
    ctx.save();
    ctx.globalAlpha = Math.min(1, s * 1.4);
    ctx.lineCap = 'round';
    // three tapered cuts sweeping down-right, gold under white
    for (let i = 0; i < 3; i += 1) {
      const ox = -spread + i * 14;
      const oy = -spread * 0.75 + i * 18;
      const len = spread * (1.1 + s * 0.7);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 8 - i * 1.6;
      ctx.beginPath();
      ctx.moveTo(x + ox, cy + oy);
      ctx.lineTo(x + ox + len * 0.72, cy + oy + len * 0.72);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.4 - i * 0.7;
      ctx.beginPath();
      ctx.moveTo(x + ox, cy + oy);
      ctx.lineTo(x + ox + len * 0.72, cy + oy + len * 0.72);
      ctx.stroke();
    }
    // impact sparks bursting from the cut centre
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const r1 = spread * 0.55;
      const r2 = spread * (0.85 + (1 - s) * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(x + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }
  // intent bubble: big, icon-led, damage number impossible to miss
  const intent = currentIntent(enemy);
  const hostile = intent.kind === 'attack' || intent.kind === 'charge';
  const bw = enemy.boss ? 252 : 208;
  const bh = enemy.boss ? 84 : 72;
  const iy = y - (enemy.boss ? 356 : 218);
  if (hostile) {
    ctx.fillStyle = `rgba(229,83,75,${0.16 + Math.sin(run.time * 4) * 0.07})`;
    rr(ctx, x - bw / 2 - 7, iy - bh / 2 - 7, bw + 14, bh + 14, 18); ctx.fill();
  }
  ctx.fillStyle = 'rgba(13,17,38,0.95)';
  ctx.strokeStyle = hostile ? PALETTE.hp : intent.kind === 'defend' ? PALETTE.block : intent.kind === 'buff' ? PALETTE.gold : PALETTE.power;
  ctx.lineWidth = hostile ? 3.5 : 2.5;
  rr(ctx, x - bw / 2, iy - bh / 2, bw, bh, 14); ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 9, iy + bh / 2); ctx.lineTo(x + 9, iy + bh / 2); ctx.lineTo(x, iy + bh / 2 + 13);
  ctx.closePath(); ctx.fillStyle = 'rgba(13,17,38,0.95)'; ctx.fill();
  const dmg = intentDamage(enemy);
  let sub = '';
  if (intent.kind === 'attack') sub = `${dmg} DAMAGE`;
  else if (intent.kind === 'charge') sub = 'HEAVY HIT NEXT!';
  else if (intent.kind === 'defend') sub = `+${intent.block || 0} Block${intent.dmg ? ` · ${dmg} dmg` : ''}${intent.str ? ` · +${intent.str} Str` : ''}`;
  else if (intent.kind === 'buff') sub = `+${intent.str} Strength`;
  else if (intent.kind === 'debuff') sub = 'Weakens you';
  const iconX = x - bw / 2 + 30;
  if (intent.kind === 'attack' || intent.kind === 'charge') drawSwordIcon(ctx, iconX, iy - 8, 1.5, PALETTE.hp);
  else if (intent.kind === 'defend') drawIcon(ctx, 'shield', iconX, iy - 8, 1.25, PALETTE.block);
  else if (intent.kind === 'buff') drawIcon(ctx, 'bolt', iconX, iy - 8, 1.25, PALETTE.gold);
  else drawIcon(ctx, 'snow', iconX, iy - 8, 1.2, PALETTE.power);
  text(ctx, 'INTENT', x + 16, iy - bh / 2 + 13, 10, PALETTE.muted);
  text(ctx, intent.label, x + 16, iy - 8, enemy.boss ? 20 : 17, PALETTE.text);
  text(ctx, sub, x + 16, iy + 16, hostile ? 20 : 15, hostile ? PALETTE.bad : PALETTE.muted);
  // target ring
  if (livingTarget(run) === enemy && run.battle.enemies.filter((e) => e.hp > 0).length > 1) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(x, y - 70, 74, 96, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// --- card art icons ----------------------------------------------------------

function drawSwordIcon(ctx, x, y, s, colour) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = colour; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(7, -7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, -8); ctx.lineTo(8, 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-9, 3); ctx.lineTo(-3, 9); ctx.stroke();
  ctx.restore();
}

function drawIcon(ctx, icon, x, y, s, colour) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = colour; ctx.fillStyle = colour; ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (icon === 'axe') {
    ctx.beginPath(); ctx.moveTo(-6, 14); ctx.lineTo(6, -12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, -12); ctx.quadraticCurveTo(6, -18, 14, -8); ctx.quadraticCurveTo(4, -6, -4, -4); ctx.closePath(); ctx.fill();
  } else if (icon === 'shield') {
    ctx.beginPath();
    ctx.moveTo(0, -14); ctx.lineTo(11, -9); ctx.lineTo(11, 2);
    ctx.quadraticCurveTo(11, 11, 0, 15); ctx.quadraticCurveTo(-11, 11, -11, 2);
    ctx.lineTo(-11, -9); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, 15); ctx.stroke();
  } else if (icon === 'wind') {
    ctx.beginPath(); ctx.moveTo(-14, -6); ctx.quadraticCurveTo(6, -12, 10, -4); ctx.quadraticCurveTo(12, 2, 4, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, 4); ctx.quadraticCurveTo(2, 0, 8, 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(6, 12); ctx.stroke();
  } else if (icon === 'peaks') {
    ctx.beginPath(); ctx.moveTo(-16, 12); ctx.lineTo(-6, -8); ctx.lineTo(0, 2); ctx.lineTo(6, -14); ctx.lineTo(16, 12); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, -9); ctx.lineTo(6, -14); ctx.lineTo(9, -9); ctx.stroke();
  } else if (icon === 'snow') {
    for (let i = 0; i < 3; i += 1) {
      ctx.save(); ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(-5, -5); ctx.moveTo(0, -10); ctx.lineTo(5, -5); ctx.stroke();
      ctx.restore();
    }
  } else if (icon === 'wall') {
    ctx.strokeRect(-14, -10, 28, 20);
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.moveTo(-5, -10); ctx.lineTo(-5, 0); ctx.moveTo(5, 0); ctx.lineTo(5, 10); ctx.stroke();
  } else if (icon === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(3, -15); ctx.lineTo(-7, 2); ctx.lineTo(-1, 2); ctx.lineTo(-4, 15); ctx.lineTo(8, -3); ctx.lineTo(1, -3);
    ctx.closePath(); ctx.fill();
  } else if (icon === 'tent') {
    ctx.beginPath(); ctx.moveTo(-15, 12); ctx.lineTo(0, -13); ctx.lineTo(15, 12); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, 12); ctx.lineTo(0, 0); ctx.lineTo(5, 12); ctx.stroke();
  } else if (icon === 'aurora') {
    ctx.beginPath(); ctx.moveTo(-15, 2); ctx.quadraticCurveTo(-6, -12, 2, -4); ctx.quadraticCurveTo(9, 3, 15, -6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-13, 10); ctx.quadraticCurveTo(-4, 0, 4, 6); ctx.quadraticCurveTo(10, 10, 14, 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, 14); ctx.lineTo(-4, 8); ctx.moveTo(4, 14); ctx.lineTo(6, 8); ctx.stroke();
  } else if (icon === 'cup') {
    ctx.beginPath(); ctx.moveTo(-11, -4); ctx.lineTo(9, -4); ctx.lineTo(7, 12); ctx.lineTo(-9, 12); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(12, 3, 5, -1.2, 1.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, -12); ctx.quadraticCurveTo(-2, -8, -5, -6); ctx.moveTo(3, -12); ctx.quadraticCurveTo(6, -8, 3, -6); ctx.stroke();
  }
  ctx.restore();
}

/** One card face: rarity frame + gem pips, type-tinted art, upgrade badge. */
export function drawCard(ctx, card, rect, opts = {}) {
  const def = cardDef(card);
  const { x, y, w, h } = rect;
  const scale = w / CARD_W;
  const typeColour = def.type === TYPE.ATTACK ? PALETTE.attack : def.type === TYPE.SKILL ? PALETTE.skill : PALETTE.power;
  const rar = RARITY[def.rarity] || RARITY.common;
  const rare = def.rarity === 'rare';
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.5;
  // playable / rare glow behind the frame
  if (!opts.dim && (opts.playable || rare)) {
    ctx.save();
    ctx.shadowColor = rare ? 'rgba(242,201,76,0.85)' : typeColour;
    ctx.shadowBlur = rare ? 22 * scale : 13 * scale;
    ctx.fillStyle = 'rgba(0,0,0,0.01)';
    rr(ctx, x, y, w, h, 12 * scale); ctx.fill();
    ctx.restore();
  }
  // body
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, rare ? '#33355e' : '#2a3260'); body.addColorStop(1, '#141a38');
  ctx.fillStyle = body;
  ctx.strokeStyle = opts.selected ? PALETTE.gold : rar.colour;
  ctx.lineWidth = (opts.selected ? 4.5 : rare ? 3.6 : 2.6) * scale;
  rr(ctx, x, y, w, h, 12 * scale); ctx.fill(); ctx.stroke();
  // inner type stripe
  ctx.strokeStyle = typeColour;
  ctx.lineWidth = 1.6 * scale;
  rr(ctx, x + 4.5 * scale, y + 4.5 * scale, w - 9 * scale, h - 9 * scale, 9 * scale); ctx.stroke();
  // art panel, tinted by type with a rarity glow disc behind the icon
  const art = ctx.createLinearGradient(x, y, x, y + h * 0.44);
  art.addColorStop(0, def.type === TYPE.ATTACK ? '#5a3a5e' : def.type === TYPE.SKILL ? '#2e4a7a' : '#4a3570');
  art.addColorStop(1, '#1d2447');
  ctx.fillStyle = art;
  rr(ctx, x + 8 * scale, y + 27 * scale, w - 16 * scale, h * 0.355, 8 * scale); ctx.fill();
  const disc = ctx.createRadialGradient(x + w / 2, y + 27 * scale + h * 0.177, 2, x + w / 2, y + 27 * scale + h * 0.177, 34 * scale);
  disc.addColorStop(0, rare ? 'rgba(242,201,76,0.4)' : 'rgba(234,242,255,0.18)');
  disc.addColorStop(1, 'rgba(234,242,255,0)');
  ctx.fillStyle = disc;
  ctx.fillRect(x + 8 * scale, y + 27 * scale, w - 16 * scale, h * 0.355);
  drawIcon(ctx, def.icon, x + w / 2, y + 27 * scale + h * 0.177, 1.85 * scale, '#eaf2ff');
  // name
  text(ctx, def.name, x + w / 2, y + 15 * scale, 15 * scale, PALETTE.text);
  // cost gem (red when the climber cannot afford it)
  ctx.fillStyle = opts.dim ? '#8a4a44' : PALETTE.energy;
  ctx.beginPath(); ctx.arc(x + 17 * scale, y + 17 * scale, 13 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = opts.dim ? '#5e2f2b' : PALETTE.goldDeep; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, String(def.cost), x + 17 * scale, y + 18 * scale, 15 * scale, opts.dim ? '#ffd9d2' : '#4a3200');
  // upgrade badge
  if (card.up) {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(x + w - 17 * scale, y + 17 * scale, 11 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.goldDeep; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '+', x + w - 17 * scale, y + 18 * scale, 16 * scale, '#4a3200');
  }
  // type + rarity line with gem pips
  text(ctx, `${def.type.toUpperCase()} · ${rar.label.toUpperCase()}`, x + w / 2, y + h * 0.475, 10.5 * scale, typeColour);
  for (let i = 0; i < rar.pips; i += 1) {
    const px = x + w / 2 + (i - (rar.pips - 1) / 2) * 13 * scale;
    ctx.fillStyle = rar.colour;
    ctx.save();
    ctx.translate(px, y + h * 0.525);
    ctx.rotate(Math.PI / 4);
    const s = 3.6 * scale;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.restore();
  }
  // rules text
  wrapText(ctx, def.text, x + w / 2, y + h * 0.585, w - 18 * scale, 17 * scale, 13.5 * scale, PALETTE.text);
  if (def.exhaust) text(ctx, 'Exhaust', x + w / 2, y + h - 12 * scale, 11 * scale, PALETTE.muted);
  ctx.restore();
}

// --- screens -----------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 14); ctx.fill(); ctx.stroke();
}

function drawBattle(ctx, run, ui) {
  const b = run.battle;
  drawBackdrop(ctx, run);
  // top bar
  panel(ctx, 16, 12, 470, 54);
  const node = nodeById(run, run.at);
  text(ctx, `Altitude ${node ? node.row + 1 : 1} / 8`, 36, 40, 17, PALETTE.text, 'left');
  text(ctx, `Turn ${b.turn}`, 210, 40, 17, PALETTE.muted, 'left');
  const threat = incoming(run);
  text(ctx, threat > 0 ? `Incoming: ${threat}` : 'No incoming damage', 300, 40, 16, threat > b.block ? PALETTE.bad : PALETTE.good, 'left');
  panel(ctx, 1030, 12, 234, 54);
  text(ctx, `Deck ${run.deck.length}   Score ${score(run)}`, 1147, 40, 16, PALETTE.text);
  // combat log
  ctx.globalAlpha = 0.85;
  run.log.slice(-4).forEach((line, i) => {
    text(ctx, line, 22, 92 + i * 20, 13, PALETTE.muted, 'left', '500');
  });
  ctx.globalAlpha = 1;
  // combatants
  drawClimber(ctx, PLAYER_POS.x, PLAYER_POS.y, run.time, b.shake, b.playerLunge || 0);
  for (const enemy of b.enemies) if (enemy.hp > 0) drawEnemy(ctx, run, enemy, run.time);
  // player status under the climber
  const px = PLAYER_POS.x;
  const py = PLAYER_POS.y + 16;
  text(ctx, 'You — the Last Climber', px, py - 14, 15, PALETTE.text);
  ctx.fillStyle = PALETTE.hpBack;
  rr(ctx, px - 90, py, 180, 16, 8); ctx.fill();
  ctx.fillStyle = PALETTE.hp;
  const share = Math.max(0, run.hp / run.maxHp);
  if (share > 0) { rr(ctx, px - 90, py, 180 * share, 16, 8); ctx.fill(); }
  text(ctx, `${run.hp} / ${run.maxHp}`, px, py + 9, 13, '#ffffff');
  const pchips = [];
  if (b.block > 0) pchips.push([`Block ${b.block}`, PALETTE.block]);
  if (b.str > 0) pchips.push([`Str +${b.str}`, PALETTE.gold]);
  if (b.ward > 0) pchips.push([`Ward ${b.ward}`, PALETTE.block]);
  if (b.weak > 0) pchips.push([`Weak ${b.weak}`, '#b07fe8']);
  pchips.forEach(([label, colour], i) => {
    const cx = px - (pchips.length - 1) * 36 + i * 72;
    ctx.fillStyle = 'rgba(16,20,42,0.85)';
    rr(ctx, cx - 34, py + 24, 68, 20, 10); ctx.fill();
    text(ctx, label, cx, py + 35, 11, colour);
  });
  // energy orbs: big, glowing, impossible to miss
  for (let i = 0; i < PLAYER.energy; i += 1) {
    const ex = 148 + i * 52;
    const ey = H - 146;
    const lit = i < b.energy;
    if (lit) {
      ctx.save();
      ctx.shadowColor = 'rgba(255,209,102,0.9)';
      ctx.shadowBlur = 16 + Math.sin(run.time * 4 + i) * 4;
      ctx.fillStyle = PALETTE.energy;
      ctx.beginPath(); ctx.arc(ex, ey, 21, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = PALETTE.goldDeep; ctx.lineWidth = 2.5; ctx.stroke();
      drawIcon(ctx, 'bolt', ex, ey, 0.9, '#4a3200');
    } else {
      ctx.fillStyle = 'rgba(90,100,140,0.3)';
      ctx.beginPath(); ctx.arc(ex, ey, 21, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(167,177,216,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  text(ctx, `ENERGY ${b.energy} / ${PLAYER.energy}`, 200, H - 184, 16, PALETTE.energy);
  // incoming-damage warning pill above the hand
  if (threat > 0) {
    const danger = threat > b.block;
    const label = danger ? `⚠ INCOMING ${threat} — Block ${b.block}` : `Incoming ${threat} · Block ${b.block} covers it`;
    ctx.font = `700 15px ${FONT}`;
    const pw = ctx.measureText(label).width + 36;
    ctx.fillStyle = danger ? 'rgba(120,32,28,0.92)' : 'rgba(20,60,44,0.9)';
    ctx.strokeStyle = danger ? PALETTE.hp : PALETTE.good;
    ctx.lineWidth = 2;
    rr(ctx, 640 - pw / 2, 452, pw, 34, 17); ctx.fill(); ctx.stroke();
    text(ctx, label, 640, 470, 15, danger ? '#ffd9d2' : '#c9f5dd');
  }
  // draw + discard piles
  drawPile(ctx, DECK_RECT, b.drawPile.length, 'Draw');
  drawPile(ctx, DISCARD_RECT, b.discard.length, 'Discard');
  // hand
  const rects = handRects(run, ui);
  rects.forEach((rect, i) => {
    const card = b.hand[i];
    const def = cardDef(card);
    drawCard(ctx, card, rect, { dim: def.cost > b.energy, playable: def.cost <= b.energy, selected: b.selected === i });
    text(ctx, String(i + 1), rect.x + rect.w - 14, rect.y + 16, 12, PALETTE.muted);
  });
  if (b.selected >= 0 && b.enemies.filter((e) => e.hp > 0).length > 1) {
    text(ctx, 'Click a spirit to strike it', 640, 428, 16, PALETTE.gold);
  }
  // end turn
  ctx.fillStyle = ui.hoverEnd ? '#3d4a86' : '#2a3260';
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  rr(ctx, END_TURN_RECT.x, END_TURN_RECT.y, END_TURN_RECT.w, END_TURN_RECT.h, 12); ctx.fill(); ctx.stroke();
  text(ctx, 'END TURN', END_TURN_RECT.x + END_TURN_RECT.w / 2, END_TURN_RECT.y + 24, 18, PALETTE.text);
  text(ctx, '(E)', END_TURN_RECT.x + END_TURN_RECT.w / 2, END_TURN_RECT.y + 44, 12, PALETTE.muted);
  if (ui.showDeck) drawDeckView(ctx, run);
  // floaters: big outlined numbers that pop, then drift up and fade
  for (const f of b.floaters) {
    const age = run.time - f.born;
    if (age > 1.25) continue;
    const pop = age < 0.16 ? 0.6 + (age / 0.16) * 0.55 : 1.15 - Math.min(0.15, (age - 0.16) * 0.2);
    const size = (f.size || 30) * pop;
    ctx.globalAlpha = age > 0.85 ? 1 - (age - 0.85) / 0.4 : 1;
    ctx.font = `800 ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size / 7);
    ctx.strokeStyle = 'rgba(10,13,30,0.9)';
    const fy = f.y - age * 52;
    ctx.strokeText(f.text, f.x, fy);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, f.x, fy);
    ctx.globalAlpha = 1;
  }
  drawMessage(ctx, run);
}

/** Overlay listing every card in the deck, grouped with counts. */
function drawDeckView(ctx, run) {
  ctx.fillStyle = 'rgba(8,10,24,0.82)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 90, 600, 540);
  text(ctx, `Your deck — ${run.deck.length} cards`, 640, 130, 24, PALETTE.text, 'center', '700', TITLE_FONT);
  const groups = new Map();
  for (const card of run.deck) {
    const key = card.id + (card.up ? '+' : '');
    groups.set(key, (groups.get(key) || 0) + 1);
  }
  const rows = [...groups.entries()].sort((a, b) => b[1] - a[1]);
  rows.forEach(([key, count], i) => {
    const up = key.endsWith('+');
    const id = up ? key.slice(0, -1) : key;
    const def = cardDef({ id, up });
    const y = 176 + i * 30;
    const colour = def.type === TYPE.ATTACK ? PALETTE.attack : def.type === TYPE.SKILL ? PALETTE.skill : PALETTE.power;
    drawIcon(ctx, def.icon, 392, y, 0.62, colour);
    text(ctx, `${def.name}${up ? ' +' : ''}`, 420, y, 15, PALETTE.text, 'left');
    text(ctx, def.text, 600, y, 12.5, PALETTE.muted, 'left', '500');
    text(ctx, `x${count}`, 896, y, 15, PALETTE.gold, 'right');
  });
  text(ctx, 'Click anywhere or press D / Esc to close', 640, 600, 14, PALETTE.muted);
}

function drawPile(ctx, rect, count, label) {
  // stacked card-back look: two offset backs under the face
  for (let i = 2; i >= 1; i -= 1) {
    ctx.fillStyle = '#1b2145';
    ctx.strokeStyle = 'rgba(74,90,150,0.6)';
    ctx.lineWidth = 1.5;
    rr(ctx, rect.x + i * 3, rect.y - i * 3, rect.w, rect.h, 10); ctx.fill(); ctx.stroke();
  }
  const face = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  face.addColorStop(0, '#2e3868'); face.addColorStop(1, '#1d2447');
  ctx.fillStyle = face;
  ctx.strokeStyle = count > 0 ? PALETTE.gold : PALETTE.panelEdge;
  ctx.lineWidth = 2.5;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 10); ctx.fill(); ctx.stroke();
  drawIcon(ctx, 'peaks', rect.x + rect.w / 2, rect.y + 32, 1.15, PALETTE.gold);
  text(ctx, String(count), rect.x + rect.w / 2, rect.y + 64, 24, PALETTE.text);
  text(ctx, label, rect.x + rect.w / 2, rect.y + 88, 12, PALETTE.muted);
}

function drawMessage(ctx, run) {
  if (!run.message || run.time > run.messageUntil) return;
  ctx.font = `600 17px ${FONT}`;
  const w = ctx.measureText(run.message).width + 44;
  // Quiet screens keep their titles clear: the toast drops to the bottom there.
  const quiet = run.screen === SCREEN.REST || run.screen === SCREEN.SHRINE || run.screen === SCREEN.REWARD;
  const y = quiet ? 640 : 96;
  panel(ctx, 640 - w / 2, y, w, 42);
  text(ctx, run.message, 640, y + 22, 17, PALETTE.gold);
}

function nodeIcon(ctx, type, x, y, colour) {
  if (type === NODE.BATTLE) drawSwordIcon(ctx, x, y, 1.15, colour);
  else if (type === NODE.ELITE) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(0, -3, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-6, 4, 12, 7);
    ctx.fillStyle = '#10142a';
    ctx.beginPath(); ctx.arc(-4, -4, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -4, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (type === NODE.REST) {
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, 9); ctx.lineTo(11, -3); ctx.moveTo(-11, -3); ctx.lineTo(11, 9); ctx.stroke();
    ctx.fillStyle = '#f59e42';
    ctx.beginPath();
    ctx.moveTo(0, -14); ctx.quadraticCurveTo(7, -4, 0, 3); ctx.quadraticCurveTo(-7, -4, 0, -14);
    ctx.fill();
    ctx.restore();
  } else if (type === NODE.SHRINE) {
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = colour; ctx.lineWidth = 3;
    ctx.strokeRect(-11, -4, 22, 13);
    ctx.beginPath(); ctx.moveTo(-13, -4); ctx.lineTo(0, -13); ctx.lineTo(13, -4); ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(-3, -1, 6, 6);
    ctx.restore();
  } else if (type === NODE.BOSS) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-13, 8); ctx.lineTo(-13, -6); ctx.lineTo(-6, 1); ctx.lineTo(0, -11);
    ctx.lineTo(6, 1); ctx.lineTo(13, -6); ctx.lineTo(13, 8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawMap(ctx, run, ui) {
  drawBackdrop(ctx, run);
  panel(ctx, 16, 12, 360, 54);
  text(ctx, `HP ${run.hp} / ${run.maxHp}    Deck ${run.deck.length}    Score ${score(run)}`, 36, 40, 16, PALETTE.text, 'left');
  text(ctx, 'Choose your path up the mountain', 560, 44, 24, PALETTE.text, 'center', '700', TITLE_FONT);
  const reach = new Set(reachable(run).map((n) => n.id));
  // altitude labels down the left edge
  for (let r = 0; r < run.map.length; r += 1) {
    const y = 628 - r * 74;
    text(ctx, `ALT ${r + 1}`, 64, y, 12, r === run.map.length - 1 ? PALETTE.bad : PALETTE.muted);
    ctx.strokeStyle = 'rgba(167,177,216,0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 7]);
    ctx.beginPath(); ctx.moveTo(104, y); ctx.lineTo(1000, y); ctx.stroke();
    ctx.setLineDash([]);
  }
  // edges: the road already climbed glows gold, live choices shine
  for (const row of run.map) {
    for (const node of row) {
      const from = nodePos(run, node);
      for (const edgeId of node.edges) {
        const target = nodeById(run, edgeId);
        const to = nodePos(run, target);
        const live = run.at === node.id || (!run.at && node.row === 0);
        const climbed = node.visited && (target.visited || run.at === target.id);
        ctx.lineWidth = climbed ? 5 : live && reach.has(edgeId) ? 4 : 3;
        ctx.strokeStyle = climbed ? 'rgba(242,201,76,0.95)' : live && reach.has(edgeId) ? 'rgba(242,201,76,0.85)' : 'rgba(167,177,216,0.32)';
        ctx.beginPath();
        ctx.moveTo(from.x, from.y - 20);
        ctx.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2, to.x, to.y + 20);
        ctx.stroke();
      }
    }
  }
  // nodes: each ledge type wears its own colour
  const nodeFill = {
    [NODE.BATTLE]: '#5e3350', [NODE.ELITE]: '#4a3570', [NODE.REST]: '#2e5a44',
    [NODE.SHRINE]: '#5e4a24', [NODE.BOSS]: '#6e2430',
  };
  const nodeEdge = {
    [NODE.BATTLE]: '#ff9d8a', [NODE.ELITE]: '#c9a2ff', [NODE.REST]: '#6fe3a5',
    [NODE.SHRINE]: PALETTE.gold, [NODE.BOSS]: PALETTE.hp,
  };
  const nodeName = {
    [NODE.BATTLE]: 'Battle', [NODE.ELITE]: 'ELITE', [NODE.REST]: 'Camp',
    [NODE.SHRINE]: 'Shrine', [NODE.BOSS]: 'BOSS',
  };
  for (const row of run.map) {
    for (const node of row) {
      const { x, y } = nodePos(run, node);
      const isReach = reach.has(node.id);
      const isHere = run.at === node.id;
      const r = node.type === NODE.BOSS ? 37 : node.type === NODE.ELITE ? 26 : 23;
      if (node.type === NODE.BOSS) {
        ctx.strokeStyle = `rgba(229,83,75,${0.5 + Math.sin(run.time * 3) * 0.25})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, r + 9 + Math.sin(run.time * 3) * 3, 0, Math.PI * 2); ctx.stroke();
      }
      if (isReach) {
        ctx.fillStyle = `rgba(242,201,76,${0.22 + Math.sin(run.time * 3) * 0.08})`;
        ctx.beginPath(); ctx.arc(x, y, r + 9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = node.visited ? '#39406e' : nodeFill[node.type];
      ctx.strokeStyle = isHere ? PALETTE.good : isReach ? PALETTE.gold : nodeEdge[node.type];
      ctx.lineWidth = isReach || isHere ? 3.5 : 2.5;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      nodeIcon(ctx, node.type, x, y, node.visited ? PALETTE.muted : '#ffffff');
      if (node.visited && !isHere) {
        ctx.strokeStyle = PALETTE.good; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + r - 6, y - r + 2); ctx.lineTo(x + r + 1, y - r + 9); ctx.lineTo(x + r + 10, y - r - 4); ctx.stroke();
      }
      if (isHere) text(ctx, 'YOU', x, y - r - 14, 13, PALETTE.good);
      if (isReach) {
        ctx.font = `700 12px ${FONT}`;
        const lw = ctx.measureText(nodeName[node.type]).width + 16;
        ctx.fillStyle = 'rgba(13,17,38,0.9)';
        rr(ctx, x - lw / 2, y - r - 26, lw, 20, 10); ctx.fill();
        text(ctx, nodeName[node.type], x, y - r - 15, 12, nodeEdge[node.type]);
      }
      if (node.type === NODE.BOSS) text(ctx, 'THE TEMPEST MAW', x, y + r + 18, 15, PALETTE.bad);
    }
  }
  // legend
  panel(ctx, 1006, 150, 252, 252);
  text(ctx, 'The path ahead', 1132, 178, 17, PALETTE.text);
  const legend = [
    [NODE.BATTLE, 'Storm spirit', '#ff9d8a'],
    [NODE.ELITE, 'Elite — rare reward', '#c9a2ff'],
    [NODE.REST, 'Camp — heal or upgrade', '#6fe3a5'],
    [NODE.SHRINE, 'Frozen shrine', PALETTE.gold],
    [NODE.BOSS, 'Summit boss', PALETTE.hp],
  ];
  legend.forEach(([type, label, colour], i) => {
    nodeIcon(ctx, type, 1040, 216 + i * 36, colour);
    text(ctx, label, 1064, 216 + i * 36, 14, PALETTE.muted, 'left', '500');
  });
  text(ctx, 'Click a golden ledge', 1132, 382, 13, PALETTE.gold);
  // climber marker at base when starting
  if (!run.at) drawClimber(ctx, 150, 640, run.time, 0);
  drawMessage(ctx, run);
}

function drawReward(ctx, run, ui) {
  drawBackdrop(ctx, run, true);
  text(ctx, 'The spirits scatter!', 640, 90, 40, PALETTE.text, 'center', '700', TITLE_FONT);
  text(ctx, run.reward.elite ? 'An elite falls — choose a rare card' : 'Choose a card for your deck', 640, 140, 19, PALETTE.muted);
  text(ctx, `HP ${run.hp} / ${run.maxHp}    Deck ${run.deck.length}`, 640, 178, 16, PALETTE.text);
  rewardRects().forEach((rect, i) => {
    drawCard(ctx, run.reward.choices[i], rect, { selected: ui.hoverReward === i });
  });
  ctx.fillStyle = ui.hoverSkip ? '#3d4a86' : '#2a3260';
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  rr(ctx, SKIP_RECT.x, SKIP_RECT.y, SKIP_RECT.w, SKIP_RECT.h, 12); ctx.fill(); ctx.stroke();
  text(ctx, 'Skip — rest +6 HP', SKIP_RECT.x + SKIP_RECT.w / 2, SKIP_RECT.y + 27, 16, PALETTE.text);
  drawMessage(ctx, run);
}

function drawRest(ctx, run, ui) {
  drawBackdrop(ctx, run);
  // campfire
  ctx.fillStyle = 'rgba(245,158,66,0.2)';
  ctx.beginPath(); ctx.arc(640, 560, 120, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(596, 586); ctx.lineTo(684, 560); ctx.moveTo(596, 560); ctx.lineTo(684, 586); ctx.stroke();
  ctx.fillStyle = '#f59e42';
  const flick = Math.sin(run.time * 9) * 4;
  ctx.beginPath();
  ctx.moveTo(640, 500 + flick); ctx.quadraticCurveTo(664, 540, 640, 568); ctx.quadraticCurveTo(616, 540, 640, 500 + flick);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(640, 524 + flick); ctx.quadraticCurveTo(652, 546, 640, 562); ctx.quadraticCurveTo(628, 546, 640, 524 + flick);
  ctx.fill();
  drawClimber(ctx, 520, 596, run.time, 0);
  text(ctx, 'A sheltered camp', 640, 90, 38, PALETTE.text, 'center', '700', TITLE_FONT);
  text(ctx, `HP ${run.hp} / ${run.maxHp}`, 640, 132, 18, PALETTE.muted);
  if (!ui.restMode) {
    panel(ctx, REST_HEAL_RECT.x, REST_HEAL_RECT.y, REST_HEAL_RECT.w, REST_HEAL_RECT.h);
    drawIcon(ctx, 'tent', REST_HEAL_RECT.x + 160, REST_HEAL_RECT.y + 44, 1.6, PALETTE.good);
    text(ctx, 'Rest and eat', REST_HEAL_RECT.x + 160, REST_HEAL_RECT.y + 88, 22, PALETTE.text);
    text(ctx, `Heal ${Math.floor(run.maxHp * 0.3)} HP`, REST_HEAL_RECT.x + 160, REST_HEAL_RECT.y + 118, 16, PALETTE.good);
    panel(ctx, REST_UP_RECT.x, REST_UP_RECT.y, REST_UP_RECT.w, REST_UP_RECT.h);
    drawIcon(ctx, 'bolt', REST_UP_RECT.x + 160, REST_UP_RECT.y + 44, 1.6, PALETTE.gold);
    text(ctx, 'Sharpen your kit', REST_UP_RECT.x + 160, REST_UP_RECT.y + 88, 22, PALETTE.text);
    text(ctx, 'Upgrade one card', REST_UP_RECT.x + 160, REST_UP_RECT.y + 118, 16, PALETTE.gold);
  } else {
    text(ctx, 'Choose a card to upgrade', 640, 150, 22, PALETTE.gold);
    upgradeRects(run).forEach((rect, i) => {
      const card = run.deck[i];
      drawCard(ctx, card, rect, { dim: card.up, selected: ui.hoverUpgrade === i && !card.up });
    });
    text(ctx, 'Press Esc to go back', 640, 676, 14, PALETTE.muted);
  }
  drawMessage(ctx, run);
}

function drawShrine(ctx, run, ui) {
  drawBackdrop(ctx, run);
  // shrine stones
  ctx.fillStyle = '#39406e';
  rr(ctx, 560, 300, 34, 150, 6); ctx.fill();
  rr(ctx, 686, 300, 34, 150, 6); ctx.fill();
  rr(ctx, 540, 268, 200, 34, 8); ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(640, 350, 16 + Math.sin(run.time * 2.4) * 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(242,201,76,0.18)';
  ctx.beginPath(); ctx.arc(640, 350, 60, 0, Math.PI * 2); ctx.fill();
  drawClimber(ctx, 420, 486, run.time, 0);
  text(ctx, 'The Frozen Shrine', 640, 90, 38, PALETTE.text, 'center', '700', TITLE_FONT);
  wrapText(ctx, 'An old altar hums under the ice. Something ancient is listening.',
    640, 150, 620, 24, 17, PALETTE.muted);
  text(ctx, `HP ${run.hp} / ${run.maxHp}`, 640, 196, 16, PALETTE.text);
  const labels = [
    ['Offer blood', '-8 HP, gain a rare card'],
    ['Take supplies', '+12 HP'],
    ['Walk on', 'Leave it be'],
  ];
  SHRINE_RECTS.forEach((rect, i) => {
    ctx.fillStyle = ui.hoverShrine === i ? '#3d4a86' : '#2a3260';
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 12); ctx.fill(); ctx.stroke();
    text(ctx, labels[i][0], rect.x + rect.w / 2, rect.y + 22, 17, PALETTE.text);
    text(ctx, labels[i][1], rect.x + rect.w / 2, rect.y + 44, 13, PALETTE.muted);
  });
  drawMessage(ctx, run);
}

function drawTitle(ctx, run, ui) {
  drawBackdrop(ctx, run);
  drawMaw(ctx, 1010, 486, run.time);
  drawClimber(ctx, 250, 486, run.time, 0);
  text(ctx, 'STORMPEAK', 640, 104, 84, PALETTE.text, 'center', '700', TITLE_FONT);
  text(ctx, 'Deck of the Last Climber', 640, 158, 28, PALETTE.gold, 'center', '600', TITLE_FONT);
  panel(ctx, 390, 196, 500, 168);
  const lines = [
    'Climb eight ledges to the summit. Build your deck',
    'from the cards the mountain offers, read each spirit\'s',
    'intent, and spend your 3 energy wisely.',
    '',
    'Click a card to play it · click a spirit to target it',
    'Keys 1-8 play cards · E ends your turn',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 228 + i * 23, 15.5, i < 3 ? PALETTE.text : PALETTE.muted, 'center', '500'));
  // a fan of real cards: the deck is the game
  const fan = [
    { id: 'icewall', up: false },
    { id: 'finalpush', up: true },
    { id: 'aurora', up: false },
  ];
  fan.forEach((card, i) => {
    ctx.save();
    ctx.translate(640 + (i - 1) * 132, 512);
    ctx.rotate((i - 1) * 0.13);
    drawCard(ctx, card, { x: -74, y: -104, w: 148, h: 208 }, { playable: true });
    ctx.restore();
  });
  text(ctx, '22 cards · 8 ledges · 1 summit boss', 640, 648, 15, PALETTE.muted);
  const pulse = 0.6 + Math.sin(run.time * 3) * 0.4;
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Enter to climb', 640, 682, 22, PALETTE.gold);
  ctx.globalAlpha = 1;
  if (ui.best > 0) text(ctx, `Best score: ${ui.best}`, 640, 384, 16, PALETTE.muted);
}

/** Confetti raining over the summit, deterministic in time. */
function drawConfetti(ctx, time) {
  const colours = ['#f2c94c', '#e5534b', '#2ee6c8', '#7fd4ff', '#b07fe8', '#ffffff'];
  for (let i = 0; i < 130; i += 1) {
    const speed = 60 + hash01(i * 7) * 90;
    const x = hash01(i * 13) * W + Math.sin(time * 2 + i) * 14;
    const y = (hash01(i * 17) * H + time * speed) % (H + 24) - 12;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * (1 + hash01(i * 19) * 2) + i);
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = colours[i % colours.length];
    ctx.fillRect(-4, -2.5, 8, 5);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, x, y, r, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  if (filled) {
    ctx.shadowColor = 'rgba(242,201,76,0.9)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = PALETTE.gold;
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(167,177,216,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnd(ctx, run, ui, won) {
  drawBackdrop(ctx, run, won);
  if (won) drawConfetti(ctx, run.time);
  if (won) {
    // summit flag, planted left of the score panel
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(428, 470); ctx.lineTo(428, 356); ctx.stroke();
    ctx.fillStyle = PALETTE.hp;
    ctx.beginPath();
    ctx.moveTo(428, 356); ctx.lineTo(484, 370 + Math.sin(run.time * 4) * 3); ctx.lineTo(428, 386);
    ctx.closePath(); ctx.fill();
    drawClimber(ctx, 356, 486, run.time, 0);
    text(ctx, 'THE SUMMIT!', 640, 110, 56, PALETTE.text, 'center', '700', TITLE_FONT);
    text(ctx, 'The Tempest Maw breaks apart. Dawn spills over the peak.', 640, 158, 18, PALETTE.gold);
  } else {
    drawMaw(ctx, 900, 486, run.time);
    text(ctx, 'THE MOUNTAIN WINS', 640, 110, 50, PALETTE.bad, 'center', '700', TITLE_FONT);
    text(ctx, `The storm took you at altitude ${run.stats.floors} of 8.`, 640, 158, 18, PALETTE.muted);
  }
  if (won) {
    // star rating: a healthy, swift summit earns all three
    const stars = run.hp >= run.maxHp * 0.5 ? 3 : run.hp >= run.maxHp * 0.25 ? 2 : 1;
    for (let i = 0; i < 3; i += 1) drawStar(ctx, 640 + (i - 1) * 54, 188, i === 1 ? 26 : 21, i < stars);
  }
  panel(ctx, 440, 218, 400, 196);
  const rows = [
    ['Spirits slain', run.stats.kills],
    ['Elites felled', run.stats.elites],
    ['Turns fought', run.stats.turns],
    ['Cards taken', run.stats.cardsTaken],
    ['HP remaining', run.hp],
    ['FINAL SCORE', score(run)],
  ];
  rows.forEach(([label, value], i) => {
    const last = i === rows.length - 1;
    text(ctx, label, 480, 252 + i * 28, last ? 20 : 16, last ? PALETTE.gold : PALETTE.muted, 'left');
    text(ctx, String(value), 800, 252 + i * 28, last ? 24 : 16, last ? PALETTE.gold : PALETTE.text, 'right');
  });
  // final deck as rarity-coloured chips, grouped with counts
  text(ctx, 'Your deck:', 640, 446, 15, PALETTE.muted);
  const groups = new Map();
  for (const card of run.deck) {
    const key = card.id + (card.up ? '+' : '');
    groups.set(key, (groups.get(key) || 0) + 1);
  }
  const chips = [...groups.entries()].map(([key, count]) => {
    const up = key.endsWith('+');
    const def = cardDef({ id: up ? key.slice(0, -1) : key, up });
    return { label: `${def.name}${up ? ' +' : ''}${count > 1 ? ` ×${count}` : ''}`, colour: (RARITY[def.rarity] || RARITY.common).colour };
  });
  ctx.font = `600 13px ${FONT}`;
  const widths = chips.map((c) => ctx.measureText(c.label).width + 22);
  const totalW = widths.reduce((a, b) => a + b, 0) + (chips.length - 1) * 8;
  let chipX = 640 - Math.min(totalW, 1060) / 2;
  let chipY = 466;
  chips.forEach((chip, i) => {
    const cw = widths[i];
    if (chipX + cw > 1180) { chipX = 640 - Math.min(totalW, 1060) / 2; chipY += 34; }
    ctx.fillStyle = 'rgba(16,20,42,0.88)';
    ctx.strokeStyle = chip.colour;
    ctx.lineWidth = 2;
    rr(ctx, chipX, chipY, cw, 26, 13); ctx.fill(); ctx.stroke();
    text(ctx, chip.label, chipX + cw / 2, chipY + 14, 13, PALETTE.text);
    chipX += cw + 8;
  });
  const pulse = 0.6 + Math.sin(run.time * 3) * 0.4;
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Enter to climb again', 640, 580, 20, PALETTE.gold);
  ctx.globalAlpha = 1;
  if (ui.best > 0) text(ctx, `Best score: ${ui.best}`, 640, 620, 15, PALETTE.muted);
}

/** Draw the whole frame for the run's current screen. */
export function render(ctx, run, ui) {
  ctx.save();
  if (run.battle && run.battle.shake > 0.02) {
    const s = run.battle.shake * 7;
    ctx.translate((hash01(Math.floor(run.time * 40)) - 0.5) * s, (hash01(Math.floor(run.time * 40) + 9) - 0.5) * s);
  }
  switch (run.screen) {
    case SCREEN.TITLE: drawTitle(ctx, run, ui); break;
    case SCREEN.MAP: drawMap(ctx, run, ui); break;
    case SCREEN.BATTLE: drawBattle(ctx, run, ui); break;
    case SCREEN.REWARD: drawReward(ctx, run, ui); break;
    case SCREEN.REST: drawRest(ctx, run, ui); break;
    case SCREEN.SHRINE: drawShrine(ctx, run, ui); break;
    case SCREEN.VICTORY: drawEnd(ctx, run, ui, true); break;
    case SCREEN.DEFEAT: drawEnd(ctx, run, ui, false); break;
    default: drawTitle(ctx, run, ui);
  }
  ctx.restore();
}

/** Advance cosmetic timers (floaters, flashes, lunges, shake). */
export function tickCosmetics(run, dt) {
  run.time += dt;
  const b = run.battle;
  if (!b) return;
  b.shake = Math.max(0, b.shake - dt * 2.4);
  b.playerLunge = Math.max(0, (b.playerLunge || 0) - dt * 2.6);
  for (const enemy of b.enemies) {
    enemy.flash = Math.max(0, enemy.flash - dt * 3);
    enemy.lunge = Math.max(0, enemy.lunge - dt * 2.2);
    enemy.slash = Math.max(0, (enemy.slash || 0) - dt * 2.8);
  }
  b.floaters = b.floaters.filter((f) => run.time - f.born < 1.3);
}
