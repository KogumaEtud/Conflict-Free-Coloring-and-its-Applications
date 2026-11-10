/* ============================================================
   editor.js — interactive hypergraph editor (Phase 1 deliverable).

   What the player can do:
   - point tool : click empty space to add a vertex, drag to move it
   - loop tool  : draw a free-hand loop around vertices -> hyperedge
   - erase tool : click a region to delete the hyperedge, or a vertex
                  to delete it (its hyperedges shrink accordingly)

   Design note (matches Definition 1.1): a hyperedge stores only the
   SET of vertices it covers. The drawing is derived from that set
   (light fill of the convex hull interior), so moving a vertex keeps
   every region it belongs to consistent. This vertex-set form is
   exactly the input Algorithm 1 will consume in Phase 2.
   ============================================================ */
"use strict";

(() => {
  const canvas = document.getElementById("board");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const hg = new Hypergraph();
  window.hg = hg;                       // shared with the Algorithm-1 runner
  hg.onStructureChange = () => { if (window.runner) window.runner.invalidate(); };
  const VR = 4.5;          // vertex radius
  const HIT = 4;           // hit tolerance for the erase tool
  const SING = VR + 3.5;   // singleton circle radius (degenerate hull)
  // restrained, muted figure palette (textbook-like)
  const MUTED = ["#3b6ea5", "#a54a4a", "#4a7a54", "#7761a3", "#a5783b", "#4a8a8a"];
  const palette = (i) => MUTED[i % MUTED.length];

  let tool = "point";
  let drag = null;         // {vid} while moving a vertex
  let lasso = null;        // [{x,y}, ...] while drawing a loop

  /* ---------- coordinate helpers (DPR-safe) ---------- */
  function pos(evt) {
    const r = canvas.getBoundingClientRect();
    return { x: evt.clientX - r.left, y: evt.clientY - r.top };
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }
  window.addEventListener("resize", resize);

  /* ---------- hit testing ---------- */
  function vertexAt(p, slack = 4) {
    for (const v of hg.vertices.values()) {
      if (Math.hypot(v.x - p.x, v.y - p.y) <= VR + slack) return v;
    }
    return null;
  }

  function distToSegment(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }

  /** Smallest hyperedge whose hull contains p (null if none). */
  function edgeAt(p) {
    let best = null, bestArea = Infinity;
    for (const e of hg.edges.values()) {
      const vs = hg.edgeVerts(e);
      if (!vs.length) continue;
      const hull = convexHull(vs);
      let inside = false, dEdge = Infinity;
      if (hull.length === 1) {
        dEdge = Math.hypot(hull[0].x - p.x, hull[0].y - p.y);
        inside = dEdge <= SING;
      } else {
        inside = pointInPolygon(p.x, p.y, hull);
        for (let i = 0; i < hull.length; i++) {
          dEdge = Math.min(dEdge, distToSegment(p, hull[i], hull[(i + 1) % hull.length]));
        }
      }
      if (inside || dEdge <= HIT) {
        const area = Math.abs(hull.reduce((s, q, i, h) => {
          const q2 = h[(i + 1) % h.length];
          return s + q.x * q2.y - q2.x * q.y;
        }, 0) / 2);
        if (area < bestArea) { best = e; bestArea = area; }
      }
    }
    return best;
  }

  /* ---------- tools ---------- */
  function setTool(name) {
    tool = name;
    lasso = null;
    document.querySelectorAll(".tool-btn[data-tool]").forEach((b) =>
      b.classList.toggle("active", b.dataset.tool === name));
    canvas.style.cursor = name === "erase" ? "pointer" : "crosshair";
  }

  canvas.addEventListener("pointerdown", (evt) => {
    const p = pos(evt);
    canvas.setPointerCapture(evt.pointerId);
    if (tool === "point") {
      const v = vertexAt(p);
      if (v) drag = { vid: v.id };
      else { const nv = hg.addVertex(p.x, p.y); drag = { vid: nv.id }; }
      render();
    } else if (tool === "loop") {
      lasso = [p];
      render();
    } else if (tool === "erase") {
      const e = edgeAt(p);
      if (e) { hg.deleteEdge(e.id); }
      else {
        const v = vertexAt(p);
        if (v) hg.deleteVertex(v.id);
      }
      render();
    }
  });

  canvas.addEventListener("pointermove", (evt) => {
    const p = pos(evt);
    if (drag) { window.tip.hide(); hg.moveVertex(drag.vid, p.x, p.y); render(); }
    else if (lasso) {
      window.tip.hide();
      const last = lasso[lasso.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) > 4) { lasso.push(p); render(); }
    } else {
      // hover: name colored vertices
      const v = vertexAt(p);
      const lvl = (v && window.runnerApi) ? window.runnerApi.colorOf(v.id) : null;
      if (lvl) window.tip.show(`v${v.id} · color ${lvl}`, evt.clientX, evt.clientY);
      else window.tip.hide();
    }
  });
  canvas.addEventListener("pointerleave", () => window.tip.hide());

  canvas.addEventListener("pointerup", (evt) => {
    const p = pos(evt);
    if (drag) { drag = null; render(); return; }
    if (lasso) {
      lasso.push(lasso[0]); // close the loop
      const enclosed = [...hg.vertices.values()].filter((v) => pointInPolygon(v.x, v.y, lasso));
      if (enclosed.length) hg.addEdge(enclosed.map((v) => v.id));
      lasso = null;
      render();
    }
  });

  window.addEventListener("keydown", (evt) => {
    if (evt.key === "Escape") { lasso = null; render(); }
    if (evt.key === "1") setTool("point");
    if (evt.key === "2") setTool("loop");
    if (evt.key === "3") setTool("erase");
  });

  /* ---------- side panel ---------- */
  function refreshPanel() {
    // vertices with their current final color (runner API; null = not yet colored)
    const api = window.runnerApi;
    const grid = document.getElementById("vertexGrid");
    grid.innerHTML = "";
    if (!hg.vertices.size) {
      grid.innerHTML = '<span class="edge-empty">No vertex yet.</span>';
    } else {
      const ids = [...hg.vertices.keys()].sort((a, b) => a - b);
      for (const id of ids) {
        const cell = document.createElement("span");
        cell.className = "vertex-cell";
        const dot = document.createElement("span");
        dot.className = "vertex-dot";
        const lvl = api ? api.colorOf(id) : null;
        dot.style.background = lvl ? api.levelColor(lvl) : "#1a1a1a";
        if (lvl) dot.dataset.tip = `v${id} · color ${lvl}`;
        const lab = document.createElement("span");
        lab.textContent = `v${id}`;
        cell.append(dot, lab);
        grid.appendChild(cell);
      }
    }

    document.getElementById("edgeCount").textContent = hg.edges.size ? `(${hg.edges.size})` : "";

    const list = document.getElementById("edgeList");
    list.innerHTML = "";
    if (!hg.edges.size) {
      list.innerHTML = '<div class="edge-empty">No hyperedge yet — use the loop tool.</div>';
    } else {
      for (const e of hg.edges.values()) {
        const row = document.createElement("div");
        row.className = "edge-item";
        const sw = document.createElement("span");
        sw.className = "swatch";
        sw.style.background = palette(e.id);
        const name = document.createElement("span");
        name.textContent = `e${e.id}`;
        const members = document.createElement("span");
        members.className = "members";
        members.textContent = `{v${e.verts.join(", v")}}`;
        const badge = document.createElement("span");
        badge.className = "size-badge";
        badge.textContent = `|e| = ${e.verts.length}`;
        row.append(sw, name, members, badge);
        list.appendChild(row);
      }
    }
  }

  document.getElementById("btnScatter").addEventListener("click", () => {
    const r = canvas.getBoundingClientRect();
    hg.scatter(12, 20261110, r.width, r.height);
    render();
  });
  document.getElementById("btnDemo").addEventListener("click", () => {
    const r = canvas.getBoundingClientRect();
    const cx = r.width / 2, cy = r.height / 2;
    hg.clear();
    const P = [
      [cx - 180, cy - 90], [cx - 60, cy - 120], [cx + 40, cy - 60],
      [cx + 170, cy - 100], [cx - 120, cy + 60], [cx + 20, cy + 110],
      [cx + 150, cy + 70],
    ].map(([x, y]) => hg.addVertex(x, y).id);
    hg.addEdge([P[0], P[1], P[2]]);   // a 3-edge
    hg.addEdge([P[2], P[3]]);         // a 2-edge (a graph edge!)
    hg.addEdge([P[4], P[5], P[6]]);   // another 3-edge
    hg.addEdge([P[5]]);               // a singleton — size 1 is allowed
    hg.addEdge([P[0], P[6]]);         // overlapping the two 3-edges
    render();
  });
  document.getElementById("btnClear").addEventListener("click", () => { hg.clear(); render(); });
  document.getElementById("btnExport").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(hg.toJSON(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "hypergraph.json";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  document.querySelectorAll(".tool-btn[data-tool]").forEach((b) =>
    b.addEventListener("click", () => setTool(b.dataset.tool)));

  /* ---------- rendering ---------- */
  function render() {
    const r = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, r.width, r.height);

    // hyperedges (regions derived from their vertex sets)
    for (const e of hg.edges.values()) {
      const vs = hg.edgeVerts(e);
      if (!vs.length) continue;
      const col = palette(e.id);
      const hull = convexHull(vs);

      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      if (hull.length === 1) {
        // singleton: a small circle marks the degenerate hull
        ctx.beginPath();
        ctx.arc(hull[0].x, hull[0].y, SING, 0, Math.PI * 2);
        ctx.fillStyle = colTrans(col, 0.08);
        ctx.fill();
        ctx.strokeStyle = colTrans(col, 0.85);
        ctx.lineWidth = 1.25;
        ctx.stroke();
      } else {
        const path = new Path2D();
        path.moveTo(hull[0].x, hull[0].y);
        for (let i = 1; i < hull.length; i++) path.lineTo(hull[i].x, hull[i].y);
        path.closePath();

        // light fill of the hull interior, thin outline of the hull itself
        ctx.fillStyle = colTrans(col, 0.08);
        ctx.fill(path);
        ctx.strokeStyle = colTrans(col, 0.85);
        ctx.lineWidth = 1.25;
        ctx.stroke(path);
      }

      // hyperedge name at the centroid of its members
      const c = vs.reduce((s, v) => ({ x: s.x + v.x / vs.length, y: s.y + v.y / vs.length }), { x: 0, y: 0 });
      ctx.fillStyle = colTrans(col, 0.95);
      ctx.font = "italic 11px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(`e${e.id}`, c.x, c.y - 8);
      ctx.textAlign = "start";
    }

    // lasso in progress
    if (lasso && lasso.length > 1) {
      ctx.beginPath();
      ctx.moveTo(lasso[0].x, lasso[0].y);
      for (let i = 1; i < lasso.length; i++) ctx.lineTo(lasso[i].x, lasso[i].y);
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = "rgba(107,107,102,.85)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // vertices: small ink dots with a white ring, gray id beside
    for (const v of hg.vertices.values()) {
      ctx.beginPath();
      ctx.arc(v.x, v.y, VR, 0, Math.PI * 2);
      ctx.fillStyle = "#1a1a1a";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "rgba(107,107,102,.95)";
      ctx.font = "9px Georgia, serif";
      ctx.fillText(v.id, v.x + 6, v.y - 6);
    }

    // Algorithm-1 overlay: recolor pruned vertices with their final color
    if (window.drawOverlay) window.drawOverlay(ctx, r);

    refreshPanel();
  }

  function colTrans(hex, alpha) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  /* ---------- shared academic tooltip ---------- */
  const tipEl = document.getElementById("tip");
  window.tip = {
    show(text, x, y) {
      if (!tipEl) return;
      tipEl.textContent = text;
      tipEl.hidden = false;
      const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
      let left = x + 14, top = y + 16;
      if (left + w > window.innerWidth - 8) left = x - w - 12;
      if (top + h > window.innerHeight - 8) top = y - h - 12;
      tipEl.style.left = `${Math.max(4, left)}px`;
      tipEl.style.top = `${Math.max(4, top)}px`;
    },
    hide() { if (tipEl) tipEl.hidden = true; },
  };
  // DOM elements carrying a data-tip attribute (panel boxes, vertex dots)
  document.addEventListener("mousemove", (evt) => {
    if (evt.target === canvas) return;          // the canvas manages its own tooltips
    const t = evt.target.closest ? evt.target.closest("[data-tip]") : null;
    if (t) window.tip.show(t.dataset.tip, evt.clientX, evt.clientY);
    else window.tip.hide();
  });
  document.addEventListener("mouseleave", () => window.tip.hide());

  /* ---------- boot ---------- */
  resize();
  setTool("point");
  render();
  window.renderBoard = render;   // the runner redraws the board after each step
})();
