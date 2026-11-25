/* ============================================================
   discsim.js — disc-case simulator: from H to χ(H) (survey §2.1.1)

   Stages (▶ Step walks through them):
   0 · H = H_D(P): the points only; hyperedges are P ∩ d for every
       disc d (infinitely many, never drawn explicitly).
   1 · The Delaunay graph G(H), built step by step WITHOUT a
       super-triangle: start from a fan over the convex hull, flip
       illegal edges until every circumcircle is empty (Lawson),
       then insert each interior point through its cavity.
   2 · A proper coloring of G(H) with ≤ 6 colors (degeneracy peel +
       greedy; the Four Color Theorem promises 4). This graph
       coloring plays the role of the auxiliary χ of line 4.
   3 · The leap: shrinkability transfers χ to every disc. A
       monochromatic disc would shrink to a 2-point disc, i.e. a
       Delaunay edge whose endpoints share a color: impossible.
       Clicking a vertex shows its color class and a witness disc
       for its closest same-colored partner: the smallest disc
       containing that pair always catches a third point.

   Why no super-triangle: any triangle close enough to be visible on
   the board lets its corners be reached by the (possibly huge)
   Delaunay circles of clustered points; those corners then steal
   edges and the super-free part is left with holes. Bootstrapping
   on the hull itself is the construction that is correct at board
   scale.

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
  let frame = 0;     // construction frame index (stage 1)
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

  /* ---------- Delaunay: hull fan + Lawson flips + BW insertions ---------- */

  function edgeMapOf(tris) {
    const m = new Map();
    for (const t of tris) {
      for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
        const k = ekey(a.id, b.id);
        if (!m.has(k)) m.set(k, { a, b, tris: [] });
        m.get(k).tris.push(t);
      }
    }
    return m;
  }

  /** First non-Delaunay interior edge: the opposite point d sits strictly
      inside the circumcircle of (a, b, c). */
  function findIllegalEdge(tris) {
    const m = edgeMapOf(tris);
    for (const { a, b, tris: tt } of m.values()) {
      if (tt.length !== 2) continue;
      const c = tt[0].find((v) => v !== a && v !== b);
      const d = tt[1].find((v) => v !== a && v !== b);
      const cc = circumcircle(a, b, c);
      if (!cc) continue;
      if (Math.hypot(d.x - cc.x, d.y - cc.y) < cc.r - 1e-7)
        return { a, b, c, d };
    }
    return null;
  }

  /** One recorded construction for the current point set:
      hull fan -> flips (to Delaunay of the hull) -> cavity insertions. */
  function buildSequence() {
    if (pts.length < 3)
      return { frames: [{ kind: "final" }], flips: [], steps: [], finalTris: [] };
    const H = hullPoints(pts);
    let tris = [];
    for (let i = 1; i + 1 < H.length; i++) tris.push([H[0], H[i], H[i + 1]]);

    // Lawson flips: restore the empty-circle condition on the hull mesh
    const flips = [];
    let guard = 0;
    for (;;) {
      const ill = findIllegalEdge(tris);
      if (!ill) break;
      const { a, b, c, d } = ill;
      // remove exactly the two triangles sharing (a, b), add the flipped pair
      const trisBefore = tris.map((t) => t.slice());
      tris = tris.filter((t) => {
        const ids = [t[0].id, t[1].id, t[2].id];
        const has = (v) => ids.includes(v.id);
        return !((has(a) && has(b)) && (has(c) || has(d)));
      });
      tris.push([a, c, d], [c, b, d]);
      flips.push({ a, b, c, d, newEdge: [c, d], trisBefore, trisAfter: tris.map((t) => t.slice()) });
      if (++guard > 5000) break;   // numerical safety cap
    }

    // insert the interior points one by one (cavity rule)
    const hullSet = new Set(H.map((p) => p.id));
    const steps = [];
    for (const p of pts) {
      if (hullSet.has(p.id)) continue;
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

    const frames = [{ kind: "hull" }];
    flips.forEach((f, k) => {
      frames.push({ kind: "flipTest", f, idx: k + 1 });   // the failing test, shown
      frames.push({ kind: "flip", f, idx: k + 1 });       // the flip applied
    });
    steps.forEach((st, k) => {
      frames.push({ kind: "cavity", st, idx: k + 1 });
      frames.push({ kind: "after", st, idx: k + 1 });
    });
    frames.push({ kind: "final" });
    return { flips, steps, finalTris: tris.map((t) => t.slice()), frames };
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
      text: `The vertices are your points; the hyperedges are the sets <span class="math">P ∩ d</span> for <em>every</em> disc <span class="math">d</span>. Add or drag points, then press ▶ Step.`,
    },
    {
      title: "Stage 1 · the Delaunay graph",
      text: `A fan over the hull, the illegal edges flipped, the interior points inserted through their cavities. The edges of the result are exactly the 2-element hyperedges.`,
    },
    {
      title: "Stage 2 · the proper coloring",
      text: `The black box: a proper coloring of that planar graph (the degeneracy peel, then the greedy pass: at most 6 colors). Shrinkability then transfers it to every disc: any disc with two same-colored points would shrink to a 2-point disc, i.e. a Delaunay edge: impossible. Click a vertex for its witness; press elsewhere and drag to test a client's zone.`,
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
    if (stage >= 2) strokeEdges(D.edges, "rgba(26,26,26,.5)", 1.2);

    // stage 3: selected vertex, its color class, witness disc (the zone
    // lives in a DOM overlay: the canvas never redraws for it)
    if (stage === 2 && selId !== null && coloring) renderSelection();

    // vertices
    for (const p of pts) {
      const c = coloring ? coloring.get(p.id) : null;
      const fr = stage === 1 ? seq.frames[Math.min(frame, seq.frames.length - 1)] : null;
      const active = fr && ((fr.kind === "cavity" || fr.kind === "after") && fr.st.p.id === p.id);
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

  /** Stage 1: the construction animation, frame by frame. */
  function renderBW() {
    const fr = seq.frames[Math.min(frame, seq.frames.length - 1)];
    if (fr.kind === "hull") {
      // the fan over the convex hull
      const H = hullPoints(pts);
      const fanTris = [];
      for (let i = 1; i + 1 < H.length; i++) fanTris.push([H[0], H[i], H[i + 1]]);
      strokeEdges(triEdges(fanTris), "rgba(26,26,26,.55)", 1.2);
    } else if (fr.kind === "flipTest") {
      // the empty-circle test, shown: the circle through (a, b, c) catches d
      strokeEdges(triEdges(fr.f.trisBefore), "rgba(26,26,26,.3)", 1);
      const cc = circumcircle(fr.f.a, fr.f.b, fr.f.c);
      if (cc) {
        ctx.beginPath();
        ctx.arc(cc.x, cc.y, cc.r, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(192,57,43,.45)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(192,57,43,.05)";
        ctx.fill();
      }
      // the edge under test, and the point caught inside the circle
      strokeEdges([[fr.f.a, fr.f.b]], "rgba(192,57,43,.85)", 1.6);
      ctx.beginPath();
      ctx.arc(fr.f.d.x, fr.f.d.y, VR + 3, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(192,57,43,.15)";
      ctx.fill();
      ctx.strokeStyle = "rgba(192,57,43,.9)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (fr.kind === "flip") {
      strokeEdges(triEdges(fr.f.trisAfter), "rgba(26,26,26,.5)", 1.2);
      // the freshly flipped diagonal, emphasized
      ctx.strokeStyle = "rgba(26,26,26,.85)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fr.f.newEdge[0].x, fr.f.newEdge[0].y);
      ctx.lineTo(fr.f.newEdge[1].x, fr.f.newEdge[1].y);
      ctx.stroke();
    } else if (fr.kind === "cavity") {
      strokeEdges(triEdges(fr.st.trisBefore), "rgba(26,26,26,.3)", 1);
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
      const p = fr.st.p;
      ctx.beginPath();
      ctx.arc(p.x, p.y, VR + 3.5, 0, Math.PI * 2);
      ctx.strokeStyle = "#1a1a1a";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (fr.kind === "after") {
      strokeEdges(triEdges(fr.st.trisAfter), "rgba(26,26,26,.5)", 1.2);
      strokeEdges(fr.st.boundary, "rgba(26,26,26,.85)", 1.6);
    } else if (fr.kind === "final") {
      strokeEdges(triEdges(seq.finalTris), "rgba(26,26,26,.5)", 1.2);
    }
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
    // the frequencies' box: each point with its color (stage 2 and on)
    const grid = document.getElementById("discVertexGrid");
    if (grid) {
      grid.innerHTML = "";
      for (const p of pts) {
        const cell = document.createElement("span");
        cell.className = "vertex-cell";
        const dot = document.createElement("span");
        dot.className = "vertex-dot";
        const lvl = stage >= 2 && coloring ? coloring.get(p.id) : null;
        dot.style.background = (lvl !== null && lvl !== undefined) ? LEVEL[lvl % LEVEL.length] : "#1a1a1a";
        const lab = document.createElement("span");
        lab.textContent = stage >= 2 && coloring ? `v${p.id} (f${lvl + 1})` : `v${p.id}`;
        cell.append(dot, lab);
        grid.appendChild(cell);
      }
    }
    const parts = [`${pts.length} point${pts.length > 1 ? "s" : ""}`];
    if (stage === 1) {
      const total = seq.frames.length;
      const fr = seq.frames[Math.min(frame, total - 1)];
      if (fr.kind === "hull") parts.push(`hull fan: ${hullPoints(pts).length - 2} triangles`);
      else if (fr.kind === "flipTest") parts.push(`flip ${fr.idx}/${seq.flips.length} · empty-circle test shown`);
      else if (fr.kind === "flip") parts.push(`flip ${fr.idx}/${seq.flips.length} · applied`);
      else if (fr.kind === "cavity") parts.push(`inserting v${fr.st.p.id} (interior ${fr.idx}/${seq.steps.length})`,
        `cavity: ${fr.st.bad.length} triangle${fr.st.bad.length > 1 ? "s" : ""} removed`);
      else if (fr.kind === "after") parts.push(`inserting v${fr.st.p.id} (interior ${fr.idx}/${seq.steps.length})`,
        `${fr.st.newTris.length} new triangle${fr.st.newTris.length > 1 ? "s" : ""}`);
      else parts.push(`done · ${D.edges.length} Delaunay edge${D.edges.length > 1 ? "s" : ""} · ${D.circles.length} triangle${D.circles.length > 1 ? "s" : ""}`);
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
    btnStep.disabled = stage >= 2 || pts.length < 2;
    btnReset.disabled = stage === 0;
    canvas.style.cursor = stage === 0 ? "crosshair" : (stage === 2 ? "pointer" : "default");
  }

  /* ---------- interactions ---------- */

  function pos(evt) {
    const r = canvas.getBoundingClientRect();
    return { x: evt.clientX - r.left, y: evt.clientY - r.top };
  }
  const rect = () => canvas.getBoundingClientRect();
  const vertexAt = (p) => pts.find((v) => Math.hypot(v.x - p.x, v.y - p.y) <= VR + 4) || null;

  /* ---------- stage 3: the client-zone demo ---------- */
  // A click on empty space drops a CLIENT there: its reception zone is a
  // disc around it, and it grows. The first antenna the zone meets sings
  // some frequency; the zone keeps growing and stops at the NEXT antenna,
  // which (by the CF guarantee on 2-point discs) always sings a DIFFERENT
  // frequency. The zone is drawn as a CSS-animated overlay: the canvas
  // itself never redraws during the animation, so nothing can blink.
  // Clicking the same spot again dismisses it; clicking elsewhere grows a
  // new zone in one gesture; a vertex click keeps the witness behavior.
  let zone = null;   // { x, y, r, a1, a2, done, el }

  function zoneLayer() {
    let layer = canvas.parentElement.querySelector(":scope > .zone-layer");
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "zone-layer";
      canvas.parentElement.appendChild(layer);
    }
    return layer;
  }

  function clearZone() {
    if (zone && zone.el && zone.el.remove) zone.el.remove();
    zone = null;
  }

  function startZone(x, y) {
    clearZone();                       // never two zones at once
    if (pts.length < 2) return;
    const sorted = pts.slice().sort((a, b) =>
      Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    const [a1, a2] = sorted;
    const rMax = Math.hypot(a2.x - x, a2.y - y);
    if (!(rMax > 0)) return;

    const layer = zoneLayer();
    const el = document.createElement("div");
    el.className = "zone-box";
    const f1 = coloring.get(a1.id) + 1, f2 = coloring.get(a2.id) + 1;
    const T = Math.max(rMax / 140, 0.35);   // the same speed as before, in seconds

    // the growing disc
    const circle = document.createElement("div");
    circle.className = "zone-circle";
    circle.style.left = x + "px";
    circle.style.top = y + "px";
    circle.style.width = circle.style.height = (2 * rMax) + "px";
    circle.style.transition = `transform ${T}s linear`;
    el.appendChild(circle);

    // the frequency marks: each fades in exactly when the disc reaches it
    [[a1, f1, Math.max((Math.hypot(a1.x - x, a1.y - y) / rMax) * T, 0.01)],
     [a2, f2, T]].forEach(([a, f, delay]) => {
      const mark = document.createElement("div");
      mark.className = "zone-mark";
      mark.style.left = a.x + "px";
      mark.style.top = a.y + "px";
      mark.style.transition = `opacity .2s ease ${delay}s`;
      const lab = document.createElement("span");
      lab.textContent = `f${f}`;
      mark.appendChild(lab);
      el.appendChild(mark);
    });

    // the caption: the two steps of the story
    const cap = document.createElement("div");
    cap.className = "zone-caption";
    cap.textContent = `a client's zone grows from your click: the first antenna met sings f${f1}`;
    el.appendChild(cap);
    circle.addEventListener("transitionend", () => {
      cap.textContent = `your zone: the second antenna met sings f${f2}, different from the first (f${f1})`;
    });

    layer.appendChild(el);
    zone = { x, y, r: rMax, a1, a2, done: true, el };
    // arm the animation on the next frame (a fresh style pass)
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => {
        circle.style.transform = "translate(-50%, -50%) scale(1)";
        for (const m of el.querySelectorAll(".zone-mark")) m.style.opacity = 1;
      });
    }
  }

  canvas.addEventListener("pointerdown", (evt) => {
    const p = pos(evt);
    if (stage === 0) {
      // points can only be placed/moved at stage 0 (H)
      canvas.setPointerCapture(evt.pointerId);
      const v = vertexAt(p);
      if (v) { dragId = v.id; dragMoved = false; }
      else { addPointAt(p.x, p.y); render(); }
    } else if (stage === 2) {
      // stage 3: a vertex click inspects it (witness); an empty click
      // runs the client-zone demo: a disc grows from the click, marks
      // the first frequency it meets, and stops at the next different
      // one. Clicking the same spot again dismisses the zone; clicking
      // elsewhere replaces it in one gesture (no blank frame between).
      const v = vertexAt(p);
      if (v) {
        clearZone();
        selId = (selId !== v.id) ? v.id : null;
        render();
      } else if (zone && Math.hypot(zone.x - p.x, zone.y - p.y) < 12) {
        clearZone();
        render();
      } else {
        selId = null;              // an empty click: a fresh client, the witness goes
        startZone(p.x, p.y);
        render();
      }
    }
    // stages 1-2: the construction is read-only
  });

  canvas.addEventListener("pointermove", (evt) => {
    if (stage !== 0 || dragId === null) return;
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
    dragId = null;
  });

  /* ---------- actions ---------- */

  /** One canonical placement path (clicks AND the test API): bumps the
      point-set version so the construction sequence is rebuilt. */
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
        clearZone();
    render();
  }
  function reset() { stage = 0; frame = 0; selId = null; clearZone(); render(); }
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
    pv++; stage = 0; frame = 0; selId = null; clearZone();
    render();
  }
  function clear() { pts = []; nextId = 0; pv++; stage = 0; frame = 0; selId = null; clearZone(); render(); }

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
    startZone, clearZone,
    getZone: () => zone,
    getStage: () => stage,
    getSelection: () => selId,
    getFrame: () => frame,
    getPoints: () => pts,
    getColoring: () => coloring,
    getSequence: () => seq,
    computeDelaunay,
    hullPoints,
    greedyGraphColor, degeneracyOrder, circumcircle, witnessDisc,
  };
})();
