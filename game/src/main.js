// Boot and the one loop: input is read every frame, the world advances in real time (floating
// damage numbers), and the renderer paints what is there. The game moves between screens:
// title, map, combat, reward, shop, rest, event, victory and defeat.
//
// ?seed=N fixes the run. ?shot=title|map|combat|reward (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { cardStats } from './cards.js';
import {
  buyShopCard, buyShopRelic, chooseEvent, chooseReward, closeOverlay, createRun,
  endTurn, enterNode, leaveShop, openOverlay, overlayCardClick, playCard,
  restHeal, restUpgrade, startRun, step,
  SCREEN_COMBAT, SCREEN_DEFEAT, SCREEN_MAP, SCREEN_TITLE, SCREEN_VICTORY,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_DECK, ACTION_END_TURN, ACTION_ESCAPE, ACTION_MUTE, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const run = createRun(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  stageShot(name, run, seed);
  let painted = 0;
  function paint() {
    renderer.draw(run, readBest());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let best = readBest();
  let last = performance.now();
  let hotspots = [];

  function announce(message) {
    status.textContent = message;
  }

  function refreshBest() {
    if (run.stats.floorsCleared > best) {
      best = run.stats.floorsCleared;
      saveBest(best);
    }
  }

  /** Play a hand card: attacks and targeted skills need an enemy, the rest play at once. */
  function clickHandCard(index) {
    const combat = run.combat;
    if (!combat) return;
    const card = combat.hand[index];
    if (!card) return;
    const stats = cardStats(card);
    if (stats.cost > combat.energy) {
      announce('Not enough energy.');
      return;
    }
    const needsTarget = stats.dmg > 0 || stats.weak > 0 || stats.vuln > 0;
    if (needsTarget && !stats.all) {
      if (combat.selected === index) {
        combat.selected = null; // click again to cancel
        return;
      }
      combat.selected = index;
      announce(`${stats.name}: choose an enemy.`);
      return;
    }
    if (playCard(run, index)) {
      audio.playCard();
      if (stats.dmg > 0) audio.hit();
      if (stats.block > 0) audio.block();
    }
  }

  function clickEnemy(index) {
    const combat = run.combat;
    if (!combat || combat.selected === null) return;
    const handIndex = combat.selected;
    const stats = cardStats(combat.hand[handIndex]);
    if (playCard(run, handIndex, index)) {
      audio.playCard();
      if (stats.dmg > 0) audio.hit();
    }
  }

  function handleClick(hotspot) {
    const id = hotspot.id;
    audio.unlock();
    if (run.overlay) {
      if (id === 'overlay-close') { closeOverlay(run); audio.click(); return; }
      if (id.startsWith('overlay-card:')) {
        const uid = Number(id.slice('overlay-card:'.length));
        if (overlayCardClick(run, uid)) { audio.coin(); announce('Done.'); }
        return;
      }
      return; // clicks outside the overlay do nothing while it is open
    }
    if (id === 'start') {
      startRun(run);
      audio.turn();
      announce('The trail begins. Choose your first room.');
    } else if (id === 'again') {
      const fresh = createRun(Math.floor(Math.random() * 4294967296));
      Object.assign(run, fresh);
      run.screen = SCREEN_TITLE;
      announce('Ember Trail. Press Space or click to start.');
    } else if (id.startsWith('node:')) {
      if (enterNode(run, id.slice(5))) audio.turn();
    } else if (id.startsWith('card:')) {
      clickHandCard(Number(id.slice(5)));
    } else if (id.startsWith('enemy:')) {
      clickEnemy(Number(id.slice(6)));
    } else if (id === 'end-turn') {
      if (endTurn(run)) {
        audio.turn();
        refreshBest();
        if (run.screen === SCREEN_DEFEAT) audio.lose();
      }
    } else if (id === 'draw-pile') {
      openOverlay(run, 'deck', 'view');
      audio.click();
    } else if (id === 'discard-pile') {
      openOverlay(run, 'discard', 'view');
      audio.click();
    } else if (id === 'deck-view') {
      openOverlay(run, 'deck', 'view');
      audio.click();
    } else if (id.startsWith('reward:')) {
      if (chooseReward(run, Number(id.slice(7)))) { audio.coin(); announce('Card added to your deck.'); }
    } else if (id === 'reward-skip') {
      chooseReward(run, -1);
      audio.click();
    } else if (id.startsWith('shop-card:')) {
      if (buyShopCard(run, Number(id.slice(10)))) audio.coin();
    } else if (id === 'shop-relic') {
      if (buyShopRelic(run)) audio.coin();
    } else if (id === 'shop-remove') {
      openOverlay(run, 'deck', 'remove');
      audio.click();
    } else if (id === 'shop-leave') {
      leaveShop(run);
      audio.click();
    } else if (id === 'rest-heal') {
      if (restHeal(run)) audio.heal();
    } else if (id === 'rest-upgrade') {
      if (restUpgrade(run)) audio.click();
    } else if (id.startsWith('event:')) {
      if (chooseEvent(run, Number(id.slice(6)))) audio.coin();
    }
    if (run.screen === SCREEN_VICTORY) {
      refreshBest();
      audio.win();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_ESCAPE) {
      if (run.overlay) closeOverlay(run);
      return;
    }
    if (actions & ACTION_DECK) {
      if (!run.overlay && (run.screen === SCREEN_MAP || run.screen === SCREEN_COMBAT)) {
        openOverlay(run, 'deck', 'view');
      } else if (run.overlay) closeOverlay(run);
      return;
    }
    if (actions & ACTION_END_TURN && run.screen === SCREEN_COMBAT && !run.overlay) {
      if (endTurn(run)) {
        audio.turn();
        refreshBest();
        if (run.screen === SCREEN_DEFEAT) audio.lose();
      }
    }
    if (actions & ACTION_CONFIRM) {
      if (run.screen === SCREEN_TITLE) {
        startRun(run);
        audio.turn();
        announce('The trail begins. Choose your first room.');
      } else if (run.screen === SCREEN_VICTORY || run.screen === SCREEN_DEFEAT) {
        const fresh = createRun(Math.floor(Math.random() * 4294967296));
        Object.assign(run, fresh);
        run.screen = SCREEN_TITLE;
      }
    }
    const cardKey = input.takeCardKey();
    if (cardKey >= 0 && run.screen === SCREEN_COMBAT && !run.overlay) clickHandCard(cardKey);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    handleActions();
    for (const click of input.takeClicks()) {
      const logical = renderer.toLogical(click.x, click.y);
      // The last hotspot painted is on top.
      for (let i = hotspots.length - 1; i >= 0; i -= 1) {
        const h = hotspots[i];
        if (logical.x >= h.x && logical.x <= h.x + h.w && logical.y >= h.y && logical.y <= h.y + h.h) {
          handleClick(h);
          break;
        }
      }
    }
    step(run, dt);
    hotspots = renderer.draw(run, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) last = performance.now();
  });

  announce('Ember Trail. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// The test harness reads the run through this handle.
window.__game = run;
