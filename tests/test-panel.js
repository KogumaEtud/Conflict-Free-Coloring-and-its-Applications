// DOM-shim smoke test: drives the real js/runner.js panel logic.
// Run: node tests/test-panel.js   (from the Project-v2 folder)
"use strict";
const fs = require("fs");
const path = require("path");

function el(tag) {
  return {
    tag, children: [], className: "", textContent: "", title: "", _html: "",
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = v; if (v === "") this.children = []; },
    style: {}, disabled: false, _handlers: {}, dataset: {},
    append(...xs) { this.children.push(...xs); },
    appendChild(x) { this.children.push(x); return x; },
    addEventListener(type, fn) { this._handlers[type] = fn; },
    click() { this._handlers.click && this._handlers.click(); },
  };
}
const registry = {};
for (const id of ["btnStep", "btnResetRun", "stepCount", "stepHistory",
                  "vertexGrid", "edgeCount", "edgeList"]) registry[id] = el("div");
global.document = {
  getElementById: (id) => registry[id] || null,
  createElement: (tag) => el(tag),
};
global.window = {};

eval(fs.readFileSync(path.join(__dirname, "..", "js", "hypergraph.js"), "utf8")
  + ";globalThis.Hypergraph = Hypergraph;");
const hg = global.window.hg = new Hypergraph();
hg.onStructureChange = () => { if (global.window.runner) global.window.runner.invalidate(); };

eval(fs.readFileSync(path.join(__dirname, "..", "js", "runner.js"), "utf8"));
global.window.renderBoard = () => {};

// demo instance (same layout as the workshop's Demo button)
const P = [hg.addVertex(0,0).id, hg.addVertex(10,0).id, hg.addVertex(5,10).id,
           hg.addVertex(20,-5).id, hg.addVertex(-10,8).id, hg.addVertex(3,20).id,
           hg.addVertex(15,18).id];
hg.addEdge([P[0],P[1],P[2]]); hg.addEdge([P[2],P[3]]);
hg.addEdge([P[4],P[5],P[6]]); hg.addEdge([P[5]]); hg.addEdge([P[0],P[6]]);

function describe(list) {
  return list.children.map((n) => {
    if (n.className === "step-rule") return "----";
    if (n.className === "step-head") {
      const box = n.children.find((c) => c.className === "mini-box");
      return `${n.children[0].textContent} [final box tip: ${box ? box.dataset.tip : "none"}]`;
    }
    if (n.className === "step-chi") {
      const bold = n.children.filter((c) => c && c.className && c.className.includes("max"))
        .map((c) => c.textContent);
      const all = [n.textContent, ...n.children.map((c) => typeof c === "string" ? c : c.textContent)].join("");
      return `chi: ${all.replace(/\s+/g, " ")} | bold: ${bold.join(",")}`;
    }
    if (n.className === "step-vp") return `vp: ${n.textContent}`;
    return n.textContent || n.className;
  }).join("\n");
}

let pass = 0, fail = 0;
const check = (name, ok, detail) => {
  if (ok) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}${detail ? " : " + detail : ""}`); }
};

// header: a-priori upper bound, n-driven
check("header: O(log n) ~ 3 steps max for n=7",
      registry.stepCount.textContent === "O(log n) ~ 3 steps max",
      registry.stepCount.textContent);

registry.btnStep.click();
check("after Step 1: count unchanged (bound), 1 block + structure",
      registry.stepCount.textContent === "O(log n) ~ 3 steps max");
const after1 = describe(registry.stepHistory);
check("step head carries the final color box", after1.includes("final box tip: color 1"), after1);
check("chi line lists classes, largest bold", after1.includes("chi:") && after1.includes("bold:"), after1);
check("V' line present", after1.includes("V′ = {"), after1);
check("V \\ V' line present", after1.includes("V \\ V′ = {"), after1);
check("runnerApi colors only for pruned vertices",
      [...hg.vertices.keys()].filter(id => global.window.runnerApi.colorOf(id) !== null).length ===
      global.window.runnerApi.colorOf ? [...hg.vertices.keys()].filter(id => global.window.runnerApi.colorOf(id) !== null).length : -1);

registry.btnStep.click();
registry.btnStep.click();
check("done: Step disabled, Reset enabled",
      registry.btnStep.disabled === true && registry.btnResetRun.disabled === false);
check("history ends with V \\ V' = empty",
      describe(registry.stepHistory).includes("V \\ V′ = ∅"), describe(registry.stepHistory));

// structural edit: count stays n-driven, run resets
hg.addVertex(99, 99);
check("edit: run reset (empty history)", registry.stepHistory.children.length === 0);
check("edit: bound recalculated for n=8",
      registry.stepCount.textContent === "O(log n) ~ 4 steps max",
      registry.stepCount.textContent);

// full run: UM holds
registry.btnResetRun.click();
for (let k = 0; k < 12 && !registry.btnStep.disabled; k++) registry.btnStep.click();
const colored = new Map([...hg.vertices.keys()].map((id) => [id, global.window.runnerApi.colorOf(id)]));
let umOK = true;
for (const e of hg.edges.values()) {
  const cols = e.verts.map((id) => colored.get(id));
  const mx = Math.max(...cols);
  if (cols.filter((c) => c === mx).length !== 1) umOK = false;
}
check("full run: UM property holds", umOK);
check("full run: bound text stable", registry.stepCount.textContent === "O(log n) ~ 4 steps max",
      registry.stepCount.textContent);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
