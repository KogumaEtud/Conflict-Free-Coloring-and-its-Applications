# Q&A log — design questions (kept OFF the site, per author's request)

Answers to questions raised during development. The site itself never displays these.
Model used for each session is recorded in `AiJournal.md`.

---

## Session 1 — 2026-11-10

### Q1. Can this be set up in 2D on a plane?

**Yes — and it is exactly the survey's setting.** Two flavors must be distinguished:

- **Abstract hypergraph** (what the editor builds today): vertices are points of ℝ², and a
  hyperedge is any non-empty subset of V drawn as a free loop. Every `E ⊆ 2^V \ {∅}` is
  realizable this way — the loops are just drawings, the data stores only vertex sets.
- **Geometric hypergraph** (the survey's "range space" `H_ℱ(P) = (P, {P ∩ r : r ∈ ℱ})`):
  hyperedges are *derived* from actual geometric ranges (disks, axis-parallel rectangles).
  Geometry decides which hyperedges exist — e.g. with disk ranges, `{p, q}` is a hyperedge iff
  some disk contains exactly p and q (i.e. p, q are Delaunay neighbors, Def. 1.3).

Algorithm 1 is fully general and consumes the abstract form; geometry only enters its
auxiliary-coloring black box. The plan: abstract editor now, geometric range tools later on
the same canvas.

### Q2. Is the size of hyperedges fixed for all hyperedges of a hypergraph?

**No.** By Def. 1.1 a hyperedge is any non-empty subset of V: sizes range from 1 to |V| and
typically *mix* within one hypergraph. A fixed size is the special case called a **k-uniform**
hypergraph (simple graphs are the 2-uniform case). Geometric instances mix sizes naturally:
one disk catches however many points fall inside it. Two facts from the paper exploit this:
singletons are trivially conflict-free, and shrinkability (§1.3) guarantees that a disk
holding ≥ 2 points always contains a 2-point disk — which is why the 2-element hyperedges
(the Delaunay graph) carry so much of the theory.

---

## Session 2 — 2026-11-10

### Q3. The paper says geometric hypergraphs are what is studied for the rest of the paper.
### What does switching to them imply? Should I add a `<select>` for the range shape?

**What it implies.**

1. **Realizability constraint.** The user no longer *declares* hyperedges; they draw *ranges*,
   and the hyperedges are the intersections `P ∩ r`. Arbitrary subsets become unreachable (you
   cannot enclose any 5 chosen points with one disk). The instance's structure is now dictated
   by geometry — that is the paper's whole point, and where its theorems come from.
2. **Structure theorems kick in.** For disks: the Delaunay graph (Def. 1.3), the shrinkability
   property, planarity ⇒ constant-color auxiliary coloring, hereditary colorability. These are
   *exactly* the ingredients that make the O(log n) upper bound work. A purely abstract
   hypergraph has none of these guarantees in general.
3. **Finite representation of infinite hyperedges.** With "all disks" as range family there
   are infinitely many ranges; you can never enumerate them. Algorithms and verification must
   work on finite structure instead (the Delaunay graph): verifying that *every* disk is
   conflict-free reduces to checking the 2-point disks (shrinkability), i.e. the Delaunay
   edges. This is what will make the Phase-2 checker feasible.
4. **UI implication.** In geometric mode the tools change: instead of a loop/lasso you get a
   *disk tool* (click center, drag radius; or three-point circle) and hyperedges recompute
   live as points or ranges move. A "loop" tool no longer makes sense in that mode.

**`<select>` tag: not yet.** If two range families coexisted (disks *and* rectangles), a mode
selector would be the natural UI. But the project now focuses on the wireless scenario where
ranges are disks only (see Q4), so a selector would advertise a choice that does not exist.
Recommendation: add the disk tool in Phase 3; reintroduce a selector (Abstract / Disk /
Rectangle) only if the rectangle comparison is reinstated as an appendix.

### Q4. Can we focus on the Wireless Networks problem, so ranges are disks only?
### I assume Algorithm 1 alone will not suffice for the interference problem.

**Disks only: yes, and it is the right focus.** The clean wireless model (survey §1.2.1):
antennas = points (transmitters), each covering a disk; clients = any point of the plane.
Requirement: every covered client is served by some covering antenna whose frequency is unique
among the antennas covering it.

**The formal reduction.** That requirement is exactly a conflict-free coloring of the points
(the antenna sites) with respect to **all disk ranges**: assign frequencies to the centers so
that the coloring is CF for `H_D(P)`. Even et al. (survey Thm. 5.1, part 2) show the strong
form: one UM-coloring of the centers w.r.t. *all* disks makes the assignment
"disk d gets the color of its center" valid for **every radius r simultaneously**. So the
site does not even need to fix a coverage radius: color the stations once, and any client
anywhere is served. (If clients are restricted to finitely many known locations, fewer colors
can suffice — a relaxation the survey studies as k-CF; out of scope.)

**Is Algorithm 1 enough? Almost — it is the skeleton, not the muscles.**

- *Alone, no.* Line 4 of Algorithm 1 ("find a proper coloring with few colors") is a black
  box. For arbitrary hypergraphs there is no good general choice — the framework is vacuous
  without it.
- *With the disk machinery, yes.* For disk ranges the black box is the proper coloring of the
  **Delaunay graph** of the remaining points: it is planar, hence 6-colorable by degeneracy
  (and 4-colorable by the Four Color Theorem — survey Thm. 2.1/2.2, giving `log₄⁄₃ n`). The
  recursion then yields the O(log n) UM-coloring of Even et al. — the known constructive
  solution to this exact frequency-assignment problem. Building that black box (Bowyer–Watson,
  robustness, degeneracy coloring) is precisely Phase 2.
- *What it still does not give:*
  1. **Optimality.** Computing the minimum number of frequencies is NP-hard (Even et al.,
     survey §5). Our result is an O(log n)-approximation; on the ⌊log₂ n⌋+1 witnesses
     (Prop. 1.2 preset) we can measure how close to optimal it lands.
  2. **Online setting.** Antennas inserted over time need the online algorithms of §5.2 —
     explicitly out of scope (proposal: static point sets).
  3. **Per-antenna heterogeneous radii.** Coloring the *disk family* (vertices = disks) is
     also O(log n) (survey §2.1) but goes through a different reduction (3D half-spaces) and a
     4-coloring of disc hypergraphs — heavy for a POC, and unnecessary thanks to the
     Thm. 5.1(2) trick above.

**Consequence for the plan.** Rectangles are demoted from core scope to an optional appendix
(the proposal lists disks-vs-rectangles as a research focus; a small rectangle appendix keeps
that promise without derailing the wireless storyline).

---

## Session 3 — 2026-11-10

### Q5. When I draw a square of points with one point at the center and loop all five, the
### resulting hyperedge is rendered as a square outline that does not "touch" the center point.
### Is this a bug?

**No — it is the intended rendering, and it reflects the mathematics.** The stored hyperedge is
the *set* `{v0, v1, v2, v3, v4}` (Def. 1.1); the blob is a derived drawing of the **convex
hull** of that set. The center point is *inside* the hull, so it does not influence the
outline — but it *is* enclosed by the fill, it *is* counted in the `|e| = 5` label, and it
*is* part of the hyperedge. Formally: the hull of a set with interior points is determined by
its extreme points only.

Two remarks:
- The drawn loop (your square) was only an input gesture; the hyperedge never stored the
  loop's shape — same set-semantics as before. In geometric mode (Phase 3) ranges become real
  drawn disks, and the same rule applies: a disk's identity does not depend on where its
  interior points sit.
- If the subtle fill makes enclosure hard to read, that is a *display* concern, not a data
  one. Mitigations chosen: the `|e|` label counts all members, and the step-by-step runner
  colors pruned vertices directly on the dots — membership becomes visible exactly when it
  matters.

### Q6. The "|e| average" in the Instance panel seems unnecessary — unless it matters later
### in the paper.

**Agreed — removed.** Nothing in the survey's analysis uses the average hyperedge size: the
color-count analysis (Thm. 1.5) is driven by the auxiliary number of colors and the pruning
ratio, not by average edge sizes. The average is replaced by the **singleton count**, which
does connect to the theory: a singleton hyperedge is trivially conflict-free (its lone vertex
is unique), and singletons are the size-1 endpoint of the "sizes are not fixed" discussion
(Q2). The panel now shows |V|, |E|, |e| min–max, singletons.

---

## Session 5 — 2026-11-10

### Q7. The number of steps displayed in the Algorithm 1 card: it is recalculated on every
### point addition since it equals log(n), with n the number of points — isn't it?

**Almost, but not quite — it is an upper bound, not an equality, and it is not a function of
n alone.** The survey says it precisely (§1.3, analysis following Theorem 1.4): the number of
colors used by Algorithm 1 *is* the number of iterations (prune rounds), and it "depends on
the black-box auxiliary coloring provided in step 4". If round *i* uses an auxiliary coloring
with C<sub>i</sub> colors on |V<sub>i</sub>| remaining vertices, the pigeonhole principle
prunes at least |V<sub>i</sub>|/C<sub>i</sub> vertices, so after *l* rounds at most
|V|·Π(1 − 1/C<sub>i</sub>) vertices remain. Hence:

- If C<sub>i</sub> = 2 at **every** round: at most **⌊log₂ n⌋ + 1** rounds — the survey's
  headline bound. This is the special case, not the rule.
- For disks the black box is the 4-coloring of the Delaunay graph (C = 4): the bound becomes
  **log₄⁄₃ n** (survey §2) — a constant factor above log₂ n.
- In the abstract editor the greedy black box may use different C<sub>i</sub> per round, and
  the *actual* count also depends on how the vertices split into classes each round — two
  instances with the same n can need different numbers of rounds.

Consequence for the panel: it displays the **actual** step count (which is why it can only
count rounds as they happen). It is nevertheless "recalculated on every point addition" in
the sense you want: any structural edit resets the run, so the counter returns to 0 and
recounts as you step through. The theoretical guarantee worth remembering: the count is
always O(log n), and ≤ ⌊log₂ n⌋ + 1 whenever the auxiliary coloring needs only 2 colors.

---

## Session 6 — 2026-11-10

### Q8. The design note is about the decision to have geometric hyperedges here, represented
### by their convex hull for clarity — correct me if that's not the case.

**Essentially yes, with one refinement worth keeping precise.** The hyperedge itself is
*not* geometric: it remains the abstract set <span class="math">{v₁, v₂, …}</span> of
Definition 1.1 (the data model stores sets, never shapes). What is geometric is only the
**drawing** chosen for it: the convex hull of that set, with a light interior fill, because
it is the clearest closed region for an arbitrary finite point set. So the right formulation
is: *abstract hyperedges, rendered geometrically by their convex hull for clarity*. That
distinction is exactly what the new hover tooltip on the canvas now states, and why the
word "hyperedge" is underlined in the design note: the region must never be mistaken for
the hyperedge itself. (When real geometric ranges arrive in Phase 3, disks will be drawn
as disks, and the same rule will hold: a point inside the disk is a full member.)

The displayed step count was also changed following Q7: the card now shows the a-priori
upper bound in the form `O(log n) ~ ⌊log₂ n⌋+1 steps max`, recalculated from n on every
structural edit (the harness verifies on 40 random instances that the actual count never
exceeds this bound).

---

## Session 7 — 2026-11-10

### Q9. Explain here (not on the site) how this auxiliary coloring is actually computed.

**Goal.** Line 4 of Algorithm 1 needs, at each round, a *proper* coloring of the current
induced hypergraph: every hyperedge containing ≥ 2 of the remaining vertices must receive
at least two different auxiliary colors. Nothing stronger is required by the proof of
Theorem 1.4. The runner computes one greedily, in three steps.

**(1) The 2-section graph.** Build a graph G on the remaining vertices: u and v are joined
iff some current hyperedge contains both. Any proper coloring of G is automatically a proper
coloring of the hypergraph: if a hyperedge e with |e ∩ V| ≥ 2 were monochromatic, two of its
vertices would be adjacent in G and share a color, contradicting G's properness. G is only
used to *order* the vertices (see (2)); the coloring itself works directly on the hypergraph,
which is less conservative than coloring G and yields fewer classes.

**(2) The degeneracy order.** Compute a smallest-last elimination order: repeatedly remove a
minimum-degree vertex of G (ties broken by the smallest id, so the run is deterministic).
This is a structure-aware order: it processes tightly constrained vertices late, which keeps
the greedy's forbidden sets small. Standard theorem: greedy coloring in the *reverse*
elimination order never needs more than degeneracy + 1 colors on G.

**(3) Greedy with monochromaticity avoidance.** Process the remaining vertices in that order.
When vertex v is reached, look at every current hyperedge e containing v (intersected with
the remaining set): if all the *other* vertices of e are already colored and all share the
same color c, then c is forbidden for v. Assign v the smallest allowed color.

**Why the result is proper (one-line induction).** A hyperedge can only *become*
monochromatic at the instant its last vertex is colored, and that is exactly the situation
the rule detects and forbids. Hence no hyperedge is ever monochromatic. Termination is
trivial: each hyperedge containing v forbids at most one color (the unanimous color of its
other members), so v always has some allowed color.

**Why the largest class.** The classes of this auxiliary coloring partition the remaining
vertices; by pigeonhole the largest class V′ has |V′| ≥ |V|/C where C is the number of
classes. Pruning the largest class each round is what makes the number of rounds logarithmic
(Q7). The class members pairwise need not share a hyperedge only in the 2-section
instantiation; what Theorem 1.4 requires is merely properness, which (3) guarantees.

**Cost.** For each vertex, scan the hyperedges containing it: about O(Σ|e|) per vertex,
trivial at this project's scale (tens of points, dozens of hyperedges).

**Phase 2 upgrade (the survey's geometric route).** For disk ranges the black box becomes the
Delaunay graph of the remaining points: planar, so degeneracy ≤ 5 and 6 colors always
suffice; and by shrinkability, any disk containing ≥ 2 points contains a Delaunay edge, so a
Delaunay-proper coloring is hypergraph-proper. Far fewer auxiliary colors → larger pruned
classes → a sharper round bound (log₄⁄₃ n with the 4-coloring, §2 of the survey).

**Site changes that followed the same feedback.** The "Reading the figure" section was
removed; the convex-hull explanation moved into a hover tooltip on the underlined
"Hyperedges" panel title (no hover menu on canvas hyperedges anymore); auxiliary color boxes
disappeared from the χ line (classes remain, largest in bold); χ / V′ / V \ V′ lines got a
hanging indent so wrapped continuations are shifted right.

### Q10. I didn't understand where the algorithm came from, so I went to look in the survey
### and it talks about a black box. Where can I find the meaning of this black box in the
### paper?

**The literal occurrence:** the proof of **Theorem 1.4**, in **§1.3 "A General Conflict-Free
Coloring Framework"** (right after Algorithm 1): *"Formally, Algorithm 1 is not well defined
as its output depends on the auxiliary coloring of step 4 of the algorithm. Nevertheless, we
regard step 4 as given to us by some 'black' box and we treat this aspect of the algorithm
later on."*

So the black box is **line 4 of Algorithm 1**: "find a proper coloring χ of the induced
sub-hypergraph H(V) with 'few' colors". The paper's point: the framework is stated
*independently of how that coloring is computed*. Correctness (the UM property) holds for
**any** proper auxiliary coloring, whatever its origin; only the number of final colors
depends on the box's quality. Where to read the three facets:

1. **The informal idea** — the paragraph introducing Algorithm 1 in §1.3: find a proper
   coloring with very few colors, give the largest color class the final color 1, discard,
   recurse.
2. **The quantitative requirement** — the paragraph after the proof of Thm 1.4 (the one with
   the C<sub>i</sub> analysis, cf. Q7) and **Theorem 1.5**: if every induced sub-hypergraph
   H′ admits a proper coloring with ≤ k colors (the requirement is *hereditary*), then
   χ<sub>um</sub>(H) ≤ log<sub>k/(k−1)</sub> n. This is the formal contract the black box
   must satisfy: k colors, on every induced sub-hypergraph.
3. **The instantiation for discs** — **§2.1.1**: Theorem 2.1 (χ(H(D)) ≤ 4, via the planar
   Delaunay graph + Four Color Theorem; see also Def. 1.3 and the "two crucial properties"
   mentioned at the start of §1.3: large independent set in the Delaunay graph, and
   shrinkability), then **Theorem 2.2**: plugging that four-coloring into line 4 at every
   prune step gives χ<sub>um</sub>(H(D)) ≤ log₄⁄₃ n. That is the black box our Phase 2 will
   use for the wireless-disc storyline; the abstract runner uses a generic greedy box
   instead (cf. Q9).

---

## Session 8 — 2026-11-10

### Q11. I still don't understand after reading Theorems 1.5, 2.1 and 2.2. Those just give
### upper bounds, not the algorithm. And where does the greedy algorithm come from anyway?

**You are reading it right — those theorems are not algorithms.** The survey is a math
survey: its contribution is *bounds*, organized in three layers, only one of which is
algorithmic.

**Layer 1 — the skeleton (Algorithm 1, §1.3).** This is the only pseudocode in the story,
and it is fully specified except for line 4 ("find a proper coloring χ of H(V) with few
colors"). Everything around it — increment, take largest class, assign final color i, prune
— is explicit.

**Layer 2 — the contract (Theorem 1.5).** Not an algorithm: a *guarantee about Algorithm 1's
output* given any box meeting the contract. If every induced sub-hypergraph admits a proper
coloring with ≤ k colors, then the skeleton terminates within log<sub>k/(k−1)</sub> n
rounds. It says: *IF* you can always color properly with few colors, *THEN* the recursion is
logarithmically short.

**Layer 3 — the box constructions (existence results).**
- *Arbitrary hypergraphs: the survey gives no construction, on purpose.* Deciding whether a
  hypergraph even admits a proper 2-coloring is NP-complete, so "compute few colors
  properly" is NP-hard in general. The trivial box — one distinct color per vertex — is
  always correct but prunes a single vertex per round (n final colors), which is why the
  contract says "few". Hence for arbitrary H the survey can only *assume* the box.
- *Discs: a genuine construction exists (§2.1.1).* Theorem 2.1 (χ(H(D)) ≤ 4) is proved via
  the Delaunay graph: G(H(D)) is planar, so the Four Color Theorem gives a proper 4-coloring
  of G; and any disc containing ≥ 2 points contains an edge of G (shrink the disc until
  exactly 2 points remain — that pair is a Delaunay edge; this is shrinkability), so the
  same two points differ in color and no P ∩ d is monochromatic. The survey's remark after
  Theorem 2.1 notes the Four Color coloring is *algorithmic* (linear time). Combine with
  Layer 1: Theorem 2.2 (≤ log₄⁄₃ n rounds) is then constructive end-to-end for discs.

**Where our greedy comes from: it is not in the paper — it is my implementation.** The
editor lets you draw *arbitrary* hypergraphs, for which the survey's Delaunay box does not
apply and no efficient box is known. Since Theorem 1.4 holds for *any* proper auxiliary
coloring, line 4 only needs *some* correct procedure; the runner fills it with the simplest
correct one (2-section degeneracy order + smallest color that does not complete a
monochromatic hyperedge; correctness by the last-colored-vertex induction, quality is a
heuristic — cf. Q9). In Phase 2, disk mode replaces it with the paper's box: proper coloring
of the Delaunay graph of the remaining points (planar ⇒ ≤ 6 colors by degeneracy; 4 with the
FCT), which is when the survey's bounds genuinely bind.

---

## Session 9 — 2026-11-10

### Q12. Are we in the disc case? Explain step by step how to get from H to χ(H) using the
### Delaunay graph, the Four Color Theorem and shrinkability. Also: I wanted a geometric
### graph but we still have an arbitrary one — why? And if we add the geometric promise,
### could we then use the survey's box?

**Are we in the disc case?** Not yet. The current editor builds *arbitrary* abstract
hypergraphs H = (V, E) (raw sets, Def 1.1). The disc case (instances H_D(P) = points vs
discs, the wireless storyline) is **Phase 2** of PLAN.md — planned, not yet built.

**Step by step, H → χ(H) in the disc case (the survey's box, §2.1.1):**

1. **The instance.** Points P in the plane; hyperedges are P ∩ d for every disc d. Proper
   coloring: no disc containing ≥ 2 points may be monochromatic, i.e. every color class S
   must satisfy: no disc d with P ∩ d ⊆ S and |P ∩ d| ≥ 2.
2. **Build the Delaunay graph G(H_D(P))** (Def 1.3: the graph of 2-element hyperedges). For
   discs, {u, v} is a 2-hyperedge iff some disc contains u, v and no other point — the
   classical *empty circle* condition, i.e. the Delaunay graph of computational geometry.
   Built in O(n log n) (Bowyer–Watson). It is **planar** (straight-line Delaunay
   triangulation; the empty-circle property forbids crossing edges).
3. **Color the graph with the Four Color Theorem.** Planar ⇒ a proper vertex 4-coloring
   exists, and the survey's remark states the FCT coloring is *algorithmic* (linear time).
   Pragmatic substitute: a 6-coloring by greedy degeneracy (planar ⇒ some vertex has degree
   ≤ 5) — the guarantee becomes 6 colors instead of 4.
4. **The leap, via shrinkability: graph-proper ⇒ hypergraph-proper.** Take any disc d with
   |P ∩ d| ≥ 2 and suppose all its points share color c. Shrinkability (survey §1.3): there
   is a disc d′ with d′ ∩ P ⊆ d ∩ P and |d′ ∩ P| = 2, say {u, v}. Both are color c. But
   {u, v} = d′ ∩ P is a 2-element hyperedge, so u, v are adjacent in G(H_D(P)) — adjacent
   vertices with the same color: contradiction. So the 4-coloring of the Delaunay graph is
   a **proper coloring of the hypergraph** with k = 4. (Survey's phrasing: "any disc
   containing at least 2 points also contains an edge of G(H)".)
5. **Feed Algorithm 1.** Remaining points P′ again form a point-vs-discs hypergraph (the
   family is hereditary), so step 4 of Algorithm 1 can use this box at every round: largest
   class (≥ |P′|/4, the "large independent set" property) gets final color i and is pruned.
   Rounds ≤ log₄⁄₃ n (Thm 2.2); total time O(n log n) (survey's remark).

Mini-example (square + center). Delaunay graph: the 4-cycle of corners plus 4 spokes to the
center; opposite corners are NOT adjacent: any disc containing two opposite corners also
contains the center (discs are convex, hence contain the whole segment), so no *empty* disc
witnesses that pair. Color the graph: center = A, corners = B, C, B, C (3 colors). Proper
for the hypergraph: any disc with ≥ 2 points contains a Delaunay edge whose two colors
differ ✓. Algorithm 1 then prunes {v0, v2} (color 1), then {v1, v3} (color 2), then the
center (color 3): 3 final colors, and every disc's maximum is unique.

**Why the editor is still arbitrary.** Nothing was dropped: PLAN.md orders the work so that
the framework (Def 1.1 + Algorithm 1) is verified on raw sets first, because geometry only
lives *inside* the black box; the geometric layer (disc range tools, robust Delaunay,
incircle predicates) is the next phase. Building it before the framework was verified would
have made debugging harder.

**If we add the geometric promise — can the survey box be used? Yes, exactly as in §2.1.1.**
With a point-set + disc-ranges editor mode, the runner's black box changes from
"2-section + greedy" to: build the Delaunay graph of the remaining points (O(n log n)),
properly color it with ≤ 6 colors (greedy degeneracy on the planar graph — guaranteed, not
just heuristic) or 4 (FCT algorithm), then prune the largest class. The guarantee becomes
true (≤ 6 or 4 auxiliary colors, always) instead of heuristic, rounds ≤ log₆⁄₅ n (or
log₄⁄₃ n), and the same shrinkability makes the all-discs conflict check exact: a coloring
is conflict-free for ALL discs iff every 2-point disc (Delaunay edge) has a unique maximum —
O(n) checks, which powers the planned green/red heatmap. Main engineering caveat: Delaunay
robustness on cocircular/colinear points (deterministic tie-breaking, per PLAN.md).
