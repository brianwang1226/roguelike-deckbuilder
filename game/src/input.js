// Keyboard and pointer input. One-shot presses (confirm, end turn, deck view, mute) are queued
// as bit flags and taken once by the loop, so a press between two frames is never lost and
// never counted twice. Pointer clicks are queued with their canvas coordinates.

export const ACTION_CONFIRM = 1;
export const ACTION_END_TURN = 2;
export const ACTION_DECK = 4;
export const ACTION_ESCAPE = 8;
export const ACTION_MUTE = 16;

const CONFIRM = new Set(['Space', 'Enter']);
const END_TURN = new Set(['KeyE']);
const DECK = new Set(['KeyD']);
const ESCAPE = new Set(['Escape']);
const MUTE = new Set(['KeyM']);
const CARD_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];

export function createInput(target) {
  let actions = 0;
  const clicks = [];
  let cardKey = -1;

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (END_TURN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_TURN;
    } else if (DECK.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DECK;
    } else if (ESCAPE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_ESCAPE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (CARD_KEYS.includes(event.code)) {
      if (!event.repeat) cardKey = CARD_KEYS.indexOf(event.code);
    } else return;
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: nothing held here needs it.
  window.addEventListener('blur', () => {
    actions = 0;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The queued pointer clicks since the last call, in CSS pixels relative to the canvas. */
    takeClicks() {
      return clicks.splice(0);
    },
    /** The number key (0-based hand index) pressed since the last call, or -1. */
    takeCardKey() {
      const taken = cardKey;
      cardKey = -1;
      return taken;
    },
  };
}
