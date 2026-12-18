// MONSTER MENU — pure game engine. No DOM, no canvas, no audio: the same
// code drives the browser UI (main.js) and the headless tests (test.mjs).
//
// Core duel: a monster guest has a belly target. You play food cards to
// land the belly EXACTLY on the target. Overfill and he burps — you lose
// a heart and the belly drops. A rival chef across the table plays his
// own visible hand every turn to push the belly past the line, steal
// your coins, or scramble your hand.

import {
  CARDS, CARD_BY_ID, DECKS, GUESTS, GUEST_BY_ID, RELICS, RELIC_BY_ID,
} from "./data.js";

export function hashSeed(str) {
  let h = 2166136261;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seed) {
  let a = (typeof seed === "string" ? hashSeed(seed) : seed) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (n) => Math.floor(next() * n);
  next.range = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.shuffle = (arr) => {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  next.chance = (p) => next() < p;
  return next;
}

// A card instance in a deck/hand: definition id plus run upgrades.
export function makeInstance(cardId, upgrade = 0) {
  return { id: cardId, upgrade };
}
export function cardDef(inst) {
  return CARD_BY_ID[typeof inst === "string" ? inst : inst.id];
}
// Upgrading a card adds +1 value (and keeps its cost), so an upgraded
// card can hit numbers its base version never could.
export function instValue(inst) {
  return cardDef(inst).value + (inst.upgrade || 0);
}
export function instCost(inst) {
  return cardDef(inst).cost;
}

export function starterDeck(deckId) {
  const deck = DECKS.find((d) => d.id === deckId) || DECKS[0];
  return deck.cards.map((name) => {
    const def = CARDS.find((c) => c.name === name);
    return makeInstance(def.id);
  });
}

function hasRelic(state, code) {
  return state.relicCodes.has(code);
}

// What a card will actually feed right now, after guest rules, relics
// and a pending "double next". The UI shows this number on the card, so
// the player is never surprised by the math.
export function effectiveValue(state, inst) {
  const def = cardDef(inst);
  let v = instValue(inst);
  const guest = state.guest;
  if (guest.rule === "picky") {
    v += def.flavor === guest.ruleFlavor ? 1 : -1;
  }
  if (guest.rule === "allergic" && def.flavor === guest.ruleFlavor) v += 3;
  if (guest.rule === "doubleDessert" && def.flavor === "sweet") v *= 2;
  if (hasRelic(state, def.flavor + "Plus")) v += 1;
  if (state.doubleNext) v *= 2;
  return Math.max(1, v);
}

export function effectiveCost(state, inst, handIndex) {
  let c = instCost(inst);
  if (hasRelic(state, "firstFree") && state.playedThisTurn === 0) c -= 1;
  return Math.max(0, c);
}

const RIVAL_NAMES = ["Chef Sabotage", "Madame Meddle", "Sous-Chef Sneak", "Baron von Burp"];

export function createEncounter(opts = {}) {
  const rng = makeRng(opts.seed ?? 1);
  const guest = GUEST_BY_ID[opts.guestId] || rng.pick(GUESTS.filter((g) => !g.boss));
  const ascension = opts.ascension || 0;
  const relicIds = opts.relics || [];
  const relicCodes = new Set(relicIds.map((id) => RELIC_BY_ID[id]?.code).filter(Boolean));

  let target = guest.target + (opts.targetBonus || 0);
  if (ascension >= 1) target += 2;
  if (ascension >= 5) target += 2;

  const deckCards = (opts.deckCards || starterDeck(opts.deckId || "bakery"))
    .map((c) => (typeof c === "string" ? makeInstance(c) : { ...c }));

  const state = {
    rng,
    guest,
    ascension,
    target,
    belly: relicCodes.has("startBelly") ? 3 : 0,
    hearts: opts.hearts ?? 3,
    maxHearts: opts.maxHearts ?? opts.hearts ?? 3,
    coins: opts.coins ?? 0,
    stars: opts.stars ?? 0,
    energy: 3,
    maxEnergy: 3,
    turn: 1,
    maxTurns: guest.rule === "impatient" || (ascension >= 9 && guest.boss) ? 8 : 30,
    drawPile: rng.shuffle(deckCards),
    hand: [],
    discard: [],
    playedPile: [],
    rivalName: rng.pick(RIVAL_NAMES),
    rivalHand: [],
    rivalIntent: null,
    rivalFrozen: relicCodes.has("freezeFirst"),
    relics: relicIds.slice(),
    relicCodes,
    doubleNext: false,
    shield: false,
    burpShieldUsed: false,
    playedThisTurn: 0,
    flavorThisTurn: {},
    valuesThisTurn: [],
    comboDoneThisTurn: false,
    seqDoneThisTurn: false,
    lastPlayedValue: 0,
    burps: 0,
    combos: 0,
    sequences: 0,
    cardsPlayed: 0,
    over: false,
    result: null, // "feast" | "burped-out" | "stormed-out"
    log: [],
    elite: !!opts.elite,
  };
  if (state.elite) state.target += 4;
  if (relicCodes.has("tipJar")) state.coins += 3;
  if (relicCodes.has("starCoins")) state.coins += state.stars * 2;
  if (relicCodes.has("firstEnergy")) state.energy += 1;

  drawCards(state, 5 + (relicCodes.has("firstDraw") ? 1 : 0));
  dealRivalHand(state);
  rollIntent(state);
  pushLog(state, guest.name + " wants EXACTLY " + state.target + ".");
  return state;
}

function pushLog(state, msg) {
  state.log.push(msg);
  if (state.log.length > 40) state.log.shift();
}

export function drawCards(state, n) {
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (state.drawPile.length === 0) {
      if (state.discard.length === 0) break;
      state.drawPile = state.rng.shuffle(state.discard);
      state.discard = [];
    }
    state.hand.push(state.drawPile.pop());
    drawn++;
  }
  return drawn;
}

