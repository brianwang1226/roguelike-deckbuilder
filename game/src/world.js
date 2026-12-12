// The rules of Ember Trail, with no drawing and no browser in it: the run, the branching map,
// combat (energy, hand, block, intents, powers), rewards, shop, rest sites and events.
// Every function that changes the run takes the run as its first argument, so the headless
// tests can drive the real rules directly. Nothing here touches the DOM or the clock.

import { PLAYER, RUN } from './config.js';
import { createRandom, pick, rollInt, shuffle } from './random.js';
import { CARDS, cardPrice, cardStats, makeCard, rollRewardCards } from './cards.js';
import { chooseIntent, combatPool, elitePool, makeEnemy } from './enemies.js';
import { RELIC_IDS, RELICS, relicPrice } from './relics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_MAP = 'map';
export const SCREEN_COMBAT = 'combat';
export const SCREEN_REWARD = 'reward';
export const SCREEN_SHOP = 'shop';
export const SCREEN_REST = 'rest';
export const SCREEN_EVENT = 'event';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_DEFEAT = 'defeat';

const NODE_TYPES = ['combat', 'combat', 'combat', 'combat', 'combat', 'event', 'event', 'shop', 'shop', 'rest', 'rest', 'elite'];

function hasRelic(run, id) {
  return run.relics.includes(id);
}

function addFloater(run, target, index, text, color) {
  run.floaters.push({ target, index, text, color, age: 0 });
  if (run.floaters.length > 24) run.floaters.shift();
}

function log(run, message) {
  run.log.push(message);
  if (run.log.length > 6) run.log.shift();
}

/** A fresh run: full health, the starter deck, no relics, on the title screen. */
export function createRun(seed) {
  const rng = createRandom(seed);
  const run = {
    seed, rng,
    screen: SCREEN_TITLE,
    hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, gold: PLAYER.startGold,
    deck: PLAYER.startDeck.map((id) => makeCard(id)),
    relics: [],
    map: null,
    floor: 0,
    combat: null,
    reward: null,
    shop: null,
    rest: null,
    event: null,
    overlay: null,
    floaters: [],
    log: [],
    stats: { combatsWon: 0, elitesSlain: 0, cardsPlayed: 0, damageDealt: 0, turns: 0, goldEarned: 0, floorsCleared: 0 },
    bossBeaten: false,
  };
  return run;
}

// ---------------------------------------------------------------- map

function nodeTypeForRow(random, row) {
  if (row === 0) return 'combat';
  if (row >= 3 && random() < 0.1) return 'elite';
  return pick(NODE_TYPES, random);
}

function buildMap(random) {
  const nodes = [];
  const edges = [];
  const rows = RUN.mapRows; // rows 0..8 rooms, 9 rest camp, 10 boss
  for (let row = 0; row <= RUN.bossFloor; row += 1) {
    let count;
    let types;
    if (row === RUN.bossFloor) { count = 1; types = ['boss']; }
    else if (row === RUN.bossFloor - 1) { count = 1; types = ['rest']; }
    else if (row === 0) { count = 3; types = ['combat', 'combat', 'combat']; }
    else { count = random() < 0.5 ? 2 : 3; types = Array.from({ length: count }, () => nodeTypeForRow(random, row)); }
    for (let i = 0; i < count; i += 1) {
      const x = count === 1 ? 640 : 300 + (i * 680) / (count - 1) + (random() * 60 - 30);
      nodes.push({
        id: `r${row}n${i}`, row, type: types[i],
        x: Math.round(x), y: 140 + row * 50,
        visited: false,
      });
    }
  }
  // Connect each row to the next: every node reaches 1-2 nodes ahead, and every node
  // ahead has at least one road leading into it, so the map never strands the player.
  for (let row = 0; row < RUN.bossFloor; row += 1) {
    const from = nodes.filter((n) => n.row === row);
    const to = nodes.filter((n) => n.row === row + 1);
    for (const node of from) {
      const targets = shuffle(to.slice(), random).slice(0, 1 + (random() < 0.5 ? 1 : 0));
      for (const target of targets) edges.push([node.id, target.id]);
    }
    for (const target of to) {
      if (!edges.some((e) => e[1] === target.id)) {
        edges.push([pick(from, random).id, target.id]);
      }
    }
  }
  return { nodes, edges, current: null };
}

