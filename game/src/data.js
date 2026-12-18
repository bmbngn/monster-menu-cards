// MONSTER MENU — static game data: cards, relics, guests, decks, puzzles.
// Everything here is plain data plus tiny deterministic helpers. No DOM,
// no network. The engine (engine.js) owns all rules; this file only
// describes what exists in the diner.

export const FLAVORS = {
  sweet: { name: "Sweet", color: "#ff5d8f", dark: "#c22a5c", pale: "#ffe3ee", glyph: "S" },
  salty: { name: "Salty", color: "#ffb020", dark: "#b96a00", pale: "#fff0d2", glyph: "A" },
  sour:  { name: "Sour",  color: "#7ed321", dark: "#3f8f00", pale: "#ecffd6", glyph: "O" },
  spicy: { name: "Spicy", color: "#ff4b33", dark: "#b01e08", pale: "#ffe0d8", glyph: "P" },
};

// Effect codes understood by the engine. Every card also feeds its value
// into the belly; the effect is the bonus trick on top.
export const EFFECTS = {
  none:   "Just delicious.",
  draw:   "Draw 1 card.",
  discard:"Discard your lowest card, draw 1.",
  shrink: "Shrink belly by 3.",
  double: "Next card feeds double.",
  copy:   "Feed again as much as your last card.",
  freeze: "Freeze the rival chef this turn.",
  peek:   "Peek: weaken the rival's intent.",
  swap:   "Swap a hand card with the rival's.",
  heal:   "Heal 1 heart.",
  coin:   "Gain 4 coins.",
  energy: "Gain 1 energy.",
  shield: "Shield: next burp costs no heart.",
  wild:   "Counts as every flavor for combos.",
};

