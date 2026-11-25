// Verification of js/online.js: the network growth game (survey §5.2).
// (a) the UniMax greedy rule, replayed against the survey's own
//     illustration (the row-by-row executable spec);
// (b) Lemma 5.4: left-to-right and right-to-left insertions produce
//     the complete binary tree sequence S_4;
// (c) CF is maintained after every insertion, both modes, random
//     click orders;
// (d) leveled invariants: each color value used by at most one level,
//     the number of levels stays logarithmic, and the Figure 5
//     insertion batches climb the levels;
// (e) the online constraint: switching modes restarts the game.
// Run: node tests/test-online.js   (from the Project-v2 folder)
"use strict";
const fs = require("fs");
const path = require("path");

function el(tag) {
  return {
    tag, children: [], className: "", textContent: "", title: "", _html: "",
    style: {}, disabled: false, _handlers: {}, dataset: {},
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); },
      remove(c) { this._s.delete(c); },
      toggle(c, f) { f ? this._s.add(c) : this._s.delete(c); return f; },
      contains(c) { return this._s.has(c); },
    },
    append(...xs) { this.children.push(...xs); },
    appendChild(x) { this.children.push(x); return x; },
    addEventListener(type, fn) { this._handlers[type] = fn; },
    click() { this._handlers.click && this._handlers.click(); },
  };
}
const els = {};
for (const id of ["btnModeUni", "btnModeLev", "btnOnlineReset", "btnOnlineDemo",
                  "onlineTitle", "onlineStats", "onlineCF", "antennaList", "freqList"])
  els[id] = el(id);
els.onlineBoard = Object.assign(el("canvas"), {
  getContext: () => new Proxy({}, { get: () => () => {} }),
  getBoundingClientRect: () => ({ width: 800, height: 300, left: 0, top: 0 }),
});
global.document = {
  getElementById: (id) => els[id] || null,
  createElement: (tag) => el(tag),
};
global.window = { devicePixelRatio: 1, addEventListener() {} };

eval(fs.readFileSync(path.join(__dirname, "..", "js", "online.js"), "utf8")
  .replace('"use strict";', ""));
const S = global.window.onlineSim;

let pass = 0, fail = 0;
function check(name, ok, extra) {
  if (ok) pass++;
  else { fail++; console.log(`** FAIL ** ${name}${extra !== undefined ? " : " + extra : ""}`); }
}
function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- (a) the survey's illustration, replayed row by row ----------
   Left column: the current set with the period marking the next
   insertion; right column: the colors seen by that new point. Each
   row's xs list is the full insertion history IN insertion order
   (each row appends one click at the period of the previous row).  */
const ILLUSTRATION = [
  { line: "1",        xs: [100] },
  { line: "12",       xs: [100, 300] },
  { line: "132",      xs: [100, 300, 200] },
  { line: "1232",     xs: [100, 300, 200, 150] },
  { line: "12132",    xs: [100, 300, 200, 150, 175] },
  { line: "121432",   xs: [100, 300, 200, 150, 175, 185] },
  { line: "1213432",  xs: [100, 300, 200, 150, 175, 185, 180] },
  { line: "12153432", xs: [100, 300, 200, 150, 175, 185, 180, 178] },
];
S.setMode("unimax");
for (let r = 0; r < ILLUSTRATION.length; r++) {
  const row = ILLUSTRATION[r];
  S.insertAt(row.xs[row.xs.length - 1]);   // one more click, at the period
  const got = S.getPoints().map((p) => p.color).join("");
  check(`illustration row ${r + 1}: line "${row.line}"`,
        got === row.line, `got "${got}"`);
  check(`illustration row ${r + 1}: CF holds`, S.checkCF().ok);
}

/* ---------- (b) Lemma 5.4: special insertion orders ----------
   (a) left-to-right insertions give C(P) = C0(1, t);
   (b) right-to-left insertions give C(P) = C0(2^k - t, 2^k - 1),
       which is S_4 again once the 15th point is inserted.            */
const S4 = [1, 2, 1, 3, 1, 2, 1, 4, 1, 2, 1, 3, 1, 2, 1];
S.setMode("unimax");
for (let i = 0; i < 15; i++) S.insertAt(100 + i * 40);
check("Lemma 5.4(a): left-to-right gives S_4",
      JSON.stringify(S.getPoints().map((p) => p.color)) === JSON.stringify(S4),
      S.getPoints().map((p) => p.color).join(","));
S.setMode("unimax");
for (let i = 0; i < 15; i++) S.insertAt(100 + (14 - i) * 40);
check("Lemma 5.4(b): right-to-left gives S_4",
      JSON.stringify(S.getPoints().map((p) => p.color)) === JSON.stringify(S4),
      S.getPoints().map((p) => p.color).join(","));