/** Start a run: build the map and show it. */
export function startRun(run) {
  run.map = buildMap(run.rng);
  run.screen = SCREEN_MAP;
  log(run, 'The trail begins. Choose your first room.');
}

/** The rooms the player may enter now: the first row, or the roads out of the current room. */
export function availableNodes(run) {
  if (!run.map) return [];
  if (run.map.current === null) return run.map.nodes.filter((n) => n.row === 0);
  const next = run.map.edges.filter((e) => e[0] === run.map.current).map((e) => e[1]);
  return run.map.nodes.filter((n) => next.includes(n.id));
}

function nodeById(run, id) {
  return run.map.nodes.find((n) => n.id === id);
}

/** Enter a room the map offers. Returns false when the room is not reachable. */
export function enterNode(run, nodeId) {
  if (!availableNodes(run).some((n) => n.id === nodeId)) return false;
  const node = nodeById(run, nodeId);
  node.visited = true;
  run.map.current = nodeId;
  run.floor = node.row + 1;
  run.stats.floorsCleared += 1;
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    startCombat(run, node);
  } else if (node.type === 'shop') {
    openShop(run);
  } else if (node.type === 'rest') {
    run.rest = { used: false };
    run.screen = SCREEN_REST;
  } else if (node.type === 'event') {
    openEvent(run);
  }
  return true;
}

// ---------------------------------------------------------------- combat

function aliveEnemies(combat) {
  return combat.enemies.filter((e) => !e.dead);
}

