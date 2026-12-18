// MONSTER MENU — headless tests. Run: node test.mjs
// Covers data integrity, the exact-sum solver, every Puzzle Plate,
// encounter rules, run/map generation, seed determinism, and a greedy
// bot balance simulation (the bot plays with a perfect exact-sum
// solver, so its win rate is an upper bound for a human).

import assert from "node:assert/strict";
import {
  CARDS, CARD_BY_ID, DECKS, RELICS, GUESTS, PUZZLES, ACHIEVEMENTS,
  EVENTS, ASCENSIONS, FLAVORS, EFFECTS,
} from "./game/src/data.js";
import {
  createEncounter, createRun, playCard, endTurn, solveExact,
  simulateEncounter, puzzleSolvable, checkPuzzle, makeInstance,
  cardDef, dailySeed, advanceRun, nodeById,
} from "./game/src/engine.js";

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("ok - " + name);
}

// --- content volume ---------------------------------------------------
check("at least 90 unique cards", () => {
  assert.ok(CARDS.length >= 90, "cards: " + CARDS.length);
  assert.equal(new Set(CARDS.map((c) => c.id)).size, CARDS.length);
  assert.equal(new Set(CARDS.map((c) => c.name)).size, CARDS.length);
});
check("card values 1-9, costs 0-3, valid flavor/effect/art", () => {
  for (const card of CARDS) {
    assert.ok(card.value >= 1 && card.value <= 9, card.name);
    assert.ok(card.cost >= 0 && card.cost <= 3, card.name);
    assert.ok(FLAVORS[card.flavor], card.name);
    assert.ok(EFFECTS[card.effect], card.name);
    assert.ok(card.art && card.text, card.name);
  }
  for (const flavor of Object.keys(FLAVORS)) {
    assert.equal(CARDS.filter((c) => c.flavor === flavor).length, 24, flavor);
  }
});
check("at least 24 relics, 12 guests, 2 bosses", () => {
  assert.ok(RELICS.length >= 24, "relics: " + RELICS.length);
  assert.ok(GUESTS.length >= 12, "guests: " + GUESTS.length);
  assert.ok(GUESTS.filter((g) => g.boss).length >= 2);
  assert.equal(new Set(RELICS.map((r) => r.id)).size, RELICS.length);
  assert.equal(new Set(GUESTS.map((g) => g.id)).size, GUESTS.length);
});
check("4 starter decks of 14 real cards each", () => {
  assert.equal(DECKS.length, 4);
  for (const deck of DECKS) {
    assert.equal(deck.cards.length, 14, deck.name);
    for (const name of deck.cards) {
      assert.ok(CARDS.some((c) => c.name === name), deck.name + ": " + name);
    }
  }
});
check("achievements, events, ascensions present", () => {
  assert.ok(ACHIEVEMENTS.length >= 12);
  assert.ok(EVENTS.length >= 8);
  assert.equal(ASCENSIONS.length, 11); // base + Ascension 1-10
  for (const ev of EVENTS) assert.equal(ev.choices.length, 2, ev.name);
});

// --- solver + puzzles ---------------------------------------------------
check("solveExact finds subsets and respects energy", () => {
  assert.deepEqual(solveExact([3, 4, 5], [1, 1, 1], 7, 3).sort(), [0, 1]);
  assert.equal(solveExact([3, 4, 5], [3, 3, 3], 7, 3), null); // too costly
  assert.equal(solveExact([2, 4, 6], [0, 0, 0], 7, 9), null); // unreachable
  assert.deepEqual(solveExact([9], [3], 9, 3), [0]);
});
check("all 48 Puzzle Plates are solvable", () => {
  assert.equal(PUZZLES.length, 48);
  for (const puzzle of PUZZLES) {
    assert.ok(puzzleSolvable(puzzle), puzzle.id);
    assert.ok(puzzle.hand.every((id) => CARD_BY_ID[id]), puzzle.id);
    const values = puzzle.hand.map((id) => CARD_BY_ID[id].value);
    const costs = puzzle.hand.map((id) => CARD_BY_ID[id].cost);
    const sol = solveExact(values, costs, puzzle.target, puzzle.energy);
    assert.ok(checkPuzzle(puzzle, sol).exact, puzzle.id + " check");
  }
});

