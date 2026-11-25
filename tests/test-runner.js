// Verification of the Algorithm-1 runner core (mirrors js/runner.js logic).
// Run: node tests/test-runner.js   (from the Project-v2 folder)
"use strict";
const fs = require("fs");
const path = require("path");
eval(fs.readFileSync(path.join(__dirname, "..", "js", "hypergraph.js"), "utf8")
  + ";globalThis.H = Hypergraph; globalThis.rng = rng;");

function sectionGraph(hg, remaining) {
  const adj = new Map();
  for (const v of remaining) adj.set(v, new Set());
  for (const e of hg.edges.values()) {
    const inter = e.verts.filter((id) => remaining.has(id));
    for (let a = 0; a < inter.length; a++)
      for (let b = a + 1; b < inter.length; b++) {
        adj.get(inter[a]).add(inter[b]);
        adj.get(inter[b]).add(inter[a]);
      }
  }
  return adj;
}
function degeneracyOrder(adj) {
  const deg = new Map([...adj].map(([v, s]) => [v, s.size]));
  const alive = new Set(adj.keys());
  const order = [];
  while (alive.size) {
    let best = null, bd = Infinity;
    for (const v of alive) {
      const d = deg.get(v);
      if (d < bd || (d === bd && v < best)) { best = v; bd = d; }
    }
    order.push(best); alive.delete(best);
    for (const u of adj.get(best)) if (alive.has(u)) deg.set(u, deg.get(u) - 1);
  }
  return order;
}
function greedyColor(hg, remaining, order) {
  const col = new Map();
  const edges = [...hg.edges.values()];
  for (let k = order.length - 1; k >= 0; k--) {
    const v = order[k];
    const forbidden = new Set();
    for (const e of edges) {
      const inter = e.verts.filter((id) => remaining.has(id));
      if (inter.length < 2 || !inter.includes(v)) continue;
      const others = inter.filter((id) => id !== v);
      if (others.every((id) => col.has(id))) {
        const c0 = col.get(others[0]);
        if (others.every((id) => col.get(id) === c0)) forbidden.add(c0);
      }
    }
    let c = 0; while (forbidden.has(c)) c++;
    col.set(v, c);
  }
  return col;
}
function runAlgorithm1(hg) {
  const colored = new Map();
  const levels = [];
  for (;;) {
    const remaining = new Set([...hg.vertices.keys()].filter((id) => !colored.has(id)));
    if (!remaining.size) break;
    const adj = sectionGraph(hg, remaining);
    const aux = greedyColor(hg, remaining, degeneracyOrder(adj));
    const classes = new Map();
    for (const [v, c] of aux) {
      if (!classes.has(c)) classes.set(c, []);
      classes.get(c).push(v);
    }
    let Vp = null;
    for (const cls of classes.values())
      if (!Vp || cls.length > Vp.length ||
          (cls.length === Vp.length && Math.min(...cls) < Math.min(...Vp))) Vp = cls;
    Vp.sort((a, b) => a - b);
    const i = levels.length + 1;
    for (const v of Vp) colored.set(v, i);
    levels.push({ i, vids: Vp, C: classes.size, before: remaining.size });
  }
  return { colored, levels };
}
// UM check: in every hyperedge, the maximum final color is attained exactly once
function checkUM(hg, colored) {
  for (const e of hg.edges.values()) {
    const cols = e.verts.map((id) => colored.get(id));
    const mx = Math.max(...cols);
    if (cols.filter((c) => c === mx).length !== 1) return { ok: false, edge: e.verts, cols };
  }
  return { ok: true };
}

let pass = 0, fail = 0;
function test(name, build, expectColors) {
  const hg = new H();
  build(hg);
  const { colored, levels } = runAlgorithm1(hg);
  const um = checkUM(hg, colored);
  const k = levels.length;
  const n = hg.vertices.size;
  const ok = um.ok && (!expectColors || k <= expectColors);
  if (ok) { pass++; console.log(`PASS ${name}: n=${n}, colors=${k}${expectColors ? " (bound " + expectColors + ")" : ""}`); }
  else { fail++; console.log(`FAIL ${name}: um=${um.ok}, k=${k}, detail=${JSON.stringify(um)}`); }
  return levels;
}

