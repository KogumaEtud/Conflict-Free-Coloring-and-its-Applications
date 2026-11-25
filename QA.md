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

---

## Q13. Why add range tools at all? What is H = H_D(P) again?

**H_D(P)** is the hypergraph *induced* by the point set P with respect to discs (survey
Def 1.2): the vertices are the points of P, and the hyperedges are **all** the sets
P ∩ d obtained by intersecting P with a disc d. Read in the wireless model (§1.2.1): a
hyperedge = "the group of clients a single antenna (one disc) could cover at the same
time". A conflict-free coloring = one frequency per point such that in every such group,
some frequency appears exactly once.

**Why the site needs range tools**: the abstract editor builds *arbitrary* hypergraphs,
which is perfect for learning the framework but is not the paper's object of study. The
survey's theorems (Delaunay graph, shrinkability, χ_um ≤ log₄⁄₃ n) are true only for
*geometric* hypergraphs — specifically for H_D(P). Adding disc tools (place points, draw
discs; hyperedges maintained automatically as discs and points move) is what turns the
site's instances into genuine H_D(P) instances, where the bounds we display actually
apply. Without the geometric promise, arbitrary hypergraphs are NP-hard territory where
no good black box exists (Q11).

---

## Q14. The Delaunay black box: what is it now, what replaces it, and how does it relate
## to the disc-case demo?

**Now (abstract runner).** The box at line 4 of Algorithm 1 is the greedy
*hypergraph-proper* coloring (Q9): vertices ordered by 2-section degeneracy, each taking
the smallest color that does not complete a monochromatic hyperedge. It works on *any*
hypergraph; no guarantee on the number of auxiliary colors.

**Replacement (disc mode).** The box becomes: *color the Delaunay graph of the surviving
points*. The Delaunay graph is planar, so a degeneracy coloring uses ≤ 6 colors (always,
guaranteed), and by shrinkability this graph coloring is also a proper coloring of the
*hypergraph* H_D(P′) — which is exactly the contract of line 4.

**Relation to the disc simulator.** The demo is a *preview of that box*: stage 1 builds
the Delaunay graph G(H) and stage 2 colors it. Wiring the box into the runner means: at
each Algorithm-1 round on a disc instance, recompute the Delaunay graph of the surviving
points, color it exactly like stage 2 does, prune the largest class, repeat. One round of
the runner = one pass of the demo's stages 1–2.

---

## Q15. "I don't understand at all your third point" — the all-discs conflict checker.

**You were right not to understand it: it was half-wrong.** Correction:

- **What shrinkability really gives.** *Non-monochromaticity* survives shrinking: if a
  disc d is monochromatic, so is any d′ ⊆ d with d′ ∩ P ⊆ d ∩ P. Hence a coloring is
  non-monochromatic on ALL discs iff it is non-monochromatic on all 2-point discs (= the
  Delaunay edges). This is a *generation* result: it is why the Delaunay black box is
  valid (Q14).
- **What it does NOT give.** *Uniqueness of the maximum* does **not** survive shrinking:
  a violating disc can shrink to a perfectly fine 2-point disc. Counterexample: points
  u, v of color 2 with a point x of color 1 between them (on segment uv): the 2-point
  discs {u,x} and {x,v} are fine, but the disc {u,x,v} has its maximum 2 twice — not
  conflict-free. So "check only the Delaunay edges" cannot verify conflict-freeness.
- **The corrected plan.** For disc mode, conflict-freeness for ALL discs is guaranteed
  **by the theorem** (Algorithm 1 + Delaunay box, Theorem 1.4 + shrinkability): no
  checker is needed. The green/red heatmap verifies the **drawn** discs directly — a
  finite family, each check is one pass over its points. `PLAN.md` has been corrected
  accordingly (the old Q4 line repeated the same mistake).

---

## Q16. For H_D(P): must the hyperedge's points be ON the disc's boundary?

