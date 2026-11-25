/* ============================================================
   online.js — Part 3 practice: the network growth game
   (survey §5.2: online CF-coloring of points w.r.t. intervals).

   The client clicks anywhere on a free slot: a new client is
   inserted AT that abscissa (the order = the x order) and
   receives its frequency IMMEDIATELY and IRREVOCABLY. The
   coloring must stay conflict-free at all times: every interval
   of consecutive clients contains a frequency that appears
   exactly once. Pressing and dragging from one slot to another
   selects an interval and shows its unique maximum color.

   Two modes (the survey's two algorithms, §5.2):
   - UniMax greedy: p sees x when every color between p and x is
     smaller than c(x); p takes the smallest color it does not
     see.
   - Leveled UniMax (Chen et al.): stage 1 assigns the smallest
     LEVEL with no visible point at that level on at least one
     side (x sees y when every level between them is smaller
     than ℓ(y)); stage 2 runs the classic UniMax rule among the
     points of that level. Colors are pairs (level, color),
     drawn on altitude rows. Levels start at 1, as in the
     survey's Figure 5.

   Switching modes restarts the game (online colors are
   irrevocable).
   ============================================================ */
"use strict";

(() => {
  const canvas = document.getElementById("onlineBoard");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const btnUni = document.getElementById("btnModeUni");
  const btnLev = document.getElementById("btnModeLev");
  const btnReset = document.getElementById("btnOnlineReset");
  const btnDemo = document.getElementById("btnOnlineDemo");
  const titleEl = document.getElementById("onlineTitle");
  const listEl = document.getElementById("antennaList");
  const freqEl = document.getElementById("freqList");

  const VR = 6;
  const LEVEL_H = 34;    // row height for the leveled mode
  const LINE_PAD = 120;  // the line sits centered, not too low
  const SLOTS = 20;      // the possible abscissas
  const LINE_L = (r) => Math.round(r.width * 0.1);    // the line is kept short
  const LINE_R = (r) => Math.round(r.width * 0.9);

  const LEVEL = ["#c0392b", "#1f5fa8", "#1e8a4c", "#d97e14",
                 "#7b3fa0", "#0e8a8a", "#c22f74", "#8a5a2a"];

  let mode = "unimax";   // "unimax" | "leveled"
  let pts = [];          // {id, x, color, level} sorted by x
  let nextId = 0;
  let demoTimer = null;

  const pairId = (p) => `${p.level}.${p.color}`;

  /** Stop a running demo replay, if any. */
  function stopDemo() {
    if (demoTimer) { clearInterval(demoTimer); demoTimer = null; }
  }

  /** ✦ Demo: replay the clicks of the survey's own illustration
      (§5.2.1), in the current mode, one click every 450 ms. */
  function demo() {
    stopDemo();
    pts = []; nextId = 0;
    const r = canvas.getBoundingClientRect();
    const seq = [0, 19, 10, 2, 4, 8, 6, 5];   // the slots: the ranks of the survey's illustration
    let k = 0;
    demoTimer = setInterval(() => {
      if (k >= seq.length) { stopDemo(); return; }
      insertAt(slotX(seq[k], r));
      k++; render();
    }, 450);
    render();
  }

  /** One insertion (the point at x), immediately colored. */
  function insertAt(x) {
    let idx = pts.findIndex((p) => p.x > x);
    if (idx < 0) idx = pts.length;
    const p = { id: nextId++, x, color: 0, level: 0 };
    pts.splice(idx, 0, p);
    if (mode === "unimax") {
      const seen = seenValues(p, idx, (q) => q.color);
      let c = 1;
      while (seen.has(c)) c++;
      p.color = c;
    } else {
      // stage 1: p sees y when every level between p and y is smaller
      // than level(y) (adjacent points see each other). The level of p
      // is the smallest level with no visible point on at least one side.
      const scanLevels = (dir) => {
        const seen = new Set();
        let maxBetween = 0;   // levels are >= 1: 0 means "nothing between yet"
        for (let i = idx + dir; i >= 0 && i < pts.length; i += dir) {
          const v = pts[i].level;
          if (v > maxBetween) { seen.add(v); maxBetween = v; }
        }
        return seen;
      };
      const leftLevels = scanLevels(-1), rightLevels = scanLevels(1);
      let l = 1;
      while (leftLevels.has(l) && rightLevels.has(l)) l++;
      p.level = l;
      // stage 2: the classic UniMax rule within the level l. On each side,
      // the considered points are the ones of level l before the first
      // strictly higher level; a point is visible when its color is
      // greater than every considered color between it and p.
      const scanColors = (dir) => {
        const seen = new Set();
        let maxBetween = 0;
        for (let i = idx + dir; i >= 0 && i < pts.length; i += dir) {
          const q = pts[i];
          if (q.level > p.level) break;
          if (q.level === p.level) {
            if (q.color > maxBetween) seen.add(q.color);
            maxBetween = Math.max(maxBetween, q.color);
          }
        }
        return seen;
      };
      const seenColors = new Set([...scanColors(-1), ...scanColors(1)]);
      let c = 1;
      while (seenColors.has(c)) c++;
      p.color = c;
    }
  }

  /** The colors p "sees": scanning outward, a point is visible when its
      color is greater than everything strictly between. */
  function seenValues(p, idx, key) {
    const seen = new Set();
    let maxBetween = 0;
    for (let i = idx - 1; i >= 0; i--) {
      const v = key(pts[i]);
      if (v > maxBetween) { seen.add(v); maxBetween = v; }
    }
    maxBetween = 0;
    for (let i = idx + 1; i < pts.length; i++) {
      const v = key(pts[i]);
      if (v > maxBetween) { seen.add(v); maxBetween = v; }
    }
    return seen;
  }

  /** CF check: every interval of consecutive clients has a color
      (a value for UniMax, a pair for leveled) appearing exactly once. */
  function checkCF() {
    const key = (p) => mode === "unimax" ? String(p.color) : pairId(p);
    for (let i = 0; i < pts.length; i++) {
      const counts = new Map();
      for (let j = i; j < pts.length; j++) {
        const k = key(pts[j]);
        counts.set(k, (counts.get(k) || 0) + 1);
        if (![...counts.values()].some((n) => n === 1)) {
          return { ok: false, i, j };
        }
      }
    }
    return { ok: true };
  }

  /* ---------- rendering ---------- */

  function render() {
    const r = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, r.width, r.height);
    const lineY = r.height - LINE_PAD;
    const w = LINE_R(r) - LINE_L(r);

    // the 20 possible abscissas, marked in grey; the hovered slot darker
    for (let k = 0; k < SLOTS; k++) {
      const x = LINE_L(r) + k * w / (SLOTS - 1);
      const hot = hoverK === k;
      ctx.strokeStyle = hot ? "rgba(26,26,26,.5)" : "rgba(107,107,102,.15)";
      ctx.lineWidth = hot ? 1.4 : 1;
      ctx.beginPath(); ctx.moveTo(x, lineY + 8); ctx.lineTo(x, lineY - 4 * LEVEL_H - 8); ctx.stroke();
    }

    // the short line and the four level rows, drawn from the start
    for (let l = 0; l <= 4; l++) {
      const y = lineY - l * LEVEL_H;
      ctx.setLineDash(l ? [2, 5] : []);
      ctx.strokeStyle = l ? "rgba(107,107,102,.2)" : "rgba(26,26,26,.6)";
      ctx.lineWidth = l ? 1 : 1.2;
      ctx.beginPath(); ctx.moveTo(LINE_L(r), y); ctx.lineTo(LINE_R(r), y); ctx.stroke();
      ctx.setLineDash([]);
      if (l) {
        ctx.fillStyle = "rgba(107,107,102,.7)";
        ctx.font = "italic 10px Georgia, serif";
        ctx.textAlign = "right";
        ctx.fillText(`level ${l}`, LINE_L(r) - 8, y + 3);
        ctx.textAlign = "left";
      }
    }

    // the interval (a selection or a drag in progress): the span and its
    // unique maximum color
    const band = drag || sel;   // a drag in progress always wins over the old selection
    if (band && band.x1 !== undefined) {
      const x1 = Math.min(band.x0, band.x1), x2 = Math.max(band.x0, band.x1);
      const inside = pts.filter(p => p.x >= x1 && p.x <= x2);
      const top = lineY - 4 * LEVEL_H - 14;
      ctx.fillStyle = "rgba(59,110,165,.07)";
      ctx.strokeStyle = "rgba(59,110,165,.4)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x1 - 8, top, x2 - x1 + 16, lineY + 12 - top, 4);
      ctx.fill(); ctx.stroke();
      if (inside.length) {
        const m = uniqueMaxIn(x1, x2);
        const y = mode === "leveled" ? lineY - m.level * LEVEL_H : lineY - 10;
        ctx.beginPath();
        ctx.arc(m.x, y, VR + 4.5, 0, Math.PI * 2);
        ctx.strokeStyle = "#1a1a1a";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = "#1a1a1a";
        ctx.font = "italic 11px Georgia, serif";
        const tag = mode === "leveled" ? `f${m.color} (level ${m.level})` : `f${m.color}`;
        ctx.fillText(`the unique maximum here: ${tag}`, LINE_L(r) + 2, top - 6);
      } else {
        ctx.fillStyle = "rgba(107,107,102,.9)";
        ctx.font = "italic 11px Georgia, serif";
        ctx.fillText(`no client in this interval`, LINE_L(r) + 2, top - 6);
      }
    }

    // the clients (their labels live in the side panel's list)
    for (const p of pts) {
      const y = mode === "leveled" ? lineY - p.level * LEVEL_H : lineY - 10;
      ctx.beginPath();
      ctx.arc(p.x, y, VR, 0, Math.PI * 2);
      ctx.fillStyle = LEVEL[(p.color - 1) % LEVEL.length];
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // the antennas' list (the colors of each point)
    listEl.innerHTML = "";
    if (!pts.length) {
      listEl.innerHTML = '<span class="edge-empty">No antenna yet.</span>';
    } else {
      for (const p of pts) {
        const cell = document.createElement("span");
        cell.className = "vertex-cell";
        const dot = document.createElement("span");
        dot.className = "vertex-dot";
        dot.style.background = LEVEL[(p.color - 1) % LEVEL.length];
        const lab = document.createElement("span");
        lab.textContent = mode === "leveled" ? `v${p.id}(f${p.color},l${p.level})` : `v${p.id}(f${p.color})`;
        cell.append(dot, lab);
        listEl.appendChild(cell);
      }
    }

    // the frequencies: the groups of antennas sharing a color (the value
    // in UniMax, the pair (level, color) in the leveled mode)
    freqEl.innerHTML = "";
    const groups = new Map();
    for (const p of pts) {
      const k = mode === "unimax" ? String(p.color) : pairId(p);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(`v${p.id}`);
    }
    if (!groups.size) {
      freqEl.innerHTML = '<span class="edge-empty">No frequency yet.</span>';
    } else {
      for (const [k, vs] of groups) {
        const cell = document.createElement("span");
        cell.className = "vertex-cell";
        const dot = document.createElement("span");
        dot.className = "vertex-dot";
        const cVal = mode === "unimax" ? +k : +k.split(".")[1];
        dot.style.background = LEVEL[(cVal - 1) % LEVEL.length];
        const lab = document.createElement("span");
        lab.textContent = mode === "unimax" ? `f${k}: ${vs.join(", ")}` : `(${k}): ${vs.join(", ")}`;
        cell.append(dot, lab);
        freqEl.appendChild(cell);
      }
    }
  }

  /* ---------- the interval (press and drag), the hover, the slots ---------- */
  let sel = null;       // { x0, x1 }  (the selected interval, in abscissas)
  let drag = null;      // { x0, x1? } (the drag in progress)
  let hoverK = null;    // the hovered slot
  function uniqueMaxIn(x1, x2) {
    const seg = pts.filter(p => p.x >= Math.min(x1, x2) && p.x <= Math.max(x1, x2));
    if (!seg.length) return null;
    if (mode === "unimax") {
      const mx = Math.max(...seg.map(p => p.color));
      return seg.find(p => p.color === mx);
    }
    const topL = Math.max(...seg.map(p => p.level));
    const top = seg.filter(p => p.level === topL);
    const mc = Math.max(...top.map(p => p.color));
    return top.find(p => p.color === mc);
  }
  function slotAt(raw, r) {
    const width = LINE_R(r) - LINE_L(r);
    return Math.max(0, Math.min(SLOTS - 1, Math.round((raw - LINE_L(r)) / width * (SLOTS - 1))));
  }
  function slotX(k, r) { return LINE_L(r) + k * (LINE_R(r) - LINE_L(r)) / (SLOTS - 1); }

  /* ---------- interactions ---------- */
  canvas.addEventListener("pointerdown", (evt) => {
    stopDemo();
    const r = canvas.getBoundingClientRect();
    drag = { x0: slotX(slotAt(evt.clientX - r.left, r), r) };
    canvas.setPointerCapture(evt.pointerId);
  });
  canvas.addEventListener("pointermove", (evt) => {
    const r = canvas.getBoundingClientRect();
    if (drag) {
      const x1 = slotX(slotAt(evt.clientX - r.left, r), r);
      if (x1 !== drag.x0) drag.x1 = x1; else delete drag.x1;
      render();
      return;
    }
    const k = slotAt(evt.clientX - r.left, r);
    if (hoverK !== k) { hoverK = k; render(); }
  });
  canvas.addEventListener("pointerup", (evt) => {
    const r = canvas.getBoundingClientRect();
    if (!drag) return;
    const x0 = drag.x0, moved = drag.x1 !== undefined && drag.x1 !== x0;
    if (moved) {
      // the drag drew an interval: keep it
      sel = { x0: Math.min(x0, drag.x1), x1: Math.max(x0, drag.x1) };
    } else if (pts.some(p => Math.abs(p.x - x0) < 1)) {
      // an antenna cannot stack on another: the abscissa is taken
    } else {
      insertAt(x0);   // a plain click places one antenna
    }
    drag = null;
    render();
  });
  canvas.addEventListener("pointerleave", () => {
    if (hoverK !== null) { hoverK = null; render(); }
  });

  /* ---------- modes + actions ---------- */

  function setMode(m) {
    stopDemo();
    mode = m;
    pts = []; nextId = 0;    // online colors are irrevocable: the game restarts
    sel = null; drag = null;
    titleEl.textContent = m === "unimax" ? "UniMax greedy" : "Leveled UniMax greedy";
    [btnUni, btnLev].forEach((b) => b.classList.toggle("active", b.dataset.mode === m));
    render();
  }
  btnUni.addEventListener("click", () => setMode("unimax"));
  btnLev.addEventListener("click", () => setMode("leveled"));
  btnReset.addEventListener("click", () => { stopDemo(); pts = []; nextId = 0; sel = null; drag = null; render(); });
  btnDemo.addEventListener("click", demo);

  const resize = () => {
    const dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  };
  window.addEventListener("resize", resize);
  resize();

  /* ---------- test API ---------- */
  window.onlineSim = {
    insertAt,
    reset: () => { stopDemo(); pts = []; nextId = 0; sel = null; drag = null; render(); },
    setMode,
    demo,
    stopDemo,
    getMode: () => mode,
    getPoints: () => pts,
    checkCF,
    selectInterval: (x0, x1) => { sel = { x0, x1 }; render(); },
    getSel: () => sel,
    uniqueMaxIn,
  };
})();