function dealRivalHand(state) {
  const pool = CARDS.filter((c) => c.value >= 2 && c.value <= 7);
  state.rivalHand = [];
  for (let i = 0; i < 4; i++) {
    state.rivalHand.push(makeInstance(state.rng.pick(pool).id));
  }
}

// The rival telegraphs his move: the intent bubble is always honest, so
// the duel is about planning around a known threat.
export function rollIntent(state) {
  const rng = state.rng;
  const weaken = hasRelic(state, "weakIntent") ? 1 : 0;
  const roll = rng();
  let intent;
  if (state.guest.rule === "copycat" && state.lastPlayedValue > 0) {
    intent = { kind: "feed", amount: state.lastPlayedValue, text: "Copies your last bite: +" + state.lastPlayedValue };
  } else if (state.guest.rule === "coinThief" && roll < 0.45) {
    intent = { kind: "steal", amount: 12, text: "Steals 12 coins" };
  } else if (roll < 0.68) {
    let amount = rng.range(3, 6) + (state.ascension >= 2 ? 1 : 0) + (state.guest.rule === "grand" ? 1 : 0);
    amount = Math.max(1, amount - weaken - (hasRelic(state, "rivalMinus") ? 1 : 0));
    intent = { kind: "feed", amount, text: "Feeds him +" + amount };
  } else if (roll < 0.78) {
    intent = { kind: "steal", amount: 8 + (state.ascension >= 7 ? 6 : 0), text: "Steals " + (8 + (state.ascension >= 7 ? 6 : 0)) + " coins" };
  } else if (roll < 0.9) {
    intent = { kind: "scramble", amount: 0, text: "Swaps one of your cards" };
  } else {
    intent = { kind: "spice", amount: 2, text: "Raises appetite +2" };
  }
  state.rivalIntent = intent;
  return intent;
}

function coinReward(state, base) {
  let coins = base;
  if (hasRelic(state, "coinsUp")) coins = Math.round(coins * 1.5);
  if (state.guest.rule === "generous") coins *= 2;
  return coins;
}