/* ---------- (c) CF after every insertion, both modes ---------- */
for (const mode of ["unimax", "leveled"]) {
  let ok = true, broken = "";
  for (let seed = 1; seed <= 25 && ok; seed++) {
    const r = rng(seed * 97 + 13);
    S.setMode(mode);
    for (let k = 0; k < 30; k++) {
      S.insertAt(20 + r() * 760);
      const cf = S.checkCF();
      if (!cf.ok) { ok = false; broken = `mode=${mode} seed=${seed} step=${k}`; break; }
    }
  }
  check(`(c) CF after every insertion, 25 random orders x 30 points (${mode})`, ok, broken);
}

/* ---------- (d) leveled invariants ---------- */
// each color value is used by at most one level (the survey's invariant)
let oneLevelOk = true, maxLevel = 0;
for (let seed = 1; seed <= 25; seed++) {
  const r = rng(seed * 97 + 13);
  S.setMode("leveled");
  const byColor = new Map();
  for (let k = 0; k < 30; k++) {
    S.insertAt(20 + r() * 760);
    const pts = S.getPoints();
    const p = pts[pts.length - 1];
    if (byColor.has(p.color) && byColor.get(p.color) !== p.level) oneLevelOk = false;
    byColor.set(p.color, p.level);
    maxLevel = Math.max(maxLevel, ...pts.map((q) => q.level));
  }
}
check("(d) each color value used by at most one level", oneLevelOk);
check("(d) levels stay logarithmic (<= log2(30) + 1 = 6 over 30 points)",
      maxLevel <= 6, `max level ${maxLevel}`);

// the Figure 5 insertion order: level-1 points left to right, then
// level-2 points left to right (the caption's first two batches)
S.setMode("leveled");
for (let i = 0; i < 7; i++) S.insertAt(50 + i * 100);   // batch 1
for (let i = 0; i < 3; i++) S.insertAt(100 + i * 100);  // batch 2
const byX = S.getPoints();
const at = (x) => byX.filter((p) => p.x === x)[0];
check("(d) Figure 5: first batch all at level 1",
      [50, 150, 250, 350, 450, 550, 650].every((x) => at(x).level === 1));
check("(d) Figure 5: second batch all at level 2",
      [100, 200, 300].every((x) => at(x).level === 2));
check("(d) Figure 5: run colors inside level 1 follow S_3",
      JSON.stringify([50, 150, 250, 350, 450, 550, 650].map((x) => at(x).color))
        === JSON.stringify([1, 2, 1, 3, 1, 2, 1]));

/* ---------- (e) the online constraint ---------- */
S.setMode("unimax");
S.insertAt(200); S.insertAt(400);
const nBefore = S.getPoints().length;
S.setMode("leveled");
check("(e) switching modes restarts the game (colors are irrevocable)",
      S.getPoints().length === 0 && nBefore === 2);
S.insertAt(300);
check("(e) the restarted game is again conflict-free", S.checkCF().ok);

/* ---------- (f) the ✦ Demo replay ---------- */
// demo() resets, then schedules the illustration's clicks; stopDemo()
// cancels the schedule. The coordinate mapping must preserve the
// insertion order: replaying the scaled xs reproduces the illustration.
S.setMode("unimax");
S.demo();
check("(f) demo: the board is emptied first", S.getPoints().length === 0);
const slots = [0, 19, 10, 2, 4, 8, 6, 5];   // the demo's slots: the illustration's ranks
for (const k of slots) S.insertAt(80 + k * 640 / 19);   // slotX on the 800-wide shim board
const demoLine = S.getPoints().map((p) => p.color).join("");
check("(f) demo: the scaled clicks reproduce the illustration's final line",
      demoLine === "12153432", `got "${demoLine}"`);
check("(f) demo: the replay stays conflict-free", S.checkCF().ok);
S.stopDemo();
S.reset();
check("(f) demo: stopDemo + reset leave an empty line", S.getPoints().length === 0);

/* ---------- (g) the interval selection: the unique maximum color ---------- */
S.setMode("unimax");
S.reset();
for (let k = 0; k < 3; k++) S.insertAt(100 + k * 100);   // the colors 1, 2, 1
S.selectInterval(50, 350);
const selG = S.getSel();
check("(g) the selection is stored", selG && selG.x0 === 50 && selG.x1 === 350);
const um = S.uniqueMaxIn(50, 350);
check("(g) the interval [50..350]: the unique maximum color = 2 (the middle client)",
      um && um.x === 200 && um.color === 2, um && `f${um.color}`);
S.reset();
for (let k = 0; k < 5; k++) S.insertAt(100 + k * 100);   // the colors 1,2,1,3,1
S.selectInterval(50, 450);
const um2 = S.uniqueMaxIn(50, 450);
check("(g) the interval [50..450]: the unique maximum color = 3", um2 && um2.color === 3, um2 && `f${um2.color}`);
S.selectInterval(400, 500);
check("(g) the empty interval selects too", S.getSel() && S.getSel().x0 === 400);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