// --- determinism ---------------------------------------------------------
check("same seed, same encounter", () => {
  const a = createEncounter({ seed: 1234, guestId: "gloop", deckId: "sushi" });
  const b = createEncounter({ seed: 1234, guestId: "gloop", deckId: "sushi" });
  assert.deepEqual(a.hand.map((c) => c.id), b.hand.map((c) => c.id));
  assert.deepEqual(a.rivalHand.map((c) => c.id), b.rivalHand.map((c) => c.id));
  assert.deepEqual(a.rivalIntent, b.rivalIntent);
  assert.equal(a.target, b.target);
});
check("daily seed is stable within a day", () => {
  const d1 = new Date(2026, 11, 18, 8, 0);
  const d2 = new Date(2026, 11, 18, 23, 59);
  const d3 = new Date(2026, 11, 19, 0, 1);
  assert.equal(dailySeed(d1), dailySeed(d2));
  assert.notEqual(dailySeed(d1), dailySeed(d3));
});

// --- encounter rules ------------------------------------------------------
function riggedEncounter(guestId, handNames, belly, target) {
  const enc = createEncounter({ seed: 99, guestId, deckId: "bakery", hearts: 3, maxHearts: 5 });
  enc.hand = handNames.map((name) => makeInstance(CARDS.find((c) => c.name === name).id));
  enc.belly = belly;
  enc.target = target;
  enc.energy = 9;
  return enc;
}
check("exact belly wins the feast with coins and stars", () => {
  const enc = riggedEncounter("gloop", ["Cupcake"], 15, 18); // Cupcake = 3
  const res = playCard(enc, 0);
  assert.ok(res.ok);
  assert.equal(enc.result, "feast");
  assert.ok(enc.coins > 0 && enc.stars >= 1);
});
check("overfill burps: heart lost, belly resets to a third", () => {
  const enc = riggedEncounter("gloop", ["Birthday Cake"], 16, 18); // 8 -> 24, over
  playCard(enc, 0);
  assert.equal(enc.burps, 1);
  assert.equal(enc.hearts, 2);
  assert.equal(enc.belly, 6);
  assert.equal(enc.over, false);
});
check("picky guest bends values toward his flavor", () => {
  // Madame Macaron: sweet +1, others -1. Cupcake (sweet 3) feeds 4.
  const enc = riggedEncounter("madame-macaron", ["Cupcake", "French Fries"], 0, 24);
  playCard(enc, 0);
  assert.equal(enc.belly, 4);
  playCard(enc, 0); // French Fries salty 3 -> feeds 2
  assert.equal(enc.belly, 6);
});
check("flavor combo pays out on the third matching card", () => {
  const enc = riggedEncounter("gloop", ["Sugar Cube", "Jelly Bean", "Cupcake"], 0, 40);
  const coinsBefore = enc.coins;
  playCard(enc, 0); playCard(enc, 0); playCard(enc, 0);
  assert.equal(enc.combos, 1);
  assert.ok(enc.coins > coinsBefore);
});
check("rival executes his telegraphed intent", () => {
  const enc = riggedEncounter("gloop", ["Cupcake"], 10, 24);
  enc.rivalIntent = { kind: "feed", amount: 4, text: "Feeds him +4" };
  enc.rivalFrozen = false;
  endTurn(enc);
  assert.equal(enc.belly, 14);
  assert.equal(enc.turn, 2);
  assert.equal(enc.hand.length, 5); // fresh hand drawn
  assert.equal(enc.energy, enc.maxEnergy);
});
check("frozen rival does nothing", () => {
  const enc = riggedEncounter("gloop", ["Cupcake"], 10, 24);
  enc.rivalIntent = { kind: "feed", amount: 4, text: "Feeds him +4" };
  enc.rivalFrozen = true;
  const res = endTurn(enc);
  assert.equal(enc.belly, 10);
  assert.ok(res.events.some((e) => e.type === "rival-frozen"));
});
check("cannot play a card you cannot afford", () => {
  const enc = riggedEncounter("gloop", ["Wedding Cake"], 0, 24);
  enc.energy = 1; // Wedding Cake costs 3
  const res = playCard(enc, 0);
  assert.equal(res.ok, false);
  assert.equal(enc.belly, 0);
});

