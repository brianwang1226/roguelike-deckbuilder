// Drawing only: the run's state in, pixels out. The 1280x800 playfield is scaled to fit the
// window and centred, the margin filled with the backdrop colour. Every clickable thing the
// renderer paints is also recorded as a hotspot (logical coordinates), which main.js uses to
// turn pointer clicks into game actions. draw() returns the hotspot list for the frame.
import { FIELD, FONT, NODE_COLOR, PALETTE, TYPE_COLOR } from './config.js';
import { cardStats } from './cards.js';
import { RELICS } from './relics.js';
import {
  availableNodes,
  SCREEN_COMBAT, SCREEN_DEFEAT, SCREEN_EVENT, SCREEN_MAP, SCREEN_REST,
  SCREEN_REWARD, SCREEN_SHOP, SCREEN_TITLE, SCREEN_VICTORY,
} from './world.js';

const CARD_W = 148;
const CARD_H = 200;
const HAND_Y = 585;

const fonts = new Map();
function font(size, bold = false) {
  const key = `${bold ? 'b' : ''}${size}`;
  if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
  return fonts.get(key);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width <= maxWidth || line === '') line = trial;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** A small drawn icon for a card or creature, centred at (x, y) with radius r. */
function drawIcon(ctx, icon, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  if (icon === 'flame') {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.bezierCurveTo(x + r * 0.9, y - r * 0.2, x + r * 0.7, y + r * 0.6, x, y + r);
    ctx.bezierCurveTo(x - r * 0.7, y + r * 0.6, x - r * 0.9, y - r * 0.2, x, y - r);
    ctx.fill();
    ctx.fillStyle = '#ffd27f';
    ctx.beginPath();
    ctx.arc(x, y + r * 0.35, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'blade') {
    ctx.rotate(0.6);
    ctx.fillRect(x - r * 0.12, y - r, r * 0.24, r * 1.7);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.3, y + r * 0.7);
    ctx.lineTo(x + r * 0.3, y + r * 0.7);
    ctx.lineTo(x, y + r);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'spark' || icon === 'burst') {
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a + 0.35) * r * 0.4, y + Math.sin(a + 0.35) * r * 0.4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'shield') {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.8, y - r * 0.6);
    ctx.lineTo(x + r * 0.8, y + r * 0.2);
    ctx.quadraticCurveTo(x + r * 0.8, y + r * 0.8, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.8, y + r * 0.8, x - r * 0.8, y + r * 0.2);
    ctx.lineTo(x - r * 0.8, y - r * 0.6);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'heart') {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.8);
    ctx.bezierCurveTo(x - r * 1.1, y, x - r * 0.6, y - r, x, y - r * 0.3);
    ctx.bezierCurveTo(x + r * 0.6, y - r, x + r * 1.1, y, x, y + r * 0.8);
    ctx.fill();
  } else if (icon === 'cloud') {
    ctx.beginPath();
    ctx.arc(x - r * 0.4, y + r * 0.2, r * 0.45, 0, Math.PI * 2);
    ctx.arc(x + r * 0.1, y - r * 0.2, r * 0.55, 0, Math.PI * 2);
    ctx.arc(x + r * 0.5, y + r * 0.25, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'eye') {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14101c';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'thorn' || icon === 'lash') {
    ctx.beginPath();
    ctx.moveTo(x - r, y + r * 0.5);
    ctx.lineTo(x - r * 0.4, y - r * 0.5);
    ctx.lineTo(x, y + r * 0.5);
    ctx.lineTo(x + r * 0.4, y - r * 0.5);
    ctx.lineTo(x + r, y + r * 0.5);
    ctx.stroke();
  } else if (icon === 'boot') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y - r);
    ctx.lineTo(x + r * 0.5, y - r);
    ctx.lineTo(x + r * 0.5, y + r * 0.4);
    ctx.lineTo(x + r, y + r * 0.4);
    ctx.lineTo(x + r, y + r * 0.8);
    ctx.lineTo(x - r * 0.5, y + r * 0.8);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The creature's body: a coloured shape with eyes and a glyph-specific detail. */
