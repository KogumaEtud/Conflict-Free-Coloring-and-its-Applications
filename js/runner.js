/* ============================================================
   runner.js — step-by-step execution of Algorithm 1 (survey §1.3)
   on the abstract instance built in the editor.

   The framework needs a "black box" at line 4: a PROPER auxiliary
   coloring of the current induced hypergraph H(V) — every hyperedge
   with ≥ 2 vertices non-monochromatic. (Pairwise independence of a
   class is NOT required by the proof of Theorem 1.4; properness is.)

   Black box used here: a greedy hypergraph coloring. Vertices are
   taken in the degeneracy order of the 2-section graph (join two
   vertices iff a current hyperedge contains both), and each vertex
   receives the smallest color that does not make any hyperedge
   monochromatic. A hyperedge can only become monochromatic when its
   LAST vertex is colored, and that assignment is exactly the one
   the rule forbids — so the result is proper by induction.

   (In Phase 2, for disk ranges, the black box becomes the Delaunay
   graph of the remaining points — the survey's geometric route,
   where properness of the Delaunay coloring implies properness of
   the hypergraph via shrinkability.)

   Each step = one iteration i: the step computes the proper
   coloring χ of the current sub-hypergraph and displays ALL its
   color classes; the largest class V′ receives final color i
   (f(x) = i) and is pruned.
   ============================================================ */
"use strict";

(() => {
  const hg = window.hg;
  if (!hg) return;

  const btnStep = document.getElementById("btnStep");
  const btnReset = document.getElementById("btnResetRun");
  const count = document.getElementById("stepCount");
  const list = document.getElementById("stepHistory");

  // FINAL colors (level i): strong hue separation so pruned points
  // are easy to tell apart on the canvas and in the panels.
  const LEVEL = ["#c0392b", "#1f5fa8", "#1e8a4c", "#d97e14",
                 "#7b3fa0", "#0e8a8a", "#c22f74", "#8a5a2a"];

  let levels = [];        // {i, vids, C, classes, maxIdx, before, after}
  let colored = new Map(); // vid -> level i (final color)

  /* ---------- Algorithm 1 machinery ---------- */

  /** 2-section adjacency of the remaining (uncolored) vertices. */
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

  /** Degeneracy (smallest-last) elimination order — deterministic. */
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

  /** Greedy PROPER HYPERGRAPH coloring, in the 2-section degeneracy order.
      Rule: never assign v a color that would make some current hyperedge
      monochromatic. A hyperedge becomes mono exactly when its last vertex
      is colored, so checking at assignment time is sufficient. */
  function greedyColor(remaining, order) {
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
      let c = 0;
      while (forbidden.has(c)) c++;
      col.set(v, c);
    }
    return col;
  }

  /** One iteration of Algorithm 1 on the uncolored vertices. */
  function computeStep() {
    const remaining = new Set(
      [...hg.vertices.keys()].filter((id) => !colored.has(id)));
    if (!remaining.size) return null;

    const adj = sectionGraph(remaining);
    const aux = greedyColor(remaining, degeneracyOrder(adj));

    // group by auxiliary color (colors are 0..C-1 in creation order)
    const classes = new Map();
    for (const [v, c] of aux) {
      if (!classes.has(c)) classes.set(c, []);
      classes.get(c).push(v);
    }
    const classArr = [];
    for (let c = 0; c < classes.size; c++)
      classArr.push(classes.get(c).slice().sort((a, b) => a - b));

    // largest class; ties -> the one with the smallest member id
    let maxIdx = 0;
    for (let c = 1; c < classArr.length; c++) {
      const cur = classArr[c], best = classArr[maxIdx];
      if (cur.length > best.length ||
          (cur.length === best.length && cur[0] < best[0])) maxIdx = c;
    }
    const Vp = classArr[maxIdx];

    return {
      i: levels.length + 1,
      vids: Vp,
      C: classArr.length,
      classes: classArr,
      maxIdx,
      before: remaining.size,
      after: remaining.size - Vp.length,
    };
  }

  /* ---------- actions ---------- */

  function step() {
    const s = computeStep();
    if (!s) return;
    for (const v of s.vids) colored.set(v, s.i);
    levels.push(s);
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

  /* ---------- panel ---------- */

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
    // header: a-priori upper bound (survey §1.3): steps ≤ ⌊log₂ n⌋ + 1,
    // valid because every non-final round uses C ≥ 2 auxiliary colors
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
      const pruned = new Set();   // union of V′ over steps 1..k
      levels.forEach((s, k) => {
        if (k > 0) {
          const rule = document.createElement("div");
          rule.className = "step-rule";
          list.append(rule);
        }

        // "Step X" with THE color assigned at the end of this step
        const head = document.createElement("div");
        head.className = "step-head";
        const t = document.createElement("span");
        t.textContent = `Step ${s.i}`;
        head.append(t);
        head.append(miniBox(LEVEL[(s.i - 1) % LEVEL.length], `color ${s.i}`));

        // χ = the proper coloring of the current sub-hypergraph H(V)
        // (text classes only; the largest class, i.e. V′, is bolded)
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

        // V′ = largest class, receives final color i (box in the header)
        const vp = document.createElement("div");
        vp.className = "step-vp";
        vp.textContent = `V′ = ${fmtSet(s.vids)}`;

        // V \ V′ after THIS step (history stays accurate as the run advances)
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

  // panel API: the editor's "Vertices" card reads the final color of each vertex
  window.runnerApi = {
    colorOf: (id) => colored.get(id) ?? null,
    levelColor: (i) => LEVEL[(i - 1) % LEVEL.length],
  };

  refresh();
})();