function checkBelly(state, events, source) {
  if (state.belly === state.target) {
    state.over = true;
    state.result = "feast";
    const base = 30 + state.target + (state.elite ? 25 : 0) + (state.guest.boss ? 60 : 0);
    const coins = coinReward(state, base) + (hasRelic(state, "exactCoins") ? 12 : 0);
    state.coins += coins;
    let stars = state.burps === 0 ? 3 : state.burps === 1 ? 2 : 1;
    if (hasRelic(state, "exactStar")) stars += 1;
    state.stars += stars;
    events.push({ type: "feast", coins, stars, source });
    pushLog(state, "EXACTLY " + state.target + "! Feast! +" + coins + " coins, " + stars + " stars.");
    return true;
  }
  if (state.belly > state.target) {
    state.burps++;
    let heartLost = 1;
    if (state.shield) { heartLost = 0; state.shield = false; }
    else if (hasRelic(state, "burpShield") && !state.burpShieldUsed) {
      heartLost = 0; state.burpShieldUsed = true;
    }
    state.hearts -= heartLost;
    const resetTo = state.guest.rule === "tiny" ? 0
      : Math.floor(state.target / (state.ascension >= 6 ? 4 : 3));
    events.push({ type: "burp", heartLost, bellyBefore: state.belly, resetTo, source });
    pushLog(state, "OVERFILLED at " + state.belly + "/" + state.target + " — BURP! " +
      (heartLost ? "Lost a heart." : "Shielded!") + " Belly drops to " + resetTo + ".");
    state.belly = resetTo;
    state.doubleNext = false;
    if (hasRelic(state, "drawOnBurp")) drawCards(state, 2);
    if (state.hearts <= 0) {
      state.over = true;
      state.result = "burped-out";
      events.push({ type: "lose", reason: "burped-out" });
    }
    return true;
  }
  return false;
}

// Flavor combo: 3 cards of one flavor in a turn. Sequence: 3 ascending
// consecutive values in a turn. Wild cards count toward every flavor.
function checkCombos(state, def, events) {
  if (def.effect === "wild") {
    for (const f of ["sweet", "salty", "sour", "spicy"]) {
      state.flavorThisTurn[f] = (state.flavorThisTurn[f] || 0) + 1;
    }
  } else {
    state.flavorThisTurn[def.flavor] = (state.flavorThisTurn[def.flavor] || 0) + 1;
  }
  if (!state.comboDoneThisTurn) {
    for (const f of Object.keys(state.flavorThisTurn)) {
      if (state.flavorThisTurn[f] >= 3) {
        state.comboDoneThisTurn = true;
        state.combos++;
        const coins = coinReward(state, hasRelic(state, "comboCoins") ? 20 : 10);
        state.coins += coins;
        state.energy += 1;
        events.push({ type: "combo", flavor: f, coins });
        pushLog(state, "Flavor combo! Three " + f + " — +" + coins + " coins, +1 energy.");
        break;
      }
    }
  }
  const vals = state.valuesThisTurn;
  if (!state.seqDoneThisTurn && vals.length >= 3) {
    const [a, b, c] = vals.slice(-3);
    if (b === a + 1 && c === b + 1) {
      state.seqDoneThisTurn = true;
      state.sequences++;
      const coins = coinReward(state, 12);
      state.coins += coins;
      if (hasRelic(state, "seqEnergy")) state.energy += 1;
      events.push({ type: "sequence", coins });
      pushLog(state, "Sequence " + a + "-" + b + "-" + c + "! +" + coins + " coins.");
    }
  }
}