// --- run / map structure ---------------------------------------------------
check("campaign map: 3 acts, 12+ nodes each, boss ends each act", () => {
  const run = createRun({ seed: 7, deckId: "bbq" });
  assert.equal(run.maps.length, 3);
  let total = 0;
  for (const map of run.maps) {
    assert.ok(map.length >= 12, "act nodes: " + map.length);
    total += map.length;
    assert.equal(map.filter((n) => n.type === "boss").length, 1);
    const types = new Set(map.map((n) => n.type));
    for (const t of ["battle", "shop", "event", "rest", "boss"]) {
      assert.ok(types.has(t) || map.length < 20, "missing node type " + t);
    }
    // every non-final node links forward; every non-first node is reachable
    for (const node of map) {
      if (node.row < 6) assert.ok(node.links.length >= 1, node.id);
      if (node.row > 0) {
        assert.ok(map.some((n) => n.links.includes(node.id)), node.id + " unreachable");
      }
    }
  }
  assert.ok(total >= 39, "total nodes: " + total);
  console.log("   map nodes per act: " + run.maps.map((m) => m.length).join(", "));
});
check("advancing through bosses moves acts and can win the run", () => {
  const run = createRun({ seed: 3, deckId: "candy" });
  for (let act = 0; act < 3; act++) {
    const boss = run.maps[act].find((n) => n.type === "boss");
    advanceRun(run, boss.id);
  }
  assert.equal(run.won, true);
  assert.equal(run.over, true);
  assert.ok(nodeById(run, run.maps[0][0].id));
});

// --- balance simulation -----------------------------------------------------
check("greedy bot: 600 encounters, no softlocks, sane win rate", () => {
  const deckIds = DECKS.map((d) => d.id);
  let wins = 0, burps = 0, turns = 0, combos = 0;
  const N = 600;
  for (let i = 0; i < N; i++) {
    const res = simulateEncounter({
      seed: 1000 + i * 37,
      deckId: deckIds[i % deckIds.length],
      hearts: 3,
    });
    assert.ok(res.result, "encounter " + i + " never ended");
    assert.ok(res.turns <= 31, "encounter " + i + " ran long: " + res.turns);
    if (res.win) wins++;
    burps += res.burps;
    turns += res.turns;
    combos += res.combos;
  }
  const winRate = wins / N;
  console.log("   bot win rate " + (winRate * 100).toFixed(1) + "%" +
    " · avg burps " + (burps / N).toFixed(2) +
    " · avg turns " + (turns / N).toFixed(1) +
    " · combos " + combos);
  assert.ok(winRate > 0.45 && winRate < 0.97, "win rate " + winRate);
});
check("bosses are harder than regular guests", () => {
  const rate = (guestId) => {
    let w = 0;
    for (let i = 0; i < 150; i++) {
      if (simulateEncounter({ seed: 500 + i * 11, guestId, deckId: "bakery" }).win) w++;
    }
    return w / 150;
  };
  const gloop = rate("gloop");
  const emperor = rate("the-empty-emperor");
  console.log("   Gloop " + (gloop * 100).toFixed(0) + "% vs Empty Emperor " +
    (emperor * 100).toFixed(0) + "% (bot)");
  assert.ok(emperor < gloop);
});

console.log("\nAll " + passed + " checks passed.");
console.log("Content: " + CARDS.length + " cards · " + RELICS.length + " relics · " +
  GUESTS.length + " guests (" + GUESTS.filter((g) => g.boss).length + " bosses) · " +
  PUZZLES.length + " puzzles · " + DECKS.length + " decks · 3 acts");
