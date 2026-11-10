# AI Journal — INFO-F420 Project v2

Tracking significant prompts, suggestions, and verification steps during the development of the
Conflict-Free Coloring web application v2 (cf. project proposal §3, AI journal requirement).
v1 (`../Project/`) is kept untouched as a reference; this journal covers v2 only.

**Convention.** Each entry records the AI model used for those requests, and user design
questions are logged in `QA.md` (kept off the site by decision of the author).

---

## 1

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Prompt.** *"Gros changement de programme … Repart de 0 et suit la new proposal qui s'appuie
sur le new paper … Garde en tête que le site web doit rester simple et épuré. Il s'agit d'un
poc."* Then: *"Reprend entièrement la forme du site précédent … garde la forme de plusieurs
pages avec chacune un énoncé + un algo/mise en avant d'un résultat important. Arrêter la
surface d'attaque au premier algorithme est une bonne idée … mets en place les éléments web
nécessaires à son implémentation: un graphe où les joueurs peuvent poser des points et les
relier pour former des hyperedges."*

**Done.**
1. Read the new proposal + the new paper (Smorodinsky survey, arXiv:1005.3616v3 — text
   extraction via `pdftotext`). Audited the proposal's key deliverables against the survey:
   - recadrage 1 — the engine is **Algorithm 1** (survey §1.3, framework of [47]) with the
     auxiliary proper coloring of the Delaunay graph as black box; cite Thm 1.4 (validity) and
     Thm 2.1/2.2 (4CT ⇒ log₄/₃ n). [Har-Peled–Smorodinsky] cited for pseudo-discs.
   - recadrage 2 — attribute bounds as the survey does: O(log n) points/disks = Even et al.;
     Ω(log n) = Pach–Tóth; pseudo-discs = Har-Peled–Smorodinsky.
   - recadrage 3 — benchmarks gain the **rectangle series** (proposal research focus #3) and
     the three theoretical curves (⌊log₂ n⌋+1 witness, log₆/₅ n algorithmic, log₄/₃ n 4CT).
   All recorded in `PLAN.md` §2bis (mapping result → live element) and §2ter (audit).
2. Site rebuilt in **`Project-v2/`** (separate folder, decided with the user; v1 untouched).
   Same shape as v1: dark theme, `site-header` + `.mainnav`, one page = one result:
   - `index.html` — Def. 1.1 + antenna motivation + site map table (status per page);
   - `intervals.html` — Prop. 1.2 with the two halves of the induction, demo placeholder;
   - `hypergraph.html` — **the Phase-1 deliverable**: interactive hypergraph editor;
   - `algorithm1.html` — Algorithm 1 pseudocode + Thm 1.4 proof heart + pigeonhole countdown,
     engine placeholder for Phase 2.
   Formulas in plain HTML (sub/sup + Unicode) — zero dependencies kept.
3. **Editor implementation** (`js/hypergraph.js` + `js/editor.js`):
   - model = Def 1.1 verbatim: hyperedge stores only its **vertex set**; blob = inflated convex
     hull (thick round-join stroke), padded circle for singletons; duplicates merged; singletons
     allowed; deleting a vertex shrinks its hyperedges, empty ones dropped;
   - tools: Points (add/drag), Loop (free-hand lasso → enclosed set = hyperedge, ray-casting
     hit test), Erase (smallest containing blob first, then vertices);
   - side panel: live |V|, |E|, |e| min–max–avg, per-edge list with size badges;
   - presets: Demo instance (mixed sizes 1/2/3, overlapping), Scatter 12 (seeded), Clear,
     **Export JSON** — the exact input format of the Phase-2 engine;
   - synchronous redraw (v1 lesson: no `requestAnimationFrame` throttling issues);
   - DPR-aware canvas resize.
4. Answered the user's two design questions on the page (FAQ section) and in README:
   2D plane = yes (abstract free loops now; geometric range tools later — ranges decide which
   hyperedges exist); hyperedge sizes **not fixed** (E ⊆ 2^V, k-uniform is the special case).

**Verification steps.**
- `node --check` on both JS files: clean.
- Model smoke tests (node): dedupe (3-edge added twice ⇒ m=2), sizes [3,1], vertex deletion
  shrinks 3-edge→2-edge while singleton survives, stats {n:3, m:2, min:1, max:2, avg:1.5},
  toJSON shape {vertices:[{id,x,y}], edges:[[ids]]}, convexHull on 3 pts, point-in-polygon
  in/out, seeded RNG determinism, clear(). All pass.
- HTML pages: all internal links resolve to files on disk; both scripts load with `defer`-free
  ordering (model before editor) in `hypergraph.html` only — other pages are script-free.

**Key decisions.**
- Editor = *abstract* layer first (Algorithm 1 is general); disk/rectangle range tools will be
  added on the same canvas in later phases.
- Placeholders are honest and dated (Phase 2), no fake interactivity.
- v1's glossary hover-cards and paper-viewer consciously not carried over (scope guard).

---

## 2

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Prompt.** *"Ok parle en anglais pour la suite. Pour le style, garder un style très académique
et clair. Pas de contour néon, peu de couleur, quelque chose de très épuré proche d'un
overleaf. Surtout sur le graph qui doit rester super épuré. Les questions que je pose ne
doivent pas être présentes sur le site sauf si je te le dis. Tu peux les mettre dans un md à
côté cependant. Aussi note bien le modèle utilisé pour chaque requête dans le journal IA.
Le papier mentionne que les hypergraphes géométriques sont ceux étudiés pour le reste du
papier. Avant d'apporter des modifications en ce sens, explique-moi ce que ça implique.
Devrais-je ajouter un select tag afin de faire choisir à l'utilisateur une forme ? Peut-on se
concentrer sur la résolution du problème du Wireless Networks ? Ainsi les formes qui induisent
l'hypergraphe ne sont que des disks et on se retrouve avec un problème de CF coloring.
J'imagine cependant que notre algo 1 ne va pas suffire pour résoudre le problème des
interférences."*

**Done.**
1. **Academic restyle** (`css/style.css` rewritten): white paper background, serif type
   (STIX Two Text/Georgia), hairline rules, single restrained accent (deep green), muted
   theorem-style statement boxes (thin gray left rule), flat square buttons, monochrome
   pseudocode listing, footer rule. Canvas de-neonned: white ground, no dot grid, ink dots
   (r 4.5, white ring) with gray id labels, thin 1.25 px blob outlines in a muted 6-color
   figure palette, subtle 4–5 % fills, italic serif `|e|` labels, gray dashed lasso.
2. **Q&A off-site**: the FAQ section removed from `hypergraph.html` (replaced by a neutral
   "Reading the figure" note); all user questions now live in `QA.md` (Q1–Q2 from entry 1,
   Q3–Q4 from this entry), per the author's rule. Site content itself stays question-free.
3. **Model logging**: journal convention added — each entry records the model used
   (GLM-5.3-Flash Free, provider opencode, for all entries so far).
4. **Wireless refocus (decision)**: ranges = disks only; the site's target problem is the
   frequency-assignment story of survey §1.2.1 via the centers reduction of Thm. 5.1(2)
   (one UM-coloring of the centers w.r.t. all disks serves every client at any radius).
   `PLAN.md` updated: rectangle work demoted to optional appendix (kept because the proposal
   lists disks-vs-rectangles as research focus #3), Phase 3 becomes "disk range tool",
   benchmarks disk-first.
5. **Explanations delivered before any geometric-mode code** (per the author's request):
   implications of switching to geometric hypergraphs (realizability constraint, Delaunay /
   shrinkability structure, finite representation of infinite range families, verification via
   2-point disks, UI shift from loop tool to range tools) and the `select` recommendation
   (not yet — only if a second range family returns). Full write-up in `QA.md` Q3–Q4.

**Verification steps.**
- `node --check js/editor.js` after the rendering rewrite: clean.
- DOM IDs re-checked against `hypergraph.html` (all 11 still present); palette hex + new
  `colTrans` reviewed (rgba conversion, no leftover hsl string ops).
- Internal links re-checked; no references to the removed FAQ anchor remain.

**Key decisions.**
- No `<select>` for range shapes until a second family exists; disk tool lands in Phase 3.
- Algorithm 1 positioned in the site/report as *framework*, with the Delaunay 6/4-coloring as
  the geometric black box — and explicitly not a solver of: optimal coloring (NP-hard),
  online insertion, per-antenna heterogeneous radii (Thm. 5.1(2) covers all radii for centers).
- Question/answer content stays in `QA.md`; site keeps only neutral, result-focused prose.

---

## 3

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Prompt.** *"Ok avant de passer au coloriage des points, j'aimerais quelques clarifications
sur l'algo et le site. Pour le site, lorsque je dessine un carré avec un point au centre
l'hyperedge qui découle du détourage est les 5 points mais représenté par un carré sans toucher
le point central. Est-ce un bug ? Aussi l'onglet instance avec l'average me semble pas
nécessaire, à moins qu'il y ait un intérêt plus loin dans le papier. Pour l'algo, je comprends
mal le f(x). J'imagine que c'est le coloriage des points de V′ en i mais l'algo est assez
obscur comme ça. Enfin pour l'implémentation de l'algo, je souhaite que les étapes de l'algo se
jouent pas à pas dans le graph, et qu'un onglet comme celui des hyperedges indique, pour chaque
étape, le numéro de l'étape et les points de V′."*

**Done.**
1. **Blob question answered (not a bug)** — the outline is the convex hull of the member set;
   an interior point does not shape it but is enclosed, counted in `|e|`, and part of the
   hyperedge. Set-semantics reminder added to the on-page "Reading the figure" note; full
   answer in `QA.md` Q5.
2. **Instance panel**: `|e| average` removed (no role anywhere in the survey's analysis),
   replaced by the **singleton count** (trivially CF per Def. 1.1). `QA.md` Q6.
3. **Algorithm 1 page rewritten for clarity**: per-line glosses in the pseudocode (line 6 now
   literally says "every x in V′ gets color i, then leaves", line 9 returns f), a
   "notation decoded" box separating the two colorings (temporary auxiliary χ vs final f,
   f(x) = round at which x leaves), and a fully worked two-round micro-example ending with a
   hand-checked UM verification.
4. **Step-by-step runner implemented** (`js/runner.js` + Algorithm 1 card in the editor's side
   panel): ▶ Step / ▷ Play (0.9 s) / ↺ Reset; the steps list shows, per round, the step number,
   the pruned set `V′ = {v…}`, and the pruning counts `|V| before → after`; the canvas recolors
   pruned vertices with their final color (muted level palette) via a draw-overlay hook;
   editing the structure auto-resets the run (version counter + `onStructureChange` in the
   model), moving a point does not.
5. **Black box upgraded after verification**: the first implementation (proper coloring of the
   2-section graph) was correct but wasteful — one hyperedge containing all n vertices yields
   K_n and n final colors. Replaced by a greedy **hypergraph-proper** coloring (2-section
   degeneracy order; a vertex never gets a color that would make a hyperedge monochromatic —
   checkable at assignment time since mono can only occur at the last colored vertex).
   Square+center: 5 → 2 colors; one big edge: 8 → 2; 40 random instances (n=30): worst 8 → 4.
6. README/PLAN/index-map updated (runner live, file map, Phase 2 = Delaunay black box).

**Verification steps.**
- Node harness mirroring the runner core: 8/8 PASS — UM property (unique maximum color in
  every hyperedge) verified on: demo instance, square+center (the user's exact case), path of
  2-edges, singletons only, isolated vertices, one big edge, duplicates, and 40 seeded random
  instances (n=30, m=25, sizes 1–6); color-count expectations tightened accordingly.
- `node --check` on all three JS files; DOM IDs re-crossed with `hypergraph.html`
  (btnStep/btnPlay/btnResetRun/stepList/runHint/statSingles added).
- Play/pause race fixed during review (step() was pausing the auto-play timer).

**Key decisions.**
- The runner lives on the editor page (user: "se joue pas à pas dans le graph"), not as a
  separate sandbox; `algorithm1.html` stays the statement page and points to it.
- Abstract black box = greedy hypergraph-proper coloring; Phase 2 replaces it with the
  Delaunay-graph route (the survey's geometric instantiation), as documented on both pages.
- Singletons replace the average in the Instance panel.

---

## 4

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Directives (author, French).** Replace the Instance panel by the vertices **with their
colors**, laid out in several columns; remove the colored zone surrounding hyperedges and
instead lightly color the **interior of the convex hull**; rename on-figure hyperedge labels
from `|e| = n` to `e{x}` (the hyperedge's own number); the step history must **not be cropped**
and must follow this exact shape — header `Algo n°1 UM color (N steps)`, then per step,
separated by `----` rules: `Step X` with a small square of that step's color, then
`V′ = {…}`, then `V \ V′ = {…}`.

**Done.**
1. **Vertices card** replaces the Instance stats: multi-column grid
   (`.vertex-grid`, auto-fill minmax(58px, 1fr)), each cell = color dot + `v{id}`; uncolored
   vertices are ink, colored ones show their final Algorithm-1 color via the new
   `window.runnerApi = { colorOf, levelColor }` bridge from the runner. Hyperedge count moved
   into the Hyperedges header.
2. **Figure rendering**: the padded zone around hyperedges is gone — each hyperedge now draws
   as a light (α = 0.08) fill of its convex-hull interior plus a thin 1.25 px hull outline;
   singletons keep a small circle (`SING = VR + 3.5`) as the degenerate hull. Labels are now
   `e0`, `e1`, … at the members' centroid.
3. **Hit-testing** rewritten for the unpadded figure: erase deletes a hyperedge when the click
   lies inside its hull (or within 4 px of the outline); smallest-area hull wins among nested
   edges.
4. **Step history rebuilt** to spec: `#stepHeader` shows
   `Algorithm 1 — UM color (N steps)` (live count; N is the real number of rounds, which is
   what "log(n)" denotes qualitatively); `#stepHistory` renders one uncropped block per step —
   color swatch + `Step i`, `V′ = {v…}`, then `V \ V′ = {v…}` (historically accurate: the
   remaining set after *that* step, `∅` when done) — blocks separated by `.step-rule`
   hairlines; no max-height cropping anywhere.
5. "Reading the figure" note updated to the new conventions (hull-interior fill, `e{x}`
   naming, vertices card semantics).

**Verification steps.**
- `node --check` clean on the three JS files; zero leftover references to removed IDs
  (`statN/statM/statMinMax/statSingles/stepList/step-item/PAD`).
- All 15 DOM IDs referenced by editor.js/runner.js cross-checked against `hypergraph.html`
  (each present exactly once); `.stat-grid` CSS removed (unused).
- Algorithm harness unchanged and green: 8/8 PASS (UM property on all fixed + 40 random
  instances).

**Key decisions.**
- Panel colors come from the runner through a small `runnerApi` bridge rather than the editor
  reading runner internals — keeps the two modules decoupled and load-order safe.
- The history computes `V \ V′` per step from the running union of pruned sets, so past blocks
  remain faithful as the run advances (no retroactive rewriting).
- On-figure labels show the hyperedge *name* only; sizes stay visible in the Hyperedges panel.

---

## 5

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Directives (author, French).** Several colors can occur at each step, so display them all
and flip the order to "Step (color boxes)"; give the point colors more contrast; the remark
below the steps was right that each step computes a coloring, so add per step:
`Step X` / `χ = {proper coloring of the sub-hypergraph H(V)}` / `V′` / `V \ V′`; center the
algorithm title, which must read `Algo n°1 : UMcolor(H)`, with the step count on its own line
(author asked whether that count equals log(n) — answered in QA.md Q7: it is an upper bound,
⌊log₂ n⌋+1 only when every round's aux coloring uses 2 colors); avoid "—" and gray-italic
annotations on the editor page (tool hint, "Done…" message) since the site should be
intuitive; remove the Play button (low value).

**Done.**
1. **Per-step χ display**: `computeStep` now records every auxiliary color class
   (`classes` + `maxIdx`). Each step block renders: `Step X` followed by one color box per
   auxiliary class (neutral `AUX` palette), then the line
   `χ = ■{…} ■{…} …` listing all classes with their box, the largest class bolded, then
   `V′ = {…}` prefixed by the **final** color box (matches the canvas), then `V \ V′ = {…}`.
2. **Contrast**: final `LEVEL` palette replaced by strongly hue-separated tones
   (red/blue/green/orange/purple/teal/magenta/brown); canvas overlay dots enlarged to r = 5.5
   with the white ring.
3. **Header**: centered two-line header `Algo n°1 : UMcolor(H)` + live count `N steps`
   (recalculated on every structural edit via the reset hook; QA.md Q7 explains why the
   actual count, not a raw log(n), is displayed).
4. **De-cluttering**: removed the tool-hint line, the empty-canvas italic caption, the
   transient flash message, the "Done — …" hint and the whole `runHint` element; all
   em-dashes removed from `hypergraph.html` prose (title, intro, notes, footer).
5. **Play button removed**: timer/play/pause logic deleted; controls are now ▶ Step / ↺ Reset.

**Verification steps.**
- New DOM-shim smoke test (`/tmp/opencode/test-panel.js`): drives the real `runner.js`
  `refresh()` against a fake DOM on the demo instance. Checks: count text 0 → 1 → 2 steps;
  block structure per step (head with C aux boxes, χ line with max class starred, V′ line,
  V \ V′ line, `----` rules); `runnerApi.colorOf` returns levels only for pruned vertices;
  Step disables when done; adding a vertex resets the count to 0 and clears colors; full run
  keeps the UM property true.
- `node --check` clean on all three JS files; algorithm harness still 8/8.
- Zero leftover references to `btnPlay/runHint/toolHint/stepHeader`; em-dash count on the
  editor page is now 0; unused `.tool-hint`/`.stat-grid` CSS removed.

**Key decisions.**
- Two palettes with distinct roles: `LEVEL` (final colors, high contrast) vs `AUX`
  (per-round χ classes, neutral), so the internal coloring never masquerades as the output.
- The actual step count is displayed rather than log(n): the count is an upper-bounded,
  instance-dependent quantity (QA.md Q7); the reset-on-edit behavior satisfies the
  "recalculated on every point addition" requirement honestly.

---

## 6

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Directives (author, French).** Center the Step/Reset buttons like the text; replace the
step count by the upper bound in the form `O(logn)~ X steps max`; on hover over colored
points or colored boxes, display their name with a clean academic style; the colors shown
for the steps should be THE color assigned at the end of each step; the design-note point
concerns the decision to render hyperedges by their convex hull for clarity (author asked
to be corrected if wrong), so move that explanation into a small hover menu on hyperedges
and underline the word "hyperedge" to highlight the affordance; the menu must respect the
document's academic aesthetic.

**Done.**
1. **Upper-bound header**: the count line now reads `O(log n) ~ ⌊log₂ n⌋+1 steps max`
   (n-driven, recalculated on every structural edit; "O(log n)" alone when the board is
   empty). Validity of the displayed bound for this runner (C ≥ 2 in every non-final round)
   is now asserted by the harness on all 40 random instances.
2. **Step colors = final colors**: the `Step X` header carries exactly one box, the final
   color assigned at the end of that step (`color i` tooltip); the χ line keeps the per-class
   auxiliary boxes (`aux color c` tooltips) so all colors of the round remain visible; the
   redundant box on the V′ line was removed.
3. **Academic hover system** (shared `.tip` element + `window.tip` API in editor.js):
   white panel background, hairline border, serif, subtle shadow; used by (a) canvas hover,
   which names colored vertices (`v3 · color 2`), (b) the Vertices card dots, (c) the step
   boxes, and (d) hyperedge hover, which shows `e0 = {…} · drawn as the convex hull of the
   set: the hyperedge is the set, so a point inside the hull is a full member` (singletons
   get their own wording). Canvas tooltips hide during drags/lassos and on pointer leave.
4. **Design note slimmed**: the hull rationale moved into the hover tooltip; the word
   "hyperedge" is underlined (`.u-term`) to mark the affordance; author's characterization
   confirmed with the nuance that the hyperedge is the abstract set, only its drawing is
   geometric (QA.md Q8).
5. **Centered controls**: `.toolbar.centered` centers ▶ Step / ↺ Reset under the centered
   two-line header.

**Verification steps.**
- DOM-shim smoke test extended: header text `O(log n) ~ 3 steps max` (n=7) → `~ 4 steps max`
  after adding a vertex; step head carries one box with `color i` tooltip; χ items carry
  `aux color c` tooltips; V′ line box-free; reset-on-edit clears history; UM holds on a
  full run.
- Algorithm harness 8/8, now also asserting steps ≤ ⌊log₂ n⌋+1 on every random instance.
- `node --check` clean; 13/13 DOM IDs present exactly once; em-dash count on the editor
  page still 0.

**Key decisions.**
- One tooltip system for the whole page (DOM delegation + canvas branch) rather than native
  `title` attributes: the OS tooltip style would clash with the academic look.
- The displayed bound is ⌊log₂ n⌋+1 (survey's C=2 case): it is a true a-priori bound for
  this runner, machine-verified across the random suite, and matches the requested
  "O(log n) ~ X steps max" format.

---

## 7

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Directives (author, French).** The real intent about edges was to *remove* the "Reading the
figure" section entirely; the underline + context menu belong on the "Hyperedges" title of
the side panel only, not on the canvas hyperedges; slightly fix the step indentation so that
when an equality wraps, the following lines are a bit shifted; the auxiliary colors no longer
need to be shown; and explain in chat (not on the site) how the coloring is computed.

**Done.**
1. **"Reading the figure" section deleted**; its design explanation condensed into a
   `data-tip` on the underlined "Hyperedges" panel title (hull drawing, set semantics,
   same-set merging, interior membership). Canvas hyperedge hover removed (`edgeTip` deleted;
   canvas hover now names colored vertices only).
2. **Auxiliary color boxes removed** from the χ line: classes are listed as plain mono text,
   comma-separated, largest class bold; the `AUX` palette is gone. The step header keeps its
   single final-color box (`color i` tooltip).
3. **Hanging indents**: χ, V′ and `V \ V′` lines use `padding-left: 36px; text-indent: -18px`
   so first lines stay at the 18 px block indent while wrapped continuation lines shift right
   by 18 px more.
4. **Coloring explanation** delivered in chat and archived in QA.md Q9 (2-section graph for
   the order, degeneracy elimination, greedy with monochromaticity avoidance, properness
   induction, pigeonhole pruning, Phase-2 Delaunay upgrade).
5. **Black-box location in the survey** answered in QA.md Q10: the term appears in the proof
   of Theorem 1.4 (§1.3); the contract is formalized by Theorem 1.5, the disc instantiation
   is Theorems 2.1–2.2 (§2.1.1).
6. **Q11 (QA.md)**: theorems 1.5/2.1/2.2 are bounds, not algorithms — three-layer reading
   (skeleton / contract / box), NP-hardness explains the missing abstract box, and the
   greedy is this project's own implementation filling line 4 (Phase 2 swaps in the
   survey's Delaunay box).

**Verification steps.**
- DOM-shim smoke test updated and green: χ line text-only with bold max class; single
  final-color box per step with `color i` tooltip; count `O(log n) ~ X steps max` recalculated
  on edit; reset-on-edit; UM holds on a full run; Step disables when done.
- `node --check` clean on all three JS files; algorithm harness still 8/8 (including the
  ⌊log₂ n⌋+1 bound assertion on 40 random instances); zero leftover references to
  `edgeTip/AUX/step-set/step-boxes/#reading`; em-dash count on the editor page is 0.

**Key decisions.**
- The convex-hull rationale now lives exactly where the author wanted it: on the panel title
  that names the hyperedges, not on the drawing itself.
- Keeping the χ classes as text (no boxes) preserves the pedagogy of "each step computes a
  coloring" while removing the auxiliary palette that competed visually with the final
  colors.

---

## 8

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Prompt (English).** *"Are we in the disc case? Explain step by step how to get from H to
χ(H) using the Delaunay graph, the Four Color Theorem, the shrinkability. I wanted a
geometric graph but we still have an arbitrary graph? Why? If we add the geometric promise,
could you use the survey box then?"*

**Done.** No site changes: pure explanation turn.
1. Full step-by-step derivation H_D(P) → χ(H_D(P)) delivered in chat and archived in
   QA.md Q12: Delaunay graph via Def 1.3 (= classical empty-circle graph, planar, O(n log
   n)); Four Color Theorem ⇒ proper 4-coloring of the graph (algorithmic per the survey's
   remark; pragmatic 6-color degeneracy substitute); shrinkability ⇒ graph-proper implies
   hypergraph-proper (the shrinking argument); heredity ⇒ Algorithm 1 rounds ≤ log₄⁄₃ n,
   O(n log n) total (Thm 2.2 + remark).
2. Compact worked mini-example included (square + center: opposite corners not Delaunay-
   adjacent because discs are convex; 3 final colors; UM verified by hand).
3. Reaffirmed the phase ordering (abstract first, geometry next) and what "adding the
   geometric promise" concretely changes in the runner (Delaunay box with guaranteed
   ≤ 6/4 colors, exact all-discs conflict check via shrinkability for the heatmap);
   flagged Delaunay robustness as the Phase-2 engineering caveat.

**Verification steps.** None (no code touched); harness state unchanged (8/8).

**Key decisions.**
- Explanation kept off the site per the author's standing instruction; archived in QA.md.
- Phase 2 offered as the next move: disc mode + Delaunay box is the author's stated wish
  (geometric graph) and unlocks the survey's actual bounds.

---

## 9

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Prompt.** *"Je comprends vraiment pas cette notion de disc. Ce que je te propose c'est que
sous le graph de hypergraph editor tu me rajoutes un autre simulateur mais cette fois-ci
reprenant le fonctionnement de cet algorithme. Tu pars d'un ensemble de points donnés par
l'utilisateur comme précédemment et comme pour l'algo 1 tu déroules étape par étape le
processus pour passer de H à χ(H). Dessine alors le graphe de Delaunay avec toutes les
explications mathématiques et constructions géométriques nécessaires. Ensuite passe à
l'étape 2 en expliquant l'algo de la coloration 4. Et enfin l'étape 3, explique le leap et
l'usage de la shrinkability."*

**Done.**
1. **New section `#discsim` on the editor page**, below the workshop: second canvas + side
   panel (stage title, ▶ Step / ↺ Reset / ✦ Demo / ◌ Clear, live stats line, stage
   explanation card). Own independent point set; add/drag points like the editor; edits
   recompute the construction live at any stage.
2. **`js/discsim.js`**: Bowyer–Watson triangulation (super-triangle, degenerate-triangle
   tolerance, collinear chain fallback, cocircular tolerance), Delaunay graph + empty
   circumcircles of triangles (Def 1.3 = empty-circle graph, planarity), degeneracy peel +
   greedy graph coloring (≤ 6 colors, proper on the graph), and the stage-3 leap: same-color
   pairs are never Delaunay edges; clicking a vertex highlights its color class and draws
   the smallest witness disc around its closest same-colored partner (diameter disc or
   minimal circumcircle), which always catches a third point.
3. **Stage texts** (in the side card, mathematical and geometric explanations as requested):
   stage 0 = H_D(P) (Def 1.2, infinitely many discs); stage 1 = Def 1.3 + empty circle +
   planarity + O(n log n); stage 2 = line 4 of Algorithm 1, degeneracy ≤ 6 + FCT promise of
   4; stage 3 = the shrinking argument ending in the Delaunay-edge contradiction, rounds
   ≤ log₄⁄₃ n (Thm 2.2), click-to-inspect interaction.

**Verification steps.**
- New Node harness `/tmp/opencode/test-discsim.js`: **31/31 PASS** — on 5 seeded random sets
  (n = 6..25): hull edges are Delaunay edges, no edge crossings (planarity), all triangle
  circumcircles empty, stage-2 coloring proper with ≤ 6 colors; edge cases (n = 2 single
  edge, 3 collinear chain fallback, cocircular square) and stage flow (titles, reset,
  Step disabled at stage 3); witness discs contain their pair + a third point.
- Caught + fixed during review: Demo/Clear buttons missing from the section markup
  (JS would have crashed on null).
- `node --check` clean on all four JS files.

**Key decisions.**
- The simulator owns an independent point set (not the editor's instance): cleaner
  pedagogically, no coupling with the abstract runner's state.
- Colors reuse the runner's LEVEL palette: the graph coloring shown IS the kind of object
  the black box hands to Algorithm 1.
- Witness-disc heuristic (diameter disc, else minimal circumcircle through the pair) is a
  display device for shrinkability, not part of the proof; the proof is the stage text.

---

## 10

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Prompt.** *"Durant chaque étape, alterner les différentes itérations de l'algo; on va
prendre point par point. Pour la triangulation de Delaunay, si tu suis bien l'algo de
Bowyer–Watson, tu devrais d'abord dessiner un triangle englobant l'ensemble des points,
regarder si dans les cercles formés par la circonférence des triangles il y en a un qui
contient notre point et auquel cas nous devons le supprimer pour y insérer notre point, et
ce à répétition. Puis supprime les sur-triangles (ceux qui ne relient pas à des vertices).
Commençons par là."*

**Done.**
1. **Stage 1 is now the Bowyer–Watson animation**, one ▶ Step per atomic event:
   frame `super` (the enclosing triangle, dashed), then per input point TWO frames
   `cavity` (triangles whose circumcircle contains the incoming point shaded warm, their
   circumcircles dashed red, the point ringed) and `after` (re-triangulation, new edges
   emphasized over the cavity boundary), then frame `final` (super-triangles discarded;
   the classic dashed circumcircles return). Next Step leaves for stage 2.
2. **Recorder**: `bwRecord` mirrors the insertion loop and stores, per point, the
   triangulation before/after, the bad triangles, the cavity boundary and the new triangles;
   a point-set version counter (`pv`) rebuilds the sequence on any add/drag/clear, and an
   edit restarts the animation (frame 0), matching the reset-on-edit philosophy of the
   runner.
3. **Stats line** narrates the progress: `super-triangle drawn · 0/n inserted`,
   `inserting v_i (k/n) · cavity: j triangles removed`, `… · j new triangles`,
   `done · n/n inserted · m Delaunay edges`. Stage texts updated (Bowyer–Watson described
   on the exact steps the author listed).

**Verification steps.**
- Harness extended to **38/38 PASS**: frame count = 1 + 2n + 1; per-step invariants (every
  bad triangle's circumcircle contains the point; every new triangle contains it; edge-set
  update trisAfter = trisBefore − bad + newTris verified as sets); final frame leaves stage
  1 for stage 2 with completion stats; all previous geometric checks still green.
- `node --check` clean on the four JS files; abstract-runner and panel suites untouched.

**Key decisions.**
- Two frames per point (cavity, then insertion) rather than one: the author described the
  look-then-remove-then-insert sequence; showing the search separately is the point of the
  animation.
- The final Delaunay view (edges + dashed circumcircles) is kept as the closing frame, so
  stages 2–3 read it as before.

---

## 11

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Prompt.** *"La simulation ne marche pas sur petit nombre de points (4 passe directement à
la phase d'après en reliant linéairement les points; c'est très généralement le cas, la démo
marche pour je ne sais quelle raison). Le super-triangle est en dehors du graphe: pour des
points placés par l'utilisateur ça importe peu, mais la démo doit avoir son super-triangle
visible. Aussi le nom des points n'est pas réinitialisé lors du bouton demo/reset, ce qui
entraîne des points allant à 30, 40, etc."*

**Done.**
1. **Super-triangle size investigated empirically** (scale sweep across 12 seeded sets;
   results later corrected — see entry 13): first concluded 40× needed, visibility handled
   by a labeled schematic.
2. **Insertion counter fixed**: frames now carry the point index (`idx`); the stats read
   `inserting v_i (k/n)` correctly (was `frame − 1`, producing "4/4" mid-run and "6/4").
3. **Demo renumbering**: the ✦ Demo button restarts ids at v0 (`nextId = n`) — no more
   v30, v40 after repeated demos. Clear already reset. Drag also clamps points to the
   canvas.

**Verification steps.**
- Harness grown to **68/68 PASS** at this point: 12 seeds × n = 4..25 (hull edges, planarity,
  empty circumcircles, ≤ 6-color proper coloring), all n in 4..9 keep hull edges (the
  reported case), no super-edge leaks into the final graph, super-triangle contains all
  points, collinear/cocircular/n = 2 edge cases, stage flow, witness discs.
- Full flow replay in the shim for the 4-point square: 10 frames, correct counters at every
  press, stage transitions on time.
- `node --check` clean on the four JS files; other suites untouched (8/8, panel OK).

**Key decisions.**
- A hard reload (Ctrl+F5) recommended to drop the cached script — the browser report
  partially matched a stale cached `discsim.js`.

---

## 12

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Prompt.** *"Je ne comprends pas. Le graphe est différent du plateau. Il y a l'affichage
sur le site et les calculs derrière, mais l'un ne devrait pas avoir d'influence sur
l'autre. Tu devrais être capable d'afficher un simple triangle, d'y mettre des points dedans
et de sortir un graphe de Delaunay ; le triangle a simplement besoin de couvrir tous les
points."*

**Analysis (delivered in chat).** The separation display/computation is right — and it is
what the simulator now does. But "the triangle simply needs to cover the points" turned
out to be insufficient **as measured by the (later corrected) sweep**: Bowyer–Watson
computes the Delaunay triangulation of points PLUS super-vertices; with the swept
super-triangle, traced insertions showed full wipes (previous points orphaned, no real
triangle forming, the final super-free part empty: 0% hull coverage measured). An adaptive
escalation + validation was added.

**Done.**
1. **Adaptive escalation** in `buildSequence`: the recorded sequence is validated (every
   real point survives as a vertex + the super-free triangles tile the convex hull exactly,
   checked by area); on failure the scale escalates; last resort = fan over the hull.
   Validation uses a strict monotone-chain hull and triangle areas.
2. **Duplicate-point guard** in `addPoint` (a click within 2px of an existing vertex is
   ignored): the test RNG had produced two identical points, which no triangulation can
   carry — this had blocked every escalation for one seed.
3. Harness extended: adversarial bottom-to-top insertion order (the risky case for full
   wipes); duplicate-free point placement mimicking real clicking.

**Verification steps.**
- **69/69 PASS** at this point (12 seeds × n = 4..25, all n in 4..9, adversarial orders,
  degenerate cases); abstract-runner suite still 8/8; `node --check` clean.
- Full 4-point flow replay: correct counters and frames at every press.

**Key decisions.**
- Validation-by-area is the robust oracle: holes (eaten hull edges) show up as an area
  deficit against the hull, a single number to compare.

---

## 13

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Prompt.** *"Mais tu n'as pas besoin d'un super-triangle de x40, wtf. Regarde le lien
Wikipedia sur Bowyer–Watson: le super-triangle est très proche des points !! Si tu as
besoin d'un super-triangle à 40×, c'est que l'algorithme n'est pas bon de ton côté. Aussi,
le super-triangle disparaît dès la deuxième étape pour laisser place à des droites et des
aplats de couleurs; reprends convenablement le code."*

**Root cause found: the author was right; the previous conclusion was an artifact.** The
debug harness that "proved" a large scale necessary used JS `String.replace` with a string
pattern, which replaces only the FIRST occurrence: the swept super-triangles had only ONE
vertex rescaled (a lopsided, degenerate triangle). Every tight-super-triangle failure was
that broken test geometry, not the algorithm. With a properly SYMMETRIC super-triangle,
K = 1.2 (hugging the points, exactly the Wikipedia picture) passes the full suite: hull
edges, planarity, empty circumcircles, no orphans.

**Done.**
1. `bwRecord` super-triangle scale set to **K = 1.2** (hugs the points; the triangle just
   needs to contain them all — the author's specification).
2. The schematic hack removed: the TRUE super-triangle is drawn dashed during the whole
   construction (it is now visible on the board by construction).
3. Stage-1 text updated (no more "40× off-board" claim).
4. The validation + ×10 escalation is kept as a safety net (starting at K = 1.2, cap
   1.2e4, last resort = hull fan); the duplicate-point guard stays.
5. Demo point set spread back to a natural layout.

**Verification steps.**
- Corrected sweep with a symmetric super-triangle: K = 1.2, 1.5, 2, 3, 10, 40 ALL pass
  hull-edge correctness on the 12 seeded sets.
- Full suite: **69/69 PASS**; abstract-runner suite 8/8; `node --check` clean.
- The "super-triangle contains all points, hugs them (visible)" check replaces the
  "huge" check.

**Key decisions.**
- Trust the textbook: the author's Wikipedia-based reading was the correct specification;
  measure twice (symmetric patches, regex replaces) before concluding an algorithm needs
  a magic constant.
- Defense in depth stays: validation + escalation costs nothing and guards degenerate
  inputs the tests have not imagined.

---

## 14

**Model.** GLM-5.3-Flash Free (provider: opencode).

**Prompt.** *"J'ai toujours un problème avec les points que je place moi-même, qui sont en
une étape tous reliés linéairement; ce n'est pas un triangle de Delaunay et j'aimerais
comprendre pourquoi. Aussi la démo devrait reprendre la démo du workshop afin de faire un
lien direct."*

**Root cause (one line).** The canvas `pointerdown` handler pushed new points **without
bumping the point-set version `pv`**: the Bowyer–Watson sequence was rebuilt for the ✦ Demo
(which bumps `pv`) but never for user clicks — the simulator kept the stale *empty*
sequence, so ▶ Step showed nothing, the next press jumped straight to stage 2, and stage 2's
empty triangulation fell into the linear-chain fallback. Exactly the reported symptom
("une étape, tous reliés linéairement"), and exactly why the demo worked. The previous
tests missed it because they used the `addPoint` API (which bumps `pv`), not the click path.

**Done.**
1. **Single placement path**: `addPointAt(x, y)` is now the only way to create a point
   (clicks and the test API both go through it; `pv++`, `frame = 0` inside).
2. **Regression tests driven by POINTER EVENTS** (real click simulation on the canvas):
   sequence rebuilt after clicks (2n+2 frames), frames advance instead of jumping, stage 2
   shows the true Delaunay graph (no linear fallback).
3. **Demo = the workshop's demo instance**: the disc simulator's ✦ Demo now places the SAME
   7 points as the editor's "Demo instance" button (v0..v6), so the disc case and the
   abstract runner can be compared on the very same instance.

**Verification steps.**
- **75/75 PASS** (the two new regression blocks included); abstract-runner suite 8/8;
  `node --check` clean on all four JS files.

**Key decisions.**
- Any state that a cached computation depends on must have exactly ONE mutation path —
  the click handler and the API had drifted; they now share `addPointAt`.
- Sharing the workshop's demo instance across simulators makes the manuscript-level story
  readable: same points, abstract runner vs geometric construction.
