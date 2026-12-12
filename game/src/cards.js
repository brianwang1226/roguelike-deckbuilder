// The card pool: every card the run can offer, as data. A card's effect is a small descriptor
// the combat rules in world.js interpret, so a card never carries code of its own.
// Fields: dmg (per hit), hits, all (hits every enemy), block, draw, energy, strength, weak,
// vuln (vulnerable), thorns, heal, power (a power id applied on play), exhaust, retain,
// needsTarget (false for skills/powers that need no enemy).
//
// Upgrade values live in `up`: dmg/block/draw/energy/strength/weak/vuln/thorns/heal add to the
// base, cost replaces the base cost. `rarity` sets the reward weight and the shop price.

export const CARD_TYPES = ['attack', 'skill', 'power'];

export const CARDS = {
  'ember-jab': {
    name: 'Ember Jab', type: 'attack', cost: 1, rarity: 'common',
    text: 'Deal 6 damage.', dmg: 6, hits: 1,
    up: { dmg: 3 }, icon: 'flame',
  },
  'cinder-slash': {
    name: 'Cinder Slash', type: 'attack', cost: 1, rarity: 'common',
    text: 'Deal 9 damage.', dmg: 9, hits: 1,
    up: { dmg: 4 }, icon: 'blade',
  },
  'twin-sparks': {
    name: 'Twin Sparks', type: 'attack', cost: 1, rarity: 'common',
    text: 'Deal 3 damage twice.', dmg: 3, hits: 2,
    up: { dmg: 2 }, icon: 'spark',
  },
  'wildfire': {
    name: 'Wildfire', type: 'attack', cost: 2, rarity: 'uncommon',
    text: 'Deal 15 damage.', dmg: 15, hits: 1,
    up: { dmg: 6 }, icon: 'flame',
  },
  'ash-burst': {
    name: 'Ash Burst', type: 'attack', cost: 1, rarity: 'uncommon',
    text: 'Deal 6 damage to ALL enemies.', dmg: 6, hits: 1, all: true,
    up: { dmg: 3 }, icon: 'burst',
  },
  'piercing-flame': {
    name: 'Piercing Flame', type: 'attack', cost: 1, rarity: 'uncommon',
    text: 'Deal 7 damage. Apply 2 Vulnerable.', dmg: 7, hits: 1, vuln: 2,
    up: { dmg: 3, vuln: 1 }, icon: 'flame',
  },
  'smoke-lash': {
    name: 'Smoke Lash', type: 'attack', cost: 1, rarity: 'common',
    text: 'Deal 4 damage. Apply 2 Weak.', dmg: 4, hits: 1, weak: 2,
    up: { dmg: 3, weak: 1 }, icon: 'lash',
  },
  flare: {
    name: 'Flare', type: 'attack', cost: 0, rarity: 'common',
    text: 'Deal 3 damage. Draw 1 card.', dmg: 3, hits: 1, draw: 1,
    up: { dmg: 2, draw: 1 }, icon: 'spark',
  },
  backdraft: {
    name: 'Backdraft', type: 'attack', cost: 2, rarity: 'rare',
    text: 'Deal 9 damage. Deals 9 more if the enemy plans to attack.', dmg: 9, hits: 1, backdraft: true,
    up: { dmg: 4 }, icon: 'flame',
  },
  'ember-nova': {
    name: 'Ember Nova', type: 'attack', cost: 3, rarity: 'rare',
    text: 'Deal 24 damage.', dmg: 24, hits: 1,
    up: { dmg: 8 }, icon: 'burst',
  },
  'smoke-veil': {
    name: 'Smoke Veil', type: 'skill', cost: 1, rarity: 'common',
    text: 'Gain 6 Block.', block: 6,
    up: { block: 3 }, icon: 'shield',
  },
  'stone-stance': {
    name: 'Stone Stance', type: 'skill', cost: 1, rarity: 'common',
    text: 'Gain 10 Block.', block: 10,
    up: { block: 4 }, icon: 'shield',
  },
  'quick-step': {
    name: 'Quick Step', type: 'skill', cost: 0, rarity: 'common',
    text: 'Gain 4 Block. Draw 1 card.', block: 4, draw: 1,
    up: { block: 3, draw: 1 }, icon: 'boot',
  },
  stoking: {
    name: 'Stoking', type: 'skill', cost: 0, rarity: 'uncommon',
    text: 'Gain 1 Energy. Draw 1 card. Exhaust.', energy: 1, draw: 1, exhaust: true,
    up: { energy: 1 }, icon: 'flame',
  },
  'fan-flames': {
    name: 'Fan the Flames', type: 'skill', cost: 1, rarity: 'uncommon',
    text: 'Gain 2 Strength.', strength: 2,
    up: { strength: 1 }, icon: 'flame',
  },
  mend: {
    name: 'Mend', type: 'skill', cost: 1, rarity: 'common',
    text: 'Heal 6 HP.', heal: 6,
    up: { heal: 4 }, icon: 'heart',
  },
  'ashen-ward': {
    name: 'Ashen Ward', type: 'skill', cost: 1, rarity: 'uncommon',
    text: 'Gain 5 Block. Gain 3 Thorns.', block: 5, thorns: 3,
    up: { block: 3, thorns: 2 }, icon: 'shield',
  },
  'smoke-screen': {
    name: 'Smoke Screen', type: 'skill', cost: 1, rarity: 'uncommon',
    text: 'Apply 3 Weak to ALL enemies.', weak: 3, all: true,
    up: { weak: 2 }, icon: 'cloud',
  },
  'ember-sight': {
    name: 'Ember Sight', type: 'skill', cost: 0, rarity: 'uncommon',
    text: 'Draw 2 cards. Exhaust.', draw: 2, exhaust: true,
    up: { draw: 1 }, icon: 'eye',
  },
  'steady-breath': {
    name: 'Steady Breath', type: 'skill', cost: 1, rarity: 'common',
    text: 'Gain 9 Block. This card stays in your hand.', block: 9, retain: true,
    up: { block: 4 }, icon: 'shield',
  },
  'ember-heart': {
    name: 'Ember Heart', type: 'power', cost: 1, rarity: 'uncommon',
    text: 'At the start of your turn, gain 4 Block.', power: 'ember-heart',
    up: { cost: 0 }, icon: 'heart',
  },
  'thorn-crown': {
    name: 'Thorn Crown', type: 'power', cost: 2, rarity: 'uncommon',
    text: 'Gain 6 Thorns.', power: 'thorn-crown',
    up: { cost: 1 }, icon: 'thorn',
  },
  'kindle-spirit': {
    name: 'Kindle Spirit', type: 'power', cost: 1, rarity: 'rare',
    text: 'Gain 3 Strength.', power: 'kindle-spirit',
    up: { cost: 0 }, icon: 'flame',
  },
  'burning-brand': {
    name: 'Burning Brand', type: 'power', cost: 2, rarity: 'rare',
    text: 'At the end of your turn, deal 4 damage to ALL enemies.', power: 'burning-brand',
    up: { cost: 1 }, icon: 'burst',
  },
};