// Card tuples: [name, value, cost, effect, art]. 24 per flavor, 96 total.
// Values run 1-9 (the belly points), costs 0-3 energy.
const RAW_CARDS = {
  sweet: [
    ["Sugar Cube", 1, 0, "coin", "candy"],
    ["Jelly Bean", 1, 0, "draw", "candy"],
    ["Marshmallow", 2, 0, "none", "candy"],
    ["Lollipop", 2, 1, "peek", "candy"],
    ["Cupcake", 3, 1, "none", "cake"],
    ["Donut Ring", 3, 1, "draw", "donut"],
    ["Honey Toast", 3, 0, "none", "bread"],
    ["Berry Tart", 4, 1, "coin", "pie"],
    ["Choco Bar", 4, 1, "energy", "candy"],
    ["Pudding Cup", 4, 2, "heal", "cup"],
    ["Cinnamon Roll", 5, 2, "none", "donut"],
    ["Banana Split", 5, 2, "draw", "icecream"],
    ["Strawberry Cake", 6, 2, "none", "cake"],
    ["Macaron Tower", 6, 3, "double", "cake"],
    ["Caramel Flan", 5, 1, "shrink", "cup"],
    ["Cotton Candy", 2, 1, "wild", "candy"],
    ["Gingerbread", 4, 1, "shield", "cookie"],
    ["Moon Pie", 7, 3, "none", "pie"],
    ["Birthday Cake", 8, 3, "coin", "cake"],
    ["Wedding Cake", 9, 3, "heal", "cake"],
    ["Mint Scoop", 3, 1, "freeze", "icecream"],
    ["Peach Cobbler", 6, 2, "discard", "pie"],
    ["Vanilla Sundae", 7, 2, "double", "icecream"],
    ["Royal Trifle", 9, 3, "draw", "cake"],
  ],
  salty: [
    ["Pretzel Bite", 1, 0, "none", "pretzel"],
    ["Salted Peanut", 1, 0, "coin", "bean"],
    ["Cheese Cube", 2, 0, "none", "cheese"],
    ["Popcorn Cup", 2, 1, "draw", "popcorn"],
    ["French Fries", 3, 1, "none", "fries"],
    ["Butter Corn", 3, 0, "energy", "corn"],
    ["Grilled Cheese", 4, 1, "none", "bread"],
    ["Bacon Strip", 4, 1, "coin", "bacon"],
    ["Ramen Bowl", 5, 2, "draw", "noodle"],
    ["Cheeseburger", 6, 2, "none", "burger"],
    ["Fried Chicken", 6, 2, "heal", "chicken"],
    ["Pizza Slice", 5, 1, "none", "pizza"],
    ["Sushi Roll", 4, 1, "peek", "sushi"],
    ["Miso Soup", 3, 1, "shrink", "soup"],
    ["Dumpling Plate", 5, 2, "copy", "dumpling"],
    ["Steak Slab", 8, 3, "none", "steak"],
    ["BBQ Ribs", 7, 3, "coin", "steak"],
    ["Cheese Wheel", 9, 3, "shield", "cheese"],
    ["Salted Egg", 2, 1, "swap", "egg"],
    ["Seaweed Snack", 2, 0, "wild", "leaf"],
    ["Takoyaki Tray", 6, 2, "discard", "dumpling"],
    ["Golden Katsu", 7, 2, "double", "chicken"],
    ["Anchor Pretzel", 5, 1, "freeze", "pretzel"],
    ["Feast Platter", 9, 3, "draw", "burger"],
  ],
  sour: [
    ["Lemon Drop", 1, 0, "draw", "lemon"],
    ["Pickle Chip", 1, 0, "none", "pickle"],
    ["Sour Gummy", 2, 0, "coin", "candy"],
    ["Lime Wedge", 2, 1, "shrink", "lemon"],
    ["Green Apple", 3, 1, "none", "apple"],
    ["Yuzu Tart", 3, 1, "peek", "pie"],
    ["Pickle Spear", 3, 0, "none", "pickle"],
    ["Kimchi Cup", 4, 1, "energy", "bowl"],
    ["Grapefruit Half", 4, 2, "shrink", "lemon"],
    ["Tamarind Soup", 5, 2, "draw", "soup"],
    ["Vinegar Fries", 4, 1, "discard", "fries"],
    ["Sour Cherry Pie", 6, 2, "none", "pie"],
    ["Lemon Meringue", 6, 2, "double", "pie"],
    ["Pickled Platter", 5, 1, "swap", "pickle"],
    ["Citrus Sorbet", 4, 1, "freeze", "icecream"],
    ["Green Mango Salad", 5, 2, "copy", "bowl"],
    ["Warhead Candy", 7, 3, "wild", "candy"],
    ["Acid Drop Soup", 7, 2, "shrink", "soup"],
    ["Yuzu Cheesecake", 8, 3, "heal", "cake"],
    ["Grand Sour Tower", 9, 3, "draw", "cake"],
    ["Berry Fizz", 3, 1, "energy", "cup"],
    ["Umeboshi Plum", 2, 1, "shield", "berry"],
    ["Sour Belt Rope", 5, 1, "coin", "candy"],
    ["Electric Lemonade", 6, 2, "double", "cup"],
  ],
  spicy: [
    ["Chili Flake", 1, 0, "none", "pepper"],
    ["Hot Peanut", 1, 0, "coin", "bean"],
    ["Jalapeno Pop", 2, 1, "none", "pepper"],
    ["Sriracha Egg", 2, 1, "draw", "egg"],
    ["Spicy Tuna Roll", 4, 1, "peek", "sushi"],
    ["Buffalo Wing", 4, 1, "none", "chicken"],
    ["Chili Noodles", 5, 2, "draw", "noodle"],
    ["Pepperoni Slice", 4, 1, "coin", "pizza"],
    ["Ghost Pepper", 3, 0, "wild", "pepper"],
    ["Mapo Tofu", 6, 2, "none", "bowl"],
    ["Volcano Taco", 6, 2, "discard", "taco"],
    ["Curry Volcano", 7, 3, "double", "soup"],
    ["Dragon Breath Soup", 7, 2, "shrink", "soup"],
    ["Inferno Burger", 8, 3, "none", "burger"],
    ["Phoenix Wings", 8, 2, "heal", "chicken"],
    ["Hellfire Platter", 9, 3, "draw", "steak"],
    ["Wasabi Pea", 2, 0, "freeze", "bean"],
    ["Chili Cheese Fries", 5, 1, "energy", "fries"],
    ["Spicy Ramen", 6, 2, "copy", "noodle"],
    ["Pepper Crown", 5, 1, "shield", "pepper"],
    ["Lava Cake", 6, 2, "coin", "cake"],
    ["Firecracker Shrimp", 5, 2, "swap", "shrimp"],
    ["Ember Steak", 7, 2, "none", "steak"],
    ["Magma Sundae", 9, 3, "double", "icecream"],
  ],
};

