// Relics: run-long treasures that change the rules. Each one is data with a short description;
// the effects themselves are applied by world.js hooks (on combat start, on turn start,
// on combat end, in the shop), keyed by the relic id, so the list stays easy to read.

export const RELICS = {
  'ember-charm': {
    name: 'Ember Charm', text: 'Gain +1 Energy on the first turn of each combat.',
  },
  'ashen-plating': {
    name: 'Ashen Plating', text: 'Start each combat with 7 Block.',
  },
  'thorn-vest': {
    name: 'Thorn Vest', text: 'Gain 3 Thorns at the start of each combat.',
  },
  'lucky-coin': {
    name: 'Lucky Coin', text: 'Gain 12 extra gold after each combat.',
  },
  'blood-ember': {
    name: 'Blood Ember', text: 'Heal 4 HP after each combat.',
  },
  whetstone: {
    name: 'Whetstone', text: 'Your attacks deal +2 damage.',
  },
  'smoke-charm': {
    name: 'Smoke Charm', text: 'Draw 1 extra card each turn.',
  },
  'gilded-ember': {
    name: 'Gilded Ember', text: 'Shop prices are 25% cheaper.',
  },
};

export const RELIC_IDS = Object.keys(RELICS);

/** The price of a relic in the shop (before the Gilded Ember discount). */
export function relicPrice() {
  return 140;
}
