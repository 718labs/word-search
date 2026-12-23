// Word Search engine — pure, DOM-free. Placement, selection matching, daily seeds.

export const CATEGORIES = {
  Animals: ["ELEPHANT","GIRAFFE","PENGUIN","DOLPHIN","OCTOPUS","BUTTERFLY","KANGAROO","CHEETAH","PANDA","ZEBRA","MONKEY","TURTLE","RABBIT","HORSE","EAGLE","SHARK","WHALE","FOX","BEAR","LION","TIGER","WOLF","DEER","FROG","OWL","CAT","DOG"],
  Food: ["PANCAKE","MUFFIN","BANANA","CARROT","CHEESE","POPCORN","NOODLE","PRETZEL","WAFFLE","YOGURT","PEPPER","TOMATO","POTATO","LEMON","MELON","GRAPE","APPLE","PEACH","BREAD","PIZZA","PASTA","SALAD","SOUP","CAKE","RICE","EGGS"],
  Nature: ["RAINBOW","MOUNTAIN","RIVER","FOREST","OCEAN","DESERT","ISLAND","VALLEY","MEADOW","CANYON","WATERFALL","GLACIER","VOLCANO","SUNSET","BREEZE","THUNDER","SNOWFLAKE","FLOWER","TREE","LEAF","STONE","CLOUD","STAR","MOON","LAKE","PINE"],
  Sports: ["BASEBALL","SOCCER","TENNIS","HOCKEY","SWIMMING","CYCLING","RUNNING","BOXING","GOLF","SKATING","SURFING","CLIMBING","ROWING","FENCING","ARCHERY","KARATE","YOGA","DANCE","RACING","JUMPING","THROWING","CATCHING","KICKING","DIVING","SKIING","RIDING"],
  Places: ["LIBRARY","MUSEUM","SCHOOL","MARKET","HARBOR","CASTLE","BRIDGE","GARDEN","BAKERY","STATION","AIRPORT","THEATER","FARM","PARK","BEACH","TOWN","CITY","VILLAGE","LIGHTHOUSE","PYRAMID","TEMPLE","PALACE","COTTAGE","CABIN","TOWER","PLAZA"],
  Space: ["PLANET","ROCKET","GALAXY","COMET","ASTEROID","TELESCOPE","ASTRONAUT","ORBIT","ECLIPSE","NEBULA","METEOR","SATURN","JUPITER","MARS","VENUS","MERCURY","NEPTUNE","PLUTO","MOON","STAR","SOLAR","LUNAR","COSMOS","GRAVITY","LAUNCH","CAPSULE"],
  Music: ["GUITAR","PIANO","VIOLIN","TRUMPET","DRUMS","FLUTE","CELLO","HARP","BANJO","CLARINET","TROMBONE","SAXOPHONE","MELODY","RHYTHM","CHORUS","CONCERT","OPERA","JAZZ","BLUES","ROCK","FOLK","SONG","TUNE","BEAT","HARMONY","LYRICS"],
  School: ["PENCIL","NOTEBOOK","BACKPACK","TEACHER","STUDENT","LIBRARY","SCIENCE","HISTORY","MATH","READING","WRITING","ART","MUSIC","GYM","LUNCH","RECESS","DESK","CHAIR","BOARD","MAP","GLOBE","RULER","ERASER","CRAYON","MARKER","PAPER"],
};

export const SIZES = {
  easy: { label: "Easy · 8×8", size: 8, words: 6 },
  medium: { label: "Medium · 11×11", size: 11, words: 10 },
  hard: { label: "Hard · 14×14", size: 14, words: 14 },
};

export const DIRECTIONS = [
  [0, 1], [1, 0], [1, 1], [1, -1],
  [0, -1], [-1, 0], [-1, -1], [-1, 1],
];

export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (arr, rng) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export function generatePuzzle({ category = "Animals", sizeKey = "medium", seed = 1 } = {}) {
  const { size, words: count } = SIZES[sizeKey];
  const rng = rngFrom(seed);
  const pool = shuffle(CATEGORIES[category].filter((w) => w.length <= size), rng)
    .sort((a, b) => b.length - a.length);
  const grid = Array.from({ length: size }, () => Array(size).fill(""));
  const placements = [];
  for (const word of pool) {
    if (placements.length >= count) break;
    let placed = false;
    for (let attempt = 0; attempt < 300 && !placed; attempt++) {
      const [dr, dc] = DIRECTIONS[Math.floor(rng() * 8)];
      const r0 = Math.floor(rng() * size), c0 = Math.floor(rng() * size);
      const rEnd = r0 + dr * (word.length - 1), cEnd = c0 + dc * (word.length - 1);
      if (rEnd < 0 || rEnd >= size || cEnd < 0 || cEnd >= size) continue;
      let ok = true;
      for (let i = 0; i < word.length; i++) {
        const cell = grid[r0 + dr * i][c0 + dc * i];
        if (cell && cell !== word[i]) { ok = false; break; }
      }
      if (!ok) continue;
      const cells = [];
      for (let i = 0; i < word.length; i++) {
        grid[r0 + dr * i][c0 + dc * i] = word[i];
        cells.push([r0 + dr * i, c0 + dc * i]);
      }
      placements.push({ word, cells });
      placed = true;
    }
  }
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++)
      if (!grid[r][c]) grid[r][c] = letters[Math.floor(rng() * 26)];
  return { category, sizeKey, size, seed, grid, placements, found: [] };
}

// Cells along the snapped 8-direction line from start to end (inclusive).
export function lineCells([r1, c1], [r2, c2]) {
  const dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1);
  if (dr === 0 && dc === 0) return [[r1, c1]];
  const len = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
  // Require the drag to be reasonably on-axis; snap by dominant direction.
  const cells = [];
  for (let i = 0; i <= len; i++) cells.push([r1 + dr * i, c1 + dc * i]);
  return cells;
}

export function selectionWord(grid, cells) {
  return cells.map(([r, c]) => grid[r][c]).join("");
}

// Returns the placement matched by a selection (forward or reverse), or null.
export function matchSelection(puzzle, cells) {
  if (cells.length < 2) return null;
  const word = selectionWord(puzzle.grid, cells);
  const reversed = [...word].reverse().join("");
  const key = cells.map(([r, c]) => r + "," + c).join(";");
  const revKey = [...cells].reverse().map(([r, c]) => r + "," + c).join(";");
  for (const p of puzzle.placements) {
    if (puzzle.found.includes(p.word)) continue;
    const pKey = p.cells.map(([r, c]) => r + "," + c).join(";");
    if ((word === p.word && key === pKey) || (reversed === p.word && revKey === pKey)) return p;
    // Also accept an identical word found along a different valid line.
    if (word === p.word || reversed === p.word) return p;
  }
  return null;
}

export function dailyConfig(dateStr) {
  const cats = Object.keys(CATEGORIES);
  const h = hashSeed("word-search-daily-" + dateStr);
  const sizeKeys = ["easy", "medium", "medium", "hard"];
  return {
    date: dateStr,
    category: cats[h % cats.length],
    sizeKey: sizeKeys[Math.floor(h / 7) % sizeKeys.length],
    seed: h,
  };
}
export function dailyPuzzle(dateStr) {
  const cfg = dailyConfig(dateStr);
  return { ...generatePuzzle(cfg), daily: true, date: dateStr };
}

export function serialize(state) { return JSON.stringify(state); }
export function deserialize(json) {
  try {
    const s = JSON.parse(json);
    if (!s || !s.puzzle || !Array.isArray(s.puzzle.grid) || !Array.isArray(s.puzzle.placements)) return null;
    return s;
  } catch { return null; }
}