// Play the hand card at handIndex. Returns {ok, events} — events are
// what the UI animates (feed, burp, feast, combo, ...).
export function playCard(state, handIndex) {
  const events = [];
  if (state.over) return { ok: false, reason: "over", events };
  const inst = state.hand[handIndex];
  if (!inst) return { ok: false, reason: "no-card", events };
  const def = cardDef(inst);
  const cost = effectiveCost(state, inst, handIndex);
  if (cost > state.energy) return { ok: false, reason: "energy", events };

  state.energy -= cost;
  state.hand.splice(handIndex, 1);
  state.playedPile.push(inst);
  state.playedThisTurn++;
  state.cardsPlayed++;

  const fed = effectiveValue(state, inst);
  const wasDouble = state.doubleNext;
  state.doubleNext = false;
  state.belly += fed;
  state.valuesThisTurn.push(instValue(inst));
  events.push({ type: "feed", card: def, fed, belly: state.belly, doubled: wasDouble });
  pushLog(state, "You serve " + def.name + " (+" + fed + ") — belly " + state.belly + "/" + state.target + ".");

  // Card trick effects. "copy" feeds again; the rest manipulate state.
  switch (def.effect) {
    case "draw": drawCards(state, 1); events.push({ type: "draw", n: 1 }); break;
    case "discard": {
      if (state.hand.length) {
        let low = 0;
        state.hand.forEach((c, i) => { if (instValue(c) < instValue(state.hand[low])) low = i; });
        state.discard.push(state.hand.splice(low, 1)[0]);
      }
      drawCards(state, 1);
      events.push({ type: "discard-draw" });
      break;
    }
    case "shrink": {
      const before = state.belly;
      state.belly = Math.max(0, state.belly - 3);
      events.push({ type: "shrink", from: before, to: state.belly });
      pushLog(state, "A sour reset — belly shrinks to " + state.belly + ".");
      break;
    }
    case "double": state.doubleNext = true; events.push({ type: "double-next" }); break;
    case "copy": {
      const again = state.lastPlayedValue;
      if (again > 0) {
        state.belly += again;
        events.push({ type: "copy-feed", fed: again, belly: state.belly });
        pushLog(state, "Second helping! +" + again + " more — belly " + state.belly + ".");
      }
      break;
    }
    case "freeze": state.rivalFrozen = true; events.push({ type: "freeze" }); break;
    case "peek": {
      if (state.rivalIntent && state.rivalIntent.kind === "feed") {
        state.rivalIntent.amount = Math.max(1, state.rivalIntent.amount - 2);
        state.rivalIntent.text = "Feeds him +" + state.rivalIntent.amount;
      } else if (state.rivalIntent) {
        state.rivalIntent = { kind: "feed", amount: 1, text: "Feeds him +1" };
      }
      events.push({ type: "peek", intent: state.rivalIntent });
      break;
    }
    case "swap": {
      if (state.hand.length && state.rivalHand.length) {
        const mine = state.rng.int(state.hand.length);
        const theirs = state.rng.int(state.rivalHand.length);
        [state.hand[mine], state.rivalHand[theirs]] = [state.rivalHand[theirs], state.hand[mine]];
        events.push({ type: "swap" });
      }
      break;
    }
    case "heal":
      state.hearts = Math.min(state.maxHearts, state.hearts + 1);
      events.push({ type: "heal", hearts: state.hearts });
      break;
    case "coin": {
      let coins = coinReward(state, 4);
      if (state.guest.rule === "doubleDessert" && def.flavor === "sweet") coins *= 2;
      state.coins += coins;
      events.push({ type: "coins", coins });
      break;
    }
    case "energy": state.energy += 1; events.push({ type: "energy", energy: state.energy }); break;
    case "shield": state.shield = true; events.push({ type: "shield" }); break;
    default: break; // none / wild: the feeding is the whole point
  }

  state.lastPlayedValue = fed;
  checkCombos(state, def, events);
  checkBelly(state, events, "player");
  return { ok: true, events };
}

