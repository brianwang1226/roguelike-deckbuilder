# Ember Trail

A roguelike deckbuilder game for the make.fun bounty
[Make the best roguelike deckbuilder game](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600).

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/brianwang1226/roguelike-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/brianwang1226/roguelike-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

Carry the last ember through the Hollowwood. Every run is a branching trail
of rooms — fights, elites, shops, rest camps and strange events — ending at
the Hollow King. You fight with a deck: five cards a hand, three energy a
turn, and enemies that show you their intent before they strike, so every
turn is a plan. Win a fight to pick a new card; find relics that bend the
rules; die and the trail starts over with a new map.

## Play

Run with `node main.ts` to hand the game in (it writes game/, screenshots/
and dossier.json to `/output`), or play it locally:

```
node serve.ts
# open http://localhost:8080
```

Click a card to play it (click an enemy to aim it) · E — end turn ·
1–8 — play a card from your hand · D — view your deck · Esc — close a panel ·
M — mute.

Sounds are synthesised WebAudio; no audio files, no network, no library.

## The deck

24 original cards across attacks, skills and powers: multi-hit sparks,
block that pays off, draw and energy tricks, Weak and Vulnerable, Thorns,
Retain and Exhaust, and powers that build an engine turn after turn. Eight
relics (extra energy, starting block, thorns, cheaper shops) and nine enemy
types plus the Hollow King, who changes his attacks below half health.

## Structure

- `game/src/config.js` — tuning, palette, layout
- `game/src/random.js` — seeded randomness
- `game/src/cards.js` — the card pool and upgrades
- `game/src/enemies.js` — enemy types, intents and AI
- `game/src/relics.js` — run-long relics
- `game/src/world.js` — the rules: map, combat, rewards, shop, rest, events
- `game/src/input.js` — keyboard and mouse input
- `game/src/audio.js` — synthesised sounds
- `game/src/render.js` — all drawing: map, combat, cards, screens
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — boot and game loop