function drawCreature(ctx, enemy, x, y, r) {
  ctx.save();
  ctx.fillStyle = enemy.color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.55, r * 0.8, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#14101c';
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.15, r * 0.13, 0, Math.PI * 2);
  ctx.arc(x + r * 0.32, y - r * 0.15, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath();
  ctx.arc(x - r * 0.28, y - r * 0.18, r * 0.05, 0, Math.PI * 2);
  ctx.arc(x + r * 0.36, y - r * 0.18, r * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#14101c';
  ctx.lineWidth = 3;
  if (enemy.glyph === 'imp' || enemy.glyph === 'knight' || enemy.glyph === 'king') {
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y - r * 0.7);
    ctx.lineTo(x - r * 0.3, y - r * 1.15);
    ctx.lineTo(x - r * 0.1, y - r * 0.65);
    ctx.closePath();
    ctx.moveTo(x + r * 0.6, y - r * 0.7);
    ctx.lineTo(x + r * 0.3, y - r * 1.15);
    ctx.lineTo(x + r * 0.1, y - r * 0.65);
    ctx.closePath();
    ctx.fill();
  } else if (enemy.glyph === 'bramble' || enemy.glyph === 'golem') {
    ctx.strokeStyle = '#2a4a1a';
    ctx.lineWidth = 4;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * r * 0.35, y - r * 0.8);
      ctx.lineTo(x + i * r * 0.35, y - r * 1.15);
      ctx.stroke();
    }
  } else if (enemy.glyph === 'wisp' || enemy.glyph === 'wraith') {
    ctx.strokeStyle = 'rgba(242,234,216,0.7)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y + r * 0.7);
    ctx.quadraticCurveTo(x - r * 0.2, y + r * 1.1, x + r * 0.1, y + r * 0.75);
    ctx.quadraticCurveTo(x + r * 0.4, y + r * 1.1, x + r * 0.6, y + r * 0.7);
    ctx.stroke();
  } else if (enemy.glyph === 'hound' || enemy.glyph === 'wolf') {
    ctx.fillStyle = enemy.color;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.55, y - r * 0.5);
    ctx.lineTo(x - r * 0.45, y - r * 1.05);
    ctx.lineTo(x - r * 0.1, y - r * 0.6);
    ctx.closePath();
    ctx.moveTo(x + r * 0.55, y - r * 0.5);
    ctx.lineTo(x + r * 0.45, y - r * 1.05);
    ctx.lineTo(x + r * 0.1, y - r * 0.6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let hotspots = [];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', bold = false) {
    ctx.font = font(size, bold);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(value), x, y);
  }

  function addHotspot(id, x, y, w, h, data = null) {
    hotspots.push({ id, x, y, w, h, data });
  }

  /** Convert CSS-pixel canvas coordinates (from a pointer event) to logical field coordinates. */
  function toLogical(cssX, cssY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = (cssX - rect.left) * ratio;
    const py = (cssY - rect.top) * ratio;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function drawButton(x, y, w, h, label, sub, enabled = true, hotId = null) {
    ctx.fillStyle = enabled ? '#3a2f52' : '#241d33';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = enabled ? PALETTE.gold : PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(label, x + w / 2, y + h / 2 + (sub ? 2 : 7), 20, enabled ? PALETTE.text : PALETTE.muted, 'center', true);
    if (sub) text(sub, x + w / 2, y + h - 12, 13, PALETTE.muted, 'center');
    if (hotId) addHotspot(hotId, x, y, w, h);
  }

  function drawHpBar(x, y, w, hp, maxHp, block) {
    ctx.fillStyle = PALETTE.hpBack;
    roundRect(ctx, x, y, w, 16, 4);
    ctx.fill();
    const frac = Math.max(0, hp / maxHp);
    ctx.fillStyle = PALETTE.hp;
    if (frac > 0) {
      roundRect(ctx, x, y, w * frac, 16, 4);
      ctx.fill();
    }
    text(`${hp} / ${maxHp}`, x + w / 2, y + 13, 12, PALETTE.text, 'center', true);
    if (block > 0) {
      ctx.fillStyle = PALETTE.block;
      ctx.beginPath();
      ctx.arc(x + w + 14, y + 8, 11, 0, Math.PI * 2);
      ctx.fill();
      text(block, x + w + 14, y + 12, 12, '#14101c', 'center', true);
    }
  }

  function drawStatusChips(x, y, stats) {
    const chips = [];
    if (stats.strength > 0) chips.push([`+${stats.strength} STR`, '#f2c94c']);
    if (stats.weak > 0) chips.push([`Weak ${stats.weak}`, '#c9a0e8']);
    if (stats.vuln > 0) chips.push([`Vuln ${stats.vuln}`, '#e8a0a0']);
    if (stats.thorns > 0) chips.push([`Thorns ${stats.thorns}`, '#7fd08a']);
    let cx = x;
    ctx.textBaseline = 'alphabetic';
    for (const [label, color] of chips) {
      ctx.font = font(12, true);
      const w = ctx.measureText(label).width + 14;
      ctx.fillStyle = '#241d33';
      roundRect(ctx, cx, y, w, 20, 10);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(label, cx + 7, y + 14, 12, color, 'left', true);
      cx += w + 6;
    }
    return cx;
  }

  function drawCard(card, x, y, w, h, opts = {}) {
    const stats = cardStats(card);
    const color = TYPE_COLOR[stats.type];
    const selected = opts.selected === true;
    const affordable = opts.affordable !== false;
    const raise = selected ? -22 : 0;
    ctx.save();
    if (!affordable) ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#2a2338';
    roundRect(ctx, x, y + raise, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.gold : color;
    ctx.lineWidth = selected ? 4 : 2;
    ctx.stroke();
    // Header band with the type colour.
    ctx.fillStyle = color;
    roundRect(ctx, x + 2, y + raise + 2, w - 4, 34, 8);
    ctx.fill();
    ctx.fillRect(x + 2, y + raise + 26, w - 4, 10);
    text(stats.name, x + w / 2, y + raise + 25, w >= 140 ? 15 : 12, '#14101c', 'center', true);
    // Cost orb.
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(x + 22, y + raise + 52, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#14101c';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(stats.cost, x + 22, y + raise + 57, 17, '#14101c', 'center', true);
    // Icon.
    drawIcon(ctx, stats.icon, x + w / 2 + 8, y + raise + 78, 24, color);
    // Rules text.
    const textSize = w >= 140 ? 13 : 11;
    ctx.font = font(textSize);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    const lines = wrapText(ctx, stats.text, w - 24);
    lines.forEach((line, i) => {
      ctx.fillText(line, x + 12, y + raise + 128 + i * (textSize + 4));
    });
    // Type tag and upgrade star.
    text(stats.type.toUpperCase(), x + w / 2, y + raise + h - 12, 11, PALETTE.muted, 'center', true);
    if (card.upgraded) text('+', x + w - 16, y + raise + 24, 22, PALETTE.gold, 'center', true);
    ctx.restore();
    if (opts.hotId) addHotspot(opts.hotId, x, y + raise, w, h, opts.data ?? null);
  }

  function drawTopBar(run) {
    ctx.fillStyle = '#1b1526';
    ctx.fillRect(0, 0, FIELD.width, 52);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 52, FIELD.width, 2);
    text('EMBER TRAIL', 24, 33, 18, PALETTE.gold, 'left', true);
    drawHpBar(180, 18, 180, run.hp, run.maxHp, run.combat ? run.combat.block : 0);
    text(`Gold ${run.gold}`, 430, 33, 18, PALETTE.gold, 'left', true);
    text(`Floor ${Math.max(1, run.floor)} / 10`, 560, 33, 16, PALETTE.muted, 'left');
    text(`Deck ${run.deck.length}`, 700, 33, 16, PALETTE.text, 'left');
    addHotspot('deck-view', 690, 12, 90, 28);
    // Relics, right side.
    let rx = FIELD.width - 24;
    for (let i = run.relics.length - 1; i >= 0; i -= 1) {
      const relic = RELICS[run.relics[i]];
      ctx.font = font(12, true);
      const w = ctx.measureText(relic.name).width + 16;
      rx -= w;
      ctx.fillStyle = '#3a2f52';
      roundRect(ctx, rx, 14, w, 24, 12);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 1;
      ctx.stroke();
      text(relic.name, rx + 8, 31, 12, PALETTE.gold, 'left', true);
      rx -= 8;
    }
  }

  function drawPanel(title, lines, prompt, extraHeight = 0) {
    const width = 640;
    const height = 150 + lines.length * 32 + 70 + extraHeight;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, width, height, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(title, FIELD.width / 2, y + 62, 40, PALETTE.text, 'center', true);
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 112 + i * 32, 19, PALETTE.muted, 'center'));
    if (prompt) text(prompt, FIELD.width / 2, y + height - 30, 18, PALETTE.gold, 'center');
    return { x, y, width, height };
  }

  // ------------------------------------------------------------ screens

  function drawTitle(run, best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // A field of drifting embers behind the title.
    for (let i = 0; i < 40; i += 1) {
      const ex = (i * 337) % FIELD.width;
      const ey = (i * 173) % FIELD.height;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(242,201,76,0.5)' : 'rgba(229,83,75,0.35)';
      ctx.beginPath();
      ctx.arc(ex, ey, 2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    drawIcon(ctx, 'flame', FIELD.width / 2, 190, 52, '#e5534b');
    text('EMBER TRAIL', FIELD.width / 2, 300, 72, PALETTE.text, 'center', true);
    text('A roguelike deckbuilder', FIELD.width / 2, 348, 26, PALETTE.gold, 'center');
    text('Carry the last ember through the Hollowwood. Fight, rest, trade,', FIELD.width / 2, 400, 19, PALETTE.muted, 'center');
    text('and face the Hollow King at the end of the trail.', FIELD.width / 2, 428, 19, PALETTE.muted, 'center');
    drawButton(FIELD.width / 2 - 130, 480, 260, 62, 'Begin the Run', 'or press Space', true, 'start');
    text('Click a card to play it · E ends your turn · D views your deck · M mutes', FIELD.width / 2, 580, 15, PALETTE.muted, 'center');
    if (best > 0) text(`Best run: ${best} floors cleared`, FIELD.width / 2, 612, 15, PALETTE.muted, 'center');
  }

  function drawMap(run) {
    drawTopBar(run);
    text('Choose your path', FIELD.width / 2, 92, 30, PALETTE.text, 'center', true);
    const available = new Set(run.map ? availableNodes(run).map((n) => n.id) : []);
    // Roads.
    ctx.strokeStyle = PALETTE.mapLine;
    ctx.lineWidth = 3;
    for (const [fromId, toId] of run.map.edges) {
      const a = run.map.nodes.find((n) => n.id === fromId);
      const b = run.map.nodes.find((n) => n.id === toId);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // Rooms.
    for (const node of run.map.nodes) {
      const color = NODE_COLOR[node.type];
      const isCurrent = run.map.current === node.id;
      const isAvail = available.has(node.id);
      const r = node.type === 'boss' ? 34 : 26;
      ctx.fillStyle = node.visited ? PALETTE.mapDone : PALETTE.mapNode;
      ctx.beginPath();
      ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isCurrent ? PALETTE.gold : isAvail ? PALETTE.mapAvail : color;
      ctx.lineWidth = isAvail || isCurrent ? 4 : 2;
      ctx.stroke();
      if (isAvail) {
        ctx.strokeStyle = 'rgba(242,201,76,0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(node.x, node.y, r + 7, 0, Math.PI * 2);
        ctx.stroke();
      }
      const label = { combat: '⚔', elite: '★', rest: '▲', shop: '$', event: '?', boss: '♛' }[node.type];
      text(label, node.x, node.y + 8, node.type === 'boss' ? 26 : 20, isAvail || isCurrent ? PALETTE.text : color, 'center', true);
      if (isAvail) addHotspot(`node:${node.id}`, node.x - r - 6, node.y - r - 6, (r + 6) * 2, (r + 6) * 2);
    }
    // Legend.
    const legend = [['⚔ Fight', '#e5534b'], ['★ Elite', '#d9a03c'], ['▲ Rest', '#7fd08a'], ['$ Shop', '#f2c94c'], ['? Event', '#b678e8'], ['♛ Boss', '#8e2f4f']];
    let lx = 330;
    legend.forEach(([label, color]) => {
      text(label, lx, 762, 16, color, 'left', true);
      lx += 150;
    });
    text('The trail ends at the Hollow King. Click a glowing room to enter it.', FIELD.width / 2, 726, 15, PALETTE.muted, 'center');
  }

  function enemySlot(combat, index) {
    const alive = combat.enemies.filter((e) => !e.dead);
    const aliveIndex = alive.indexOf(combat.enemies[index]);
    const n = alive.length;
    const cx = FIELD.width / 2 + (aliveIndex - (n - 1) / 2) * 260;
    return { x: cx, y: 330 };
  }

  function drawIntent(ctx2, enemy, x, y) {
    const intent = enemy.intent;
    if (!intent) return;
    let label = '';
    if (intent.kind === 'attack') label = intent.hits > 1 ? `${intent.value} x${intent.hits}` : `${intent.value}`;
    else if (intent.kind === 'block') label = `+${intent.value} block`;
    else if (intent.kind === 'buff') label = `+${intent.value} strength`;
    else if (intent.kind === 'debuff') label = intent.debuff === 'weak' ? `Weak ${intent.value}` : `Vulnerable ${intent.value}`;
    const icon = { attack: '⚔', block: '🛡', buff: '▲', debuff: '▼' }[intent.kind];
    ctx2.font = font(15, true);
    const w = ctx2.measureText(`${icon} ${label}`).width + 24;
    ctx2.fillStyle = '#241d33';
    roundRect(ctx2, x - w / 2, y, w, 30, 15);
    ctx2.fill();
    ctx2.strokeStyle = intent.kind === 'attack' ? '#e5534b' : intent.kind === 'block' ? '#6fb3e8' : '#f2c94c';
    ctx2.lineWidth = 2;
    ctx2.stroke();
    text(`${icon} ${label}`, x, y + 21, 15, PALETTE.text, 'center', true);
  }

  function drawCombat(run) {
    const combat = run.combat;
    drawTopBar(run);
    // Combat log, top-left under the bar.
    ctx.font = font(13);
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    run.log.slice(-4).forEach((line, i) => ctx.fillText(line, 24, 78 + i * 18));
    // Enemies.
    combat.enemies.forEach((enemy, index) => {
      if (enemy.dead) return;
      const slot = enemySlot(combat, index);
      drawIntent(ctx, enemy, slot.x, 150);
      text(enemy.name, slot.x, 205, 18, enemy.elite || enemy.boss ? PALETTE.gold : PALETTE.text, 'center', true);
      drawHpBar(slot.x - 80, 214, 160, enemy.hp, enemy.maxHp, enemy.block);
      drawCreature(ctx, enemy, slot.x, slot.y, enemy.boss ? 64 : 52);
      drawStatusChips(slot.x - 80, 400, enemy);
      if (combat.selected !== null) addHotspot(`enemy:${index}`, slot.x - 70, slot.y - 70, 140, 140);
    });
    // The player, bottom-left.
    ctx.fillStyle = '#b678e8';
    ctx.beginPath();
    ctx.arc(110, 470, 44, 0, Math.PI * 2);
    ctx.fill();
    drawIcon(ctx, 'flame', 110, 470, 24, '#f2ead8');
    text('Ember-Keeper', 110, 540, 14, PALETTE.text, 'center', true);
    drawHpBar(50, 552, 120, run.hp, run.maxHp, combat.block);
    drawStatusChips(50, 582, combat);
    if (combat.powers.length > 0) {
      const powerNames = { 'ember-heart': 'Ember Heart', 'burning-brand': 'Burning Brand', 'thorn-crown': 'Thorn Crown', 'kindle-spirit': 'Kindle Spirit' };
      text(`Powers: ${combat.powers.map((p) => powerNames[p] ?? p).join(', ')}`, 50, 622, 13, '#b678e8', 'left');
    }
    // Energy orb.
    ctx.fillStyle = '#1b3a52';
    ctx.beginPath();
    ctx.arc(110, 700, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.energy;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(`${combat.energy}`, 110, 709, 26, PALETTE.energy, 'center', true);
    text('energy', 110, 748, 12, PALETTE.muted, 'center');
    // End turn, draw and discard piles on the right, above the hand.
    drawButton(1090, 440, 160, 52, 'End Turn', 'E', true, 'end-turn');
    ctx.fillStyle = '#2a2338';
    roundRect(ctx, 1090, 505, 60, 76, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(combat.drawPile.length, 1120, 551, 20, PALETTE.text, 'center', true);
    text('draw', 1120, 574, 12, PALETTE.muted, 'center');
    addHotspot('draw-pile', 1090, 505, 60, 76);
    roundRect(ctx, 1170, 505, 60, 76, 8);
    ctx.fill();
    ctx.stroke();
    text(combat.discardPile.length, 1200, 551, 20, PALETTE.text, 'center', true);
    text('discard', 1200, 574, 12, PALETTE.muted, 'center');
    addHotspot('discard-pile', 1170, 505, 60, 76);
    // The hand: cards shrink to fit between the energy orb and the right edge.
    const n = combat.hand.length;
    const cardW = Math.min(CARD_W, Math.floor((1070 - (n - 1) * 10) / n));
    const totalW = n * cardW + (n - 1) * 10;
    let hx = Math.max(170, (FIELD.width - totalW) / 2);
    combat.hand.forEach((card, i) => {
      drawCard(card, hx, HAND_Y, cardW, CARD_H, {
        selected: combat.selected === i,
        affordable: cardStats(card).cost <= combat.energy,
        hotId: `card:${i}`,
      });
      hx += cardW + 10;
    });
    if (combat.selected !== null) {
      text('Choose an enemy to strike — or click the card again to cancel.', FIELD.width / 2, 560, 15, PALETTE.gold, 'center');
    }
    drawFloaters(run);
  }

  function drawFloaters(run) {
    for (const floater of run.floaters) {
      const age = floater.age;
      const alpha = age < 0.7 ? 1 : 1 - (age - 0.7) / 0.4;
      let x = 120;
      let y = 430;
      if (floater.target === 'enemy' && run.combat) {
        const slot = enemySlot(run.combat, floater.index);
        x = slot.x;
        y = slot.y - 60;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      text(floater.text, x, y - age * 50, 22, floater.color, 'center', true);
      ctx.restore();
    }
  }

  function drawReward(run) {
    drawTopBar(run);
    const reward = run.reward;
    text('Victory!', FIELD.width / 2, 120, 44, PALETTE.gold, 'center', true);
    text(`+${reward.gold} gold`, FIELD.width / 2, 158, 22, PALETTE.gold, 'center');
    if (reward.relic) text(`The elite drops a relic: ${RELICS[reward.relic].name}`, FIELD.width / 2, 188, 18, PALETTE.text, 'center');
    text('Choose a card to add to your deck:', FIELD.width / 2, 226, 20, PALETTE.text, 'center');
    const w = 170;
    const h = 236;
    const totalW = 3 * w + 2 * 24;
    let x = (FIELD.width - totalW) / 2;
    reward.cards.forEach((id, i) => {
      drawCard({ uid: 0, id, upgraded: false }, x, 260, w, h, { hotId: `reward:${i}` });
      x += w + 24;
    });
    drawButton(FIELD.width / 2 - 90, 540, 180, 52, 'Skip', 'keep your deck', true, 'reward-skip');
    text('A bigger deck is not always a better deck.', FIELD.width / 2, 630, 15, PALETTE.muted, 'center');
  }

  function drawShop(run) {
    drawTopBar(run);
    const shop = run.shop;
    text('Trail Shop', FIELD.width / 2, 110, 40, PALETTE.gold, 'center', true);
    text(`Your gold: ${run.gold}`, FIELD.width / 2, 146, 20, PALETTE.text, 'center');
    const w = 170;
    const h = 236;
    const totalW = 3 * w + 2 * 24;
    let x = (FIELD.width - totalW) / 2;
    shop.cards.forEach((item, i) => {
      if (!item.sold) {
        drawCard(item.card, x, 180, w, h, { hotId: `shop-card:${i}` });
        text(`${item.price} gold`, x + w / 2, 446, 18, run.gold >= item.price ? PALETTE.gold : PALETTE.bad, 'center', true);
      } else {
        ctx.fillStyle = '#241d33';
        roundRect(ctx, x, 180, w, h, 10);
        ctx.fill();
        text('SOLD', x + w / 2, 300, 20, PALETTE.muted, 'center', true);
      }
      x += w + 24;
    });
    const ry = 500;
    if (shop.relic) {
      if (!shop.relic.sold) {
        drawButton(340, ry, 300, 62, `${RELICS[shop.relic.id].name} — ${shop.relic.price}g`, RELICS[shop.relic.id].text, run.gold >= shop.relic.price, 'shop-relic');
      } else {
        text('Relic sold', 490, ry + 38, 18, PALETTE.muted, 'center');
      }
    }
    drawButton(680, ry, 260, 62, `Remove a card — ${shop.removePrice}g`, 'pick a card from your deck', run.gold >= shop.removePrice, 'shop-remove');
    drawButton(FIELD.width / 2 - 90, 600, 180, 52, 'Leave', 'back to the map', true, 'shop-leave');
  }

  function drawRest(run) {
    drawTopBar(run);
    const panel = drawPanel('Campfire', ['The trail is quiet here. The ember burns low and warm.'], null);
    drawButton(panel.x + 70, panel.y + panel.height - 130, 230, 64, 'Rest', `heal ${Math.floor(run.maxHp * 0.3)} HP`, true, 'rest-heal');
    drawButton(panel.x + panel.width - 300, panel.y + panel.height - 130, 230, 64, 'Upgrade a card', 'make one card stronger', true, 'rest-upgrade');
  }

  function drawEvent(run) {
    drawTopBar(run);
    const event = run.event;
    ctx.font = font(19);
    const lines = wrapText(ctx, event.text, 560);
    const panel = drawPanel(event.title, lines, null, event.choices.length * 76);
    event.choices.forEach((choice, i) => {
      drawButton(panel.x + 70, panel.y + 190 + i * 76, panel.width - 140, 62, choice.label, choice.sub, !(choice.needsGold && run.gold < choice.needsGold), `event:${i}`);
    });
  }

  function drawEnd(run, won, best) {
    drawTopBar(run);
    const title = won ? 'The Hollow King Falls' : 'The Ember Goes Out';
    const lines = [
      `Floors cleared: ${run.stats.floorsCleared}`,
      `Combats won: ${run.stats.combatsWon}   Elites slain: ${run.stats.elitesSlain}`,
      `Cards played: ${run.stats.cardsPlayed}   Damage dealt: ${run.stats.damageDealt}`,
      `Turns: ${run.stats.turns}   Gold earned: ${run.stats.goldEarned}`,
      won ? 'The Hollowwood is quiet again. The ember lives on.' : 'Another keeper will carry the ember next time.',
    ];
    drawPanel(title, lines, 'Press Space or click to play again');
    addHotspot('again', 0, 0, FIELD.width, FIELD.height);
    void best;
  }

  function drawOverlay(run) {
    const overlay = run.overlay;
    if (!overlay) return;
    ctx.fillStyle = 'rgba(10,8,16,0.85)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const list = overlay.kind === 'deck' ? run.deck : (run.combat ? run.combat.discardPile : []);
    const title = overlay.kind === 'deck'
      ? (overlay.mode === 'upgrade' ? 'Choose a card to upgrade' : overlay.mode === 'remove' ? 'Choose a card to remove' : 'Your deck')
      : 'Discard pile';
    text(title, FIELD.width / 2, 70, 30, PALETTE.text, 'center', true);
    const w = 120;
    const h = 168;
    const perRow = 7;
    const gap = 14;
    const totalW = perRow * w + (perRow - 1) * gap;
    let x0 = (FIELD.width - totalW) / 2;
    let y0 = 100;
    list.forEach((card, i) => {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      const x = x0 + col * (w + gap);
      const y = y0 + row * (h + gap);
      if (y + h > 720) return;
      if (overlay.mode === 'view') drawCard(card, x, y, w, h, {});
      else drawCard(card, x, y, w, h, { hotId: `overlay-card:${card.uid}` });
    });
    drawButton(FIELD.width / 2 - 70, 730, 140, 44, 'Close', 'Esc', true, 'overlay-close');
  }

  /** Paint one frame and return the hotspots the frame painted. */
  function draw(run, best) {
    hotspots = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const screen = run.screen;
    if (screen === SCREEN_TITLE) drawTitle(run, best);
    else if (screen === SCREEN_MAP) drawMap(run);
    else if (screen === SCREEN_COMBAT && run.combat) drawCombat(run);
    else if (screen === SCREEN_REWARD && run.reward) drawReward(run);
    else if (screen === SCREEN_SHOP && run.shop) drawShop(run);
    else if (screen === SCREEN_REST) drawRest(run);
    else if (screen === SCREEN_EVENT && run.event) drawEvent(run);
    else if (screen === SCREEN_VICTORY) drawEnd(run, true, best);
    else if (screen === SCREEN_DEFEAT) drawEnd(run, false, best);
    drawOverlay(run);
    return hotspots;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
