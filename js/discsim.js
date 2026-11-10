/* ============================================================
   discsim.js — disc-case simulator: from H to χ(H) (survey §2.1.1)

   Stages (▶ Step walks through them):
   0 · H = H_D(P): the points only; hyperedges are P ∩ d for every
       disc d (infinitely many, never drawn explicitly).
   1 · The Delaunay graph G(H), built by Bowyer–Watson ANIMATED
       point by point: super-triangle first; then, for each point,
       the cavity (triangles whose circumcircle contains the point)
       is removed and the point is connected to the cavity boundary;
       finally the super-triangles are discarded.
   2 · A proper coloring of G(H) with ≤ 6 colors (degeneracy peel +
       greedy; the Four Color Theorem promises 4). This graph
       coloring plays the role of the auxiliary χ of line 4.
   3 · The leap: shrinkability transfers χ to every disc. A
       monochromatic disc would shrink to a 2-point disc, i.e. a
       Delaunay edge whose endpoints share a color: impossible.
       Clicking a vertex shows its color class and a witness disc
       for its closest same-colored partner: the smallest disc
       containing that pair always catches a third point.

   Pure geometry is exposed on window.discSim for testing.
   ============================================================ */
"use strict";

(() => {
  const canvas = document.getElementById("discBoard");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const btnStep = document.getElementById("btnDiscStep");
  const btnReset = document.getElementById("btnDiscReset");
  const titleEl = document.getElementById("discStageTitle");
  const statsEl = document.getElementById("discStats");
  const textEl = document.getElementById("discText");

  const VR = 4.5;
  // same strong hues as the runner's final colors
  const LEVEL = ["#c0392b", "#1f5fa8", "#1e8a4c", "#d97e14",
                 "#7b3fa0", "#0e8a8a", "#c22f74", "#8a5a2a"];

  let pts = [];      // [{id, x, y}]
  let nextId = 0;
  let pv = 0;        // point-set version (any add / drag / clear bumps it)
  let stage = 0;     // 0..3
  let frame = 0;     // Bowyer–Watson frame index (stage 1)
  let seq = null;    // recorded construction sequence
  let seqFor = -1;   // point-set version the sequence was built for
  let selId = null;  // selected vertex (stage 3)
  let dragId = null, dragMoved = false;
  let coloring = null; // current graph coloring (stage ≥ 2)

  /* ---------- geometry (local, POC-tolerant) ---------- */

  function circumcircle(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (Math.abs(d) < 1e-9) return null; // collinear
    const a2 = a.x * a.x + a.y * a.y, b2 = b.x * b.x + b.y * b.y, c2 = c.x * c.x + c.y * c.y;
    const x = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
    const y = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
    return { x, y, r: Math.hypot(a.x - x, a.y - y) };
  }

  const ekey = (i, j) => i < j ? `${i}-${j}` : `${j}-${i}`;
  const touchSup = (t) => t[0].sup || t[1].sup || t[2].sup;

  /** Bowyer–Watson, recorded step by step (one entry per input point).
      K = super-triangle scale relative to the bounding box (1.2 hugs the
      points, Wikipedia-style; it just needs to contain them all). */
  function bwRecord(points, K = 1.2) {
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    for (const p of points) {
      minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x);
      miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y);
    }
    const M = Math.max(maxx - minx, maxy - miny, 50);
    const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
    const A = { id: -1, x: cx - K * M, y: cy - 0.5 * K * M, sup: true };
    const B = { id: -2, x: cx + K * M, y: cy - 0.5 * K * M, sup: true };
    const C = { id: -3, x: cx, y: cy + K * M, sup: true };
    let tris = [[A, B, C]];
    const steps = [];
    for (const p of points) {
      const trisBefore = tris.map((t) => t.slice());
      const bad = [];
      for (const t of tris) {
        const cc = circumcircle(t[0], t[1], t[2]);
        if (!cc) continue;
        if (Math.hypot(p.x - cc.x, p.y - cc.y) <= cc.r + 1e-7) bad.push(t);
      }
      const em = new Map();
      for (const t of bad) {
        for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
          const k = ekey(a.id, b.id);
          if (em.has(k)) em.get(k).n++;
          else em.set(k, { a, b, n: 1 });
        }
      }
      const boundary = [...em.values()].filter((e) => e.n === 1).map((e) => [e.a, e.b]);
      tris = tris.filter((t) => !bad.includes(t));
      const newTris = boundary.map(([a, b]) => [a, b, p]);
      tris.push(...newTris);
      steps.push({
        p, trisBefore, bad, boundary, newTris,
        trisAfter: tris.map((t) => t.slice()),
      });
    }
    const finalTris = tris.filter((t) => !touchSup(t));
    return { superTri: [A, B, C], steps, finalTris };
  }

  /** Recorded sequence + frame list for the current point set. */
  function triArea(t) {
    return Math.abs((t[1].x - t[0].x) * (t[2].y - t[0].y)
                  - (t[2].x - t[0].x) * (t[1].y - t[0].y)) / 2;
  }

  /** Strict convex hull (monotone chain); collinear boundary points excluded. */
  function hullPoints(points) {
    const P = points.slice().sort((p, q) => p.x - q.x || p.y - q.y);
    const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const half = (arr) => {
      const h = [];
      for (const p of arr) {
        while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) >= 0) h.pop();
        h.push(p);
      }
      return h;
    };
    const lo = half(P), up = half(P.slice().reverse());
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }

  /** A sequence is valid when the super-free triangles exactly tile the
      convex hull (no holes, hence no eaten hull edges) and every real
      point survived as a vertex. */
  function sequenceValid(rec) {
    if (!rec.finalTris.length) return false;
    const used = new Set();
    let a = 0;
    for (const t of rec.finalTris) {
      for (const v of t) used.add(v.id);
      a += triArea(t);
    }
    if (pts.some((p) => !used.has(p.id))) return false;
    const H = hullPoints(pts);
    const ha = Math.abs(H.reduce((s, p, i) => {
      const q = H[(i + 1) % H.length];
      return s + p.x * q.y - q.x * p.y;
    }, 0)) / 2;
    return ha > 0 && Math.abs(a - ha) <= 1e-6 * ha;
  }

  /** Last-resort triangulation (fan over the hull) if escalation fails. */
  function hullFanSequence() {
    const H = hullPoints(pts);
    const tris = [];
    for (let i = 1; i + 1 < H.length; i++) tris.push([H[0], H[i], H[i + 1]]);
    return { superTri: null, steps: [], finalTris: tris, frames: [{ kind: "final" }] };
  }

  function buildSequence() {
    if (pts.length < 3) return { frames: [{ kind: "final" }], steps: [], finalTris: [], superTri: null };
    // the tight super-triangle (1.2x) is correct; the validation + ×10
    // escalation remain as a safety net against degenerate click patterns
    for (let K = 1.2; K <= 1.2e4; K *= 10) {
      const rec = bwRecord(pts, K);
      if (sequenceValid(rec)) {
        const frames = [{ kind: "super" }];
        rec.steps.forEach((st, k) => {
          frames.push({ kind: "cavity", st, idx: k + 1 });
          frames.push({ kind: "after", st, idx: k + 1 });
        });
        frames.push({ kind: "final" });
        return { ...rec, frames };
      }
    }
    return hullFanSequence();
  }

  function ensureSequence() {
    if (seqFor !== pv) { seq = buildSequence(); seqFor = pv; frame = Math.min(frame, seq.frames.length - 1); }
  }

  function computeDelaunay() {
    if (!seq || seqFor !== pv) { seq = buildSequence(); seqFor = pv; }
    const tris = seq.finalTris;
    const seen = new Set(), edges = [];
    for (const t of tris) {
      for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
        const k = ekey(a.id, b.id);
        if (!seen.has(k)) { seen.add(k); edges.push([a, b]); }
      }
    }
    if (!tris.length && pts.length >= 2) {
      // fully collinear set: fall back to a chain along the line
      const sorted = pts.slice().sort((p, q) => p.x - q.x || p.y - q.y);
      for (let i = 0; i + 1 < sorted.length; i++) {
        const k = ekey(sorted[i].id, sorted[i + 1].id);
        if (!seen.has(k)) { seen.add(k); edges.push([sorted[i], sorted[i + 1]]); }
      }
    }
    const adj = new Map(pts.map((p) => [p.id, new Set()]));
    for (const [a, b] of edges) { adj.get(a.id).add(b.id); adj.get(b.id).add(a.id); }
    const circles = [];
    for (const t of tris) {
      const cc = circumcircle(t[0], t[1], t[2]);
      if (cc) circles.push({ tri: t, cc });
    }
    return { edges, adj, circles, tris };
  }

  /** Degeneracy (smallest-last) order, ties by smallest id. */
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

  /** Proper GRAPH coloring: smallest color unused by already-colored neighbors. */
  function greedyGraphColor(adj, order) {
    const col = new Map();
    for (let k = order.length - 1; k >= 0; k--) {
      const v = order[k];
      const used = new Set();
      for (const u of adj.get(v)) if (col.has(u)) used.add(col.get(u));
      let c = 0;
      while (used.has(c)) c++;
      col.set(v, c);
    }
    return col;
  }

  /** Smallest disc containing the pair u, v and some third point. */
  function witnessDisc(u, v) {
    const m = { x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 };
    const r = Math.hypot(u.x - v.x, u.y - v.y) / 2;
    for (const p of pts) {
      if (p.id !== u.id && p.id !== v.id && Math.hypot(p.x - m.x, p.y - m.y) <= r + 1e-7)
        return { x: m.x, y: m.y, r, third: p, kind: "diameter disc" };
    }
    let best = null;
    for (const w of pts) {
      if (w.id === u.id || w.id === v.id) continue;
      const cc = circumcircle(u, v, w);
      if (cc && (!best || cc.r < best.r)) best = { x: cc.x, y: cc.y, r: cc.r, third: w, kind: "circumcircle" };
    }
    return best;
  }

  /* ---------- stage texts ---------- */

  const STAGES = [
    {
      title: "Stage 0 · H = H_D(P)",
      text: `<b>The hypergraph.</b> The vertices are your points; the hyperedges are the sets
      <span class="math">P ∩ d</span> for <em>every</em> disc <span class="math">d</span>
      (survey Def 1.2). There are infinitely many discs, so H is never drawn explicitly: only
      the points are. This is the range space of the wireless model (§1.2.1). Add or drag
      points, then press ▶ Step.`,
    },
    {
      title: "Stage 1 · the Delaunay graph, point by point",
      text: `<b>Bowyer–Watson (Def 1.3).</b> Start from a <em>super-triangle</em> enclosing
      all points (dashed). Then, for each point: keep the triangles whose <b>empty
      circumcircle</b> contains it (shaded, with their circles drawn), remove them (the
      <em>cavity</em>), and connect the point to the cavity boundary. Repeat for every point.
      At the end, the triangles still touching a super-vertex are discarded: what remains is
      the Delaunay triangulation, and its edges are exactly the 2-element hyperedges of H.
      The graph is <b>planar</b>, built in O(n log n). Algorithm 1 recomputes it on the
      surviving points at every round.`,
    },
    {
      title: "Stage 2 · coloring G(H): the black box",
      text: `<b>Line 4 of Algorithm 1.</b> A planar graph always has a vertex of degree ≤ 5:
      peel such vertices repeatedly (degeneracy order), then color them in reverse order,
      each with the smallest color unused by its already-colored neighbors. Result: a proper
      coloring of G(H) with at most <b>6 colors, always</b>. The Four Color Theorem promises
      4 (algorithmic, heavier to run). This graph coloring plays the role of the auxiliary
      <span class="math">χ</span>: adjacent vertices differ, so in particular every Delaunay
      triangle shows three different colors.`,
    },
    {
      title: "Stage 3 · the leap: shrinkability",
      text: `<b>Why χ colors every disc.</b> Suppose a disc
      <span class="math">d</span> contains ≥ 2 points, all of one color. <em>Shrinkability</em>
      (survey §1.3): <span class="math">d</span> can be shrunk to a disc
      <span class="math">d′</span> with
      <span class="math">d′ ∩ P ⊆ d ∩ P</span> and exactly 2 points
      <span class="math">{u, v}</span>. That pair is a 2-element hyperedge, hence a Delaunay
      edge, hence its endpoints have different colors: contradiction. So every disc with
      ≥ 2 points is non-monochromatic, and Algorithm 1 may use χ (rounds ≤ log₄⁄₃ n,
      Theorem 2.2). <b>Click a vertex</b>: its same-colored partners are never Delaunay
      edges, and the smallest disc containing such a pair (drawn) always catches a third
      point.`,
    },
  ];

  /* ---------- rendering ---------- */

  function colTrans(hex, alpha) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }

  function triEdges(tris) {
    const seen = new Set(), out = [];
    for (const t of tris) {
      for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
        const k = ekey(a.id, b.id);
        if (!seen.has(k)) { seen.add(k); out.push([a, b]); }
      }
    }
    return out;
  }

  function strokeEdges(edges, style, width) {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    for (const [a, b] of edges) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  function render() {
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    ensureSequence();
    const D = computeDelaunay();
    coloring = stage >= 2 && pts.length
      ? greedyGraphColor(D.adj, degeneracyOrder(D.adj)) : null;

    if (stage === 1) renderBW();
    if (stage === 1 || stage === 3) renderCircles(D);
    if (stage >= 2) strokeEdges(D.edges, "rgba(26,26,26,.5)", 1.2);

    // stage 3: selected vertex, its color class, witness disc
    if (stage === 3 && selId !== null && coloring) renderSelection();

    // vertices
    for (const p of pts) {
      const c = coloring ? coloring.get(p.id) : null;
      const active = stage === 1 && seq.frames[frame] && seq.frames[frame].kind !== "final"
        && seq.frames[frame].st && seq.frames[frame].st.p.id === p.id;
      ctx.beginPath();
      ctx.arc(p.x, p.y, active ? VR + 1 : VR, 0, Math.PI * 2);
      ctx.fillStyle = c === null || c === undefined ? "#1a1a1a" : LEVEL[c % LEVEL.length];
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "rgba(107,107,102,.95)";
      ctx.font = "9px Georgia, serif";
      ctx.fillText(p.id, p.x + 6, p.y - 6);
    }

    updatePanel(D);
  }

  /** Stage 1: the Bowyer–Watson animation, frame by frame. */
  function renderBW() {
    const fr = seq.frames[Math.min(frame, seq.frames.length - 1)];
    // the super-triangle (dashed) stays visible during construction
    if (fr.kind !== "final" && seq.superTri) {
      ctx.setLineDash([6, 5]);
      strokeEdges([[seq.superTri[0], seq.superTri[1]],
                   [seq.superTri[1], seq.superTri[2]],
                   [seq.superTri[2], seq.superTri[0]]], "rgba(107,107,102,.5)", 1);
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(107,107,102,.9)";
      ctx.font = "italic 11px Georgia, serif";
      ctx.fillText("super-triangle", seq.superTri[0].x + 8, seq.superTri[0].y + 16);
    }
    const isSup = (e) => e[0].sup || e[1].sup;
    const drawTri = (tris) => {
      // real edges solid; provisional edges (to a super-vertex) light and dashed
      const real = [], prov = [];
      for (const [a, b] of triEdges(tris)) (a.sup || b.sup ? prov : real).push([a, b]);
      ctx.setLineDash([3, 4]);
      strokeEdges(prov, "rgba(107,107,102,.35)", 1);
      ctx.setLineDash([]);
      strokeEdges(real, "rgba(26,26,26,.55)", 1.2);
    };
    if (fr.kind === "cavity") {
      // triangulation before removal, light
      drawTri(fr.st.trisBefore);
      // cavity: bad triangles shaded + their circumcircles
      for (const t of fr.st.bad) {
        const cc = circumcircle(t[0], t[1], t[2]);
        if (!cc) continue;
        ctx.beginPath();
        ctx.arc(cc.x, cc.y, cc.r, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(192,57,43,.35)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(192,57,43,.07)";
        ctx.fill();
      }
      strokeEdges(triEdges(fr.st.bad), "rgba(192,57,43,.55)", 1.2);
      // the incoming point, ringed
      const p = fr.st.p;
      ctx.beginPath();
      ctx.arc(p.x, p.y, VR + 3.5, 0, Math.PI * 2);
      ctx.strokeStyle = "#1a1a1a";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (fr.kind === "after") {
      // triangulation after re-triangulation; the new edges emphasized
      drawTri(fr.st.trisAfter);
      strokeEdges(fr.st.boundary.filter((e) => !isSup(e)), "rgba(26,26,26,.85)", 1.6);
    } else if (fr.kind === "final") {
      strokeEdges(triEdges(seq.finalTris), "rgba(26,26,26,.5)", 1.2);
    }
  }

  function renderCircles(D) {
    // during the animation the final circles would spoil the story:
    // show them only on the final frame (stage 3 shows them throughout)
    if (pts.length < 3) return;
    if (stage === 1 && seq.frames[Math.min(frame, seq.frames.length - 1)].kind !== "final") return;
    const alpha = stage === 3 ? .3 : .22;
    ctx.setLineDash([4, 4]);
    for (const { cc } of D.circles) {
      ctx.beginPath();
      ctx.arc(cc.x, cc.y, cc.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(107,107,102,${alpha})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function renderSelection() {
    const u = pts.find((p) => p.id === selId);
    if (!u) return;
    const cu = coloring.get(u.id);
    const partners = pts.filter((p) => p.id !== u.id && coloring.get(p.id) === cu);
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = colTrans(LEVEL[cu % LEVEL.length], .5);
    ctx.lineWidth = 1;
    for (const v of partners) {
      ctx.beginPath();
      ctx.moveTo(u.x, u.y);
      ctx.lineTo(v.x, v.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    let bestV = null, bestD = Infinity;
    for (const v of partners) {
      const dd = Math.hypot(u.x - v.x, u.y - v.y);
      if (dd < bestD) { bestD = dd; bestV = v; }
    }
    if (bestV) {
      const w = witnessDisc(u, bestV);
      if (w) {
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(107,107,102,.06)";
        ctx.fill();
        ctx.strokeStyle = "rgba(107,107,102,.65)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w.third.x, w.third.y, VR + 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = "#1a1a1a";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(u.x, u.y, VR + 3.5, 0, Math.PI * 2);
      ctx.strokeStyle = LEVEL[cu % LEVEL.length];
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function updatePanel(D) {
    titleEl.textContent = STAGES[stage].title;
    textEl.innerHTML = STAGES[stage].text;
    const parts = [`${pts.length} point${pts.length > 1 ? "s" : ""}`];
    if (stage === 1) {
      const total = seq.frames.length;
      const fr = seq.frames[Math.min(frame, total - 1)];
      if (fr.kind === "super") parts.push("super-triangle drawn", `0/${pts.length} inserted`);
      else if (fr.kind === "cavity") parts.push(`inserting v${fr.st.p.id} (${fr.idx}/${pts.length})`,
        `cavity: ${fr.st.bad.length} triangle${fr.st.bad.length > 1 ? "s" : ""} removed`);
      else if (fr.kind === "after") parts.push(`inserting v${fr.st.p.id} (${fr.idx}/${pts.length})`,
        `${fr.st.newTris.length} new triangle${fr.st.newTris.length > 1 ? "s" : ""}`);
      else parts.push(`done · ${pts.length}/${pts.length} inserted`, `${D.edges.length} Delaunay edge${D.edges.length > 1 ? "s" : ""}`);
    }
    if (stage >= 2) {
      parts.push(`${D.edges.length} Delaunay edge${D.edges.length > 1 ? "s" : ""}`);
      parts.push(`${D.circles.length} triangle${D.circles.length > 1 ? "s" : ""}`);
    }
    if (stage >= 2 && coloring) {
      const used = new Set(coloring.values()).size;
      parts.push(`${used} color${used > 1 ? "s" : ""} used (≤ 6)`);
    }
    statsEl.textContent = parts.join(" · ");
    btnStep.disabled = stage >= 3 || pts.length < 2;
    btnReset.disabled = stage === 0;
  }

  /* ---------- interactions ---------- */

  function pos(evt) {
    const r = canvas.getBoundingClientRect();
    return { x: evt.clientX - r.left, y: evt.clientY - r.top };
  }
  const rect = () => canvas.getBoundingClientRect();
  const vertexAt = (p) => pts.find((v) => Math.hypot(v.x - p.x, v.y - p.y) <= VR + 4) || null;

  canvas.addEventListener("pointerdown", (evt) => {
    canvas.setPointerCapture(evt.pointerId);
    const p = pos(evt);
    const v = vertexAt(p);
    if (v) { dragId = v.id; dragMoved = false; }
    else { addPointAt(p.x, p.y); render(); }   // edit restarts the animation
  });

  canvas.addEventListener("pointermove", (evt) => {
    if (dragId === null) return;
    const p = pos(evt);
    const v = pts.find((q) => q.id === dragId);
    if (!v) return;
    if (Math.hypot(p.x - v.x, p.y - v.y) > 0.5) dragMoved = true;
    v.x = Math.max(2, Math.min(rect().width - 2, p.x));
    v.y = Math.max(2, Math.min(rect().height - 2, p.y));
    pv++;                          // geometry changed: construction restarts
    frame = 0;
    render();
  });

  canvas.addEventListener("pointerup", () => {
    if (dragId !== null && !dragMoved && stage === 3) {
      selId = selId === dragId ? null : dragId;  // click: select / deselect
    }
    dragId = null;
    render();
  });

  /* ---------- actions ---------- */

  /** One canonical placement path (clicks AND the test API): bumps the
      point-set version so the Bowyer–Watson sequence is rebuilt. */
  function addPointAt(x, y) {
    pts.push({ id: nextId++, x, y });
    pv++; frame = 0;      // geometry changed: construction restarts
    return nextId - 1;
  }

  function step() {
    if (stage === 0) { stage = 1; frame = 0; }
    else if (stage === 1) {
      if (frame < seq.frames.length - 1) frame++;
      else stage = 2;
    }
    else if (stage === 2) stage = 3;
    render();
  }
  function reset() { stage = 0; frame = 0; selId = null; render(); }
  function demo() {
    const r = canvas.getBoundingClientRect();
    // the SAME 7-point layout as the workshop's "Demo instance" button,
    // so the disc case can be compared with the abstract runner on the
    // very same instance
    const cx = r.width / 2, cy = r.height / 2;
    const base = [
      [cx - 180, cy - 90], [cx - 60, cy - 120], [cx + 40, cy - 60],
      [cx + 170, cy - 100], [cx - 120, cy + 60], [cx + 20, cy + 110],
      [cx + 150, cy + 70],
    ];
    pts = base.map(([x, y], k) => ({ id: k, x, y }));
    nextId = base.length;            // restart numbering at v0 on each demo
    pv++; stage = 0; frame = 0; selId = null;
    render();
  }
  function clear() { pts = []; nextId = 0; pv++; stage = 0; frame = 0; selId = null; render(); }

  btnStep.addEventListener("click", step);
  btnReset.addEventListener("click", reset);
  document.getElementById("btnDiscDemo").addEventListener("click", demo);
  document.getElementById("btnDiscClear").addEventListener("click", clear);

  const resize = () => {
    const dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  };
  window.addEventListener("resize", resize);

  /* ---------- boot + test API ---------- */
  resize();

  window.discSim = {
    addPoint(x, y) {
      // ignore near-duplicates (no two vertices at the same spot)
      const near = pts.find((p) => Math.hypot(p.x - x, p.y - y) < 2);
      if (near) return near.id;
      const id = addPointAt(x, y);
      render();
      return id;
    },
    step, reset, demo, clear,
    getStage: () => stage,
    getFrame: () => frame,
    getPoints: () => pts,
    getColoring: () => coloring,
    getSequence: () => seq,
    computeDelaunay,
    greedyGraphColor, degeneracyOrder, circumcircle, witnessDisc, triangulate: bwRecord,
  };
})();
