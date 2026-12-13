# Stormpeak — Deck of the Last Climber

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/UpTo1M/emberdeep-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/UpTo1M/emberdeep-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A complete, original roguelike deckbuilder for the browser. You are the last
climber on Stormpeak: ascend eight ledges of a branching mountain map, draft
cards after every battle, and face the Tempest Maw at the summit.

## How to play

- **Map:** click a golden ledge to climb. Battles, elites (rare rewards),
  camps (heal or upgrade a card), and frozen shrines line the way up.
- **Battle:** you have 3 energy and draw 5 cards each turn. Click a card to
  play it; click a spirit to target it. Every spirit shows its **intent** —
  the exact attack, block, or buff it will use — so guard when the sky
  threatens. Block fades at the start of your turn.
- **Keys:** 1–8 play cards, Tab cycles target, E ends your turn.
- **Deckbuilding:** 22 cards across attacks, skills, and powers — multi-hit
  strikes and Rockfalls, Vulnerable and Weak, energy surges, an Aurora Veil
  that strengthens and guards you, a Storm Ward, and a restorative Hot Tea.
  Cards wear their rarity on their frame: steel for common, teal for
  uncommon, glowing gold for rare, with a gold badge once upgraded.
- **Reading the fight:** every spirit's intent bubble shows its next move and
  exact damage in big type, a warning pill totals the incoming damage against
  your Block, and hits land with slash arcs and popping damage numbers.
- **The summit:** reach the top for a confetti dawn, a 1–3 star rating for
  how healthy your climb was, and your final deck laid out in rarity chips.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser. No network requests,
no build step, no external assets — every sprite is drawn in canvas code and
every sound is synthesized with WebAudio.

## Structure

- `game/src/run.js` — the rules: map generation, battle engine, rewards, autopilot
- `game/src/cards.js` — the 22-card pool, rarity dressing, and upgrade numbers
- `game/src/enemies.js` — storm spirits and their intent cycles
- `game/src/render.js` — the dusk mountain, sprites, cards, and screens
- `game/src/shots.js` — deterministic screenshot scenes played by the autopilot
- `main.ts` — hand-in program that builds the dossier

MIT licensed. Built for the make.fun "Make the best roguelike deckbuilder game" bounty.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600) · AI-built entry</sub>
