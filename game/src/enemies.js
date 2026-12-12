// The creatures of the Hollowwood: every enemy type, its health, and how it picks its intent.
// An intent is what the enemy will do on its next turn, shown to the player before it acts:
// attack (a number, or several hits), block, buff (gain strength), or debuff (weak / vulnerable).
// Each enemy's `chooseIntent` is pure: it takes the seeded random, the enemy, and the turn
// number, and returns { kind, value, hits }.

export const INTENT_ATTACK = 'attack';
export const INTENT_BLOCK = 'block';
export const INTENT_BUFF = 'buff';
export const INTENT_DEBUFF = 'debuff';

function attack(value, hits = 1) {
  return { kind: INTENT_ATTACK, value, hits };
}
function block(value) {
  return { kind: INTENT_BLOCK, value };
}
function buff(value) {
  return { kind: INTENT_BUFF, value };
}
function debuff(kind, value) {
  return { kind: INTENT_DEBUFF, value, debuff: kind };
}

export const ENEMIES = {
  'ash-mite': {
    name: 'Ash Mite', hp: [16, 20], color: '#b0785a', glyph: 'mite', elite: false,
    chooseIntent(random, _enemy, turn) {
      if (turn === 1) return attack(5);
      return random() < 0.6 ? attack(4 + Math.floor(random() * 3)) : block(6);
    },
  },
  'cinder-imp': {
    name: 'Cinder Imp', hp: [20, 24], color: '#d96a3c', glyph: 'imp', elite: false,
    chooseIntent(random, _enemy, turn) {
      if (turn === 1) return debuff('weak', 1);
      return random() < 0.7 ? attack(6 + Math.floor(random() * 2)) : debuff('weak', 1);
    },
  },
  'thorn-bramble': {
    name: 'Thorn Bramble', hp: [24, 28], color: '#6a9a4a', glyph: 'bramble', elite: false,
    thorns: 3,
    chooseIntent(random, _enemy, turn) {
      if (turn % 3 === 0) return block(9);
      return attack(5 + Math.floor(random() * 2));
    },
  },
  'smoke-wisp': {
    name: 'Smoke Wisp', hp: [18, 22], color: '#9a8fc0', glyph: 'wisp', elite: false,
    chooseIntent(random, _enemy, turn) {
      if (turn === 1) return debuff('vuln', 2);
      return random() < 0.5 ? attack(4) : debuff('vuln', 1);
    },
  },
  'frost-hound': {
    name: 'Frost Hound', hp: [28, 32], color: '#7fb3d9', glyph: 'hound', elite: false,
    chooseIntent(random, _enemy, turn) {
      if (turn % 2 === 0) return attack(3, 3);
      return attack(7);
    },
  },
  'hollow-wolf': {
    name: 'Hollow Wolf', hp: [32, 36], color: '#8a7a6a', glyph: 'wolf', elite: false,
    chooseIntent(random, _enemy, turn) {
      if (turn === 1) return buff(2);
      return random() < 0.65 ? attack(8 + Math.floor(random() * 3)) : buff(1);
    },
  },
  'winter-wraith': {
    name: 'Winter Wraith', hp: [26, 30], color: '#cfe8f2', glyph: 'wraith', elite: false,
    chooseIntent(random, _enemy, turn) {
      if (turn === 1) return debuff('weak', 2);
      return random() < 0.6 ? attack(7) : debuff('vuln', 1);
    },
  },
  'ember-knight': {
    name: 'Ember Knight', hp: [52, 58], color: '#d9a03c', glyph: 'knight', elite: true,
    chooseIntent(random, _enemy, turn) {
      if (turn === 1) return buff(2);
      const roll = random();
      if (roll < 0.45) return attack(10 + Math.floor(random() * 3));
      if (roll < 0.7) return block(10);
      return attack(4, 2);
    },
  },
  'ashen-golem': {
    name: 'Ashen Golem', hp: [64, 72], color: '#8a8a7a', glyph: 'golem', elite: true,
    thorns: 2,
    chooseIntent(random, _enemy, turn) {
      if (turn % 3 === 1) return attack(14);
      if (turn % 3 === 2) return block(12);
      return attack(6, 2);
    },
  },
  'hollow-king': {
    name: 'The Hollow King', hp: [92, 98], color: '#8e2f4f', glyph: 'king', elite: false, boss: true,
    chooseIntent(random, enemy, turn) {
      const enraged = enemy.hp <= enemy.maxHp / 2;
      if (turn === 1) return buff(3);
      if (enraged) {
        const roll = random();
        if (roll < 0.4) return attack(4, 4);
        if (roll < 0.7) return attack(12);
        return buff(2);
      }
      const roll = random();
      if (roll < 0.5) return attack(10 + Math.floor(random() * 3));
      if (roll < 0.75) return block(10);
      return debuff('vuln', 2);
    },
  },
};

export const ENEMY_IDS = Object.keys(ENEMIES);

/** Which enemies can appear on a normal combat of this floor (1-based). */
export function combatPool(floor) {
  const pool = ['ash-mite', 'cinder-imp', 'smoke-wisp'];
  if (floor >= 2) pool.push('thorn-bramble', 'frost-hound');
  if (floor >= 4) pool.push('hollow-wolf', 'winter-wraith');
  if (floor >= 6) pool.push('frost-hound', 'hollow-wolf');
  return pool;
}

export function elitePool() {
  return ['ember-knight', 'ashen-golem'];
}

/** A fresh enemy instance with rolled health and its first intent chosen. */
export function makeEnemy(id, random, turn = 1) {
  const def = ENEMIES[id];
  const maxHp = def.hp[0] + Math.floor(random() * (def.hp[1] - def.hp[0] + 1));
  const enemy = {
    id, name: def.name, color: def.color, glyph: def.glyph, elite: !!def.elite, boss: !!def.boss,
    hp: maxHp, maxHp, block: 0, strength: 0, weak: 0, vuln: 0, thorns: def.thorns ?? 0,
    intent: null, turn, dead: false,
  };
  enemy.intent = def.chooseIntent(random, enemy, turn);
  return enemy;
}

/** Choose the enemy's next intent (called at the start of the player's turn). */
export function chooseIntent(random, enemy) {
  enemy.intent = ENEMIES[enemy.id].chooseIntent(random, enemy, enemy.turn);
}
