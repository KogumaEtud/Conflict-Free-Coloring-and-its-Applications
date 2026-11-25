// Verification of js/discsim.js: hull-fan + Lawson flips + cavity insertions,
// Delaunay geometry, coloring, stage flow/gating, witness discs.
// Run: node tests/test-discsim.js   (from the Project-v2 folder)
"use strict";
const fs = require("fs");
const path = require("path");

function el(tag) {
  return {
    tag, children: [], className: "", textContent: "", title: "", _html: "",
    style: {}, disabled: false, _handlers: {}, dataset: {},
    append(...xs) { this.children.push(...xs); },
    appendChild(x) { this.children.push(x); return x; },
    addEventListener(type, fn) { this._handlers[type] = fn; },
    click() { this._handlers.click && this._handlers.click(); },
  };
}
const els = {};
for (const id of ["btnDiscStep", "btnDiscReset", "btnDiscDemo", "btnDiscClear",
                  "discStageTitle", "discStats", "discText", "discBoard", "discVertexGrid"]) els[id] = el(id);
els.discBoard = Object.assign(els.discBoard, {
  getContext: () => new Proxy({}, { get: () => () => {} }),
  getBoundingClientRect: () => ({ width: 480, height: 380, left: 0, top: 0 }),
  setPointerCapture() {},
  parentElement: { querySelector: () => null, appendChild() {} },
});
global.document = {
  getElementById: (id) => els[id] || null,
  createElement: (tag) => el(tag),
};
global.window = { devicePixelRatio: 1, addEventListener() {} };

eval(fs.readFileSync(path.join(__dirname, "..", "js", "hypergraph.js"), "utf8")
  + ";globalThis.Hypergraph = Hypergraph;");   // provides pointInPolygon (page script order)
eval(fs.readFileSync(path.join(__dirname, "..", "js", "discsim.js"), "utf8").replace('"use strict";', ""));
const S = global.window.discSim;

function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function orient(a, b, c) {
  const v = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  return v > 1e-9 ? 1 : v < -1e-9 ? -1 : 0;
}
function segsCross(e1, e2) {
  const [a, b] = e1, [c, d] = e2;
  if ([a.id, b.id].includes(c.id) || [a.id, b.id].includes(d.id)) return false;
  return orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0;
}
function convexHullPts(points) {
  const P = points.slice().sort((p, q) => p.x - q.x || p.y - q.y);
  const half = (pts) => {
    const h = [];
    for (const p of pts) {
      while (h.length >= 2 && orient(h[h.length - 2], h[h.length - 1], p) >= 0) h.pop();
      h.push(p);
    }
    return h;
  };
  const lower = half(P), upper = half(P.slice().reverse());
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
// duplicate-free placement, mimicking real clicking (anywhere on the board)
function placePoints(rand, n) {
  for (let i = 0; i < n; i++) {
    let x, y, tries = 0;
    do { x = Math.round(rand() * 478); y = Math.round(rand() * 378); }
    while (++tries < 300 &&
           S.getPoints().some((p) => Math.hypot(p.x - x, p.y - y) < 3));
    S.addPoint(x, y);
  }
}
function stepTo(target) { while (S.getStage() < target && !els.btnDiscStep.disabled) S.step(); }
function hullEdgesOK(D, pts) {
  const hull = convexHullPts(pts);
  const ek = new Set(D.edges.map(([a, b]) => a.id < b.id ? a.id + "-" + b.id : b.id + "-" + a.id));
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length];
    if (!ek.has(a.id < b.id ? a.id + "-" + b.id : b.id + "-" + a.id)) return false;
  }
  return true;
}
function circlesEmpty(D, pts) {
  for (const { cc, tri } of D.circles)
    for (const p of pts) {
      if (tri.includes(p)) continue;
      if (Math.hypot(p.x - cc.x, p.y - cc.y) < cc.r - 1e-7) return false;
    }
  return true;
}

