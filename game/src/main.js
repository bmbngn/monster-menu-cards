// MONSTER MENU — feed him exactly, never overfill.
// UI, input, animation and sound. All rules live in engine.js, all
// content in data.js, all drawing primitives in art.js.

import {
  CARDS, CARD_BY_ID, DECKS, GUEST_BY_ID, RELIC_BY_ID, PUZZLES,
  ACHIEVEMENTS, EVENTS, ASCENSIONS, FLAVORS,
} from "./data.js";
import {
  makeRng, hashSeed, createEncounter, createRun, advanceRun, nodeById,
  guestForNode, rewardChoices, shopOffers, upgradeInstance, playCard,
  endTurn, effectiveValue, effectiveCost, cardDef, instValue, solveExact,
  checkPuzzle, dailySeed, makeInstance,
} from "./engine.js";
import {
  INK, CREAM, TEAL, CORAL, rr, circle, ellipse, text, wrapText, fitText, panel,
  button, speechBubble, ribbon, drawDiner, drawTable, drawMonster,
  drawChef, drawFood, drawCard, drawCardBack, drawRelic, drawHeart,
  drawCoin, drawStar, drawEnergyOrb,
} from "./art.js";

const W = 1280, H = 800;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");
const SEED_PARAM = params.get("seed");

// ---------------------------------------------------------------------
// Persistent profile: stats, achievements, puzzle progress, settings.
// ---------------------------------------------------------------------
const SAVE_KEY = "monster-menu-v1";
let save = {
  muted: false, ascension: 0, achievements: [], puzzlesSolved: [],
  stats: { feasts: 0, burps: 0, combos: 0, sequences: 0, runs: 0, wins: 0, bestEndless: 0, dailies: 0 },
};
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) save = { ...save, ...JSON.parse(raw) };
} catch (e) { /* private mode: play without saving */ }
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
}
function unlock(id) {
  if (!save.achievements.includes(id)) {
    save.achievements.push(id);
    banner("Achievement: " + (ACHIEVEMENTS.find((a) => a.id === id)?.name || id), "#7c3aed");
    persist();
  }
}
function announce(msg) { if (statusEl) statusEl.textContent = msg; }

// ---------------------------------------------------------------------
// Sound: tiny procedural WebAudio. No audio files.
// ---------------------------------------------------------------------
let audioCtx = null;
function audio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}
function tone(freq, dur, type = "sine", vol = 0.16, slideTo = null, delay = 0) {
  if (save.muted || SHOT) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}
const sfx = {
  click: () => tone(660, 0.07, "triangle", 0.1),
  pop: () => tone(420, 0.12, "sine", 0.18, 880),
  chomp: () => { tone(180, 0.1, "square", 0.14, 90); tone(150, 0.1, "square", 0.12, 80, 0.13); },
  burp: () => tone(220, 0.55, "sawtooth", 0.2, 55),
  coin: () => { tone(990, 0.09, "square", 0.08); tone(1320, 0.14, "square", 0.08, null, 0.08); },
  freeze: () => tone(1560, 0.3, "sine", 0.12, 2200),
  combo: () => [523, 659, 784].forEach((f, i) => tone(f, 0.14, "triangle", 0.14, null, i * 0.07)),
  fanfare: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.22, "triangle", 0.16, null, i * 0.11)),
  sad: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, "triangle", 0.14, null, i * 0.16)),
  rival: () => tone(300, 0.16, "square", 0.09, 210),
};

// ---------------------------------------------------------------------
// UI state
// ---------------------------------------------------------------------
const ui = {
  screen: "title",
  deckId: "bakery",
  run: null,
  enc: null,            // current encounter state
  node: null,           // current map node
  mode: "campaign",
  endlessCount: 0,
  reward: null,         // {choices, after}
  shop: null,
  event: null,
  deckGrid: null,       // {title, action, filter}
  puzzleIndex: 0,
  puzzleSelected: new Set(),
  puzzleMsg: "",
  hover: { x: -99, y: -99 },
  buttons: [],
  handHit: [],
  flying: [],
  particles: [],
  bannerText: "",
  bannerColor: CORAL,
  bannerUntil: 0,
  shakeUntil: 0,
  chewUntil: 0,
  burpUntil: 0,
  lockUntil: 0,
  hintIndices: [],
  hintUntil: 0,
  endInfo: null,
  message: "",
};

function now() { return SHOT ? 100000 : performance.now(); }
function banner(msg, color = CORAL) {
  ui.bannerText = msg;
  ui.bannerColor = color;
  ui.bannerUntil = now() + 2200;
  announce(msg);
}
function burst(x, y, colors, n = 26, speed = 260) {
  if (SHOT) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    ui.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160,
      life: 0, ttl: 0.7 + Math.random() * 0.7,
      color: colors[i % colors.length], size: 4 + Math.random() * 7,
      rot: Math.random() * Math.PI,
    });
  }
}
function confettiRain(n = 90) {
  if (SHOT) return;
  const colors = ["#ff5d8f", "#ffd166", "#7ed321", "#38bdf8", "#ff6b57", "#a855f7"];
  for (let i = 0; i < n; i++) {
    ui.particles.push({
      x: Math.random() * W, y: -20 - Math.random() * 220,
      vx: (Math.random() - 0.5) * 70, vy: 130 + Math.random() * 170,
      life: 0, ttl: 2.6 + Math.random(), color: colors[i % colors.length],
      size: 5 + Math.random() * 7, rot: Math.random() * Math.PI,
    });
  }
}

// ---------------------------------------------------------------------
// Run / encounter flow
// ---------------------------------------------------------------------
function startRun(mode) {
  ui.mode = mode;
  ui.endlessCount = 0;
  const seed = mode === "daily" ? dailySeed()
    : SEED_PARAM ? hashSeed(SEED_PARAM) : (Date.now() % 100000000);
  ui.run = createRun({ seed, deckId: ui.deckId, ascension: save.ascension, mode });
  save.stats.runs++;
  persist();
  if (mode === "endless") {
    nextEndlessFeast();
  } else {
    ui.screen = "map";
    banner(mode === "daily" ? "Daily Menu — same seed for everyone today!" : "Act 1: pick your first table!", TEAL);
  }
}

function beginEncounter(guestId, opts = {}) {
  const run = ui.run;
  ui.enc = createEncounter({
    seed: (run ? run.seed : 1) + ui.endlessCount * 7919 + (ui.node ? hashSeed(ui.node.id) : 0) + (opts.salt || 0),
    guestId,
    deckCards: run ? run.deck : undefined,
    deckId: ui.deckId,
    relics: run ? run.relics : [],
    hearts: run ? run.hearts : 5,
    maxHearts: run ? run.maxHearts : 5,
    coins: run ? run.coins : 0,
    stars: run ? run.stars : 0,
    ascension: save.ascension,
    elite: !!opts.elite,
    targetBonus: opts.targetBonus || 0,
  });
  ui.hintIndices = [];
  ui.screen = "battle";
  const g = ui.enc.guest;
  announce(g.name + " wants exactly " + ui.enc.target + ". Your hand: " +
    ui.enc.hand.map((c) => cardDef(c).name + " " + instValue(c)).join(", "));
}

function nextEndlessFeast() {
  const rng = makeRng((ui.run.seed || 1) + ui.endlessCount * 104729);
  const guests = ["gloop", "madame-macaron", "captain-brine", "professor-pickle",
    "senor-scoville", "allergic-al", "duchess-double-dessert", "impatient-imp",
    "copycat-kiko", "sleepy-sloth-maw", "coin-goblin-gus", "grandma-gravy"];
  const guestId = ui.endlessCount > 0 && ui.endlessCount % 5 === 4
    ? "king-bellymore" : rng.pick(guests);
  beginEncounter(guestId, { targetBonus: Math.floor(ui.endlessCount / 2), salt: ui.endlessCount });
  banner("Endless Buffet — feast #" + (ui.endlessCount + 1), TEAL);
}

function syncRunFromEncounter() {
  if (!ui.run || !ui.enc) return;
  ui.run.hearts = ui.enc.hearts;
  ui.run.coins = ui.enc.coins;
  ui.run.stars = ui.enc.stars;
}

function onEncounterEnd() {
  const enc = ui.enc;
  syncRunFromEncounter();
  save.stats.burps += enc.burps;
  save.stats.combos += enc.combos;
  save.stats.sequences += enc.sequences;
  if (enc.combos > 0 && save.stats.combos >= 10) unlock("combo-king");
  if (save.stats.sequences >= 5) unlock("sequence-star");

  if (enc.result === "feast") {
    save.stats.feasts++;
    unlock("first-feast");
    if (enc.burps === 0) unlock("no-burp");
    if (enc.burps >= 3) unlock("burp-survivor");
    if (enc.guest.boss) unlock("boss-slayer");
    if (enc.guest.id === "the-empty-emperor") unlock("emperor");
    if (ui.run) { ui.run.feastsWon++; ui.run.burps += enc.burps; }
    sfx.fanfare();
    confettiRain(enc.guest.boss ? 160 : 90);
    persist();
    setTimeout(() => afterFeast(), SHOT ? 0 : 1500);
  } else {
    sfx.sad();
    persist();
    setTimeout(() => {
      ui.endInfo = {
        won: false,
        title: enc.result === "stormed-out" ? "HE STORMED OUT!" : "BURPED OUT!",
        lines: [
          enc.guest.name + " wanted exactly " + enc.target + ".",
          ui.mode === "endless"
            ? "You cleared " + ui.endlessCount + " endless feasts."
            : "The run ends at Act " + ((ui.run?.act ?? 0) + 1) + ".",
          "Feasts won: " + (ui.run ? ui.run.feastsWon : 0) + "   Stars: " + (ui.run ? ui.run.stars : 0),
        ],
      };
      if (ui.mode === "endless") {
        save.stats.bestEndless = Math.max(save.stats.bestEndless, ui.endlessCount);
        persist();
      }
      ui.screen = "lose";
    }, SHOT ? 0 : 1400);
  }
}

