import { CATEGORIES, generatePuzzle, dailyPuzzle, lineCells, matchSelection, serialize, deserialize } from "./engine.js";
import "./pwa.js?v=20261223-ws00001";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "word-search-save", STATS_KEY = "word-search-stats", PREF_KEY = "word-search-prefs";
const COLORS = ["#10B981", "#F59E0B", "#38BDF8", "#F472B6", "#A78BFA", "#34D399", "#FB923C", "#FACC15"];

let mode = "solo", puzzle = null, hints = 0, startedAt = 0, elapsed = 0, timerId = null, finished = false;
let prefs = load(PREF_KEY, { theme: "dark", sound: true });
let stats = load(STATS_KEY, { played: 0, finished: 0, bestTime: null, dailyStreak: 0, dailyBest: 0, lastDaily: null, hintsTotal: 0 });

function load(k, d) { try { return { ...d, ...JSON.parse(localStorage.getItem(k)) }; } catch { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const fmt = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");

// --- sound ---
let audio = null;
function beep(freq, dur = 0.09, type = "sine", gain = 0.05) {
  if (!prefs.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch {}
}
const sndFound = () => { beep(660); setTimeout(() => beep(880), 80); };
const sndBad = () => beep(180, 0.12, "triangle", 0.04);
const sndWin = () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.16), i * 110));

function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(t._h); t._h = setTimeout(() => (t.hidden = true), 2600);
}

