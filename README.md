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

## Shape: a walkthrough, from zero to the dynamic antenna problem

The site tells one story in three parts (each part = a theory page + a practice page), with
an interactive home page and an annexe.

| Page | Content | Live element | Status |
|---|---|---|---|
| `index.html` | the walkthrough hub | interactive 3-state welcome / problem / steps | live |
| `part1-theory.html` | Def. 1.1 / Def. 1.3, Algorithm 1 (UM-coloring) and its black box | worked 10-client example, both pseudocodes | live |
| `part1-practice.html` | the workshop | hypergraph editor + Algorithm 1 runner + "Inside the black box" inspector | live |
| `part2-theory.html` | Def. 1.2 (H_D(P)), the Delaunay construction, shrinkability, §5.1 | figures generated from the code | live |
| `part2-practice.html` | the black box live: from the points to χ, with the shrinkability witnesses | Delaunay construction simulator | live |
| `part3-theory.html` | the online setting (§5.2): UniMax greedy, leveled UniMax | the survey's illustration as a figure | live |
| `part3-practice.html` | the network growth game | clients appear on a line at your clicks, colored immediately and irrevocably, in both modes | live |

**Problem focus:** the site targets the **Wireless Networks scenario** (survey §1.2.1) —
antennas are points, ranges are **disks only**. Part 3 extends the story to the **online
setting** of §5.2 (the network grows, frequencies are irrevocable). By the centers reduction
of Thm. 5.1(2), one UM-coloring of the centers w.r.t. *all* disks serves every client at any
coverage radius. Optimal coloring is NP-hard; the survey's Algorithm 1 gives the O(log n)
constructive solution. Rectangles are an optional appendix (the proposal lists
disks-vs-rectangles as a research focus).

Scope guard: static 2D point sets, disk ranges, plus the survey's §5.2 online case on a
line. k-CF / strong-CF / shallow regions / VC-dimension are consciously out of scope. User
design questions live in `QA.md`, never on the site.

## The workshop (`part1-practice.html`)

- **Points tool** — click empty space to add a vertex, drag to move it (keys `1/2/3` switch tools, `Esc` cancels a loop).
- **Loop tool** — draw a free-hand loop around vertices; the enclosed set becomes a hyperedge.
- **Erase tool** — click a blob to delete the hyperedge; click a vertex to delete it (its hyperedges shrink; empty ones disappear).
- **Demo instance / Scatter 12 points / Clear / Export JSON** — seeded presets and a JSON dump of the instance.
- **Algorithm 1 runner** — step-by-step UM-coloring, with the "Inside the black box" inspector
  showing the greedy proper coloring the algorithm consumes.

## Design Q&A (summary — full log in `QA.md`)

- **2D plane: yes.** Two flavors: *abstract* hypergraphs (free loops — always realizable,
  what the editor builds) vs *geometric* hypergraphs (loops must be real ranges:
  disks — the Part 2 tools). Algorithm 1 consumes the abstract form; geometry
  only enters its auxiliary-coloring black box.
- **Hyperedge sizes are NOT fixed.** E ⊆ 2^V, so sizes range 1…|V| and mix within one
  hypergraph. Fixed size = the special *k-uniform* case (graphs = 2-uniform). Geometric
  instances mix sizes naturally; the live |e| min–max–avg panel shows it on your own instance.

> Moved to `QA.md` (off-site by decision of the author, 2026-11-10).

## File map

```
index.html            interactive home: the walkthrough hub (3 states)
part1-theory.html     Part 1 theory: Def. 1.1 / 1.3, Algorithm 1, the black box, the example
part1-practice.html   Part 1 practice: the workshop + Algorithm 1 runner + inspector
part2-theory.html     Part 2 theory: Def. 1.2, the Delaunay construction, shrinkability, §5.1
part2-practice.html   Part 2 practice: the Delaunay construction simulator
part3-theory.html     Part 3 theory: the intervals case (Prop. 1.2), the online setting, UniMax greedy, leveled UniMax
part3-practice.html   Part 3 practice: the network growth game (both modes, live CF check)
intervals.html        annexe: Prop. 1.2 with the animated median-split demo
css/style.css         academic theme (white paper, serif, hairline rules, muted figure palette)
js/hypergraph.js      data model (Def. 1.1), seeded RNG, hull & point-in-polygon
js/editor.js          canvas editor: tools, blob rendering, side panel, export
js/runner.js          Algorithm 1 step-by-step: greedy proper aux coloring, prune levels, overlay
js/inspector.js       the "Inside the black box" card of the Part 1 runner
js/discsim.js         Part 2 simulator: hull fan + Lawson flips + cavity insertions
js/online.js          Part 3 game: UniMax greedy + leveled UniMax on a line, live CF check
js/fold.js            collapsible sections and boxes (state kept in localStorage)
tests/                node verification suites (discsim, runner, panel, online)
PLAN.md               the attack plan (phases, mapping paper → site, risks)
QA.md                 design Q&A log (kept off the site, per author's request)
AiJournal.md          AI journal (required by proposal §3; records the model per session)
```

## Verification

```
node tests/test-discsim.js   # 80 checks: geometry, Delaunay, coloring, stage flow
node tests/test-runner.js    #  8 checks: the runner mirrors the pseudocode
node tests/test-panel.js     # 13 checks: the editor/panel interactions
node tests/test-online.js    # 27 checks: the survey's illustration + Lemma 5.4 + CF + levels
```

## Reference

S. Smorodinsky, *Conflict-Free Coloring and its Applications*, arXiv:1005.3616v3 — sections
used: §1.1 (Def. 1.1, Prop. 1.2, Def. 1.3), §1.2.1 (motivation), §1.3 (Algorithm 1,
Thm. 1.4/1.5), §2.1 (Thm. 2.1/2.2), §2.2.2 (rectangles), §5.1 (frequency planning),
§5.2 (online: the UniMax greedy and leveled UniMax algorithms).