function afterFeast() {
  const run = ui.run;
  if (ui.mode === "endless") {
    ui.endlessCount++;
    if (ui.endlessCount >= 10) unlock("endless-10");
    save.stats.bestEndless = Math.max(save.stats.bestEndless, ui.endlessCount);
    if (ui.endlessCount % 3 === 0 && run) {
      run.hearts = Math.min(run.maxHearts, run.hearts + 1);
      banner("A breather: +1 heart", "#3f8f00");
    }
    offerReward(() => nextEndlessFeast());
    return;
  }
  // campaign / daily
  const node = ui.node;
  if (node && node.type === "boss" && run.relics.some((id) => RELIC_BY_ID[id]?.code === "healBoss")) {
    run.hearts = Math.min(run.maxHearts, run.hearts + 2);
  }
  if (node) advanceRun(run, node.id);
  if (run.won) {
    save.stats.wins++;
    if (ui.mode === "daily") { save.stats.dailies++; unlock("daily"); }
    if (save.ascension >= 5) unlock("ascension-5");
    if (save.ascension >= 10) unlock("ascension-10");
    persist();
    ui.endInfo = {
      won: true,
      title: "GRAND FEAST CHAMPION!",
      lines: [
        "The Empty Emperor is exactly full. The diner erupts.",
        "Feasts won: " + run.feastsWon + "   Burps survived: " + run.burps,
        "Coins: " + run.coins + "   Stars: " + run.stars + "   Relics: " + run.relics.length,
        "Deck size: " + run.deck.length + " cards   Ascension: " + save.ascension,
      ],
    };
    ui.screen = "win";
    confettiRain(180);
    return;
  }
  offerReward(() => { ui.screen = "map"; });
}

function offerReward(after) {
  const rng = makeRng((ui.run?.seed || 7) + (ui.run?.feastsWon || 0) * 31 + ui.endlessCount * 17);
  const count = ui.run?.relics.some((id) => RELIC_BY_ID[id]?.code === "extraReward") ? 4 : 3;
  ui.reward = { choices: rewardChoices(rng, count), after };
  ui.screen = "reward";
}

function enterNode(node) {
  ui.node = node;
  const run = ui.run;
  const rng = makeRng(run.seed + hashSeed(node.id));
  if (node.type === "battle" || node.type === "elite" || node.type === "boss") {
    beginEncounter(guestForNode(run, node, rng), { elite: node.type === "elite" });
    if (node.type === "boss") banner("BOSS: " + ui.enc.guest.name + "!", "#7c3aed");
    else if (node.type === "elite") banner("Elite guest — bigger belly, bigger tips!", CORAL);
  } else if (node.type === "shop") {
    ui.shop = shopOffers(rng, run.relics);
    ui.screen = "shop";
  } else if (node.type === "event") {
    ui.event = rng.pick(EVENTS);
    ui.screen = "event";
  } else if (node.type === "rest") {
    ui.screen = "rest";
  }
}

function finishNode() {
  if (ui.node) advanceRun(ui.run, ui.node.id);
  ui.node = null;
  if (ui.run.won) { afterFeast(); return; }
  ui.screen = "map";
}

// ---------------------------------------------------------------------
// Battle actions: translate engine events into animation + sound.
// ---------------------------------------------------------------------
const MOUTH = { x: 600, y: 352 };

function handleEvents(events, fromPos) {
  for (const ev of events) {
    if (ev.type === "feed") {
      ui.chewUntil = now() + 650;
      sfx.chomp();
      burst(MOUTH.x, MOUTH.y, ["#ffd166", "#ff5d8f", "#7ed321"], 14, 200);
    } else if (ev.type === "burp") {
      ui.burpUntil = now() + 1100;
      ui.shakeUntil = now() + 600;
      sfx.burp();
      burst(MOUTH.x, MOUTH.y - 30, ["#a3e635", "#65a30d", "#fff6e5"], 34, 320);
      banner("BURP! Overfilled — belly drops to " + ev.resetTo + (ev.heartLost ? ", -1 heart" : ", shielded!"), "#b01e08");
    } else if (ev.type === "feast") {
      banner("EXACTLY " + ui.enc.target + "! FEAST! +" + ev.coins + " coins", "#3f8f00");
    } else if (ev.type === "combo") {
      sfx.combo();
      banner("Flavor combo! Three " + ev.flavor + " — +" + ev.coins + " coins, +1 energy", FLAVORS[ev.flavor].dark);
      burst(MOUTH.x, MOUTH.y - 90, [FLAVORS[ev.flavor].color, "#ffd166"], 30, 300);
    } else if (ev.type === "sequence") {
      sfx.combo();
      banner("Sequence! +" + ev.coins + " coins", "#0e7c86");
    } else if (ev.type === "freeze") {
      sfx.freeze();
      banner("Rival chef frozen solid!", "#0284c7");
    } else if (ev.type === "rival-feed") {
      sfx.rival();
      ui.chewUntil = now() + 500;
      banner(ui.enc.rivalName + " sneaks in +" + ev.amount + "!", "#b01e08");
    } else if (ev.type === "rival-steal") {
      banner(ui.enc.rivalName + " stole " + ev.coins + " coins!", "#b96a00");
    } else if (ev.type === "rival-spice") {
      banner("Appetite grows — now exactly " + ev.target + "!", "#b01e08");
    } else if (ev.type === "rival-frozen") {
      banner("The rival stays frozen. Your move!", "#0284c7");
    } else if (ev.type === "coins") {
      sfx.coin();
    } else if (ev.type === "heal") {
      banner("+1 heart. Tastes like forgiveness.", "#ff4b6e");
    }
  }
  if (ui.enc && ui.enc.over) {
    ui.lockUntil = now() + 1600;
    onEncounterEnd();
  }
}

function playHandCard(index, fromPos) {
  const enc = ui.enc;
  if (!enc || enc.over || now() < ui.lockUntil) return;
  const inst = enc.hand[index];
  if (!inst) return;
  if (effectiveCost(enc, inst, index) > enc.energy) {
    banner("Not enough energy for " + cardDef(inst).name + "!", "#b96a00");
    tone(200, 0.15, "square", 0.1);
    return;
  }
  const def = cardDef(inst);
  if (fromPos && !SHOT) {
    ui.flying.push({ def, x0: fromPos.x, y0: fromPos.y, x1: MOUTH.x, y1: MOUTH.y, t0: now(), dur: 380 });
  }
  ui.hintIndices = [];
  const res = playCard(enc, index);
  if (res.ok) handleEvents(res.events, fromPos);
}

function doEndTurn() {
  const enc = ui.enc;
  if (!enc || enc.over || now() < ui.lockUntil) return;
  sfx.click();
  ui.hintIndices = [];
  const res = endTurn(enc);
  if (res.ok) handleEvents(res.events);
}

function doHint() {
  const enc = ui.enc;
  if (!enc || enc.over) return;
  const need = enc.target - enc.belly;
  const values = enc.hand.map((c) => effectiveValue(enc, c));
  const costs = enc.hand.map((c, i) => effectiveCost(enc, c, i));
  const exact = solveExact(values, costs, need, enc.energy);
  if (exact) {
    ui.hintIndices = exact;
    ui.hintUntil = now() + 4000;
    banner("Hint: those cards land EXACTLY on " + enc.target + "!", "#3f8f00");
    sfx.pop();
  } else {
    banner("No exact line this turn — feed safe, or shrink him.", "#b96a00");
  }
}