// --- game flow ---
function start(p, m, resumeElapsed = 0, resumeHints = 0) {
  puzzle = p; mode = m; hints = resumeHints; elapsed = resumeElapsed; finished = puzzle.found.length === puzzle.placements.length;
  startedAt = Date.now() - elapsed * 1000;
  clearInterval(timerId);
  timerId = setInterval(() => { if (!finished) { elapsed = Math.floor((Date.now() - startedAt) / 1000); $("timer").textContent = fmt(elapsed); } }, 500);
  document.querySelectorAll(".mode-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  $("solo-options").hidden = mode !== "solo";
  render(); persist();
}
function newSolo() {
  stats.played++; save(STATS_KEY, stats);
  start(generatePuzzle({ category: $("category").value, sizeKey: $("size").value, seed: (Math.random() * 2 ** 31) | 0 }), "solo");
}
function startDaily() {
  const p = dailyPuzzle(todayStr());
  const saved = deserialize(localStorage.getItem(SAVE_KEY) || "");
  if (saved && saved.daily && saved.date === todayStr()) { start(saved.puzzle, "daily", saved.elapsed, saved.hints); return; }
  stats.played++; save(STATS_KEY, stats);
  start(p, "daily");
}
function persist() {
  if (!puzzle) return;
  localStorage.setItem(SAVE_KEY, serialize({ puzzle, mode, daily: !!puzzle.daily, date: puzzle.date || null, elapsed, hints }));
}
function finish() {
  finished = true; sndWin();
  stats.finished++; stats.hintsTotal += hints;
  if (stats.bestTime == null || elapsed < stats.bestTime) stats.bestTime = elapsed;
  if (puzzle.daily) {
    const y = new Date(Date.now() - 864e5);
    const yStr = y.getFullYear() + "-" + String(y.getMonth() + 1).padStart(2, "0") + "-" + String(y.getDate()).padStart(2, "0");
    if (stats.lastDaily !== todayStr()) {
      stats.dailyStreak = stats.lastDaily === yStr ? stats.dailyStreak + 1 : 1;
      stats.dailyBest = Math.max(stats.dailyBest, stats.dailyStreak);
      stats.lastDaily = todayStr();
    }
  }
  save(STATS_KEY, stats); persist();
  $("status-line").textContent = `All ${puzzle.placements.length} words found in ${fmt(elapsed)}${hints ? ` with ${hints} hint${hints > 1 ? "s" : ""}` : ""}. 🎉`;
  $("again-btn").hidden = false; $("share-btn").hidden = false;
}

// --- rendering ---
function foundCellColors() {
  const map = new Map();
  puzzle.placements.forEach((p, i) => {
    if (puzzle.found.includes(p.word)) p.cells.forEach(([r, c]) => map.set(r + "," + c, COLORS[i % COLORS.length]));
  });
  return map;
}
function render(selection = [], hintCell = null) {
  const colors = foundCellColors();
  const selSet = new Set(selection.map(([r, c]) => r + "," + c));
  $("meta-line").textContent = `${puzzle.daily ? "Daily · " : ""}${puzzle.category} · ${puzzle.found.length}/${puzzle.placements.length} found`;
  $("timer").textContent = fmt(elapsed);
  $("hints-used").textContent = hints ? `(${hints})` : "";
  const board = $("board");
  board.style.setProperty("--n", puzzle.size);
  board.innerHTML = "";
  for (let r = 0; r < puzzle.size; r++) for (let c = 0; c < puzzle.size; c++) {
    const cell = document.createElement("div");
    cell.className = "cell"; cell.textContent = puzzle.grid[r][c];
    cell.dataset.r = r; cell.dataset.c = c; cell.setAttribute("role", "gridcell");
    const col = colors.get(r + "," + c);
    if (col) { cell.classList.add("found"); cell.style.setProperty("--found", col); }
    if (selSet.has(r + "," + c)) cell.classList.add("selected");
    if (hintCell && hintCell[0] === r && hintCell[1] === c) cell.classList.add("hint-flash");
    board.appendChild(cell);
  }
  const list = $("wordlist"); list.innerHTML = "";
  for (const p of [...puzzle.placements].sort((a, b) => a.word.localeCompare(b.word))) {
    const li = document.createElement("li");
    li.textContent = p.word;
    if (puzzle.found.includes(p.word)) li.className = "struck";
    list.appendChild(li);
  }
  if (!finished) { $("again-btn").hidden = true; $("share-btn").hidden = true; }
}

// --- selection: drag or tap-tap, unified Pointer Events ---
let anchor = null, dragging = false, dragMoved = false, currentSel = [];
function cellFromEvent(e) {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (!el || !el.classList.contains("cell")) return null;
  return [+el.dataset.r, +el.dataset.c];
}
function tryMatch(cells) {
  const hit = matchSelection(puzzle, cells);
  if (hit) {
    puzzle.found.push(hit.word); sndFound();
    $("status-line").textContent = `Found ${hit.word}!`;
    render(); persist();
    if (puzzle.found.length === puzzle.placements.length) finish();
    return true;
  }
  if (cells.length > 1) { sndBad(); $("status-line").textContent = "Not a hidden word — keep looking."; }
  render();
  return false;
}
const board = $("board");
board.addEventListener("pointerdown", (e) => {
  if (finished) return;
  const cell = cellFromEvent(e); if (!cell) return;
  e.preventDefault();
  board.setPointerCapture(e.pointerId);
  if (anchor && !(anchor[0] === cell[0] && anchor[1] === cell[1])) {
    const cells = lineCells(anchor, cell); anchor = null; currentSel = [];
    tryMatch(cells); return;
  }
  anchor = cell; dragging = true; dragMoved = false; currentSel = [cell];
  render(currentSel);
});
board.addEventListener("pointermove", (e) => {
  if (!dragging || !anchor) return;
  const cell = cellFromEvent(e); if (!cell) return;
  const cells = lineCells(anchor, cell);
  if (cells.length > 1) dragMoved = true;
  currentSel = cells; render(currentSel);
});
board.addEventListener("pointerup", (e) => {
  if (!dragging) return;
  dragging = false;
  if (dragMoved && currentSel.length > 1) { const cells = currentSel; anchor = null; currentSel = []; tryMatch(cells); }
  else render(anchor ? [anchor] : []); // tap: keep anchor for tap-tap
});
board.addEventListener("pointercancel", () => { dragging = false; anchor = null; currentSel = []; render(); });

// --- controls ---
$("category").innerHTML = Object.keys(CATEGORIES).map((c) => `<option>${c}</option>`).join("");
document.querySelectorAll(".mode-btn").forEach((b) =>
  b.addEventListener("click", () => (b.dataset.mode === "daily" ? startDaily() : newSolo())));
$("new-btn").addEventListener("click", newSolo);
$("again-btn").addEventListener("click", () => (mode === "daily" ? toast("Come back tomorrow for a new daily!") : newSolo()));
$("hint-btn").addEventListener("click", () => {
  if (finished) return;
  const left = puzzle.placements.filter((p) => !puzzle.found.includes(p.word));
  if (!left.length) return;
  const p = left[Math.floor(Math.random() * left.length)];
  hints++; beep(990, 0.1);
  render([], p.cells[0]);
  $("status-line").textContent = `Hint: a word starts with ${p.word[0]} at the flashing letter.`;
  persist();
});
$("share-btn").addEventListener("click", async () => {
  const text = `Word Search ${puzzle.daily ? "Daily " : ""}(${puzzle.category}): all ${puzzle.placements.length} words in ${fmt(elapsed)}${hints ? `, ${hints} hints` : ", no hints"}!`;
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast("Result copied!"); } } catch {}
});
$("theme-btn").addEventListener("click", () => {
  const order = ["dark", "light", "felt"];
  prefs.theme = order[(order.indexOf(prefs.theme) + 1) % 3];
  document.documentElement.dataset.theme = prefs.theme; save(PREF_KEY, prefs);
});
$("sound-btn").addEventListener("click", () => {
  prefs.sound = !prefs.sound; save(PREF_KEY, prefs);
  $("sound-btn").textContent = prefs.sound ? "♪" : "✕"; toast(prefs.sound ? "Sound on" : "Sound off");
});
$("rules-btn").addEventListener("click", () => $("rules-dialog").showModal());
$("stats-btn").addEventListener("click", () => {
  $("stats-body").innerHTML = `<dl class="stats-grid">
    <div><dt>Puzzles started</dt><dd>${stats.played}</dd></div>
    <div><dt>Finished</dt><dd>${stats.finished}</dd></div>
    <div><dt>Best time</dt><dd>${stats.bestTime == null ? "—" : fmt(stats.bestTime)}</dd></div>
    <div><dt>Daily streak</dt><dd>${stats.dailyStreak} 🔥</dd></div>
    <div><dt>Best daily streak</dt><dd>${stats.dailyBest}</dd></div>
    <div><dt>Hints used</dt><dd>${stats.hintsTotal}</dd></div></dl>`;
  $("stats-dialog").showModal();
});
document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));
setInterval(persist, 5000);
window.addEventListener("beforeunload", persist);

// --- boot: resume save or start fresh ---
document.documentElement.dataset.theme = prefs.theme;
$("sound-btn").textContent = prefs.sound ? "♪" : "✕";
const saved = deserialize(localStorage.getItem(SAVE_KEY) || "");
if (saved && saved.puzzle && (!saved.daily || saved.date === todayStr())) {
  if (!saved.daily) { $("category").value = saved.puzzle.category; $("size").value = saved.puzzle.sizeKey; }
  start(saved.puzzle, saved.mode || "solo", saved.elapsed || 0, saved.hints || 0);
  if (!finished) toast("Puzzle resumed.");
} else newSolo();