// End the player's turn: discard (or keep one with Doggy Bag), the rival
// executes his telegraphed intent, then a fresh turn begins.
export function endTurn(state) {
  const events = [];
  if (state.over) return { ok: false, events };

  if (hasRelic(state, "keepCard") && state.hand.length > 1) {
    const keep = state.hand.pop();
    state.discard.push(...state.hand);
    state.hand = [keep];
  } else {
    state.discard.push(...state.hand);
    state.hand = [];
  }

  const sleepySkip = state.guest.rule === "sleepy" && state.turn % 2 === 0;
  if (state.rivalFrozen) {
    events.push({ type: "rival-frozen" });
    pushLog(state, state.rivalName + " is frozen solid. No sabotage tonight.");
    state.rivalFrozen = false;
  } else if (sleepySkip) {
    events.push({ type: "rival-sleepy" });
    pushLog(state, "The rival dozes off mid-sabotage.");
  } else {
    const intent = state.rivalIntent;
    const played = state.rivalHand.length ? state.rivalHand.shift() : null;
    if (played) {
      state.rivalHand.push(makeInstance(state.rng.pick(CARDS.filter((c) => c.value >= 2 && c.value <= 7)).id));
    }
    if (intent.kind === "feed") {
      state.belly += intent.amount;
      events.push({ type: "rival-feed", amount: intent.amount, card: played ? cardDef(played) : null, belly: state.belly });
      pushLog(state, state.rivalName + " sneaks in +" + intent.amount + " — belly " + state.belly + "/" + state.target + ".");
      checkBelly(state, events, "rival");
    } else if (intent.kind === "steal") {
      const stolen = Math.min(state.coins, intent.amount);
      state.coins -= stolen;
      events.push({ type: "rival-steal", coins: stolen });
      pushLog(state, state.rivalName + " pockets " + stolen + " of your coins.");
    } else if (intent.kind === "scramble") {
      if (state.drawPile.length) {
        // Scramble hits the top of your deck: next draw is a random card.
        const i = state.rng.int(state.drawPile.length);
        [state.drawPile[i], state.drawPile[state.drawPile.length - 1]] =
          [state.drawPile[state.drawPile.length - 1], state.drawPile[i]];
      }
      events.push({ type: "rival-scramble" });
      pushLog(state, state.rivalName + " shuffles your pantry.");
    } else if (intent.kind === "spice") {
      state.target += intent.amount;
      events.push({ type: "rival-spice", target: state.target });
      pushLog(state, "Appetite grows! Now he wants EXACTLY " + state.target + ".");
    }
  }
  if (state.over) return { ok: true, events };

  // The Empty Emperor's appetite grows every turn.
  if (state.guest.rule === "shifting") {
    state.target += state.ascension >= 10 ? 2 : 1;
    events.push({ type: "appetite-grows", target: state.target });
  }

  state.turn++;
  if (state.turn > state.maxTurns) {
    state.over = true;
    state.result = "stormed-out";
    events.push({ type: "lose", reason: "stormed-out" });
    pushLog(state, state.guest.name + " storms out, still hungry.");
    return { ok: true, events };
  }
  state.energy = state.maxEnergy;
  state.playedThisTurn = 0;
  state.flavorThisTurn = {};
  state.valuesThisTurn = [];
  state.comboDoneThisTurn = false;
  state.seqDoneThisTurn = false;
  drawCards(state, Math.max(0, 5 - state.hand.length));
  rollIntent(state);
  events.push({ type: "new-turn", turn: state.turn, intent: state.rivalIntent });
  return { ok: true, events };
}

// Exact-sum solver: find a subset of hand indices whose effective values
// sum to `need` within the energy budget. Used by the bot, the hint
// button, and puzzle verification. Returns indices or null.
export function solveExact(values, costs, need, energy) {
  const n = values.length;
  const order = values.map((_, i) => i).sort((a, b) => values[b] - values[a]);
  const suffix = new Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) suffix[i] = suffix[i + 1] + values[order[i]];
  const chosen = [];
  function dfs(pos, sum, spent) {
    if (spent > energy || sum > need) return false;
    if (sum === need && chosen.length > 0) return true;
    if (pos >= n) return false;
    if (sum + suffix[pos] < need) return false;
    const i = order[pos];
    chosen.push(i);
    if (dfs(pos + 1, sum + values[i], spent + costs[i])) return true;
    chosen.pop();
    return dfs(pos + 1, sum, spent);
  }
  return dfs(0, 0, 0) ? chosen.slice() : null;
}

