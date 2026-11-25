/* ============================================================
   runner.js — Algorithm 1 (survey §1.3), step by step.

   This file executes, one round per "▶ Step" press, the exact
   pseudocode shown on part1-theory.html:

   UMcolor(H):                              (survey §1.3, [47])
   1:  i <- 0                    i denotes an unused color
   2:  while V != EMPTY:
   3:    i <- i + 1
   4:    chi <- BlackBox(H(V))   a proper coloring, few colors
   5:    V' <- largest color class of chi
   6:    f(x) <- i   for all x in V'
   7:    V <- V \ V'             prune: those vertices are done
   9:  return f

   The state holds f (the final coloring) and the per-round trace
   (levels) that the side panel displays.
   ============================================================ */
"use strict";

(() => {
  const hg = window.hg;
  if (!hg) return;

  const btnStep = document.getElementById("btnStep");
  const btnReset = document.getElementById("btnResetRun");
  const count = document.getElementById("stepCount");
  const list = document.getElementById("stepHistory");
  list.scrollTop = list.scrollHeight;

  // final colors (level i): strong hue separation so pruned points
  // are easy to tell apart on the canvas and in the panels
  const LEVEL = ["#c0392b", "#1f5fa8", "#1e8a4c", "#d97e14",
                 "#7b3fa0", "#0e8a8a", "#c22f74", "#8a5a2a"];

  let levels = [];         // the trace: one entry per round
  let colored = new Map(); // f: vertex id -> final color i   (line 6's f)

  /* ==========================================================
     LINE 4 — THE BLACK BOX: a proper coloring chi of H(remaining):
     every hyperedge with >= 2 vertices must get >= 2 colors.
     (As shown on part1-theory.html.)

     BlackBox(H(V)):
     1:  G     <- the 2-section graph of H(V)
                  (join u, v when some hyperedge contains both)
     2:  order <- degeneracy order of G
                  (repeatedly remove a vertex of minimum degree)
     3:  for each vertex x in REVERSE order:
     4:    forbidden <- { c : some hyperedge e containing x has
                           all its other vertices colored c }
     5:    chi(x)     <- smallest color not in forbidden

     Line 4 suffices because a hyperedge can only become
     monochromatic when its LAST vertex is colored. In disc mode
     (Part 2) this function is replaced by the Delaunay coloring.
     ========================================================== */

  /** BlackBox line 1: the 2-section graph of the remaining vertices. */
  function sectionGraph(remaining) {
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

  /** BlackBox line 2: degeneracy (smallest-last) order, deterministic. */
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
      order.push(best);
      alive.delete(best);
      for (const u of adj.get(best)) if (alive.has(u)) deg.set(u, deg.get(u) - 1);
    }
    return order;
  }

  /** BlackBox lines 3-5: greedy assignment in reverse elimination order.
      Each vertex's hyperedges are indexed once (O(sum |e|)), so the pass
      costs exactly sum over e of |e|^2: it scans, for each vertex, only
      the hyperedges containing it. */
  function greedyColor(remaining, order) {
    const chi = new Map();
    const incident = new Map();
    for (const v of remaining) incident.set(v, []);
    for (const e of hg.edges.values()) {
      const inter = e.verts.filter((id) => remaining.has(id));
      if (inter.length < 2) continue;
      for (const id of inter) incident.get(id).push(inter);
    }
    for (let k = order.length - 1; k >= 0; k--) {
      const x = order[k];
      const forbidden = new Set();
      for (const inter of incident.get(x)) {
        const others = inter.filter((id) => id !== x);
        if (others.every((id) => chi.has(id))) {
          const c0 = chi.get(others[0]);
          if (others.every((id) => chi.get(id) === c0)) forbidden.add(c0);
        }
      }
      let c = 0;
      while (forbidden.has(c)) c++;
      chi.set(x, c);
    }
    return chi;
  }

  /** The black box, assembled (line 4). */
  function blackBox(remaining) {
    const G = sectionGraph(remaining);        // line 1
    const order = degeneracyOrder(G);         // line 2
    const chi = greedyColor(remaining, order); // lines 3-5
    return { chi };
  }

  /** Line 5: the largest color class of chi
      (ties broken by the smallest member id). */
  function largestClass(chi) {
    const classes = new Map();
    for (const [v, c] of chi) {
      if (!classes.has(c)) classes.set(c, []);
      classes.get(c).push(v);
    }
    const arr = [];
    for (let c = 0; c < classes.size; c++)
      arr.push(classes.get(c).slice().sort((a, b) => a - b));
    let maxIdx = 0;
    for (let c = 1; c < arr.length; c++) {
      const cur = arr[c], best = arr[maxIdx];
      if (cur.length > best.length ||
          (cur.length === best.length && cur[0] < best[0])) maxIdx = c;
    }
    return { Vprime: arr[maxIdx], classes: arr, maxIdx };
  }

  /* ==========================================================
     ONE ROUND = lines 3 to 7 of Algorithm 1
     ========================================================== */

  function computeRound() {
    // line 2: while V != EMPTY
    const V = new Set(
      [...hg.vertices.keys()].filter((id) => !colored.has(id)));
    if (!V.size) return null;

    const i = levels.length + 1;              // line 3
    const { chi } = blackBox(V);              // line 4
    const { Vprime, classes, maxIdx } = largestClass(chi);  // line 5

    for (const x of Vprime) colored.set(x, i); // line 6: f(x) <- i
    // line 7: V <- V \ V'  (pruned = colored, read back on the next pass)

    return {
      i,
      vids: Vprime,
      C: classes.length,
      classes,
      maxIdx,
      before: V.size,
      after: V.size - Vprime.length,
    };
  }

  function step() {
    const round = computeRound();
    if (!round) return;
    levels.push(round);
    refresh();
    window.renderBoard();
  }

  function invalidate() {
    levels = [];
    colored = new Map();
    refresh();
    if (window.renderBoard) window.renderBoard();
  }

  function reset() { invalidate(); }

  /* ---------- the side panel ---------- */

  function miniBox(color, tipText) {
    const b = document.createElement("span");
    b.className = "mini-box";
    b.style.background = color;
    if (tipText) b.dataset.tip = tipText;
    return b;
  }

  function fmtSet(ids) {
    return ids.length ? `{v${ids.join(", v")}}` : "∅";
  }

  function refresh() {
    // the header shows the a-priori upper bound (Theorem 1.5):
    // rounds <= floor(log2 n) + 1, since every non-final round uses
    // C >= 2 auxiliary colors
    const n = hg.vertices.size;
    if (n) {
      const x = Math.floor(Math.log2(n)) + 1;
      count.textContent = `O(log n) ~ ${x} step${x > 1 ? "s" : ""} max`;
    } else {
      count.textContent = "O(log n)";
    }

    list.innerHTML = "";
    if (!hg.vertices.size) {
      list.innerHTML = '<div class="edge-empty">Place points and hyperedges, then step through the algorithm.</div>';
    } else if (!levels.length) {
      list.innerHTML = '<div class="edge-empty">No step yet.</div>';
    } else {
      const pruned = new Set();   // union of V' over rounds 1..k
      levels.forEach((s, k) => {
        if (k > 0) {
          const rule = document.createElement("div");
          rule.className = "step-rule";
          list.append(rule);
        }

        // "Step i" with THE color assigned at the end of this round
        const head = document.createElement("div");
        head.className = "step-head";
        const t = document.createElement("span");
        t.textContent = `Step ${s.i}`;
        head.append(t);
        head.append(miniBox(LEVEL[(s.i - 1) % LEVEL.length], `color ${s.i}`));

        // chi = the round's proper coloring (largest class bolded)
        const chi = document.createElement("div");
        chi.className = "step-chi";
        const lab = document.createElement("span");
        lab.className = "chi-label";
        lab.textContent = "χ =";
        lab.title = "proper coloring of the current sub-hypergraph H(V)";
        chi.append(lab);
        s.classes.forEach((cls, c) => {
          if (c > 0) chi.append(", ");
          const txt = document.createElement("span");
          txt.className = "step-cls" + (c === s.maxIdx ? " max" : "");
          txt.textContent = fmtSet(cls);
          chi.append(txt);
        });

        // V' = the pruned class
        const vp = document.createElement("div");
        vp.className = "step-vp";
        vp.textContent = `V′ = ${fmtSet(s.vids)}`;

        // V \ V' after THIS round (history stays accurate as the run advances)
        for (const id of s.vids) pruned.add(id);
        const rem = [...hg.vertices.keys()].filter((id) => !pruned.has(id)).sort((a, b) => a - b);
        const vr = document.createElement("div");
        vr.className = "step-line";
        vr.textContent = `V \\ V′ = ${fmtSet(rem)}`;

        list.append(head, chi, vp, vr);
      });
    }
    // button states
    const started = levels.length > 0;
    const done = started && levels[levels.length - 1].after === 0;
    btnStep.disabled = !hg.vertices.size || done;
    btnReset.disabled = !started;
  }

  btnStep.addEventListener("click", step);
  btnReset.addEventListener("click", reset);

  /* ---------- canvas overlay: pruned vertices get their final color ---------- */

  window.drawOverlay = (ctx) => {
    for (const [vid, lvl] of colored) {
      const v = hg.vertices.get(vid);
      if (!v) continue;
      ctx.beginPath();
      ctx.arc(v.x, v.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = LEVEL[(lvl - 1) % LEVEL.length];
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  };

  window.runner = { invalidate };

  // the panel/test API: the final color of each vertex + this round's box
  window.runnerApi = {
    colorOf: (id) => colored.get(id) ?? null,
    levelColor: (i) => LEVEL[(i - 1) % LEVEL.length],
    // the black box on the CURRENT remaining vertices (for the inspector):
    aux() {
      const remaining = new Set(
        [...hg.vertices.keys()].filter((id) => !colored.has(id)));
      const { chi } = blackBox(remaining);
      const adj = sectionGraph(remaining);
      const order = degeneracyOrder(adj);
      return { remaining, adj, order, col: chi };
    },
  };

  refresh();
})();