**No.** The hyperedge P ∩ d is the set of points **inside** the disc d — coverage, not
circumference. The boundary plays no role: a point strictly inside d is exactly as much a
member as one near the rim; a point on the rim is a member too; a point just outside is
not. This is now spelled out (with a figure) on the new page `hypergraph-induced.html`,
together with the point-by-point wireless inventory: vertex = client/tag; disc = one
antenna (position + radius); hyperedge = that antenna's client group; color = the
client's frequency; conflict-free = in every antenna's group some frequency appears
exactly once (one client received alone); the number of colors = the number of
frequencies, the cost to minimize. A new page was added covering Definition 1.2 and this
mapping (the author requested it).

## Q17. So the disc demo is already the "black box" of the disc case?

**Yes, for one invocation.** The demo's stages 1–2 (build the Delaunay graph of the
points, color it properly with ≤ 6 colors) are exactly what line 4 of Algorithm 1
requires in disc mode. What the demo does not do (by design, per the author: "the main
simulator should simulate the whole algo but using only the result of the black box at
each step") is the LOOP: prune the largest class, rebuild the Delaunay graph on the
survivors, color again, repeat. One runner round = one pass of the demo's stages 1–2;
the disc simulator confirms the division of labor is already in place.

## Q18. What is the "heatmap" mentioned in the roadmap?

A planned Phase-2 visual check for disc mode: after coloring, each **drawn** disc
(each antenna) is inspected directly and marked green (its point group has a unique
maximum color: the antenna serves one client without interference) or red (violation).
Because the discs a user draws form a finite family, each check is one pass over its
points — no shrinkability reduction involved (see Q15: the all-discs guarantee comes from
the theorem, not from a checker).

---

## Q19. "So is the Delaunay graph a subgraph of H with a filter?"

**Yes, exactly — with one vocabulary care.** G(H) keeps the SAME vertex set as H, and its
edges are precisely the hyperedges that have exactly two vertices: a filtered view of the
hyperedge list, downgraded from "set" to "pair". It is not a sub-hypergraph (a sub-hypergraph
would keep hyperedges of all sizes); it is the GRAPH VIEW of H. For H_D(P): the pair {u,v}
survives the filter iff some disc captures u and v and nothing else (the empty-circle
condition), which is why G(H_D(P)) is the classical Delaunay graph.

## Q20. How is the convex hull constructed? And the flip: "I don't see the test"?

**The hull** = the rubber band around all the points. The monotone-chain algorithm: sort
the points by x (then y), walk them left-to-right keeping only clockwise-consistent turns
(the outermost), then right-to-left for the other side; concatenate. O(n log n), the
sorting dominates. One sentence added to the disc simulator's stage 1.

**The flip's test is now shown**: each flip takes TWO animation frames: first the failing
empty-circle test itself (the circumcircle of one triangle drawn, the opposite point
caught inside it highlighted, the illegal edge in red), then the flip applied (the new
diagonal). The author could not see the test before because the flip was a single frame
showing only its result.

---

## Q21. "So hyperedges are discs now?"

**No — the discs GENERATE the hyperedges, they are not them.** In H_D(P) the discs are the
*ranges* (the zones); each disc d contributes ONE hyperedge, namely the SET of points it
contains: P ∩ d. On the induced page: the disc you draw is the antenna's coverage; the
hyperedge is the client group inside it. The coloring never sees the disc — it only sees
the groups.

## Q22. The rest of the paper: what to adapt, staying close to the antenna problem?

**Recommendation (accepted direction):** keep the antenna storyline as the spine and adapt
only the parts of the survey that serve it:
1. **Phase 2 core**: disc mode in the workshop + the Delaunay black box in the runner +
   the per-antenna green/red check (the heatmap). = the antenna problem, solved live.
2. **The centers reduction (Thm 5.1(2))**: color the antenna POSITIONS once w.r.t. all
   discs; every client then inherits a valid frequency at any radius. A natural second
   live element: draw antennas + clients at any distance, verify each client's inherited
   frequency per radius slider.
3. **The lower bound (Pach–Tóth, Ω(log n))**: the intervals page already carries it —
   reframe its demo as 1D antennas (intervals = discs of infinite radius on a line).
4. **Benchmarks**: random antenna fields; the frequency count vs the three theoretical
   curves (⌊log₂ n⌋+1, log₆⁄₅ n, log₄⁄₃ n).
5. **Perspectives only (text, no live element)**: pseudo-discs (§2.1.2), rectangles
   (§2.2, optional appendix per the proposal), higher dimensions (§4), dynamic/online
   variants (§5).

---

## Q24. "The goal would be to add new antennas dynamically through time?" — yes.
Section 5.2's online setting: antennas/clients appear one by one; each insertion gets its
frequency immediately; the whole plan stays conflict-free at every moment.

## Q25. "Since the algorithm is in the [24] reference, I can't access it."
**Nothing we plan to implement requires reading [24].** The static frequency plan =
Algorithm 1 ([47], fully in the survey) + a proper coloring of the planar Delaunay graph
(standard; the survey's remark covers the algorithmic 4CT) — that IS the O(n log n),
O(log n)-colors approximation algorithm of [24] in substance. The centers reduction
(5.1(2)) is stated in the survey; its code is our runner variant. The online algorithms
(§5.2, UniMax greedy + the leveled variant) are fully described in the survey itself
(levels, visibility, color pairs (ℓ, c)). What stays blocked: the density-aware refined
bound (5.1(1)) and the bi-criteria variants (5.2) — already classified as text-only
perspectives. If needed anyway: ULB's SIAM subscription, author homepages, or
interlibrary loan; cite [24] through the survey in the report.

---

## Q26. "In Part 2 we color points — but what does it mean for the antennas? Where are
## they positioned?"

**Two legitimate readings of the same mathematics:**
- **Uplink (the practice builder's current labels):** the colored points are the CLIENTS —
  they transmit on their frequency; among the clients one antenna covers, the
  unique-maximum one is heard alone (the antenna receives without interference).
- **Downlink (the survey's cellular story, §1.1):** the ANTENNAS broadcast, so the antennas
  must be colored. In the theory model H_D(P), the colored points P are then exactly the
  **antenna positions** — the "centers" of the centers reduction (Thm 5.1(2)): the
  antennas sit where you place the points. The clients are anonymous query locations:
  a client at position q with reception radius r defines the disc centered at q with
  radius r, whose hyperedge gathers the antennas within reach of q; the unique-maximum
  antenna in that group is the one the client receives without interference.

So: the antennas are positioned exactly where the colored points sit (centers reading), or
they are the drawn discs themselves (the dual model H(D) of §1.2.1, vertices = the
coverage discs, colors = their activation slots). Same mathematics; the site's builder
uses the uplink reading, labeled as such on the page (a "Reality check" note was added to
Part 2 · Theory).

---

## Q28. "What is e and s_e then?"
Notation: "e" = one hyperedge of H (the sum Sigma_e runs over all of them); "|e|" (also
written s_e) = that hyperedge's SIZE, its number of vertices. So O(Sigma_e |e|^2) reads:
the total work, added over every hyperedge, of (its size) squared. On the demo instance:
|e1|=3, |e2|=2, |e3|=3, |e4|=1, |e5|=2, giving Sigma = 27 and 8 emitted pairs.


---

## Q29. "Why level? why not a graph?" (about the Part 3 game)

Two readings, both answered by §5.2.

**Why levels instead of the graph approach of Part 2.** Part 2's black box is a STATIC
construction: it sees the final point set, properly colors the Delaunay graph (2 colors),
and shrinkability transfers the result to all discs. Online, none of that survives: the
set grows one point at a time, colors are irrevocable, and there is no final set to
compute on. Worse, for ALL intervals on a line the conflict condition is not a graph
condition at all: the colors 1,2,1,2 are properly colored as a path, yet the interval
covering the four points has no unique color. Every stretch of consecutive points is a
range, so the survey's lower bound applies: a left-to-right insertion forces every
contiguous subsequence to have a unique color, hence Omega(log n) colors are needed
(static case: O(1)). Maintaining only CF (the First-Fit greedy) fails too: Bar-Noy et al.
force i + 3 colors on 2i + 3 points (linear). The unique-maximum invariant is what works
online, because inserting p only changes the intervals containing p and the UM structure
argues locally; the LEVELS are the fix that makes it efficient: each level's runs evolve
like a fresh UniMax instance, the levels stack to at most log n and the colors within a
level to at most log n, giving O(log^2 n).

**Why altitude rows and not a drawn graph.** The state of the game is an ordered set of
points on a line, and the algorithm only ever reads the order (the visibility scans
between neighbors): the natural picture is the survey's Figure 5, points at altitude =
level. A graph DOES appear in this section, but in the analysis only: the survey
maintains a forest F (nodes = points, leaves = the level-1 points) for the charging
argument that bounds the colors. That forest is an artifact of the proof, not the
algorithm's data structure, so the demo does not draw it.


---

## Q30. "Definition of shrinkability (btw explain to me how it is relevant here, since it
seems to not change the graph or coloring)" + "isn't the black box supposed to be the
same? even the whole algo" + "maybe the example is a bit confusing since the disposition
seems to show zones with 3 points except it's impossible"

Three threads, all folded into the rewritten Part 2 · Theory (2026-11-24).

**Shrinkability changes nothing by itself, and that is exactly its role**: it is not a
construction step, it is the transfer licence. A proper coloring of the Delaunay graph
says nothing about big discs UNTIL shrinkability guarantees that any monochromatic disc
with at least two points would shrink to a monochromatic 2-point disc, i.e. to a
monochromatic Delaunay edge: impossible. So "every 2-point disc is non-monochromatic"
implies "every disc is", and the black box may consume a graph coloring. The definition
section now carries a "Why do we care?" paragraph saying exactly this.

**The black box and the algorithm are indeed the same**: Algorithm 1 is untouched, and
Sub-Algo 2 keeps Sub-Algo 1's contract (a proper coloring of the current hypergraph with
few colors). What changes is how the hyperedges are MADE from the vertices: the rewritten
pseudocode now unfolds the construction (hull, fan, Lawson flips, cavity insertions) into
its own lines before the shared peel and greedy, mirroring discsim.js's buildSequence and
computeDelaunay. On the graph we see direct connections between points, but the discs
define those liaisons: {u,v} is an edge exactly when a disc captures u and v and nothing
else.

**The "zones with 3 points" reading**: the little triangles of the mesh are faces of the
triangulation, NOT hyperedges (hyperedges are discs of every size). The example figure now
draws one EMPTY DISC (dashed) through one Delaunay edge, so the disc-defines-the-edge
message is visible, and the prose states that the mesh's triangles are scaffolding.


---

## Q31. "P are the set of antennas. D - wait, what is even our D set of discs? What do
you draw after drawing the Delaunay graph??"

D is the set of ALL discs: every reception zone any client could ever define. Think of
each client's phone drawing a disc around itself (its position + reception range) and
asking "which antennas cover me?": each such disc is one hyperedge, the antennas caught
inside. D is infinite and is never drawn, let alone enumerated. What you draw is the
Delaunay graph, which summarizes all of D (by shrinkability, the 2-point discs decide
everything).

ADDENDUM (the author's correction, same day): "in the demo after the Delaunay graph is
done with the link and all you draw circles." Right: the theory draws nothing MORE (the
colors lift by shrinkability), but the practice page's BUILDER does draw circles: each
ANTENNA's coverage disc (press + drag), a finite family chosen by hand, and the same
Algorithm 1 runs on exactly those drawn discs. The definitions section's paragraph now
presents both acts (the guarantee over all of D through the graph, the drawing of your
own finite family in the builder). (Answer folded into the definitions section: the wireless table
now reads vertex = antenna, disc = a reception zone, and a paragraph explains D and the
"nothing after the graph" point. The reading paragraph now presents the antennas as the
primary reading and the uplink as the practice builder's variant. A dedicated definition
box for "legal edge, flip" (Lawson's criterion) was added, and the pseudocode now says
"while some interior edge is illegal: flip".)


---

## Q32. "Wait, on our second part there isn't anything of radius? What I understand is
that if I'm a client in the middle of those antennas, I'm sure there is at least one
different frequency before I get 2 antennas with the same frequency. How is it
relevant?"

The author's reading of the guarantee is exactly right: stand anywhere, hear as far as
you like, and among the antennas in your disc some frequency appears exactly once: one
clean antenna to lock onto before any same-frequency pair jams the reception.

The radius lives on the CLIENT's side: the antennas are points and get no coverage
circle of their own. That absence is the model's strength, not an omission: D = all
discs = every (position, range) pair at once, so the guarantee is uniform: no client is
fixed in advance, and whichever zone you live in, its answer is already determined. The
practice builder swaps the radius to the antennas' side (its discs are the antennas'
coverages, its colored points are the clients): same mathematics.

(A "Where is the radius?" paragraph was added to the definitions section of Part 2 -
Theory, right after the "what is D" paragraph.)


---

## Q33. "Why the annexe btw?"

Three reasons.

1. **It is the survey's warm-up witness.** Proposition 1.2 (points on a line, every
   interval a hyperedge) proves that Omega(log n) colors are sometimes UNAVOIDABLE: it
   shows the framework's O(log n) promise is tight in general, which is a result the
   main storyline (the antenna scenario) uses but never proves.
2. **It is Part 3's foundation.** The survey's entire online chapter (5.2, the growing
   network) happens on points vs intervals - "the simplest possible example where
   things become highly non-trivial in an online setting". The binary structure the
   annexe proves by median splits is exactly what the online UniMax greedy rebuilds on
   the fly (Lemma 5.4, verified by our tests).
3. **Why an ANNEXE and not a part:** the walkthrough's spine is the antenna scenario
   (abstract -> discs -> growth). The intervals case is one-dimensional and would break
   that line as a full part; dropping it would amputate Part 3's foundations. So it
   sits beside the walkthrough, referenced from Part 3 ("the annexe is the closest
   relative").

(The annexe's intro now states this role in its own words.)


---

## Q34. "So it should be in part 3? Why adding a fourth page?"

Agreed. The annexe was folded into Part 3's theory page (2026-11-24) as its opening
section, "The static twin: intervals" (Prop. 1.2 + the two induction halves + the
telecom reading), right before "The online setting". intervals.html is deleted, the
Annexe link is gone from every nav, and Part 3's section titles dropped their numbers
to match the walkthrough's style (the static twin / the online setting / the UniMax
greedy algorithm / the leveled UniMax greedy / live element). The internal references
("the static twin above", the demo's link to Proposition 1.2) replaced the old
cross-page links.


---

## Q35. "Remove completely the Build your own H_D(P) demo in the practice part since
it's irrelevant now."

Done (2026-11-25): the builder section is gone from Part 2's practice page (the page
keeps the Delaunay construction simulator: stages 0-3, the client-zone demo, the
witness clicks), induced.js and test-induced.js are deleted, the README rows are
updated, and the Reality check's builder paragraph was removed with it (D is infinite
and nobody draws it: the Delaunay graph summarizes it, full stop). With the builder
gone, the uplink/downlink roles-swap confusion disappears from the site: one reading
(P = the antennas, D = the reception zones), one demo.


---

## Q36. "Then what are the hyperedges in the leveled version? And how do you determine
one color is greater than another when there are on different levels?"

The hyperedges have not changed: still the intervals of consecutive points. A level is
the point's second coordinate, a row the algorithm books its points on - the problem
(the points vs the interval ranges) is untouched.

The colors of different levels are never compared: they are different colors
altogether (the pairs (l, c) are identities). The conflict-freeness is a counting
argument: in any interval, look at the points of its highest level l; among them, the
color stage (the UniMax greedy within the level) keeps a unique maximum integer, so
the pair (l, c_max) appears exactly once in the interval; every other point has a
different first coordinate and cannot collide with it.

(A closing paragraph to that effect was added to the leveled section.)


---

## Q37. "Why is the leveled algorithm better then? Since it takes a bunch of colors."

The measure that matters is the worst case over ALL arrival orders. The UniMax greedy
is stuck with Theorem 5.5: some orders force sqrt n frequencies, and no better upper
bound is known for it (the survey's Problem 9: it could be linear, for all anyone
knows). The leveled version is PINNED, for every arrival order: (2 + log n) log n
colors, proven. For a million antennas: sqrt n = 1000, while (2 + log2 n) log n is
about 440: the leveled's worst case is asymptotically smaller than the UniMax's known
worst case, and the gap widens as the network grows. On toy instances the pairs look
as many (or more) - the discipline pays only in the worst case, and that is exactly
what an online algorithm needs: a guarantee against the adversary you have not met
yet.

(A paragraph to that effect was added at the end of the leveled section.)