// Greedy bot: takes an exact subset whenever one exists, otherwise
// feeds the biggest safe card, uses shrink/freeze tricks when the belly
// is in danger, and never knowingly overfills unless nothing else is
// playable. This is the balance yardstick in test.mjs.
export function botTurn(state) {
  let guard = 0;
  while (!state.over && guard++ < 24) {
    const need = state.target - state.belly;
    const values = state.hand.map((c) => effectiveValue(state, c));
    const costs = state.hand.map((c, i) => effectiveCost(state, c, i));
    const exact = solveExact(values, costs, need, state.energy);
    if (exact) {
      // Play in descending value order so "double next" tricks in the
      // subset do not change the arithmetic mid-combo: solveExact used
      // current effective values, and only a double card would alter
      // the next card. Play doubles last.
      const sorted = exact.slice().sort((a, b) => {
        const da = cardDef(state.hand[a]).effect === "double" ? 1 : 0;
        const db = cardDef(state.hand[b]).effect === "double" ? 1 : 0;
        return da - db;
      });
      for (const idx of sorted) {
        if (state.over) break;
        const inst = state.hand[idx];
        if (!inst) continue;
        const now = state.hand.indexOf(inst);
        if (now >= 0) playCard(state, now);
      }
      break;
    }
    // No exact line: pick the best safe play.
    let best = -1, bestScore = -Infinity;
    state.hand.forEach((inst, i) => {
      if (costs[i] > state.energy) return;
      const def = cardDef(inst);
      const v = values[i];
      let score = -Infinity;
      if (state.belly + v < state.target) {
        const left = state.target - state.belly - v;
        score = v * 2 - costs[i];
        if (left >= 1 && left <= 9) score += 3; // leaves a reachable remainder
        if (def.effect === "freeze" && state.rivalIntent?.kind === "feed") score += 4;
        if (def.effect === "draw" || def.effect === "energy") score += 2;
        if (def.effect === "shrink") score -= 6; // don't shrink a safe belly
      } else if (def.effect === "shrink" && state.belly > state.target - 6) {
        score = 5; // shrink to reopen the exact window
      } else if (def.effect === "freeze" && state.belly + (state.rivalIntent?.amount || 0) > state.target) {
        score = 6;
      }
      if (score > bestScore) { bestScore = score; best = i; }
    });
    if (best < 0) break;
    const before = state.hand.length;
    const res = playCard(state, best);
    if (!res.ok) break;
    if (state.hand.length === before && state.energy <= 0) break;
  }
  if (!state.over) endTurn(state);
}

export function simulateEncounter(opts = {}) {
  const state = createEncounter(opts);
  let guard = 0;
  while (!state.over && guard++ < 200) botTurn(state);
  return {
    result: state.result,
    win: state.result === "feast",
    turns: state.turn,
    burps: state.burps,
    coins: state.coins,
    stars: state.stars,
    combos: state.combos,
  };
}

// ---------------------------------------------------------------------
// Run structure: 3 acts of branching node maps (battle / elite / shop /
// event / rest / boss), card rewards, shop offers, upgrades.
// ---------------------------------------------------------------------

const NODE_TYPES = ["battle", "battle", "battle", "elite", "shop", "event", "rest", "battle"];

export function generateActMap(rng, act, ascension = 0) {
  const rows = 7;
  const nodes = [];
  let id = 0;
  const rowNodes = [];
  for (let row = 0; row < rows; row++) {
    const count = row === 0 ? 3 : row === rows - 1 ? 1 : rng.range(2, 3);
    const list = [];
    for (let col = 0; col < count; col++) {
      let type;
      if (row === rows - 1) type = "boss";
      else if (row === 0) type = "battle";
      else if (row === rows - 2) type = rng.pick(["rest", "shop", "elite"]);
      else {
        type = rng.pick(NODE_TYPES);
        if (ascension >= 4 && rng.chance(0.15)) type = "elite";
      }
      const node = {
        id: "a" + act + "n" + id++, act, row, col,
        x: count === 1 ? 0.5 : col / (count - 1),
        type, links: [], done: false,
      };
      nodes.push(node);
      list.push(node);
    }
    rowNodes.push(list);
  }
  // Link each node to 1-2 nodes in the next row (nearest columns first),
  // then guarantee every next-row node has at least one incoming link.
  for (let row = 0; row < rows - 1; row++) {
    const next = rowNodes[row + 1];
    for (const node of rowNodes[row]) {
      const sorted = next.slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.links.push(sorted[0].id);
      if (sorted[1] && rng.chance(0.55)) node.links.push(sorted[1].id);
    }
    for (const target of next) {
      if (!rowNodes[row].some((n) => n.links.includes(target.id))) {
        const nearest = rowNodes[row].slice()
          .sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.links.push(target.id);
      }
    }
  }
  return nodes;
}

export function createRun(opts = {}) {
  const seed = opts.seed ?? 1;
  const rng = makeRng(seed);
  const ascension = opts.ascension || 0;
  const maps = [0, 1, 2].map((act) => generateActMap(rng, act, ascension));
  return {
    seed,
    mode: opts.mode || "campaign",
    deckId: opts.deckId || "bakery",
    ascension,
    act: 0,
    maps,
    currentNodeId: null,
    availableNodeIds: maps[0].filter((n) => n.row === 0).map((n) => n.id),
    deck: starterDeck(opts.deckId || "bakery"),
    relics: [],
    hearts: 5 - (ascension >= 8 ? 1 : 0),
    maxHearts: 5,
    coins: 80 - (ascension >= 3 ? 20 : 0),
    stars: 0,
    feastsWon: 0,
    burps: 0,
    combos: 0,
    sequences: 0,
    over: false,
    won: false,
  };
}