function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function rarityFor(value, cost, effect) {
  const power = value + (effect === "none" ? 0 : 2) - cost;
  if (power >= 9) return "legendary";
  if (power >= 6) return "rare";
  if (power >= 4) return "uncommon";
  return "common";
}

export const CARDS = [];
export const CARD_BY_ID = {};
export const CARD_BY_NAME = {};
for (const flavor of Object.keys(RAW_CARDS)) {
  for (const [name, value, cost, effect, art] of RAW_CARDS[flavor]) {
    const card = {
      id: slugify(name), name, flavor, value, cost, effect, art,
      rarity: rarityFor(value, cost, effect),
      text: EFFECTS[effect],
    };
    CARDS.push(card);
    CARD_BY_ID[card.id] = card;
    CARD_BY_NAME[name] = card;
  }
}

// Four starter decks, 14 cards each, each leaning on two flavors so the
// flavor-combo rule is reachable from turn one.
export const DECKS = [
  {
    id: "bakery", name: "Bakery Deck", tagline: "Warm, sweet, forgiving",
    blurb: "Cakes and cheese. Heals and shields forgive a burp or two.",
    cards: ["Sugar Cube", "Jelly Bean", "Cupcake", "Donut Ring", "Honey Toast",
      "Berry Tart", "Cinnamon Roll", "Strawberry Cake", "Gingerbread", "Mint Scoop",
      "Pretzel Bite", "Cheese Cube", "French Fries", "Grilled Cheese"],
  },
  {
    id: "sushi", name: "Sushi Deck", tagline: "Precise little numbers",
    blurb: "Small exact values, peeks and swaps. Built for landing on the number.",
    cards: ["Sushi Roll", "Miso Soup", "Salted Egg", "Seaweed Snack", "Dumpling Plate",
      "Popcorn Cup", "Ramen Bowl", "Lemon Drop", "Pickle Chip", "Lime Wedge",
      "Green Apple", "Yuzu Tart", "Citrus Sorbet", "Berry Fizz"],
  },
  {
    id: "bbq", name: "BBQ Deck", tagline: "Big meat, bigger risk",
    blurb: "Huge values that end feasts fast — or blow the belly wide open.",
    cards: ["Salted Peanut", "Bacon Strip", "Cheeseburger", "Fried Chicken", "BBQ Ribs",
      "Steak Slab", "Golden Katsu", "Chili Flake", "Buffalo Wing", "Chili Noodles",
      "Volcano Taco", "Ember Steak", "Hot Peanut", "Jalapeno Pop"],
  },
  {
    id: "candy", name: "Candy Deck", tagline: "Combos and coin tricks",
    blurb: "Wild flavors and coin cards. Three of a flavor pays out every time.",
    cards: ["Sugar Cube", "Jelly Bean", "Lollipop", "Cotton Candy", "Choco Bar",
      "Banana Split", "Macaron Tower", "Sour Gummy", "Sour Belt Rope", "Warhead Candy",
      "Lemon Drop", "Green Apple", "Electric Lemonade", "Umeboshi Plum"],
  },
];

