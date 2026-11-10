# Conflict-Free Colorings — project v2 (POC)

Interactive site built on the survey **S. Smorodinsky, *Conflict-Free Coloring and its
Applications*** (arXiv:1005.3616) for the INFO-F420 (Computational Geometry) project of
Tayllamin Thomas. v2 starts from scratch: the v1 folder (`../Project/`) is kept untouched as
a reference.

**Open `index.html`** — plain HTML5 + Canvas + vanilla JS. No dependencies, no build step,
no server needed (though `python3 -m http.server` works fine).

**Look.** Academic and sober (Overleaf-like): white paper, serif text, hairline rules, a
single restrained accent, and a figure-style canvas — ink dots, thin muted outlines, no grid,
no neon.

## Shape: one page = one result of the paper

| Page | Result of the paper | Live element | Status |
|---|---|---|---|
| `index.html` | Def. 1.1 — conflict-free coloring; motivation (§1.2.1) | problem statement + site map | live |
| `intervals.html` | Prop. 1.2 — discrete intervals: ⌊log₂ n⌋+1 colors | animated median-split demo | Phase 2 |
| `hypergraph.html` | Def. 1.1 / Def. 1.3 — hypergraphs as the raw substrate | **interactive hypergraph editor + Algorithm 1 runner** | **live now** |
| `algorithm1.html` | Algorithm 1 + Thm 1.4/1.5 — the UM framework | step-by-step execution | Phase 2 |

**Problem focus (decision 2026-11-10):** the site targets the **Wireless Networks scenario**
(survey §1.2.1) — antennas are points, ranges are **disks only**. By the centers reduction of
Thm. 5.1(2), one UM-coloring of the centers w.r.t. *all* disks serves every client at any
coverage radius. Rectangles are an optional appendix (the proposal lists disks-vs-rectangles
as a research focus). Algorithm 1 is the *framework*; the Delaunay-graph proper coloring is
the geometric black box that makes it the O(log n) constructive solution — optimal coloring is
NP-hard, and the online setting is out of scope (details in `QA.md`, Q4).

Scope guard: static 2D point sets, disk ranges. k-CF / strong-CF / online / shallow regions /
VC-dimension are consciously out of scope. User design questions live in `QA.md`, never on
the site.

## The hypergraph editor (`hypergraph.html`)

- **Points tool** — click empty space to add a vertex, drag to move it (keys `1/2/3` switch tools, `Esc` cancels a loop).
- **Loop tool** — draw a free-hand loop around vertices; the enclosed set becomes a hyperedge.
- **Erase tool** — click a blob to delete the hyperedge; click a vertex to delete it (its hyperedges shrink; empty ones disappear).
- **Demo instance / Scatter 12 points / Clear / Export JSON** — seeded presets and a JSON dump of the instance.

Design decisions worth remembering:

1. **A hyperedge stores only its vertex set** (Def. 1.1 is set-based). The blob is derived
   rendering: an inflated convex hull (thick round-join stroke), a padded circle for
   singletons. Moving a vertex keeps every blob it belongs to consistent, for free.
2. **Duplicates merge** (sets, not multisets). **Singletons are allowed** — size 1 is a valid
   hyperedge and trivially conflict-free.
3. **Erase picks the smallest containing blob** — intuitive "most specific first" deletion.
4. The **JSON export** is the exact input format the Phase-2 engine will consume
   (`{vertices: [{id,x,y}], edges: [[ids]]}`).

## Design Q&A (summary — full log in `QA.md`)

- **2D plane: yes.** Two flavors: *abstract* hypergraphs (free loops — always realizable,
  what the editor builds now) vs *geometric* hypergraphs (loops must be real ranges:
  disks/rectangles — the later range tools). Algorithm 1 consumes the abstract form; geometry
  only enters its auxiliary-coloring black box.
- **Hyperedge sizes are NOT fixed.** E ⊆ 2^V, so sizes range 1…|V| and mix within one
  hypergraph. Fixed size = the special *k-uniform* case (graphs = 2-uniform). Geometric
  instances mix sizes naturally; the live |e| min–max–avg panel shows it on your own instance.

> Moved to `QA.md` (off-site by decision of the author, 2026-11-10).

## File map

```
index.html        problem page (Def 1.1, motivation, site map)
intervals.html    lower-bound page (Prop 1.2) — demo lands in Phase 2
hypergraph.html   interactive hypergraph editor (the Phase-1 deliverable)
algorithm1.html   Algorithm 1 + Theorem 1.4/1.5 — engine lands in Phase 2
css/style.css     academic theme (white paper, serif, hairline rules, muted figure palette)
js/hypergraph.js  data model (Def 1.1), seeded RNG, hull & point-in-polygon
js/editor.js      canvas editor: tools, blob rendering, side panel, export
js/runner.js      Algorithm 1 step-by-step: greedy proper aux coloring, prune levels, overlay
js/discsim.js     disc-case simulator: H → G(H) (Delaunay, circumcircles) → χ(G) → shrinkability
PLAN.md           the attack plan (phases, mapping paper → site, risks)
QA.md             design Q&A log (kept off the site, per author's request)
AiJournal.md      AI journal (required by proposal §3; records the model per session)
```

## Reference

S. Smorodinsky, *Conflict-Free Coloring and its Applications*, arXiv:1005.3616v3 — sections
used so far: §1.1 (Def 1.1, Prop 1.2, Def 1.3), §1.2.1 (motivation), §1.3 (Algorithm 1,
Thm 1.4/1.5), §2.1 (Thm 2.1/2.2), §2.2.2 (rectangles).