export const CARD_IDS = Object.keys(CARDS);

/** Rarity weights for card rewards and shop stock. */
const RARITY_WEIGHT = { common: 10, uncommon: 5, rare: 2 };

/** The effective numbers of a card instance (base plus its upgrade). */
export function cardStats(card) {
  const def = CARDS[card.id];
  const up = card.upgraded ? def.up : {};
  const get = (key, base) => (def[key] ?? 0) + (up[key] ?? 0) || base;
  return {
    def,
    name: def.name + (card.upgraded ? '+' : ''),
    type: def.type,
    cost: up.cost ?? def.cost,
    dmg: get('dmg', 0),
    hits: def.hits ?? 0,
    all: !!def.all,
    block: get('block', 0),
    draw: get('draw', 0),
    energy: get('energy', 0),
    strength: get('strength', 0),
    weak: get('weak', 0),
    vuln: get('vuln', 0),
    thorns: get('thorns', 0),
    heal: get('heal', 0),
    power: def.power ?? null,
    exhaust: !!def.exhaust,
    retain: !!def.retain,
    backdraft: !!def.backdraft,
    text: def.text,
    icon: def.icon,
    rarity: def.rarity,
  };
}

/** A fresh card instance: a unique id, the definition id, and whether it is upgraded. */
let nextUid = 1;
export function makeCard(id, upgraded = false) {
  return { uid: nextUid += 1, id, upgraded };
}

/** The price of a card in the shop, by rarity. */
export function cardPrice(card) {
  const base = { common: 45, uncommon: 68, rare: 95 }[CARDS[card.id].rarity];
  return base + (card.upgraded ? 25 : 0);
}

/** Draw `count` card ids for a reward, weighted by rarity, without repeats. */
export function rollRewardCards(random, count) {
  const pool = CARD_IDS.slice();
  const picked = [];
  const bag = [];
  for (const id of pool) {
    const weight = RARITY_WEIGHT[CARDS[id].rarity];
    for (let i = 0; i < weight; i += 1) bag.push(id);
  }
  while (picked.length < count && bag.length > 0) {
    const id = bag[Math.floor(random() * bag.length)];
    if (!picked.includes(id)) picked.push(id);
  }
  return picked;
}