// Relics: [name, art, price, code, description]. Codes are read by the
// engine at encounter start / on the matching event.
const RAW_RELICS = [
  ["Big Spoon", "spoon", 90, "startBelly", "Start every feast with belly already at 3."],
  ["Tiny Fork", "fork", 80, "firstFree", "Your first card each turn costs 1 less."],
  ["Golden Napkin", "napkin", 110, "coinsUp", "Coin rewards are 50% bigger."],
  ["Second Stomach", "belly", 130, "extraHeart", "Gain 1 max heart for the run."],
  ["Chef Hat", "hat", 85, "firstDraw", "Draw 1 extra card on turn 1."],
  ["Ice Bucket", "bucket", 95, "freezeFirst", "The rival is frozen on turn 1."],
  ["Spice Rack", "pepper", 100, "spicyPlus", "Spicy cards feed +1."],
  ["Sugar Jar", "candy", 100, "sweetPlus", "Sweet cards feed +1."],
  ["Salt Cellar", "pretzel", 100, "saltyPlus", "Salty cards feed +1."],
  ["Lemon Squeezer", "lemon", 100, "sourPlus", "Sour cards feed +1."],
  ["Combo Bell", "bell", 105, "comboCoins", "Flavor combos pay double coins."],
  ["Sequence Ribbon", "ribbon", 105, "seqEnergy", "Sequences also grant 1 energy."],
  ["Lucky Coin", "coin", 75, "exactCoins", "Exact feasts pay 12 bonus coins."],
  ["Bottomless Pocket", "pocket", 90, "firstEnergy", "Start each feast with +1 energy."],
  ["Doggy Bag", "bag", 85, "keepCard", "Keep 1 card between turns instead of discarding all."],
  ["Menu Magnifier", "lens", 80, "weakIntent", "Rival intents are 1 point weaker."],
  ["Burp Shield", "shield", 115, "burpShield", "The first burp each feast costs no heart."],
  ["Feast Banner", "banner", 120, "exactStar", "Exact feasts grant a bonus star."],
  ["Rival's Spoon", "spoon", 95, "rivalMinus", "Rival feeding adds 1 less belly."],
  ["Dessert Cart", "cart", 100, "extraReward", "Card rewards offer 4 choices instead of 3."],
  ["Tip Jar", "jar", 70, "tipJar", "Gain 3 coins at the start of every feast."],
  ["Grandma's Recipe", "book", 125, "healBoss", "Heal 2 hearts after every boss."],
  ["Turbo Tray", "tray", 85, "drawOnBurp", "Draw 2 cards whenever he burps."],
  ["Star Apron", "apron", 110, "starCoins", "Every star you own pays 2 coins per feast."],
];
export const RELICS = RAW_RELICS.map(([name, art, price, code, text]) => ({
  id: slugify(name), name, art, price, code, text,
}));
export const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

// Guests: the monsters. rule codes are implemented in engine.js.
// palette: [body, belly, accent]. target: base belly goal.
const RAW_GUESTS = [
  ["Gloop", "the Round", 18, "none", null, ["#8b5cf6", "#f3e8ff", "#ff5d8f"], false,
    "A friendly first guest. Feed him exactly."],
  ["Madame Macaron", "the Picky", 22, "picky", "sweet", ["#ff5d8f", "#ffe3ee", "#ffd166"], false,
    "Sweet feeds +1. Everything else feeds -1."],
  ["Captain Brine", "of the Salt Sea", 24, "picky", "salty", ["#0ea5b7", "#e0fbff", "#ffb020"], false,
    "Salty feeds +1. Everything else feeds -1."],
  ["Professor Pickle", "the Sour Sage", 24, "picky", "sour", ["#65a30d", "#ecffd6", "#facc15"], false,
    "Sour feeds +1. Everything else feeds -1."],
  ["Senor Scoville", "the Volcano", 26, "picky", "spicy", ["#ef4444", "#ffe0d8", "#fbbf24"], false,
    "Spicy feeds +1. Everything else feeds -1."],
  ["Allergic Al", "handle with care", 22, "allergic", "spicy", ["#f59e0b", "#fff7e0", "#0ea5b7"], false,
    "Spicy cards feed +3 extra. One pepper can ruin dinner."],
  ["Duchess Double-Dessert", "twice as sweet", 28, "doubleDessert", "sweet", ["#ec4899", "#ffe3ee", "#8b5cf6"], false,
    "Sweet cards feed double — and pay double coins."],
  ["Impatient Imp", "no time to chew", 20, "impatient", null, ["#06b6d4", "#e0fbff", "#ff4b33"], false,
    "Only 8 turns before he storms out."],
  ["Copycat Kiko", "mimic of menus", 26, "copycat", null, ["#a855f7", "#f3e8ff", "#7ed321"], false,
    "The rival copies your last card's value each turn."],
  ["Sleepy Sloth-Maw", "slow and huge", 32, "sleepy", null, ["#78716c", "#f5f0e6", "#65a30d"], false,
    "The rival only acts every second turn. Big belly, though."],
  ["Coin-Goblin Gus", "tip thief", 24, "coinThief", null, ["#16a34a", "#dcfce7", "#facc15"], false,
    "The rival steals coins instead of feeding sometimes."],
  ["Tiny Tummy Pip", "small but mighty", 12, "tiny", null, ["#38bdf8", "#e0f2fe", "#ff5d8f"], false,
    "A tiny 12-point belly. Every single point matters."],
  ["Grandma Gravy", "generous soul", 26, "generous", null, ["#fb923c", "#fff0d2", "#c22a5c"], false,
    "All coin rewards are doubled. She tips like family."],
  ["King Bellymore", "BOSS of Act feasts", 36, "grand", null, ["#7c3aed", "#ede9fe", "#facc15"], true,
    "A royal 36-point belly, and his rival chef is relentless."],
  ["The Empty Emperor", "final BOSS", 40, "shifting", null, ["#334155", "#e2e8f0", "#ff4b33"], true,
    "His appetite grows by 1 every turn. Finish fast."],
];
export const GUESTS = RAW_GUESTS.map(([name, title, target, rule, ruleFlavor, palette, boss, text]) => ({
  id: slugify(name), name, title, target, rule, ruleFlavor, palette, boss, text,
}));
export const GUEST_BY_ID = Object.fromEntries(GUESTS.map((g) => [g.id, g]));