// ---------------------------------------------------------------------
// Event / shop / rest effects
// ---------------------------------------------------------------------
function applyEventChoice(choice) {
  const run = ui.run;
  const rng = makeRng(run.seed + hashSeed(ui.event.id) + run.feastsWon);
  const code = choice.code;
  if (code === "heal1") run.hearts = Math.min(run.maxHearts, run.hearts + 1);
  else if (code === "heal2") run.hearts = Math.min(run.maxHearts, run.hearts + 2);
  else if (code.startsWith("coins")) run.coins += parseInt(code.slice(5), 10);
  else if (code === "upgradeRandom" && run.deck.length) {
    const i = rng.int(run.deck.length);
    run.deck[i] = upgradeInstance(run.deck[i]);
    banner("Upgraded " + cardDef(run.deck[i]).name + " (+1 value)!", TEAL);
  } else if (code === "buyRelic") {
    if (run.coins >= 70) {
      run.coins -= 70;
      const pool = Object.values(RELIC_BY_ID).filter((r) => !run.relics.includes(r.id));
      if (pool.length) {
        const relic = rng.pick(pool);
        run.relics.push(relic.id);
        banner("Relic gained: " + relic.name + "!", "#7c3aed");
        if (run.relics.length >= 6) unlock("collector");
      }
    } else banner("Not enough coins for the whisper spice.", "#b96a00");
  } else if (code === "rareCard") {
    const rares = CARDS.filter((c) => c.rarity === "rare" || c.rarity === "legendary");
    const card = rng.pick(rares);
    run.deck.push(makeInstance(card.id));
    banner("Learned " + card.name + "!", TEAL);
  } else if (code === "catFeed") {
    if (run.deck.length > 8) run.deck.splice(rng.int(run.deck.length), 1);
    run.hearts = Math.min(run.maxHearts, run.hearts + 1);
    banner("The cat purrs. Your deck is leaner.", TEAL);
  } else if (code === "gamble") {
    if (rng.chance(0.5)) { run.coins += 120; banner("The judge weeps with joy: +120 coins!", "#3f8f00"); sfx.coin(); }
    else { run.hearts = Math.max(1, run.hearts - 1); banner("The judge spits. -1 heart.", "#b01e08"); }
  } else if (code === "freezeCard") {
    const freezes = CARDS.filter((c) => c.effect === "freeze");
    const card = rng.pick(freezes);
    run.deck.push(makeInstance(card.id));
    banner("Gained " + card.name + " (freeze)!", "#0284c7");
  } else if (code === "wishUpgrade") {
    if (run.coins >= 20) {
      run.coins -= 20;
      const i = rng.int(run.deck.length);
      run.deck[i] = upgradeInstance(run.deck[i]);
      banner("The fountain sparkles: " + cardDef(run.deck[i]).name + " upgraded!", TEAL);
    } else banner("You need 20 coins to make a wish.", "#b96a00");
  } else if (code === "duplicate" && run.deck.length) {
    const copy = { ...rng.pick(run.deck) };
    run.deck.push(copy);
    banner("Duplicated " + cardDef(copy).name + "!", TEAL);
  }
  if (run.deck.length >= 24) unlock("big-deck");
  if (run.coins >= 300) unlock("rich-chef");
  sfx.pop();
  finishNode();
}

// ---------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------
function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (W / rect.width),
    y: (evt.clientY - rect.top) * (H / rect.height),
  };
}
canvas.addEventListener("pointermove", (evt) => { ui.hover = canvasPos(evt); });
canvas.addEventListener("pointerdown", (evt) => {
  audio();
  const p = canvasPos(evt);
  ui.hover = p;
  // hand cards first (they overlap buttons at the bottom edge)
  for (let i = ui.handHit.length - 1; i >= 0; i--) {
    const hit = ui.handHit[i];
    if (p.x >= hit.x && p.x <= hit.x + hit.w && p.y >= hit.y && p.y <= hit.y + hit.h) {
      hit.action(p);
      return;
    }
  }
  for (let i = ui.buttons.length - 1; i >= 0; i--) {
    const b = ui.buttons[i];
    if (!b.disabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      b.action(p);
      return;
    }
  }
});
window.addEventListener("keydown", (evt) => {
  const key = evt.key.toLowerCase();
  if (key === "m") { save.muted = !save.muted; persist(); banner(save.muted ? "Sound off" : "Sound on", TEAL); return; }
  if (ui.screen === "battle") {
    if (key >= "1" && key <= "9") {
      const i = parseInt(key, 10) - 1;
      playHandCard(i, handCardPos(i));
    } else if (key === "enter" || key === " ") { evt.preventDefault(); doEndTurn(); }
    else if (key === "h") doHint();
    else if (key === "escape" && ui.run && ui.mode !== "endless") ui.screen = "map";
  } else if (ui.screen === "title") {
    if (key >= "1" && key <= "4") ui.deckId = DECKS[parseInt(key, 10) - 1].id;
    else if (key === "enter") startRun("campaign");
  } else if (key === "escape") {
    if (ui.screen === "help" || ui.screen === "achievements" || ui.screen === "puzzle") ui.screen = "title";
    else if (ui.screen === "deckgrid") ui.screen = ui.deckGrid?.back || "map";
  }
});

function addButton(x, y, w, h, label, action, opts = {}) {
  ui.buttons.push({ x, y, w, h, action, disabled: !!opts.disabled });
  const hover = ui.hover.x >= x && ui.hover.x <= x + w && ui.hover.y >= y && ui.hover.y <= y + h;
  button(ctx, x, y, w, h, label, { ...opts, hover });
}
function isHover(x, y, w, h) {
  return ui.hover.x >= x && ui.hover.x <= x + w && ui.hover.y >= y && ui.hover.y <= y + h;
}

// Player hand geometry, shared by rendering, input and keyboard plays.
function handCardPos(i) {
  const enc = ui.enc;
  const n = enc ? enc.hand.length : 5;
  const spacing = n <= 5 ? 132 : n <= 7 ? 112 : 94;
  // shrink the cards as the hand grows so fanned neighbours overlap
  // only the card edges, never the name strip or effect text
  const w = n <= 5 ? 150 : n <= 7 ? 132 : 118;
  const h = Math.round(w * 1.4);
  const cx = 600 + (i - (n - 1) / 2) * spacing;
  const lift = Math.abs(i - (n - 1) / 2) * 7;
  return { x: cx, y: 793 - h / 2 + lift, rot: (i - (n - 1) / 2) * 0.045, w, h };
}

// Small dark pill behind a label that sits on the busy diner/floor,
// so white text stays readable wherever it lands.
function labelPill(str, x, y, size = 16, fill = "rgba(38,50,56,0.62)") {
  ctx.font = "800 " + size + "px 'Trebuchet MS', sans-serif";
  const w = ctx.measureText(str).width + 26;
  rr(ctx, x - w / 2, y - size * 0.85, w, size * 1.7, size * 0.85);
  ctx.fillStyle = fill; ctx.fill();
  text(ctx, str, x, y + 1, size, "#ffffff");
}

// ---------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------
function drawHud(hearts, maxHearts, coins, stars, relicIds) {
  panel(ctx, 18, 62, W - 36, 56, "rgba(255,246,229,0.94)", 18);
  for (let i = 0; i < maxHearts; i++) {
    drawHeart(ctx, 52 + i * 40, 90, 34, i < hearts);
  }
  const coinX = 70 + maxHearts * 40;
  drawCoin(ctx, coinX, 90, 34);
  text(ctx, String(coins), coinX + 26, 91, 26, INK, "left");
  drawStar(ctx, coinX + 118, 90, 36, true);
  text(ctx, String(stars), coinX + 142, 91, 26, INK, "left");
  // relic row
  const relicStart = coinX + 210;
  (relicIds || []).slice(0, 12).forEach((id, i) => {
    const relic = RELIC_BY_ID[id];
    if (relic) drawRelic(ctx, relicStart + i * 48, 90, 42, relic);
  });
  if (relicIds && relicIds.length > 12) {
    text(ctx, "+" + (relicIds.length - 12), relicStart + 12 * 48, 91, 20, INK, "left");
  }
  addButton(W - 176, 70, 72, 40, save.muted ? "SOUND OFF" : "SOUND", () => {
    save.muted = !save.muted; persist();
  }, { fill: TEAL, size: 15 });
  addButton(W - 94, 70, 62, 40, "HELP", () => { ui.helpBack = ui.screen; ui.screen = "help"; },
    { fill: "#7c3aed", size: 16 });
}

function monsterMood(t) {
  if (SHOT) return ui.enc?.result === "feast" ? "feast" : "hungry";
  if (t < ui.burpUntil) return "burp";
  if (ui.enc?.result === "feast") return "feast";
  if (ui.enc?.guest.rule === "sleepy") return "sleepy";
  return "hungry";
}

