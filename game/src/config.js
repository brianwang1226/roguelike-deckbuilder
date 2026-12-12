// Every tuning number and colour in one place. The playfield is a fixed 1280x800 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800 };

export const PLAYER = {
  maxHp: 62,
  startGold: 45,
  startEnergy: 3,
  handSize: 5,
  startDeck: ['ember-jab', 'ember-jab', 'ember-jab', 'ember-jab', 'smoke-veil', 'smoke-veil', 'smoke-veil', 'cinder-slash', 'quick-step', 'flare'],
};

export const RUN = {
  mapRows: 10, // rows 0..8 of rooms, row 9 is the rest camp, row 10 is the boss
  bossFloor: 10,
  combatGold: [14, 22],
  eliteGold: [26, 36],
  shopCardPrice: [38, 62],
  shopRelicPrice: [120, 170],
  removePrice: 75,
  restHeal: 0.3,
};

export const PALETTE = {
  backdrop: '#14101c',
  panel: '#221c30',
  panelEdge: '#4a3f63',
  text: '#f2ead8',
  muted: '#a89ec0',
  gold: '#f2c94c',
  hp: '#e5534b',
  hpBack: '#3a2028',
  block: '#6fb3e8',
  energy: '#7fd4ff',
  attack: '#e5534b',
  skill: '#6fb3e8',
  power: '#b678e8',
  enemy: '#c96a4a',
  elite: '#d9a03c',
  boss: '#8e2f4f',
  mapLine: '#5c4f7d',
  mapNode: '#3a2f52',
  mapAvail: '#f2c94c',
  mapDone: '#7a6a9a',
  good: '#7fd08a',
  bad: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Card type colours, for the card header band and the type tag. */
export const TYPE_COLOR = { attack: '#e5534b', skill: '#6fb3e8', power: '#b678e8' };

/** Node type colours on the map. */
export const NODE_COLOR = {
  combat: '#e5534b',
  elite: '#d9a03c',
  rest: '#7fd08a',
  shop: '#f2c94c',
  event: '#b678e8',
  boss: '#8e2f4f',
};

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'ember-trail.best';