function drawCards(run, count) {
  const combat = run.combat;
  for (let i = 0; i < count; i += 1) {
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = shuffle(combat.discardPile.splice(0), run.rng);
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

function startTurn(run) {
  const combat = run.combat;
  combat.turn += 1;
  run.stats.turns += 1;
  combat.block = 0;
  combat.energy = PLAYER.startEnergy + (combat.turn === 1 && hasRelic(run, 'ember-charm') ? 1 : 0);
  const drawCount = PLAYER.handSize + (hasRelic(run, 'smoke-charm') ? 1 : 0) - combat.hand.length;
  drawCards(run, Math.max(0, drawCount));
  if (combat.powers.includes('ember-heart')) combat.block += 4;
  for (const enemy of aliveEnemies(combat)) {
    enemy.turn = combat.turn;
    chooseIntent(run.rng, enemy);
  }
}

/** Open a fight in `node` (combat, elite or boss). */
export function startCombat(run, node) {
  const floor = node.row + 1;
  const enemies = [];
  if (node.type === 'boss') {
    enemies.push(makeEnemy('hollow-king', run.rng));
  } else if (node.type === 'elite') {
    enemies.push(makeEnemy(pick(elitePool(), run.rng), run.rng));
    enemies.push(makeEnemy(pick(combatPool(floor), run.rng), run.rng));
  } else {
    const pool = combatPool(floor);
    const count = floor >= 6 ? (run.rng() < 0.4 ? 3 : 2) : floor >= 3 ? (run.rng() < 0.5 ? 2 : 1) : 1;
    for (let i = 0; i < count; i += 1) enemies.push(makeEnemy(pick(pool, run.rng), run.rng));
  }
  run.combat = {
    nodeId: node.id, type: node.type, floor, enemies,
    hand: [], drawPile: shuffle(run.deck.slice(), run.rng), discardPile: [], exhaustPile: [],
    energy: PLAYER.startEnergy, turn: 0,
    block: 0, strength: 0, weak: 0, vuln: 0, thorns: 0,
    powers: [], selected: null, over: false, won: false,
  };
  if (hasRelic(run, 'ashen-plating')) run.combat.block = 7;
  if (hasRelic(run, 'thorn-vest')) run.combat.thorns = 3;
  run.screen = SCREEN_COMBAT;
  run.floaters = [];
  startTurn(run);
  log(run, `${enemies.map((e) => e.name).join(' and ')} block the trail.`);
}

/** Deal `raw` damage to one enemy, through its block, with strength / weak / vulnerable. */
export function dealDamageToEnemy(run, enemy, raw, opts = {}) {
  const combat = run.combat;
  let dmg = raw + combat.strength + (hasRelic(run, 'whetstone') ? 2 : 0);
  if (combat.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  dmg = Math.max(0, dmg);
  const absorbed = Math.min(enemy.block, dmg);
  enemy.block -= absorbed;
  const dealt = dmg - absorbed;
  enemy.hp = Math.max(0, enemy.hp - dealt);
  run.stats.damageDealt += dealt;
  if (dealt > 0) addFloater(run, 'enemy', combat.enemies.indexOf(enemy), `-${dealt}`, '#ffd27f');
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.dead = true;
    log(run, `${enemy.name} falls.`);
  }
  // Striking a thorny creature hurts the striker, once per card played.
  if (!opts.fromThorns && enemy.thorns > 0 && !enemy.dead) {
    dealDamageToPlayer(run, enemy.thorns, { fromThorns: true, attacker: enemy });
  }
  return dealt;
}

/** Deal `raw` damage to the player, through block, with vulnerable. */
export function dealDamageToPlayer(run, raw, opts = {}) {
  const combat = run.combat;
  let dmg = raw;
  if (combat.vuln > 0) dmg = Math.floor(dmg * 1.5);
  dmg = Math.max(0, dmg);
  const absorbed = Math.min(combat.block, dmg);
  combat.block -= absorbed;
  const dealt = dmg - absorbed;
  run.hp = Math.max(0, run.hp - dealt);
  if (dealt > 0) addFloater(run, 'player', 0, `-${dealt}`, '#ff8a7a');
  if (opts.attacker && combat.thorns > 0 && !opts.fromThorns && !opts.attacker.dead) {
    dealDamageToEnemy(run, opts.attacker, combat.thorns, { fromThorns: true });
  }
  if (run.hp <= 0) {
    run.screen = SCREEN_DEFEAT;
    run.combat.over = true;
    log(run, 'The ember goes out.');
  }
  return dealt;
}

function checkCombatEnd(run) {
  const combat = run.combat;
  if (!combat || combat.over) return;
  if (run.hp <= 0) return; // defeat already set
  if (aliveEnemies(combat).length === 0) {
    combat.over = true;
    combat.won = true;
    run.stats.combatsWon += 1;
    if (combat.type === 'elite') run.stats.elitesSlain += 1;
    const goldRoll = combat.type === 'elite'
      ? rollInt(run.rng, RUN.eliteGold[0], RUN.eliteGold[1])
      : rollInt(run.rng, RUN.combatGold[0], RUN.combatGold[1]);
    const bonus = hasRelic(run, 'lucky-coin') ? 12 : 0;
    const gold = goldRoll + bonus;
    run.gold += gold;
    run.stats.goldEarned += gold;
    if (hasRelic(run, 'blood-ember')) run.hp = Math.min(run.maxHp, run.hp + 4);
    if (combat.type === 'boss') {
      run.bossBeaten = true;
      run.screen = SCREEN_VICTORY;
      run.combat = null;
      return;
    }
    const unowned = RELIC_IDS.filter((id) => !hasRelic(run, id));
    run.reward = {
      cards: rollRewardCards(run.rng, 3),
      gold,
      relic: combat.type === 'elite' && unowned.length > 0 ? pick(unowned, run.rng) : null,
    };
    run.combat = null;
    run.screen = SCREEN_REWARD;
    log(run, `Victory! +${gold} gold.`);
  }
}

/** Play the card at `handIndex` on enemy `targetIndex` (first living enemy when omitted). */
export function playCard(run, handIndex, targetIndex = null) {
  const combat = run.combat;
  if (!combat || combat.over) return false;
  const card = combat.hand[handIndex];
  if (!card) return false;
  const stats = cardStats(card);
  if (stats.cost > combat.energy) return false;
  const targets = aliveEnemies(combat);
  if (targets.length === 0) return false;
  let target = null;
  if (stats.dmg > 0 || stats.weak > 0 || stats.vuln > 0) {
    target = targetIndex === null ? targets[0] : combat.enemies[targetIndex];
    if (!target || target.dead) return false;
  }
  combat.energy -= stats.cost;
  run.stats.cardsPlayed += 1;

  if (stats.dmg > 0) {
    const hitList = stats.all ? targets : [target];
    for (const enemy of hitList) {
      for (let hit = 0; hit < stats.hits; hit += 1) {
        let dmg = stats.dmg;
        if (stats.backdraft && enemy.intent && enemy.intent.kind === 'attack') dmg += 9;
        dealDamageToEnemy(run, enemy, dmg, { fromThorns: hit > 0 });
      }
    }
  }
  if (stats.block > 0) {
    combat.block += stats.block;
    addFloater(run, 'player', 0, `+${stats.block} block`, '#6fb3e8');
  }
  if (stats.weak > 0) {
    const list = stats.all ? targets : [target];
    for (const enemy of list) {
      enemy.weak += stats.weak;
      addFloater(run, 'enemy', combat.enemies.indexOf(enemy), 'Weak', '#c9a0e8');
    }
  }
  if (stats.vuln > 0) {
    const list = stats.all ? targets : [target];
    for (const enemy of list) {
      enemy.vuln += stats.vuln;
      addFloater(run, 'enemy', combat.enemies.indexOf(enemy), 'Vulnerable', '#e8a0a0');
    }
  }
  if (stats.strength > 0) combat.strength += stats.strength;
  if (stats.thorns > 0) combat.thorns += stats.thorns;
  if (stats.heal > 0) {
    run.hp = Math.min(run.maxHp, run.hp + stats.heal);
    addFloater(run, 'player', 0, `+${stats.heal} HP`, '#7fd08a');
  }
  if (stats.power) {
    if (stats.power === 'thorn-crown') combat.thorns += 6;
    else if (stats.power === 'kindle-spirit') combat.strength += 3;
    else if (!combat.powers.includes(stats.power)) combat.powers.push(stats.power);
  }
  if (stats.draw > 0) drawCards(run, stats.draw);
  if (stats.energy > 0) combat.energy += stats.energy;

  // The card leaves the hand: exhausted cards are gone for the fight, the rest are discarded.
  combat.hand.splice(handIndex, 1);
  if (stats.exhaust) combat.exhaustPile.push(card);
  else combat.discardPile.push(card);
  combat.selected = null;
  checkCombatEnd(run);
  return true;
}

/** End the player's turn: powers tick, enemies act on their intents, a new turn starts. */
export function endTurn(run) {
  const combat = run.combat;
  if (!combat || combat.over) return false;
  // Burning Brand burns at the end of the turn, before the enemies move.
  if (combat.powers.includes('burning-brand')) {
    for (const enemy of aliveEnemies(combat)) dealDamageToEnemy(run, enemy, 4, { fromThorns: true });
    checkCombatEnd(run);
    if (!run.combat || run.combat.over) return true;
  }
  // Cards that do not say Retain leave the hand.
  const kept = combat.hand.filter((card) => cardStats(card).retain);
  const dropped = combat.hand.filter((card) => !cardStats(card).retain);
  combat.discardPile.push(...dropped);
  combat.hand = kept;
  if (combat.weak > 0) combat.weak -= 1;
  if (combat.vuln > 0) combat.vuln -= 1;

  for (const enemy of aliveEnemies(combat)) {
    enemy.block = 0; // block clears at the start of the creature's own turn
    const intent = enemy.intent;
    if (!intent) continue;
    if (intent.kind === 'attack') {
      for (let hit = 0; hit < intent.hits; hit += 1) {
        let dmg = intent.value + enemy.strength;
        if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
        dealDamageToPlayer(run, dmg, { attacker: enemy });
        if (run.hp <= 0) break;
      }
      log(run, `${enemy.name} strikes for ${intent.value}${intent.hits > 1 ? ` x${intent.hits}` : ''}.`);
    } else if (intent.kind === 'block') {
      enemy.block += intent.value;
      addFloater(run, 'enemy', combat.enemies.indexOf(enemy), `+${intent.value} block`, '#6fb3e8');
    } else if (intent.kind === 'buff') {
      enemy.strength += intent.value;
      addFloater(run, 'enemy', combat.enemies.indexOf(enemy), `+${intent.value} strength`, '#f2c94c');
    } else if (intent.kind === 'debuff') {
      if (intent.debuff === 'weak') {
        combat.weak += intent.value;
        addFloater(run, 'player', 0, 'Weak', '#c9a0e8');
      } else {
        combat.vuln += intent.value;
        addFloater(run, 'player', 0, 'Vulnerable', '#e8a0a0');
      }
    }
    if (enemy.weak > 0) enemy.weak -= 1;
    if (enemy.vuln > 0) enemy.vuln -= 1;
    if (run.hp <= 0) break;
  }
  if (run.hp <= 0) return true;
  // An enemy can die on the player's thorns during its own attack, so the win must be
  // checked here too, before a new turn starts against an empty room.
  checkCombatEnd(run);
  if (!run.combat || run.combat.over) return true;
  startTurn(run);
  return true;
}

// ---------------------------------------------------------------- rewards, shop, rest, events

/** Take reward card `index` (-1 to skip), then return to the map. */
export function chooseReward(run, index) {
  if (!run.reward) return false;
  if (index >= 0 && index < run.reward.cards.length) {
    run.deck.push(makeCard(run.reward.cards[index]));
  }
  if (run.reward.relic) run.relics.push(run.reward.relic);
  run.reward = null;
  run.screen = SCREEN_MAP;
  return true;
}

function shopDiscount(run) {
  return hasRelic(run, 'gilded-ember') ? 0.75 : 1;
}

function openShop(run) {
  const discount = shopDiscount(run);
  const cards = rollRewardCards(run.rng, 3).map((id) => {
    const card = makeCard(id);
    return { card, price: Math.round(cardPrice(card) * discount), sold: false };
  });
  const unowned = RELIC_IDS.filter((id) => !hasRelic(run, id));
  run.shop = {
    cards,
    relic: unowned.length > 0 ? { id: pick(unowned, run.rng), price: Math.round(relicPrice() * discount), sold: false } : null,
    removePrice: Math.round(RUN.removePrice * discount),
  };
  run.screen = SCREEN_SHOP;
}

export function buyShopCard(run, index) {
  if (!run.shop || !run.shop.cards[index] || run.shop.cards[index].sold) return false;
  const item = run.shop.cards[index];
  if (run.gold < item.price) return false;
  run.gold -= item.price;
  run.deck.push(item.card);
  item.sold = true;
  return true;
}

export function buyShopRelic(run) {
  if (!run.shop || !run.shop.relic || run.shop.relic.sold) return false;
  if (run.gold < run.shop.relic.price) return false;
  run.gold -= run.shop.relic.price;
  run.relics.push(run.shop.relic.id);
  run.shop.relic.sold = true;
  return true;
}

/** Leave the shop and return to the map. */
export function leaveShop(run) {
  run.shop = null;
  run.screen = SCREEN_MAP;
  return true;
}

/** Rest: heal 30% of max HP. */
export function restHeal(run) {
  if (!run.rest || run.rest.used) return false;
  run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * RUN.restHeal));
  run.rest.used = true;
  run.rest = null;
  run.screen = SCREEN_MAP;
  return true;
}