function renderBattle(t, opts = {}) {
  const enc = ui.enc;
  const guest = enc.guest;
  // no menu board here either (same opt-out as the title screen):
  // on the encounter screen it only peeked out from behind the
  // MONSTER MENU ribbon, the guest panel and the HUD as stray
  // fragments of text ("sweet 1-9", "MEI") on cover and boss shots
  drawDiner(ctx, W, H, t, { menuBoard: false });
  drawTable(ctx, W, H);

  const shake = !SHOT && t < ui.shakeUntil ? Math.sin(t / 28) * 7 : 0;
  const chew = !SHOT && t < ui.chewUntil ? Math.sin((ui.chewUntil - t) / 90) : 0;
  const bob = SHOT ? 0 : Math.sin(t / 640) * 5;

  // guest info panel (left) — the cover shot swaps it for the title ribbon
  if (!opts.coverRibbon) {
  // taller panel + line caps: guest text, turn and the last log line
  // all stay inside the panel instead of spilling over its bottom edge
  panel(ctx, 20, 140, 252, 274);
  fitText(ctx, guest.name, 146, 168, 228, 25, INK);
  text(ctx, guest.title, 146, 194, 16, "#8a5a33");
  if (guest.boss) {
    rr(ctx, 86, 206, 120, 28, 14);
    ctx.fillStyle = "#7c3aed"; ctx.fill();
    text(ctx, "BOSS", 146, 221, 17, "#ffffff");
  }
  wrapText(ctx, guest.text, 146, guest.boss ? 254 : 230, 222, 21, 16, "#455a64", 700, 3);
  text(ctx, "Turn " + enc.turn + (enc.maxTurns <= 12 ? " / " + enc.maxTurns : ""), 146, 336, 19, TEAL);
  const lastLog = enc.log[enc.log.length - 1] || "";
  wrapText(ctx, lastLog, 146, 366, 224, 18, 13.5, "#78909c", 600, 2);
  }

  // rival chef + his visible hand (right). Labels sit on a cream
  // pill above the cards, never under them. The hand spreads left
  // with only a 4px overlap per card (86 wide, 82 spacing): at the
  // old 63 spacing the next card covered the right end of every
  // name ("Cheeseburg", "Chili Noodl"). Each name is fitted to the
  // 70px that stays visible (visible span is -43..+39 around the
  // card center, so nameX -2 centers it in that span with a 6px
  // margin on both sides) and long multi-word names wrap to two
  // lines instead of shrinking past readability.
  drawChef(ctx, 1146, 252, 1.02, { frozen: enc.rivalFrozen });
  rr(ctx, 1056, 372, 180, 52, 14);
  ctx.fillStyle = "rgba(255,246,229,0.94)"; ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  fitText(ctx, enc.rivalName, 1146, 388, 164, 18, INK);
  text(ctx, "Rival's hand", 1146, 410, 15, "#8a5a33");
  enc.rivalHand.forEach((inst, i) => {
    const def = cardDef(inst);
    const cx = 1083 + (i - (enc.rivalHand.length - 1) / 2) * 82;
    drawCard(ctx, cx, 490, 86, 122, def, {
      value: instValue(inst), small: true,
      rot: (i - (enc.rivalHand.length - 1) / 2) * 0.05,
      nameMaxWidth: 70, nameX: -2, nameWrap: true,
    });
  });
  // rival intent bubble
  if (!enc.over) {
    const intent = enc.rivalIntent;
    speechBubble(ctx, 946, 132, 300, 62,
      [enc.rivalFrozen ? "FROZEN!" : "Rival: " + intent.text],
      { tailX: 1146, tailY: 222, size: 21, fill: enc.rivalFrozen ? "#e0f2fe" : "#ffe0d8" });
  }

  // the monster, center stage
  const mouth = SHOT ? 0.92
    : t < ui.burpUntil ? 1
    : t < ui.chewUntil ? 0.35 + Math.abs(chew) * 0.5
    : 0.72 + Math.sin(t / 900) * 0.14;
  drawMonster(ctx, MOUTH.x + shake, 392 + bob, 0.94, {
    palette: guest.palette,
    mood: monsterMood(t),
    mouth,
    bellyFrac: enc.belly / enc.target,
    crown: guest.boss,
    bow: guest.rule === "picky" || guest.rule === "doubleDessert",
    spots: guest.rule === "allergic",
    sweat: guest.rule === "impatient",
    squash: chew * 0.7,
  });

  // belly banner: the number the whole game is about
  const need = enc.target - enc.belly;
  panel(ctx, 408, 128, 384, 74, enc.belly > enc.target ? "#ffe0d8" : CREAM, 20);
  text(ctx, "BELLY  " + enc.belly + " / " + enc.target, 600, 156, 42,
    enc.belly === enc.target ? "#3f8f00" : INK);
  text(ctx, enc.over
    ? (enc.result === "feast" ? "EXACTLY FULL!" : "DINNER RUINED")
    : need > 0 ? "Feed exactly " + need + " more!" : "Too full!",
    600, 188, 19, need > 0 && need <= 9 ? "#3f8f00" : "#8a5a33");
  // monster speech: the demand
  if (opts.coverRibbon) {
    // no tagline line here: it sat on top of the guest panel. The
    // ribbon + "EXACTLY n!" bubble already sell the twist on cover.
    ribbon(ctx, 34, 128, 330, 58, "MONSTER MENU", CORAL, 34);
    panel(ctx, 34, 214, 300, 130);
    text(ctx, guest.name + ", " + guest.title, 184, 252, 20, INK);
    wrapText(ctx, guest.text, 184, 282, 272, 20, 15.5, "#455a64");
    speechBubble(ctx, 252, 368, 196, 56, ["EXACTLY " + enc.target + "!"],
      { tailX: 478, tailY: 396, size: 25, fill: "#fff3c4" });
  } else {
    speechBubble(ctx, 252, 118, 196, 56, ["EXACTLY " + enc.target + "!"],
      { tailX: 470, tailY: 210, size: 25, fill: "#fff3c4" });
  }
  if (opts.bossBanner) {
    // short hand-written rule lines (the raw guest text overflowed
    // the ribbon and ran over the "Your hand" label); ribbon() also
    // auto-shrinks as a safety net. Sits clear above the hand label.
    const bossRules = {
      "king-bellymore": "BOSS RULE: 36-POINT BELLY · RELENTLESS RIVAL",
      "the-empty-emperor": "BOSS RULE: APPETITE GROWS +1 EVERY TURN",
    };
    const rule = bossRules[guest.id] ||
      "BOSS RULE: " + guest.text.split(/[.,]/)[0].replace(/^A /i, "").toUpperCase();
    ribbon(ctx, 365, 492, 510, 44, rule, "#7c3aed", 19);
  }

  // draw / discard piles + energy; labels on dark pills, piles
  // nudged in from the left edge so nothing clips the screen
  drawCardBack(ctx, 80, 508, 84, 118, -0.06);
  labelPill("Deck " + enc.drawPile.length, 80, 584, 16);
  if (enc.discard.length) {
    drawCard(ctx, 80, 656, 84, 118, cardDef(enc.discard[enc.discard.length - 1]), { small: true, rot: 0.05 });
  } else {
    rr(ctx, 38, 597, 84, 118, 14);
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 3; ctx.setLineDash([8, 7]); ctx.stroke();
    ctx.setLineDash([]);
  }
  labelPill("Discard " + enc.discard.length, 80, 732, 15);
  for (let i = 0; i < Math.max(enc.maxEnergy, enc.energy); i++) {
    drawEnergyOrb(ctx, 150 + i * 46, 756, 40, i < enc.energy);
  }
  labelPill("energy", 150 + Math.max(enc.maxEnergy, enc.energy) * 46 + 30, 757, 15);

  // player hand, fanned, exact-landing cards glow green
  ui.handHit = [];
  enc.hand.forEach((inst, i) => {
    const def = cardDef(inst);
    const pos = handCardPos(i);
    const hovered = !SHOT && isHover(pos.x - pos.w / 2, pos.y - pos.h / 2, pos.w, pos.h);
    // highlightIndices/exactIndices are screenshot staging only: they
    // lift a whole exact combination (e.g. boss 5+4=9) with the same
    // green glow a single exact-landing card gets automatically.
    const lifted = hovered || (opts.highlightIndex === i) ||
      (opts.highlightIndices || []).includes(i);
    const value = effectiveValue(enc, inst);
    const cost = effectiveCost(enc, inst, i);
    const exact = (!enc.over && enc.belly + value === enc.target && cost <= enc.energy) ||
      (opts.exactIndices || []).includes(i);
    const hinted = ui.hintIndices.includes(i) && t < ui.hintUntil;
    const cy = pos.y - (lifted ? 44 : 0) - (hinted ? 26 : 0);
    drawCard(ctx, pos.x, cy, pos.w, pos.h, def, {
      value, cost, upgraded: (inst.upgrade || 0) > 0,
      highlight: lifted || hinted, exact,
      dim: cost > enc.energy, rot: lifted ? 0 : pos.rot,
    });
    text(ctx, String(i + 1), pos.x, cy + pos.h / 2 + 14, 15, "rgba(255,255,255,0.9)");
    ui.handHit.push({
      x: pos.x - pos.w / 2, y: cy - pos.h / 2, w: pos.w, h: pos.h,
      action: (p) => playHandCard(i, { x: pos.x, y: cy }),
    });
  });
  // In staged shots the lifted exact card(s) sit centre-hand, where
  // this long pill (drawn after the cards) would cover their value
  // badge and cost orbs; shots use a short pill clear on the left.
  if (opts.shortHandLabel) labelPill("YOUR HAND", 205, 562, 16);
  else labelPill("Your hand — click a card to feed him", 600, 562, 16);

  // end turn + hint
  addButton(1046, 676, 208, 66, "END TURN", doEndTurn,
    { fill: enc.over ? "#b0bec5" : "#3f8f00", size: 27, disabled: enc.over });
  addButton(1046, 612, 208, 50, "HINT (H)", doHint, { fill: TEAL, size: 20, disabled: enc.over });
  // status pills stack above the boss banner when it is shown
  const pillBase = opts.bossBanner ? 446 : 500;
  if (enc.shield) banner2("Burp shield up", 600, pillBase, "#0284c7");
  if (enc.doubleNext) banner2("Next card feeds DOUBLE!", 600, pillBase + 26, "#7c3aed");

  drawHud(enc.hearts, enc.maxHearts, enc.coins, enc.stars, enc.relics);
}