// 1. demo instance (the workshop's demo layout, set-only version)
test("demo instance", (hg) => {
  const P = [hg.addVertex(0,0).id, hg.addVertex(10,0).id, hg.addVertex(5,10).id,
             hg.addVertex(20,-5).id, hg.addVertex(-10,8).id, hg.addVertex(3,20).id,
             hg.addVertex(15,18).id];
  hg.addEdge([P[0],P[1],P[2]]); hg.addEdge([P[2],P[3]]); hg.addEdge([P[4],P[5],P[6]]);
  hg.addEdge([P[5]]); hg.addEdge([P[0],P[6]]);
}, 7);

// 2. square + center, all five (the user's exact case)
test("square + center", (hg) => {
  const P = [hg.addVertex(0,0).id, hg.addVertex(10,0).id, hg.addVertex(10,10).id,
             hg.addVertex(0,10).id, hg.addVertex(5,5).id];
  hg.addEdge(P);
}, 2);

// 3. chain of overlapping 2-edges: path graph => 2 colors
test("path of 2-edges", (hg) => {
  const P = []; for (let i = 0; i < 10; i++) P.push(hg.addVertex(i*10, 0).id);
  for (let i = 0; i < 9; i++) hg.addEdge([P[i], P[i+1]]);
}, 3);

// 4. singletons only
test("three singletons", (hg) => {
  const P = [hg.addVertex(0,0).id, hg.addVertex(10,0).id, hg.addVertex(5,10).id];
  hg.addEdge([P[0]]); hg.addEdge([P[1]]); hg.addEdge([P[2]]);
});

// 5. isolated vertices (no hyperedges at all)
test("isolated vertices", (hg) => {
  for (let i = 0; i < 5; i++) hg.addVertex(i*10, 0);
}, 1);

// 6. one big hyperedge containing everything
test("one big edge", (hg) => {
  const P = []; for (let i = 0; i < 8; i++) P.push(hg.addVertex(i*7, (i%3)*5).id);
  hg.addEdge(P);
}, 2);

// 7. random instances: 40 seeds, n=30, m=25 random hyperedges of size 1..6
//    UM must hold everywhere, and the round count must respect the
//    displayed bound: steps <= floor(log2 n) + 1
let worst = 0;
{
  const bound = Math.floor(Math.log2(30)) + 1;
  for (let seed = 1; seed <= 40 && fail === 0; seed++) {
    const hg = new H();
    const rand = rng(seed);
    const P = []; for (let i = 0; i < 30; i++) P.push(hg.addVertex(rand()*100, rand()*100).id);
    for (let m = 0; m < 25; m++) {
      const size = 1 + Math.floor(rand()*6);
      const set = new Set();
      while (set.size < size) set.add(P[Math.floor(rand()*30)]);
      hg.addEdge([...set]);
    }
    const { colored, levels } = runAlgorithm1(hg);
    const um = checkUM(hg, colored);
    if (!um.ok) { fail++; console.log(`FAIL random seed=${seed}`, JSON.stringify(um)); break; }
    if (levels.length > bound) { fail++; console.log(`FAIL bound seed=${seed}: steps=${levels.length} > ${bound}`); break; }
    worst = Math.max(worst, levels.length);
  }
  if (fail === 0) { pass++; console.log(`PASS 40 random instances: UM holds, steps <= floor(log2 n)+1 everywhere; worst colors=${worst} (n=30, bound=${bound})`); }
}

// 8. duplicates: same edge twice must behave as one
test("duplicate edges", (hg) => {
  const a = hg.addVertex(0,0).id, b = hg.addVertex(10,0).id, c = hg.addVertex(5,10).id;
  hg.addEdge([a,b,c]); hg.addEdge([a,b,c]);
}, 3);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
