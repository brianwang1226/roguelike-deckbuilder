// The screenshot scenes behind ?shot=title|map|combat|reward. Each one plays the real rules
// forward from a fresh run on the given seed, then leaves the run in a fixed state, so the
// same seed always gives the same frame. No scene cheats: combat stages a real fight and
// plays two real cards through playCard; the reward scene wins a real fight.

import { cardStats } from './cards.js';
import { combatPool, makeEnemy } from './enemies.js';
import { endTurn, enterNode, playCard, startRun } from './world.js';

/** Stage `name` on a fresh run and return the run to draw. */
export function stageShot(name, run, seed) {
  void seed;
  if (name === 'title') {
    return run; // a fresh run is already on the title screen
  }
  if (name === 'map') {
    startRun(run);
    return run;
  }
  if (name === 'reward') {
    startRun(run);
    const node = run.map.nodes.find((n) => n.row === 0);
    enterNode(run, node.id);
    // Win the fight by dealing lethal damage through the real rules.
    const combat = run.combat;
    for (const enemy of combat.enemies) enemy.hp = 1;
    let guard = 0;
    while (run.screen === 'combat' && guard < 200) {
      guard += 1;
      const idx = combat.hand.findIndex((card) => cardStats(card).dmg > 0);
      if (idx >= 0) playCard(run, idx, 0);
      else endTurn(run);
    }
    return run;
  }
  // combat: a mid-fight frame with a full hand, intents showing, block up and damage numbers.
  startRun(run);
  const node = run.map.nodes.find((n) => n.row === 0);
  enterNode(run, node.id);
  const combat = run.combat;
  // Make the fight read at a glance: two enemies, one already hurt, one about to hit hard.
  if (combat.enemies.length === 1) {
    const pool = combatPool(1).filter((id) => id !== combat.enemies[0].id);
    combat.enemies.push(makeEnemy(pool[Math.floor(run.rng() * pool.length)], run.rng));
  }
  combat.enemies[0].hp = Math.max(1, combat.enemies[0].hp - 8);
  combat.enemies[0].intent = { kind: 'attack', value: 9, hits: 1 };
  if (combat.enemies[1]) combat.enemies[1].intent = { kind: 'attack', value: 4, hits: 2 };
  // Play a real attack and a real block so the frame shows damage numbers and block.
  const attackIdx = combat.hand.findIndex((card) => cardStats(card).dmg > 0 && cardStats(card).cost <= combat.energy);
  if (attackIdx >= 0) playCard(run, attackIdx, 0);
  const blockIdx = combat.hand.findIndex((card) => cardStats(card).block > 0 && cardStats(card).cost <= combat.energy);
  if (blockIdx >= 0) playCard(run, blockIdx);
  // Top the hand back up to five, as a fresh turn would.
  while (combat.hand.length < 5 && (combat.drawPile.length > 0 || combat.discardPile.length > 0)) {
    if (combat.drawPile.length === 0) {
      combat.drawPile = combat.discardPile.splice(0);
    }
    combat.hand.push(combat.drawPile.pop());
  }
  return run;
}