function banner2(msg, x, y, color) {
  ctx.font = "800 19px 'Trebuchet MS', sans-serif";
  const w = ctx.measureText(msg).width + 36;
  rr(ctx, x - w / 2, y - 18, w, 36, 18);
  ctx.fillStyle = color; ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  text(ctx, msg, x, y + 1, 19, "#ffffff");
}

// Title screen: monster waving, deck choices along the bottom.
function renderTitle(t) {
  // no menu board / table runner here: both sat on top of the
  // tagline and ascension areas as stray overlapping boxes
  drawDiner(ctx, W, H, t, { menuBoard: false });
  drawTable(ctx, W, H, { runner: false });
  const bob = SHOT ? 0 : Math.sin(t / 700) * 6;
  drawMonster(ctx, 930, 360 + bob, 1.02, {
    palette: GUEST_BY_ID["gloop"].palette, mood: "feast", mouth: 0.95, bellyFrac: 0.7,
  });
  drawFood(ctx, "cake", 700, 470, 120, "#ff5d8f");
  drawFood(ctx, "burger", 1150, 500, 110, "#ffb020");
  drawChef(ctx, 1180, 210, 0.8, {});
  speechBubble(ctx, 1010, 96, 250, 54, ["EXACTLY 24!"], { tailX: 950, tailY: 190, size: 26, fill: "#fff3c4" });

  ribbon(ctx, 56, 84, 560, 92, "MONSTER MENU", CORAL, 58);
  // dark strip behind tagline + subtext so they read cleanly over
  // the window and wall tiles
  rr(ctx, 66, 190, 540, 98, 18);
  ctx.fillStyle = "rgba(10,74,84,0.62)"; ctx.fill();
  text(ctx, "Feed him exactly. Never overfill.", 336, 218, 30, "#ffffff");
  text(ctx, "A card duel against the rival chef: land the belly", 336, 250, 19, "#e0fbff");
  text(ctx, "on the exact number, or he burps your hearts away.", 336, 274, 19, "#e0fbff");

  // mode buttons
  const modes = [
    ["CAMPAIGN RUN", "3 acts · 50 nodes · 2 bosses", () => startRun("campaign"), "#3f8f00"],
    ["DAILY MENU", "today's seed, same for everyone", () => startRun("daily"), TEAL],
    ["ENDLESS BUFFET", "feast until you fall", () => startRun("endless"), "#b96a00"],
    ["PUZZLE PLATES", "48 exact-sum plates", () => { ui.screen = "puzzle"; }, "#7c3aed"],
  ];
  modes.forEach(([label, sub, action, color], i) => {
    const y = 300 + i * 72;
    addButton(86, y, 380, 56, label, action, { fill: color, size: 26 });
    text(ctx, sub, 486, y + 29, 16, "#ffffff", "left");
  });
  // ascension selector in its own panel: current modifier plus what
  // the next level adds, so the area never reads as an empty box
  panel(ctx, 76, 592, 400, 76, "rgba(255,246,229,0.95)", 16);
  text(ctx, "Ascension " + save.ascension, 141, 612, 19, INK);
  addButton(92, 626, 46, 34, "-", () => { save.ascension = Math.max(0, save.ascension - 1); persist(); },
    { fill: TEAL, size: 22 });
  addButton(144, 626, 46, 34, "+", () => { save.ascension = Math.min(10, save.ascension + 1); persist(); },
    { fill: TEAL, size: 22 });
  fitText(ctx, ASCENSIONS[save.ascension], 338, 616, 252, 14.5, "#37474f", "center", 700, 11);
  fitText(ctx, save.ascension < 10
    ? "Next: " + ASCENSIONS[save.ascension + 1]
    : "Max ascension — good luck, chef.",
    338, 642, 252, 13, "#8a5a33", "center", 700, 10.5);
  addButton(86, 678, 180, 46, "HOW TO PLAY", () => { ui.helpBack = "title"; ui.screen = "help"; },
    { fill: "#455a64", size: 18 });
  addButton(278, 678, 188, 46, "TROPHIES " + save.achievements.length + "/" + ACHIEVEMENTS.length,
    () => { ui.screen = "achievements"; }, { fill: "#b96a00", size: 18 });
  // stats on a dark pill: white text alone vanished on the checker floor
  labelPill("Feasts " + save.stats.feasts + " · Wins " + save.stats.wins +
    " · Best endless " + save.stats.bestEndless + " · Puzzles " + save.puzzlesSolved.length + "/48",
    640, 758, 16);

  // deck choices; label on an opaque pill so the monster's feet
  // behind it can never swallow the text
  labelPill("Choose your deck (keys 1-4):", 930, 556, 19);
  DECKS.forEach((deck, i) => {
    const x = 600 + i * 168, y = 578, w = 156, h = 146;
    const selected = ui.deckId === deck.id;
    ui.buttons.push({ x, y, w, h, action: () => { ui.deckId = deck.id; sfx.pop(); } });
    panel(ctx, x, y, w, h, selected ? "#fff3c4" : "rgba(255,246,229,0.92)", 16);
    if (selected) {
      rr(ctx, x - 4, y - 4, w + 8, h + 8, 18);
      ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 6; ctx.stroke();
    }
    const sample = CARD_BY_ID[deck.cards.map((n) => CARDS.find((c) => c.name === n).id)[4]];
    drawFood(ctx, sample.art, x + w / 2, y + 38, 70, FLAVORS[sample.flavor].color);
    fitText(ctx, deck.name, x + w / 2, y + 82, w - 16, 19, INK);
    // tagline block raised with room for two full lines inside the card
    wrapText(ctx, deck.tagline, x + w / 2, y + 104, w - 16, 15, 13, "#8a5a33", 700, 2);
  });
  addButton(W - 176, 14, 72, 40, save.muted ? "SOUND OFF" : "SOUND", () => {
    save.muted = !save.muted; persist();
  }, { fill: TEAL, size: 15 });
}