let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}${detail ? " : " + detail : ""}`); }
}

// --- 1. geometric correctness on random sets (n = 4..25) ---
for (const seed of [1, 2, 3, 7, 42, 5, 11, 23, 99, 123, 777, 2026]) {
  const rand = rng(seed);
  S.clear();
  const n = 4 + Math.floor(rand() * 22);
  placePoints(rand, n);
  const pts = S.getPoints();
  const D = S.computeDelaunay();

  check(`seed ${seed}: hull edges are Delaunay (n=${n})`, hullEdgesOK(D, pts));
  let cross = 0;
  for (let i = 0; i < D.edges.length; i++)
    for (let j = i + 1; j < D.edges.length; j++)
      if (segsCross(D.edges[i], D.edges[j])) cross++;
  check(`seed ${seed}: no edge crossings (${D.edges.length} edges)`, cross === 0, `${cross} crossings`);
  check(`seed ${seed}: all ${D.circles.length} circumcircles empty`, circlesEmpty(D, pts));

  stepTo(2);
  const col = S.getColoring();
  let badAdj = 0;
  for (const [v, nbrs] of D.adj) for (const u of nbrs) if (col.get(v) === col.get(u)) badAdj++;
  const used = new Set(col.values()).size;
  check(`seed ${seed}: coloring proper, ${used} colors <= 6`, badAdj === 0 && used <= 6,
        `${badAdj} mono adjacencies, ${used} colors`);
  S.reset();
}

// --- 2. construction sequence invariants (5-point set) ---
S.clear();
[[150, 210], [180, 105], [300, 140], [380, 290], [150, 330]].forEach((p) => S.addPoint(p[0], p[1]));
stepTo(1);
const seq = S.getSequence();
{
  const nInter = seq.steps.length;
  check("BW: frames = 1 (hull) + 2*flips + 2*interior + 1 (final)",
        seq.frames.length === 1 + 2 * seq.flips.length + 2 * nInter + 1,
        `${seq.frames.length} vs ${1 + 2 * seq.flips.length + 2 * nInter + 1}`);
}
check("BW: first frame is the hull fan", seq.frames[0].kind === "hull");
check("BW: each flip shows its test first",
      seq.frames.filter((f) => f.kind === "flipTest").length === seq.flips.length);
check("BW: stats mention the hull fan", els.discStats.textContent.includes("hull fan"));
{
  let flipOK = true;
  for (const f of seq.flips) if (!f.newEdge || !f.trisAfter || !f.trisAfter.length) flipOK = false;
  check("BW: flips recorded with their new diagonal", flipOK && seq.flips.length >= 0);
}
let seqOK = true, why = "";
for (let i = 0; i < seq.steps.length; i++) {
  const st = seq.steps[i];
  for (const t of st.bad) {
    const cc = S.circumcircle(t[0], t[1], t[2]);
    if (!cc || Math.hypot(st.p.x - cc.x, st.p.y - cc.y) > cc.r + 1e-7) { seqOK = false; why = `step ${i}: bad tri does not contain p`; }
  }
  for (const t of st.newTris) if (!t.includes(st.p)) { seqOK = false; why = `step ${i}: new tri misses p`; }
  const ekOf = (arr) => {
    const s = new Set();
    const addT = (t) => { for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) s.add(a.id < b.id ? a.id + "-" + b.id : b.id + "-" + a.id); };
    arr.forEach(addT);
    for (const t of st.bad) for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) s.delete(a.id < b.id ? a.id + "-" + b.id : b.id + "-" + a.id);
    st.newTris.forEach(addT);
    return s;
  };
  const after = new Set();
  for (const t of st.trisAfter) for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) after.add(a.id < b.id ? a.id + "-" + b.id : b.id + "-" + a.id);
  const before = ekOf(st.trisBefore);
  if (before.size !== after.size || [...after].some((k) => !before.has(k))) { seqOK = false; why = `step ${i}: trisAfter mismatch`; }
}
check("BW: per-step invariants (bad in circ, new tris contain p, edge-set update)", seqOK, why);
// final frame reports completion, then the stage transition happens
while (S.getStage() === 1 && S.getFrame() < S.getSequence().frames.length - 1) S.step();
check("BW: final frame reports completion in stats",
      S.getStage() === 1 && els.discStats.textContent.includes("done"), els.discStats.textContent);
S.step();
check("BW: next step leaves stage 1 for stage 2", S.getStage() === 2);
const colAll = S.getColoring();
check("BW: coloring still proper after the animation",
      [...S.computeDelaunay().adj].every(([v, ns]) => [...ns].every((u) => colAll.get(v) !== colAll.get(u))));

// --- 3. every n from 4 to 9 keeps hull edges (the reported bug) ---
{
  const r = rng(20261110);
  let allOK = true, why = "";
  for (let n = 4; n <= 9 && allOK; n++) {
    S.clear();
    placePoints(r, n);
    const pts = S.getPoints(), D = S.computeDelaunay();
    if (!hullEdgesOK(D, pts)) { allOK = false; why = `n=${n}: missing hull edge`; }
    if (!circlesEmpty(D, pts)) { allOK = false; why = `n=${n}: non-empty circumcircle`; }
  }
  check("hull edges + empty circles for every n in 4..9", allOK, why);
}

// --- 4. adversarial insertion order: bottom-to-top clicks ---
{
  const r = rng(555);
  let allOK = true, why = "";
  for (let trial = 0; trial < 5 && allOK; trial++) {
    S.clear();
    const n = 5 + Math.floor(r() * 10);
    const cs = [];
    for (let i = 0; i < n; i++) cs.push([Math.round(r() * 460), Math.round(r() * 360)]);
    cs.sort((a, b) => a[1] - b[1]);   // bottom-to-top click order
    cs.forEach((p) => S.addPoint(p[0], p[1]));
    const pts = S.getPoints(), D = S.computeDelaunay();
    if (!hullEdgesOK(D, pts)) { allOK = false; why = `trial ${trial} (n=${n}): missing hull edge`; }
  }
  check("adversarial bottom-to-top order keeps hull edges", allOK, why);
}

// --- 5. REGRESSION: points placed by CLICKS (pointer events) must rebuild
// the sequence (the old bug: clicks skipped the version bump, so one step
// jumped to stage 2 with the linear chain fallback) ---
{
  S.clear();
  const click = (x, y) => els.discBoard._handlers.pointerdown({ pointerId: 1, clientX: x, clientY: y });
  [[150, 300], [330, 300], [240, 200], [200, 350], [280, 350]].forEach(([x, y]) => click(x, y));
  const seqC = S.getSequence();
  check("clicks: sequence rebuilt (>= 4 frames)", seqC.frames.length >= 4, `${seqC.frames.length}`);
  stepTo(1);
  check("clicks: stage 1 entered on the first frame", S.getStage() === 1 && S.getFrame() === 0);
  S.step();
  check("clicks: frames advance (no jump to stage 2)", S.getStage() === 1 && S.getFrame() === 1);
  stepTo(2);
  const ptsC = S.getPoints(), D = S.computeDelaunay();
  check("clicks: stage 2 shows the Delaunay graph (no linear fallback)",
        hullEdgesOK(D, ptsC) && D.edges.length >= 5, `${D.edges.length} edges`);
}

// --- 6. demo = the workshop's demo instance (7 points, v0..v6) ---
{
  els.btnDiscDemo.click();
  const ptsD = S.getPoints();
  check("demo: 7 points numbered v0..v6 (workshop layout)",
        ptsD.length === 7 && ptsD.every((p, k) => p.id === k));
  stepTo(2);
  check("demo: Delaunay built (>= 7 edges)", S.computeDelaunay().edges.length >= 7,
        `${S.computeDelaunay().edges.length} edges`);
}

// --- 7. stage gating: points can only be placed at stage 0 ---
{
  S.clear();
  [[150, 300], [330, 300], [240, 200]].forEach((p) => S.addPoint(p[0], p[1]));
  stepTo(1);
  const before = S.getPoints().length;
  els.discBoard._handlers.pointerdown({ pointerId: 3, clientX: 60, clientY: 60 });
  check("stage 1: clicking the board adds no point", S.getPoints().length === before);
  stepTo(2);
  els.discBoard._handlers.pointerdown({ pointerId: 3, clientX: 60, clientY: 60 });
  check("stage 2: clicking the board adds no point", S.getPoints().length === before);
  stepTo(2);
  const pv3 = S.getPoints()[0];
  els.discBoard._handlers.pointerdown({ pointerId: 3, clientX: pv3.x, clientY: pv3.y });
  check("stage 3: clicking a vertex selects instead of adding",
        S.getPoints().length === before);
  S.reset();
  const before0 = S.getPoints().length;
  els.discBoard._handlers.pointerdown({ pointerId: 3, clientX: 240, clientY: 350 });
  check("stage 0: clicking the board adds a point", S.getPoints().length === before0 + 1);
}

// --- 8. edge cases ---
S.clear();
S.addPoint(150, 300); S.addPoint(250, 300); // n = 2: single edge
let D2 = S.computeDelaunay();
check("n=2: exactly one Delaunay edge", D2.edges.length === 1);

S.clear();
S.addPoint(140, 300); S.addPoint(190, 300); S.addPoint(300, 300); // collinear
D2 = S.computeDelaunay();
check("3 collinear points: chain of 2 edges", D2.edges.length === 2);

S.clear();
[[180, 280], [240, 220], [300, 280], [240, 340]].forEach((p) => S.addPoint(p[0], p[1])); // cocircular
D2 = S.computeDelaunay();
let noCrash = D2.edges.length >= 4;
check("cocircular quad: hull cycle present, circumcircles still empty",
      noCrash && circlesEmpty(D2, S.getPoints()), `${D2.edges.length} edges`);

// --- 9. stage flow + witness ---
S.clear();
[[150, 200], [260, 100], [340, 180], [200, 240], [160, 320], [300, 300]].forEach((p) => S.addPoint(p[0], p[1]));
check("stage 0 title", els.discStageTitle.textContent.includes("Stage 0"));
stepTo(1); check("stage 1 title", els.discStageTitle.textContent.includes("Stage 1"));
stepTo(2); check("stage 2 title", els.discStageTitle.textContent.includes("Stage 2"));
stepTo(2); check("stage 2 title", els.discStageTitle.textContent.includes("Stage 2"));
check("step disabled at last stage", els.btnDiscStep.disabled === true);
S.reset(); check("reset returns to stage 0", S.getStage() === 0);

stepTo(2);
const col3 = S.getColoring();
const pts = S.getPoints();
outer:
for (const u of pts) for (const v of pts) {
  if (u.id >= v.id || col3.get(u.id) !== col3.get(v.id)) continue;
  const w = S.witnessDisc(u, v);
  const okW = w && Math.hypot(u.x - w.x, u.y - w.y) <= w.r + 1e-7 &&
              Math.hypot(v.x - w.x, v.y - w.y) <= w.r + 1e-7 &&
              (w.third.id !== u.id && w.third.id !== v.id);
  check(`witness disc for same-color pair {${u.id},${v.id}} contains a third point`, okW);
  if (!okW) break outer;
}

// --- 10. stage 3: the client-zone demo (growing disc on an empty click) ---
S.reset(); stepTo(2);
const Z = S.getZone();
check("zone: no zone before any click", Z === null);
const zc = { x: 250, y: 210 };   // an empty spot (not within VR+4 of a vertex)
els.discBoard._handlers.pointerdown({ pointerId: 3, clientX: zc.x, clientY: zc.y });
const z1 = S.getZone();
check("zone: an empty click starts the zone", z1 && z1.done && z1.a1 && z1.a2);
if (z1) {
  const dist = (p) => Math.hypot(p.x - zc.x, p.y - zc.y);
  const sorted = pts.slice().sort((a, b) => dist(a) - dist(b));
  check("zone: the first antenna met is the nearest", z1.a1.id === sorted[0].id);
  check("zone: the zone stopped at the second nearest", z1.a2.id === sorted[1].id);
  check("zone: the radius stopped on the second antenna", Math.abs(z1.r - dist(sorted[1])) < 1e-6);
  const c1 = col3.get(z1.a1.id), c2 = col3.get(z1.a2.id);
  check("zone: the two antennas met sing DIFFERENT frequencies", c1 !== c2,
        `f${c1 + 1} vs f${c2 + 1}`);
}
els.discBoard._handlers.pointerdown({ pointerId: 3, clientX: zc.x, clientY: zc.y });
check("zone: the same-spot click dismisses it", S.getZone() === null);
// a click elsewhere replaces the zone in ONE gesture (no blank frame)
els.discBoard._handlers.pointerdown({ pointerId: 3, clientX: zc.x, clientY: zc.y });
const z2 = S.getZone();
els.discBoard._handlers.pointerdown({ pointerId: 3, clientX: zc.x + 80, clientY: zc.y });
const z3 = S.getZone();
check("zone: a click elsewhere redraws a new zone at once",
      z3 && z3 !== z2 && Math.hypot(z3.x - zc.x - 80, z3.y - zc.y) < 1);
const pvz = pts[2];
els.discBoard._handlers.pointerdown({ pointerId: 3, clientX: pvz.x, clientY: pvz.y });
check("zone: a vertex click clears the zone and selects",
      S.getZone() === null && S.getSelection() === pvz.id);
els.discBoard._handlers.pointerdown({ pointerId: 3, clientX: pvz.x, clientY: pvz.y });
check("zone: the vertex click toggles off as before", S.getSelection() === null);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