/** Rest: open the deck to pick a card to upgrade. */
export function restUpgrade(run) {
  if (!run.rest || run.rest.used) return false;
  run.overlay = { kind: 'deck', mode: 'upgrade' };
  return true;
}

const EVENTS = [
  {
    id: 'peddler',
    title: 'The Hooded Peddler',
    text: 'A peddler by the trail opens a cloth of strange relics. "One for the road, ember-keeper?"',
    choices: [
      { label: 'Buy a relic — 30 gold', sub: 'Gain a random relic', needsGold: 30, apply(run) { run.gold -= 30; const unowned = RELIC_IDS.filter((id) => !hasRelic(run, id)); if (unowned.length > 0) run.relics.push(pick(unowned, run.rng)); } },
      { label: 'Walk on', sub: 'Nothing changes', apply() {} },
    ],
  },
  {
    id: 'spring',
    title: 'The Ashen Spring',
    text: 'A spring bubbles up through grey ash. Its water smells of smoke and rain.',
    choices: [
      { label: 'Drink deep', sub: 'Heal 12 HP', apply(run) { run.hp = Math.min(run.maxHp, run.hp + 12); } },
      { label: 'Bottle the water', sub: 'Gain 6 max HP', apply(run) { run.maxHp += 6; run.hp += 6; } },
    ],
  },
  {
    id: 'shrine',
    title: 'The Old Shrine',
    text: 'A shrine of black stone, its candle long dead. Something in it still listens.',
    choices: [
      { label: 'Offer 6 HP', sub: 'Gain 45 gold', apply(run) { run.hp = Math.max(1, run.hp - 6); run.gold += 45; } },
      { label: 'Kneel and pray', sub: 'Gain a random card', apply(run) { run.deck.push(makeCard(pick(Object.keys(CARDS), run.rng))); } },
    ],
  },
];