// Map screen: one act of branching nodes.
const NODE_STYLE = {
  battle: { label: "Feast", color: "#ff6b57", art: "burger" },
  elite: { label: "Elite", color: "#b01e08", art: "steak" },
  shop: { label: "Shop", color: "#f0a832", art: "candy" },
  event: { label: "Event", color: "#38bdf8", art: "lemon" },
  rest: { label: "Rest", color: "#7ed321", art: "cup" },
  boss: { label: "BOSS", color: "#7c3aed", art: "cake" },
};
function renderMap(t) {
  const run = ui.run;
  drawDiner(ctx, W, H, t);
  panel(ctx, 190, 128, 900, 620, "rgba(255,246,229,0.96)", 24);
  ribbon(ctx, 440, 140, 400, 56, "ACT " + (run.act + 1) + " OF 3", TEAL, 32);
  text(ctx, ui.mode === "daily" ? "Daily Menu — pick a table" : "Pick your next table",
    640, 218, 20, "#8a5a33");
  const nodes = run.maps[run.act];
  const pos = (node) => ({
    x: 330 + node.x * 620,
    y: 668 - node.row * 64,
  });
  // links
  for (const node of nodes) {
    for (const linkId of node.links) {
      const target = nodeById(run, linkId);
      if (!target || target.act !== run.act) continue;
      const a = pos(node), b = pos(target);
      const active = node.done && run.availableNodeIds.includes(linkId);
      ctx.strokeStyle = active ? "#ffd166" : "rgba(38,50,56,0.35)";
      ctx.lineWidth = active ? 7 : 4;
      ctx.setLineDash(active ? [] : [7, 7]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 14, b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  for (const node of nodes) {
    const p = pos(node);
    const available = run.availableNodeIds.includes(node.id);
    const style = NODE_STYLE[node.type];
    const r = node.type === "boss" ? 40 : 30;
    if (available && !SHOT) {
      const pulse = 1 + Math.sin(t / 260) * 0.09;
      circle(ctx, p.x, p.y, r * pulse + 7, "rgba(255,209,102,0.65)");
    }
    circle(ctx, p.x, p.y, r, node.done ? "#b0bec5" : style.color, INK, 4.5);
    drawFood(ctx, style.art, p.x, p.y - 2, r * 1.25, "#ffffff");
    text(ctx, style.label, p.x, p.y + r + 13, 15, node.done ? "#90a4ae" : INK);
    if (node.done) text(ctx, "done", p.x, p.y - r - 10, 13, "#78909c");
    if (available) {
      ui.buttons.push({
        x: p.x - r, y: p.y - r, w: r * 2, h: r * 2,
        action: () => { sfx.pop(); enterNode(node); },
      });
    }
  }
  // side info: deck + run summary
  panel(ctx, 20, 140, 156, 300);
  text(ctx, "Your run", 98, 166, 20, INK);
  const lines = [
    "Deck: " + DECKS.find((d) => d.id === run.deckId).name.replace(" Deck", ""),
    run.deck.length + " cards",
    "Relics: " + run.relics.length,
    "Feasts: " + run.feastsWon,
    "Ascension " + run.ascension,
  ];
  lines.forEach((l, i) => text(ctx, l, 98, 198 + i * 27, 16.5, "#455a64"));
  addButton(34, 352, 128, 44, "VIEW DECK", () => {
    ui.deckGrid = { title: "Your deck (" + run.deck.length + " cards)", action: null, back: "map" };
    ui.screen = "deckgrid";
  }, { fill: TEAL, size: 16 });
  drawMonster(ctx, 1168, 560, 0.62, {
    palette: GUEST_BY_ID[run.act >= 2 ? "the-empty-emperor" : "king-bellymore"].palette,
    mood: "hungry", mouth: 0.8, bellyFrac: 0.25, crown: true,
  });
  text(ctx, run.act >= 2 ? "The Empty Emperor waits..." : "King Bellymore waits...", 1168, 720, 16, "#ffffff");
  drawHud(run.hearts, run.maxHearts, run.coins, run.stars, run.relics);
}

function renderReward(t) {
  drawDiner(ctx, W, H, t);
  drawTable(ctx, W, H);
  drawMonster(ctx, 640, 300, 0.8, {
    palette: ui.enc ? ui.enc.guest.palette : GUEST_BY_ID.gloop.palette,
    mood: "feast", mouth: 0.5, bellyFrac: 1, crown: ui.enc?.guest.boss,
  });
  ribbon(ctx, 390, 92, 500, 64, "FEAST! CHOOSE A CARD", "#3f8f00", 34);
  const choices = ui.reward.choices;
  const spacing = choices.length > 3 ? 250 : 300;
  choices.forEach((id, i) => {
    const def = CARD_BY_ID[id];
    const cx = 640 + (i - (choices.length - 1) / 2) * spacing;
    const hovered = isHover(cx - 95, 430, 190, 266);
    drawCard(ctx, cx, 563 - (hovered ? 18 : 0), 190, 266, def, { highlight: hovered });
    ui.buttons.push({
      x: cx - 95, y: 430, w: 190, h: 266,
      action: () => {
        ui.run.deck.push(makeInstance(id));
        if (ui.run.deck.length >= 24) unlock("big-deck");
        banner(def.name + " added to your deck!", TEAL);
        sfx.coin();
        const after = ui.reward.after;
        ui.reward = null;
        after();
      },
    });
  });
  addButton(540, 722, 200, 52, "SKIP (+15 coins)", () => {
    ui.run.coins += 15;
    const after = ui.reward.after;
    ui.reward = null;
    after();
  }, { fill: "#455a64", size: 19 });
  drawHud(ui.run.hearts, ui.run.maxHearts, ui.run.coins, ui.run.stars, ui.run.relics);
}

function renderShop(t) {
  const run = ui.run;
  const shop = ui.shop;
  drawDiner(ctx, W, H, t);
  ribbon(ctx, 440, 84, 400, 60, "DINER SHOP", "#b96a00", 36);
  drawChef(ctx, 150, 300, 1.0, {});
  speechBubble(ctx, 60, 140, 250, 56, ["No refunds, darling."], { tailX: 150, tailY: 228, size: 19 });
  text(ctx, "Cards", 640, 172, 24, "#ffffff");
  shop.cards.forEach((offer, i) => {
    const cx = 360 + i * 190;
    const def = CARD_BY_ID[offer.id];
    const afford = run.coins >= offer.price && !offer.sold;
    drawCard(ctx, cx, 300, 150, 210, def, { dim: !afford });
    if (offer.sold) text(ctx, "SOLD", cx, 300, 30, "#b01e08");
    addButton(cx - 62, 420, 124, 42, offer.sold ? "SOLD" : offer.price + " coins", () => {
      if (run.coins < offer.price) { banner("Not enough coins!", "#b96a00"); return; }
      run.coins -= offer.price;
      offer.sold = true;
      run.deck.push(makeInstance(offer.id));
      sfx.coin();
      banner(def.name + " added!", TEAL);
    }, { fill: afford ? "#3f8f00" : "#b0bec5", size: 17, disabled: offer.sold });
  });
  text(ctx, "Relics", 640, 502, 24, "#ffffff");
  shop.relics.forEach((offer, i) => {
    const cx = 440 + i * 200;
    const relic = RELIC_BY_ID[offer.id];
    panel(ctx, cx - 88, 522, 176, 150, offer.sold ? "#eceff1" : CREAM, 16);
    drawRelic(ctx, cx, 566, 62, relic);
    text(ctx, relic.name, cx, 610, 16.5, INK);
    wrapText(ctx, relic.text, cx, 634, 164, 16, 12.5, "#455a64", 600);
    addButton(cx - 62, 682, 124, 42, offer.sold ? "SOLD" : offer.price + " coins", () => {
      if (run.coins < offer.price) { banner("Not enough coins!", "#b96a00"); return; }
      run.coins -= offer.price;
      offer.sold = true;
      run.relics.push(offer.id);
      if (relic.code === "extraHeart") {
        run.maxHearts += 1;
        run.hearts += 1;
      }
      if (run.relics.length >= 6) unlock("collector");
      sfx.coin();
      banner("Relic: " + relic.name + "!", "#7c3aed");
    }, { fill: run.coins >= offer.price && !offer.sold ? "#7c3aed" : "#b0bec5", size: 17, disabled: offer.sold });
  });
  addButton(60, 470, 210, 52, "HEAL 1 (" + shop.healPrice + ")", () => {
    if (run.coins < shop.healPrice) { banner("Not enough coins!", "#b96a00"); return; }
    if (run.hearts >= run.maxHearts) { banner("Hearts already full!", TEAL); return; }
    run.coins -= shop.healPrice;
    run.hearts += 1;
    sfx.pop();
  }, { fill: "#ff4b6e", size: 19 });
  addButton(60, 536, 210, 52, "REMOVE CARD (" + shop.removePrice + ")", () => {
    if (run.coins < shop.removePrice) { banner("Not enough coins!", "#b96a00"); return; }
    ui.deckGrid = {
      title: "Remove a card (" + shop.removePrice + " coins)", back: "shop",
      action: (index) => {
        run.coins -= shop.removePrice;
        const [gone] = run.deck.splice(index, 1);
        banner("Removed " + cardDef(gone).name + ". Leaner deck!", TEAL);
        ui.screen = "shop";
      },
    };
    ui.screen = "deckgrid";
  }, { fill: "#455a64", size: 17 });
  addButton(60, 602, 210, 56, "LEAVE SHOP", () => finishNode(), { fill: TEAL, size: 21 });
  drawHud(run.hearts, run.maxHearts, run.coins, run.stars, run.relics);
}

function renderEvent(t) {
  const run = ui.run;
  const ev = ui.event;
  drawDiner(ctx, W, H, t);
  drawTable(ctx, W, H);
  panel(ctx, 290, 150, 700, 430);
  ribbon(ctx, 420, 120, 440, 58, ev.name.toUpperCase(), TEAL, 27);
  drawFood(ctx, "lemon", 640, 262, 130, "#7ed321");
  wrapText(ctx, ev.text, 640, 356, 600, 27, 22, "#455a64");
  ev.choices.forEach((choice, i) => {
    addButton(390, 420 + i * 76, 500, 60, choice.label, () => applyEventChoice(choice),
      { fill: i === 0 ? CORAL : TEAL, size: 19 });
  });
  drawHud(run.hearts, run.maxHearts, run.coins, run.stars, run.relics);
}

function renderRest(t) {
  const run = ui.run;
  drawDiner(ctx, W, H, t);
  drawTable(ctx, W, H);
  drawMonster(ctx, 640, 330, 0.85, {
    palette: GUEST_BY_ID["sleepy-sloth-maw"].palette, mood: "sleepy", mouth: 0.25, bellyFrac: 0.5,
  });
  ribbon(ctx, 440, 92, 400, 60, "QUIET BOOTH", "#3f8f00", 36);
  text(ctx, "Rest, upgrade, or trim the deck?", 640, 180, 22, "#ffffff");
  addButton(240, 620, 240, 62, "NAP: HEAL 2", () => {
    run.hearts = Math.min(run.maxHearts, run.hearts + 2);
    banner("Rested. +2 hearts.", "#3f8f00");
    finishNode();
  }, { fill: "#ff4b6e", size: 23 });
  addButton(520, 620, 240, 62, "UPGRADE CARD", () => {
    ui.deckGrid = {
      title: "Upgrade a card (+1 value)", back: "rest",
      action: (index) => {
        run.deck[index] = upgradeInstance(run.deck[index]);
        banner(cardDef(run.deck[index]).name + " upgraded!", TEAL);
        finishNode();
      },
    };
    ui.screen = "deckgrid";
  }, { fill: TEAL, size: 23 });
  addButton(800, 620, 240, 62, "REMOVE CARD", () => {
    ui.deckGrid = {
      title: "Remove a card from your deck", back: "rest",
      action: (index) => {
        const [gone] = run.deck.splice(index, 1);
        banner("Removed " + cardDef(gone).name + ".", TEAL);
        finishNode();
      },
    };
    ui.screen = "deckgrid";
  }, { fill: "#455a64", size: 23 });
  drawHud(run.hearts, run.maxHearts, run.coins, run.stars, run.relics);
}

function renderDeckGrid(t) {
  const run = ui.run;
  drawDiner(ctx, W, H, t);
  panel(ctx, 90, 128, 1100, 620, "rgba(255,246,229,0.97)", 24);
  text(ctx, ui.deckGrid.title, 640, 162, 30, INK);
  const deck = run.deck;
  const cols = 8;
  const cw = 118, ch = 164;
  deck.forEach((inst, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const cx = 190 + col * 128;
    const cy = 278 + row * 178;
    if (cy > 720) return;
    const hovered = ui.deckGrid.action && isHover(cx - cw / 2, cy - ch / 2, cw, ch);
    drawCard(ctx, cx, cy - (hovered ? 8 : 0), cw, ch, cardDef(inst), {
      value: instValue(inst), upgraded: (inst.upgrade || 0) > 0, highlight: hovered, small: true,
    });
    if (ui.deckGrid.action) {
      ui.buttons.push({ x: cx - cw / 2, y: cy - ch / 2, w: cw, h: ch, action: () => ui.deckGrid.action(i) });
    }
  });
  addButton(560, 716, 160, 48, "BACK", () => { ui.screen = ui.deckGrid.back || "map"; },
    { fill: "#455a64", size: 20 });
  drawHud(run.hearts, run.maxHearts, run.coins, run.stars, run.relics);
}

function renderPuzzle(t) {
  drawDiner(ctx, W, H, t);
  drawTable(ctx, W, H);
  ribbon(ctx, 70, 80, 380, 58, "PUZZLE PLATES", "#7c3aed", 34);
  text(ctx, "Pick cards that sum EXACTLY to the target, inside the energy budget.",
    260, 162, 17, "#ffffff");
  // plate selector grid
  panel(ctx, 36, 190, 300, 470, "rgba(255,246,229,0.95)", 18);
  PUZZLES.forEach((puzzle, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    const x = 56 + col * 46, y = 212 + row * 52;
    const solved = save.puzzlesSolved.includes(puzzle.id);
    const current = i === ui.puzzleIndex;
    rr(ctx, x, y, 40, 44, 10);
    ctx.fillStyle = current ? "#ffd166" : solved ? "#7ed321" : "#eceff1";
    ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    text(ctx, String(i + 1), x + 20, y + 23, 17, INK);
    ui.buttons.push({
      x, y, w: 40, h: 44,
      action: () => { ui.puzzleIndex = i; ui.puzzleSelected = new Set(); ui.puzzleMsg = ""; },
    });
  });
  text(ctx, "Solved " + save.puzzlesSolved.length + " / 48", 186, 640, 19, TEAL);

  const puzzle = PUZZLES[ui.puzzleIndex];
  const check = checkPuzzle(puzzle, [...ui.puzzleSelected]);
  drawMonster(ctx, 1010, 320, 0.72, {
    palette: GUEST_BY_ID["tiny-tummy-pip"].palette, mood: "hungry",
    mouth: 0.85, bellyFrac: Math.min(1.1, check.sum / puzzle.target),
  });
  panel(ctx, 430, 196, 380, 96);
  text(ctx, puzzle.name + " — target EXACTLY " + puzzle.target, 620, 224, 25, INK);
  text(ctx, "Selected sum: " + check.sum + "   Energy: " + check.spent + " / " + puzzle.energy +
    "   Par: " + puzzle.par + " cards", 620, 258, 18,
    check.exact ? "#3f8f00" : check.over || check.overBudget ? "#b01e08" : "#455a64");

  const n = puzzle.hand.length;
  puzzle.hand.forEach((id, i) => {
    const def = CARD_BY_ID[id];
    const cx = 620 + (i - (n - 1) / 2) * 142;
    const selected = ui.puzzleSelected.has(i);
    drawCard(ctx, cx, 470 - (selected ? 34 : 0), 132, 185, def, { selected, highlight: selected });
    ui.buttons.push({
      x: cx - 66, y: 378, w: 132, h: 220,
      action: () => {
        if (ui.puzzleSelected.has(i)) ui.puzzleSelected.delete(i);
        else ui.puzzleSelected.add(i);
        sfx.pop();
      },
    });
  });
  if (ui.puzzleMsg) banner2(ui.puzzleMsg, 620, 592, "#7c3aed");
  addButton(430, 628, 220, 58, "SERVE PLATE", () => {
    const res = checkPuzzle(puzzle, [...ui.puzzleSelected]);
    if (res.exact) {
      if (!save.puzzlesSolved.includes(puzzle.id)) {
        save.puzzlesSolved.push(puzzle.id);
        persist();
        if (save.puzzlesSolved.length >= 10) unlock("puzzle-10");
        if (save.puzzlesSolved.length >= 48) unlock("puzzle-48");
      }
      ui.puzzleMsg = "EXACTLY " + puzzle.target + "! Plate solved!";
      sfx.fanfare();
      confettiRain(70);
      burst(1010, 300, ["#7ed321", "#ffd166", "#ff5d8f"], 30, 300);
    } else if (res.over) {
      ui.puzzleMsg = "Overfilled at " + res.sum + " — he burps!";
      sfx.burp();
    } else if (res.overBudget) {
      ui.puzzleMsg = "Too much energy: " + res.spent + " / " + puzzle.energy;
    } else {
      ui.puzzleMsg = "Only " + res.sum + " of " + puzzle.target + ". Still hungry!";
    }
  }, { fill: "#3f8f00", size: 24 });
  addButton(670, 628, 160, 58, "HINT", () => {
    const values = puzzle.hand.map((id) => CARD_BY_ID[id].value);
    const costs = puzzle.hand.map((id) => CARD_BY_ID[id].cost);
    const sol = solveExact(values, costs, puzzle.target, puzzle.energy);
    if (sol) {
      ui.puzzleSelected = new Set(sol.slice(0, Math.max(1, sol.length - 1)));
      ui.puzzleMsg = "Hint: most of the plate is picked. Find the last card!";
    }
  }, { fill: TEAL, size: 22 });
  addButton(850, 628, 160, 58, "NEXT", () => {
    ui.puzzleIndex = (ui.puzzleIndex + 1) % PUZZLES.length;
    ui.puzzleSelected = new Set();
    ui.puzzleMsg = "";
  }, { fill: CORAL, size: 22 });
  addButton(1060, 700, 170, 52, "TITLE", () => { ui.screen = "title"; }, { fill: "#455a64", size: 20 });
}

function renderEnd(t, won) {
  drawDiner(ctx, W, H, t);
  drawTable(ctx, W, H);
  const info = ui.endInfo || { title: won ? "FEAST!" : "BURPED OUT!", lines: [] };
  drawMonster(ctx, 640, 330, 0.95, {
    palette: GUEST_BY_ID[won ? "king-bellymore" : "gloop"].palette,
    mood: won ? "feast" : "burp", mouth: won ? 0.55 : 1,
    bellyFrac: won ? 1 : 0.3, crown: won,
  });
  if (won && SHOT) {
    const colors = ["#ff5d8f", "#ffd166", "#7ed321", "#38bdf8", "#ff6b57"];
    const rng = makeRng(42);
    for (let i = 0; i < 110; i++) {
      ctx.save();
      ctx.translate(rng() * W, rng() * 560);
      ctx.rotate(rng() * Math.PI);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-7, -4, 14, 8);
      ctx.restore();
    }
  }
  ribbon(ctx, 340, 84, 600, 72, info.title, won ? "#3f8f00" : "#b01e08", 40);
  panel(ctx, 340, 540, 600, 150);
  info.lines.forEach((line, i) => text(ctx, line, 640, 578 + i * 30, 20, "#37474f"));
  for (let i = 0; i < 3; i++) drawStar(ctx, 570 + i * 70, 500, 54, won || i === 0);
  addButton(400, 716, 220, 56, "PLAY AGAIN", () => startRun(ui.mode), { fill: "#3f8f00", size: 24 });
  addButton(660, 716, 220, 56, "TITLE SCREEN", () => { ui.screen = "title"; }, { fill: TEAL, size: 24 });
}

function renderHelp(t) {
  drawDiner(ctx, W, H, t);
  panel(ctx, 190, 110, 900, 610, "rgba(255,246,229,0.98)", 24);
  ribbon(ctx, 440, 92, 400, 58, "HOW TO PLAY", TEAL, 34);
  const lines = [
    ["The duel", "A monster guest wants a belly of EXACTLY the target number."],
    ["", "Play food cards (value 1-9, cost 0-3 energy). You draw 5, get 3 energy."],
    ["Overfill = burp", "Pass the target and he BURPS: lose a heart, belly drops to a third."],
    ["Exact = feast", "Land on the number for coins and stars. No burps = 3 stars."],
    ["Rival chef", "His hand and intent are face-up. He feeds, steals, scrambles"],
    ["", "or grows the appetite every turn. Freeze or peek to stop him."],
    ["Combos", "3 cards of one flavor in a turn: bonus coins + energy."],
    ["", "3 ascending values in a row (4-5-6): sequence bonus."],
    ["Tricks", "Shrink, double-next, copy, swap, heal, shield, wild flavors..."],
    ["The run", "3 acts of branching tables: feasts, elites, shops, events,"],
    ["", "rests and bosses. Rewards, relics and upgrades grow your deck."],
    ["Modes", "Campaign, Daily seed, Endless Buffet, 48 Puzzle Plates,"],
    ["", "Ascension 1-10 for chefs who find exactness too easy."],
    ["Keys", "1-9 play a card · Enter end turn · H hint · M mute · Esc back"],
  ];
  lines.forEach(([head, body], i) => {
    if (head) text(ctx, head, 400, 196 + i * 34, 19, "#b01e08", "right");
    text(ctx, body, 420, 196 + i * 34, 19, "#37474f", "left", 600);
  });
  addButton(540, 726, 200, 52, "BACK", () => { ui.screen = ui.helpBack || "title"; },
    { fill: CORAL, size: 22 });
}

function renderAchievements(t) {
  drawDiner(ctx, W, H, t);
  panel(ctx, 150, 110, 980, 620, "rgba(255,246,229,0.98)", 24);
  ribbon(ctx, 415, 92, 450, 58, "TROPHIES " + save.achievements.length + " / " + ACHIEVEMENTS.length,
    "#b96a00", 32);
  ACHIEVEMENTS.forEach((ach, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 210 + col * 470, y = 196 + row * 62;
    const got = save.achievements.includes(ach.id);
    drawStar(ctx, x + 20, y, 40, got);
    text(ctx, ach.name, x + 52, y - 12, 19, got ? INK : "#90a4ae", "left");
    text(ctx, ach.text, x + 52, y + 13, 15, got ? "#607d8b" : "#b0bec5", "left", 600);
  });
  addButton(540, 726, 200, 52, "BACK", () => { ui.screen = "title"; }, { fill: CORAL, size: 22 });
}

// ---------------------------------------------------------------------
// Frame overlays: flying cards, particles, banner
// ---------------------------------------------------------------------
function renderOverlays(t, dt) {
  // flying cards arc into the monster's mouth
  ui.flying = ui.flying.filter((f) => t - f.t0 < f.dur);
  for (const f of ui.flying) {
    const k = (t - f.t0) / f.dur;
    const x = f.x0 + (f.x1 - f.x0) * k;
    const y = f.y0 + (f.y1 - f.y0) * k - Math.sin(k * Math.PI) * 130;
    const scale = 1 - k * 0.55;
    drawCard(ctx, x, y, 150 * scale, 210 * scale, f.def, { rot: k * 0.7 });
  }
  // particles
  if (!SHOT) {
    ui.particles = ui.particles.filter((p) => p.life < p.ttl);
    for (const p of ui.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.rot += dt * 6;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.ttl);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  if (ui.bannerText && t < ui.bannerUntil) {
    banner2(ui.bannerText, 640, 44, ui.bannerColor);
  }
}

// ---------------------------------------------------------------------
// Shot states: frozen, deterministic scenes for screenshots.
// ---------------------------------------------------------------------
function craftedEncounter(guestId, belly, target, handNames, extra = {}) {
  ui.run = createRun({ seed: 1, deckId: "bakery" });
  ui.mode = "campaign";
  ui.enc = createEncounter({
    seed: 1, guestId, deckId: "bakery",
    hearts: 4, maxHearts: 5, coins: 137, stars: 6,
    // No ice-bucket (rival must read as an active saboteur, not a
    // grey FROZEN statue) and no sugar-jar (its sweet+1 stacked on
    // Madame Macaron's picky sweet+1, so displayed values no longer
    // matched the guest rule printed on the panel).
    relics: ["big-spoon", "combo-bell", "golden-napkin", "lucky-coin", "sequence-ribbon"],
  });
  const enc = ui.enc;
  enc.rivalFrozen = false;
  enc.belly = belly;
  enc.target = target;
  enc.hand = handNames.map((name) => makeInstance(CARDS.find((c) => c.name === name).id));
  enc.rivalHand = ["Cheeseburger", "Chili Noodles", "Pickle Spear", "Donut Ring"]
    .map((name) => makeInstance(CARDS.find((c) => c.name === name).id));
  enc.rivalIntent = { kind: "feed", amount: 4, text: "Feeds him +4" };
  enc.energy = 3;
  enc.turn = extra.turn || 3;
  enc.log = [extra.log || "Madame Macaron wants EXACTLY " + target + "."];
  ui.screen = "battle";
  return enc;
}

function setupShot() {
  if (SHOT === "cover") {
    // The exact moment, readable in 2 seconds: belly 17/24, "Feed
    // exactly 7 more!", and ONE centre card showing 7 glowing green
    // and lifted. Madame Macaron is picky (sweet+1, else-1), so the
    // displayed values are Cheeseburger 5, Mapo Tofu 5,
    // Strawberry Cake 7 (exact), Tamarind Soup 4, Hellfire
    // Platter 8 (the overfill temptation) — four flavors, short
    // names the fanned neighbours cannot cover, no other exact path.
    craftedEncounter("madame-macaron", 17, 24,
      ["Cheeseburger", "Mapo Tofu", "Strawberry Cake", "Tamarind Soup", "Hellfire Platter"],
      { log: "You serve Berry Tart (+5 sweet bonus) — belly 17/24." });
  } else if (SHOT === "title") {
    ui.screen = "title";
    ui.deckId = "bakery";
  } else if (SHOT === "boss") {
    // Belly 27/36 = feed exactly 9 more; the lifted green pair in
    // the middle is the only exact path: Pizza Slice 5 (cost 1)
    // + Buffalo Wing 4 (cost 1) = 9 inside the 3 energy. The rest
    // (6, 2, 8) cannot combine to 9. King Bellymore has no value
    // modifier, so displayed values are the printed base values.
    craftedEncounter("king-bellymore", 27, 36,
      ["Mapo Tofu", "Pizza Slice", "Buffalo Wing", "Marshmallow", "Yuzu Cheesecake"],
      { turn: 5, log: "King Bellymore demands EXACTLY 36. His chef is relentless." });
    ui.enc.rivalIntent = { kind: "feed", amount: 6, text: "Feeds him +6" };
  } else if (SHOT === "win") {
    ui.mode = "campaign";
    ui.endInfo = {
      won: true,
      title: "GRAND FEAST CHAMPION!",
      lines: [
        "The Empty Emperor is exactly full. The diner erupts.",
        "Feasts won: 17   Burps survived: 4",
        "Coins: 342   Stars: 31   Relics: 7",
        "Deck size: 24 cards   Ascension: 2",
      ],
    };
    ui.screen = "win";
  } else if (SHOT === "lose") {
    ui.mode = "campaign";
    ui.endInfo = {
      won: false,
      title: "BURPED OUT!",
      lines: [
        "King Bellymore wanted exactly 36.",
        "The run ends at Act 2.",
        "Feasts won: 9   Stars: 14",
      ],
    };
    ui.screen = "lose";
  }
}

// ---------------------------------------------------------------------
// Main loop + responsive fit
// ---------------------------------------------------------------------
function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.floor(W * scale) + "px";
  canvas.style.height = Math.floor(H * scale) + "px";
  canvas.style.position = "absolute";
  canvas.style.left = Math.floor((window.innerWidth - W * scale) / 2) + "px";
  canvas.style.top = Math.floor((window.innerHeight - H * scale) / 2) + "px";
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

if (SHOT) setupShot();
announce("Monster Menu. Feed the monster exactly to his belly target, never overfill.");

let lastT = performance.now();
function frame() {
  const t = now();
  const dt = Math.min(0.05, (performance.now() - lastT) / 1000);
  lastT = performance.now();
  ui.buttons = [];
  if (ui.screen !== "battle") ui.handHit = [];
  ctx.clearRect(0, 0, W, H);
  if (ui.screen === "title") renderTitle(t);
  else if (ui.screen === "battle") {
    renderBattle(t, {
      coverRibbon: SHOT === "cover",
      bossBanner: SHOT === "boss",
      // cover: lift the exact 7 (index 2); boss: lift the exact
      // 5+4 combination (indices 1,2) with the green exact glow.
      highlightIndices: SHOT === "cover" ? [2] : SHOT === "boss" ? [1, 2] : [],
      exactIndices: SHOT === "boss" ? [1, 2] : [],
      shortHandLabel: SHOT === "cover" || SHOT === "boss",
    });
  }
  else if (ui.screen === "map") renderMap(t);
  else if (ui.screen === "reward") renderReward(t);
  else if (ui.screen === "shop") renderShop(t);
  else if (ui.screen === "event") renderEvent(t);
  else if (ui.screen === "rest") renderRest(t);
  else if (ui.screen === "deckgrid") renderDeckGrid(t);
  else if (ui.screen === "puzzle") renderPuzzle(t);
  else if (ui.screen === "win") renderEnd(t, true);
  else if (ui.screen === "lose") renderEnd(t, false);
  else if (ui.screen === "help") renderHelp(t);
  else if (ui.screen === "achievements") renderAchievements(t);
  renderOverlays(t, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
