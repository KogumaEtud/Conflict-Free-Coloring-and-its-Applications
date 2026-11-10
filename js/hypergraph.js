/* ============================================================
   hypergraph.js — the data model.
   A hypergraph is EXACTLY Definition 1.1 of the survey:
   H = (V, E) where V is a set of vertices and E is a family of
   subsets of V (the hyperedges). Nothing more.
   Note: an hyperedge stores ONLY the set of vertices it covers.
   Any drawing (a blob, a disk, a rectangle) is just a rendering:
   what Algorithm 1 consumes is the vertex sets.
   ============================================================ */
"use strict";

/** Deterministic RNG (mulberry32) — same seed ⇒ same instance. */
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Hypergraph {
  constructor() {
    this.vertices = new Map();   // id -> {id, x, y}
    this.edges = new Map();      // id -> {id, verts: [vid, ...]}
    this._nextV = 0;
    this._nextE = 0;
    this._keyCache = new Map();  // edge id -> canonical key (for dedupe)
    this.version = 0;            // bumped on every STRUCTURE change (not moves)
    this.onStructureChange = null; // optional callback (used by the runner)
  }

  _touch() {
    this.version++;
    if (this.onStructureChange) this.onStructureChange();
  }

  /* ---------- vertices ---------- */
  addVertex(x, y) {
    const v = { id: this._nextV++, x, y };
    this.vertices.set(v.id, v);
    this._touch();
    return v;
  }

  moveVertex(id, x, y) {
    const v = this.vertices.get(id);
    if (v) { v.x = x; v.y = y; }
    return v;
  }

  deleteVertex(id) {
    this.vertices.delete(id);
    this._touch();
    // a hyperedge that lost a vertex shrinks; empty ones disappear
    for (const e of [...this.edges.values()]) {
      if (e.verts.includes(id)) {
        e.verts = e.verts.filter((x) => x !== id);
        if (e.verts.length === 0) this.deleteEdge(e.id);
        else this._keyCache.set(e.id, Hypergraph.key(e.verts));
      }
    }
  }

  /* ---------- hyperedges ---------- */
  static key(vids) { return [...vids].sort((a, b) => a - b).join(","); }

  /** Add a hyperedge as a vertex-id list. Dedupes; keeps singletons. */
  addEdge(vids) {
    const ids = [...new Set(vids)];
    if (ids.length === 0) return null;
    const key = Hypergraph.key(ids);
    for (const [eid, k] of this._keyCache) if (k === key) return this.edges.get(eid);
    const e = { id: this._nextE++, verts: ids.sort((a, b) => a - b) };
    this.edges.set(e.id, e);
    this._keyCache.set(e.id, key);
    this._touch();
    return e;
  }

  deleteEdge(id) {
    this.edges.delete(id);
    this._keyCache.delete(id);
    this._touch();
  }

  clear() {
    this.vertices.clear();
    this.edges.clear();
    this._keyCache.clear();
    this._nextV = 0;
    this._nextE = 0;
    this._touch();
  }

  /* ---------- helpers for the renderer / stats ---------- */
  edgeVerts(e) { return e.verts.map((id) => this.vertices.get(id)).filter(Boolean); }

  /** Sizes of all hyperedges (for the histogram / min-max). */
  edgeSizes() { return [...this.edges.values()].map((e) => e.verts.length); }

  stats() {
    const sizes = this.edgeSizes();
    const m = sizes.length;
    return {
      n: this.vertices.size,
      m,
      min: m ? Math.min(...sizes) : 0,
      max: m ? Math.max(...sizes) : 0,
      avg: m ? sizes.reduce((a, b) => a + b, 0) / m : 0,
      singles: sizes.filter((s) => s === 1).length,
    };
  }

  /** Serialize — the exact input format Algorithm 1 will consume in Phase 2. */
  toJSON() {
    return {
      vertices: [...this.vertices.values()].map((v) => ({ id: v.id, x: +v.x.toFixed(1), y: +v.y.toFixed(1) })),
      edges: [...this.edges.values()].map((e) => e.verts),
    };
  }

  /* ---------- convenience: a seeded random instance ---------- */
  scatter(count, seed, w, h) {
    const rand = rng(seed);
    for (let i = 0; i < count; i++) {
      this.addVertex(30 + rand() * (w - 60), 30 + rand() * (h - 60));
    }
  }
}

/* ---------- geometry helpers shared with the renderer ---------- */

/** Convex hull (Andrew's monotone chain). Returns hull vertices CCW. */
function convexHull(pts) {
  if (pts.length <= 2) return pts.slice();
  const P = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [], upper = [];
  for (const p of P) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}

/** Ray-casting point-in-polygon (polygon = closed list of {x,y}). */
function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
