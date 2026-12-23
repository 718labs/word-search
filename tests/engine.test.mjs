import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES, SIZES, generatePuzzle, dailyPuzzle, dailyConfig, lineCells, matchSelection, serialize, deserialize } from "../src/engine.js";

test("categories are family-safe lists with enough words per size", () => {
  for (const [name, words] of Object.entries(CATEGORIES)) {
    assert.ok(words.length >= 24, name);
    assert.equal(new Set(words).size, words.length, name + " dupes");
    for (const w of words) assert.match(w, /^[A-Z]{3,}$/, w);
  }
});

test("placement: every word placed in-bounds along its cells, grid filled", () => {
  for (const sizeKey of Object.keys(SIZES)) {
    for (const seed of [1, 42, 999, 20261223]) {
      const p = generatePuzzle({ category: "Animals", sizeKey, seed });
      assert.equal(p.grid.length, p.size);
      assert.equal(p.placements.length, SIZES[sizeKey].words, sizeKey + " seed " + seed);
      for (const row of p.grid) for (const ch of row) assert.match(ch, /^[A-Z]$/);
      for (const pl of p.placements) {
        assert.equal(pl.cells.map(([r, c]) => p.grid[r][c]).join(""), pl.word);
        const dr = Math.sign(pl.cells[1][0] - pl.cells[0][0]);
        const dc = Math.sign(pl.cells[1][1] - pl.cells[0][1]);
        pl.cells.forEach(([r, c], i) => {
          assert.equal(r, pl.cells[0][0] + dr * i);
          assert.equal(c, pl.cells[0][1] + dc * i);
          assert.ok(r >= 0 && r < p.size && c >= 0 && c < p.size);
        });
      }
    }
  }
});

test("placement uses multiple of the 8 directions across seeds", () => {
  const dirs = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    const p = generatePuzzle({ category: "Space", sizeKey: "hard", seed });
    for (const pl of p.placements)
      dirs.add(Math.sign(pl.cells[1][0] - pl.cells[0][0]) + "," + Math.sign(pl.cells[1][1] - pl.cells[0][1]));
  }
  assert.ok(dirs.size >= 6, [...dirs].join(" "));
});

test("seeded generation is deterministic", () => {
  const a = generatePuzzle({ category: "Food", sizeKey: "medium", seed: 7 });
  const b = generatePuzzle({ category: "Food", sizeKey: "medium", seed: 7 });
  assert.deepEqual(a.grid, b.grid);
  assert.deepEqual(a.placements, b.placements);
});

test("lineCells snaps to 8 directions", () => {
  assert.deepEqual(lineCells([2, 2], [2, 5]), [[2, 2], [2, 3], [2, 4], [2, 5]]);
  assert.deepEqual(lineCells([5, 5], [2, 2]), [[5, 5], [4, 4], [3, 3], [2, 2]]);
  assert.deepEqual(lineCells([0, 4], [3, 1]), [[0, 4], [1, 3], [2, 2], [3, 1]]);
  assert.deepEqual(lineCells([3, 3], [3, 3]), [[3, 3]]);
});

test("selection matching: forward, reverse, miss, already-found", () => {
  const p = generatePuzzle({ category: "Nature", sizeKey: "medium", seed: 11 });
  const pl = p.placements[0];
  assert.equal(matchSelection(p, pl.cells).word, pl.word);
  assert.equal(matchSelection(p, [...pl.cells].reverse()).word, pl.word);
  assert.equal(matchSelection(p, [[0, 0]]), null);
  p.found.push(pl.word);
  assert.equal(matchSelection(p, pl.cells), null);
});

test("daily puzzle is deterministic and rotates config", () => {
  const a = dailyPuzzle("2026-12-23"), b = dailyPuzzle("2026-12-23");
  assert.deepEqual(a.grid, b.grid);
  assert.equal(a.daily, true);
  const cats = new Set(), sizes = new Set();
  for (let d = 1; d <= 28; d++) {
    const cfg = dailyConfig(`2026-12-${String(d).padStart(2, "0")}`);
    cats.add(cfg.category); sizes.add(cfg.sizeKey);
  }
  assert.ok(cats.size >= 4); assert.ok(sizes.size >= 2);
});

test("serialize round-trip and corrupt rejection", () => {
  const p = generatePuzzle({ category: "Music", sizeKey: "easy", seed: 3 });
  p.found.push(p.placements[0].word);
  const back = deserialize(serialize({ puzzle: p, mode: "solo", elapsed: 9, hints: 1 }));
  assert.deepEqual(back.puzzle.grid, p.grid);
  assert.equal(deserialize("not json"), null);
  assert.equal(deserialize("{}"), null);
});