// Deterministic RNG shared by puzzle generation (engine has its own copy
// of the same algorithm so the two files stay independent).
export function hashSeed(str) {
  let h = 2166136261;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Puzzle Plates: 48 exact-sum puzzles. Each is generated by picking a
// hand, then a hidden subset whose values sum to the target, so every
// puzzle is solvable by construction (test.mjs re-verifies with the
// engine solver). Energy is the subset cost + slack.
function buildPuzzles() {
  const puzzles = [];
  const rng = mulberry32(hashSeed("monster-menu-puzzles-v1"));
  const pool = CARDS.filter((c) => c.value <= 9);
  for (let i = 0; i < 48; i++) {
    const tier = i < 16 ? 0 : i < 32 ? 1 : 2;
    const handSize = 5 + tier; // 5, 6, 7
    const subsetSize = 2 + tier + (i % 2); // 2-3, 3-4, 4-5
    let hand = null, subset = null, target = 0, guard = 0;
    while (guard++ < 400) {
      const picked = new Set();
      hand = [];
      while (hand.length < handSize) {
        const c = pool[Math.floor(rng() * pool.length)];
        if (!picked.has(c.id)) { picked.add(c.id); hand.push(c); }
      }
      const idx = hand.map((_, k) => k);
      for (let k = idx.length - 1; k > 0; k--) {
        const j = Math.floor(rng() * (k + 1));
        [idx[k], idx[j]] = [idx[j], idx[k]];
      }
      subset = idx.slice(0, subsetSize);
      target = subset.reduce((s, k) => s + hand[k].value, 0);
      if (target >= 6 && target <= 30) break;
    }
    const subsetCost = subset.reduce((s, k) => s + hand[k].cost, 0);
    puzzles.push({
      id: "puzzle-" + (i + 1),
      name: "Plate " + (i + 1),
      tier,
      hand: hand.map((c) => c.id),
      target,
      energy: subsetCost + 1,
      par: subsetSize,
    });
  }
  return puzzles;
}
export const PUZZLES = buildPuzzles();

export const ACHIEVEMENTS = [
  ["first-feast", "First Feast", "Land your first exact belly."],
  ["no-burp", "Clean Table", "Win a feast without a single burp."],
  ["combo-king", "Combo Royalty", "Trigger 10 flavor combos."],
  ["sequence-star", "In Order, Please", "Trigger 5 value sequences."],
  ["rich-chef", "Tip Magnet", "Hold 300 coins at once."],
  ["boss-slayer", "Boss Slayer", "Feed a boss exactly."],
  ["emperor", "Emperor's End", "Defeat The Empty Emperor."],
  ["puzzle-10", "Plate Spinner", "Solve 10 Puzzle Plates."],
  ["puzzle-48", "Perfect Menu", "Solve all 48 Puzzle Plates."],
  ["collector", "Relic Hunter", "Own 6 relics in one run."],
  ["big-deck", "Full Pantry", "Grow a deck to 24 cards."],
  ["endless-10", "Endless Appetite", "Clear 10 Endless Buffet feasts."],
  ["daily", "Daily Special", "Finish a Daily Menu run."],
  ["ascension-5", "Halfway to Hell's Kitchen", "Win on Ascension 5."],
  ["ascension-10", "Five-Star Nightmare", "Win on Ascension 10."],
  ["burp-survivor", "Burp Survivor", "Win a feast after 3 burps."],
].map(([id, name, text]) => ({ id, name, text }));

// Between-feast events: two choices each, effect codes read by main.js.
export const EVENTS = [
  { id: "food-truck", name: "Mystery Food Truck",
    text: "A truck with no sign. The cook winks. \"Trust me.\"",
    choices: [
      { label: "Eat the mystery special (+1 heart)", code: "heal1" },
      { label: "Sell your leftovers (+60 coins)", code: "coins60" },
    ] },
  { id: "rival-note", name: "A Note From the Rival",
    text: "\"Your seasoning is bland.\" Signed, the rival chef.",
    choices: [
      { label: "Train harder (upgrade a random card)", code: "upgradeRandom" },
      { label: "Ignore him (+40 coins of calm)", code: "coins40" },
    ] },
  { id: "spice-market", name: "Night Spice Market",
    text: "Lanterns, sacks of chili, a merchant who only whispers.",
    choices: [
      { label: "Buy the whisper spice (random relic, -70 coins)", code: "buyRelic" },
      { label: "Just browse (+1 heart of rest)", code: "heal1" },
    ] },
  { id: "lost-menu", name: "The Lost Menu",
    text: "A menu from a diner that closed a century ago. One dish glows.",
    choices: [
      { label: "Learn the glowing dish (random rare card)", code: "rareCard" },
      { label: "Frame it and sell it (+80 coins)", code: "coins80" },
    ] },
  { id: "hungry-cat", name: "A Very Hungry Cat",
    text: "It stares at your card box. It knows what it wants.",
    choices: [
      { label: "Feed the cat (remove a random card, +1 heart)", code: "catFeed" },
      { label: "Shoo it gently (+30 coins)", code: "coins30" },
    ] },
  { id: "taste-judge", name: "The Taste Judge",
    text: "A judge with a golden tongue offers a blind tasting.",
    choices: [
      { label: "Serve your best (50% +120 coins, 50% -1 heart)", code: "gamble" },
      { label: "Decline politely (+20 coins)", code: "coins20" },
    ] },
  { id: "old-freezer", name: "The Old Freezer",
    text: "Something inside is humming a lullaby. It smells like mint.",
    choices: [
      { label: "Open it (gain a freeze card)", code: "freezeCard" },
      { label: "Leave it humming (heal 1 heart)", code: "heal1" },
    ] },
  { id: "coin-fountain", name: "Fountain of Tips",
    text: "Generations of waiters tossed coins here for luck.",
    choices: [
      { label: "Fish out a handful (+55 coins)", code: "coins55" },
      { label: "Toss a coin in (-20 coins, upgrade a card)", code: "wishUpgrade" },
    ] },
  { id: "twin-chefs", name: "Twin Chefs",
    text: "Identical twins finish each other's recipes.",
    choices: [
      { label: "Copy their trick (duplicate a random card)", code: "duplicate" },
      { label: "Ask for tips (+45 coins)", code: "coins45" },
    ] },
  { id: "quiet-booth", name: "The Quiet Booth",
    text: "Red vinyl, low light, nobody asking for anything.",
    choices: [
      { label: "Nap (heal 2 hearts)", code: "heal2" },
      { label: "Plan the menu (upgrade a random card)", code: "upgradeRandom" },
    ] },
];

// Ascension ladder: each level adds one twist, applied cumulatively.
export const ASCENSIONS = [
  "Base menu. A fair diner.",
  "Guests arrive hungrier: +2 target.",
  "The rival chef feeds 1 point harder.",
  "Start each run with 20 fewer coins.",
  "Elite guests appear more often.",
  "Guests arrive hungrier: +2 more target.",
  "Burps reset the belly further down.",
  "The rival steals more often.",
  "Start each run with 1 fewer heart.",
  "Bosses gain the impatient rule too.",
  "The Empty Emperor's appetite grows twice as fast.",
];

export const MODES = [
  { id: "campaign", name: "Campaign Run", text: "3 acts, 39+ nodes, two bosses." },
  { id: "daily", name: "Daily Menu", text: "Same seed for everyone today." },
  { id: "endless", name: "Endless Buffet", text: "Feast after feast until you fall." },
  { id: "puzzle", name: "Puzzle Plates", text: "48 exact-sum plates to solve." },
];
