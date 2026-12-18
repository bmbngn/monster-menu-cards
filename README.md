# MONSTER MENU — feed him exactly, never overfill

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/bmbngn/monster-menu-cards/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/bmbngn/monster-menu-cards/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

You feed a monster to exactly his number — never one bite over.

A giant guest sits across the diner table demanding a belly of **exactly**
24. You play food cards worth 1–9 to land on that number precisely. One
point over and he **burps**: you lose a heart and his belly drops to a
third. Meanwhile a rival chef sits opposite with his hand face-up and his
sabotage telegraphed — he feeds the monster past the line, steals your
coins, scrambles your pantry, or grows the appetite mid-dinner. Exact-sum
arithmetic as a duel, not a solitaire.

## What's inside

1. **96 food cards** across 4 flavors (Sweet, Salty, Sour, Spicy), values
   1–9, costs 0–3, with tricks: draw, shrink-the-belly, double-next, copy,
   freeze the rival, peek, swap, heal, shield, wild flavor, and more.
2. **4 starter decks** — Bakery, Sushi, BBQ, Candy — each leaning on two
   flavors so combos are reachable from turn one.
3. **Flavor combos and sequences**: 3 cards of one flavor in a turn pays
   bonus coins and energy; 3 ascending values (4-5-6) pays a sequence bonus.
4. **15 monster guests with rule twists** — picky eaters who bend values,
   an allergic guest, a double-dessert duchess, an impatient imp on an
   8-turn clock, a copycat, a coin thief — plus 2 bosses: King Bellymore
   (belly 36) and The Empty Emperor, whose appetite grows every turn.
5. **A 3-act roguelike run**: 39–51 branching map nodes per run (feasts,
   elites, shops, events, rest booths, act bosses), card rewards
   (pick 1 of 3), 24 relics, card upgrades and removals, 10 story events.
6. **4 modes**: Campaign Run, Daily Menu (same seed for everyone today),
   Endless Buffet, and 48 Puzzle Plates — exact-sum plates, each verified
   solvable by the game's own solver.
7. **Ascension 1–10** difficulty ladder, 16 achievements, and persistent
   stats (feasts, burps, combos, best endless, puzzles solved).
8. **100% procedural art and sound**: the monster, rival chef, every dish
   and every card are drawn with canvas shapes; chomps, pops, burps and
   fanfares are synthesized with WebAudio. No images, no audio files,
   no network.

## How to play

- Click a card in your hand to feed it to the monster (or press `1`–`9`).
  Cards that land the belly **exactly** on target glow green.
- You draw 5 cards and get 3 energy per turn. `Enter` ends the turn —
  then the rival chef executes the intent shown in his speech bubble.
- `H` asks for a hint (the exact-sum solver checks your hand), `M` mutes,
  `Esc` goes back. Mouse and keyboard both work throughout.
- Win feasts to earn coins and stars, spend coins in shops, and survive
  all 3 acts. Lose every heart to burps and the run ends.

## Run it

Static files, no build step, no dependencies:

```sh
# any static server works, e.g.
npx serve game
# then open the printed URL
```

Or simply open `game/index.html` in a browser.

## Test it

```sh
node test.mjs
```

The headless suite checks content volume (96 cards / 24 relics / 15 guests /
48 puzzles), verifies every Puzzle Plate with the exact-sum solver, unit
tests the feast/burp/combo/rival rules, validates map generation and seed
determinism, and runs a greedy solver-bot through 600 encounters to prove
there are no softlocks and the balance is sane.

## Layout

- `game/index.html` — canvas shell (1280×800 logical, scales to fit)
- `game/src/data.js` — cards, relics, guests, decks, puzzles, events
- `game/src/engine.js` — pure rules: encounters, rival AI, solver, maps
- `game/src/art.js` — all procedural canvas drawing
- `game/src/main.js` — screens, input, animation, sound, shot states
- `test.mjs` — headless tests (`node test.mjs`)

Screenshot states are frozen and deterministic: `?shot=cover&seed=1`,
`?shot=title&seed=1`, `?shot=boss&seed=1`, `?shot=win&seed=1`
(and `?shot=lose&seed=1`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