function openEvent(run) {
  const def = pick(EVENTS, run.rng);
  run.event = { id: def.id, title: def.title, text: def.text, choices: def.choices };
  run.screen = SCREEN_EVENT;
}

/** Take event choice `index` (returns false when the player cannot afford it). */
export function chooseEvent(run, index) {
  if (!run.event || !run.event.choices[index]) return false;
  const choice = run.event.choices[index];
  if (choice.needsGold && run.gold < choice.needsGold) return false;
  choice.apply(run);
  run.event = null;
  run.screen = SCREEN_MAP;
  return true;
}

// ---------------------------------------------------------------- overlays

/** Open the deck or discard pile viewer. `mode` is view, upgrade (rest) or remove (shop). */
export function openOverlay(run, kind, mode = 'view') {
  run.overlay = { kind, mode };
}

/** Close whatever overlay is open. */
export function closeOverlay(run) {
  run.overlay = null;
}

/** Click a card in the deck overlay: upgrade it (rest) or remove it (shop, costs gold). */
export function overlayCardClick(run, uid) {
  if (!run.overlay) return false;
  const mode = run.overlay.mode;
  if (mode === 'view') return false;
  const index = run.deck.findIndex((c) => c.uid === uid);
  if (index < 0) return false;
  if (mode === 'upgrade') {
    run.deck[index].upgraded = true;
    run.rest.used = true;
    run.rest = null;
    run.overlay = null;
    run.screen = SCREEN_MAP;
    return true;
  }
  if (mode === 'remove') {
    if (!run.shop || run.gold < run.shop.removePrice) return false;
    run.gold -= run.shop.removePrice;
    run.deck.splice(index, 1);
    run.overlay = null;
    return true;
  }
  return false;
}

/** Advance the floating damage numbers. */
export function step(run, dt) {
  for (const floater of run.floaters) floater.age += dt;
  run.floaters = run.floaters.filter((f) => f.age < 1.1);
}