export function nodeById(run, id) {
  for (const map of run.maps) {
    const found = map.find((n) => n.id === id);
    if (found) return found;
  }
  return null;
}

export function advanceRun(run, nodeId) {
  const node = nodeById(run, nodeId);
  if (!node) return null;
  node.done = true;
  run.currentNodeId = nodeId;
  if (node.type === "boss") {
    if (run.act >= 2) {
      run.over = true;
      run.won = true;
      run.availableNodeIds = [];
    } else {
      run.act++;
      run.availableNodeIds = run.maps[run.act].filter((n) => n.row === 0).map((n) => n.id);
    }
  } else {
    run.availableNodeIds = node.links.slice();
  }
  return node;
}

export function guestForNode(run, node, rng) {
  if (node.type === "boss") {
    return run.act >= 2 ? "the-empty-emperor" : "king-bellymore";
  }
  const pool = GUESTS.filter((g) => !g.boss);
  // Later acts draw from the hungrier half of the guest list.
  const sorted = pool.slice().sort((a, b) => a.target - b.target);
  const slice = run.act === 0 ? sorted.slice(0, 9) : run.act === 1 ? sorted.slice(3) : sorted.slice(5);
  return rng.pick(slice).id;
}

export function rewardChoices(rng, count = 3) {
  const weighted = [];
  for (const card of CARDS) {
    const w = card.rarity === "common" ? 5 : card.rarity === "uncommon" ? 3 : card.rarity === "rare" ? 2 : 1;
    for (let i = 0; i < w; i++) weighted.push(card);
  }
  const out = [];
  const seen = new Set();
  let guard = 0;
  while (out.length < count && guard++ < 200) {
    const card = rng.pick(weighted);
    if (!seen.has(card.id)) { seen.add(card.id); out.push(card.id); }
  }
  return out;
}

export function shopOffers(rng, ownedRelicIds = []) {
  const cards = rewardChoices(rng, 4).map((id) => {
    const def = CARD_BY_ID[id];
    const base = def.rarity === "legendary" ? 150 : def.rarity === "rare" ? 110 : def.rarity === "uncommon" ? 75 : 45;
    return { kind: "card", id, price: base + rng.range(-8, 12) };
  });
  const relicPool = RELICS.filter((r) => !ownedRelicIds.includes(r.id));
  const relics = rng.shuffle(relicPool).slice(0, 3)
    .map((r) => ({ kind: "relic", id: r.id, price: r.price + rng.range(-10, 15) }));
  return { cards, relics, healPrice: 40, removePrice: 50 };
}

export function upgradeInstance(inst) {
  return { id: inst.id, upgrade: (inst.upgrade || 0) + 1 };
}

// Puzzle Plates: does this selection of hand indices solve the plate?
export function checkPuzzle(puzzle, selectedIndices) {
  const values = puzzle.hand.map((id) => CARD_BY_ID[id].value);
  const costs = puzzle.hand.map((id) => CARD_BY_ID[id].cost);
  const sum = selectedIndices.reduce((s, i) => s + values[i], 0);
  const spent = selectedIndices.reduce((s, i) => s + costs[i], 0);
  return {
    sum, spent,
    exact: sum === puzzle.target && spent <= puzzle.energy,
    over: sum > puzzle.target,
    overBudget: spent > puzzle.energy,
  };
}

export function puzzleSolvable(puzzle) {
  const values = puzzle.hand.map((id) => CARD_BY_ID[id].value);
  const costs = puzzle.hand.map((id) => CARD_BY_ID[id].cost);
  return solveExact(values, costs, puzzle.target, puzzle.energy) !== null;
}

// Daily Menu seed: same for everyone on the same calendar day.
export function dailySeed(date = new Date()) {
  const key = date.getFullYear() + "-" + (date.getMonth() + 1) + "-" + date.getDate();
  return hashSeed("monster-menu-daily-" + key);
}

export { CARDS, CARD_BY_ID, GUESTS, RELICS };
