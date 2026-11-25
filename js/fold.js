/* ============================================================
   fold.js — click-to-fold for the theory pages.

   Every section (h2) and every statement box (definition, theorem,
   algorithm, example) is collapsible on click.

   - Default state: FOLDED (the page loads as a table of contents:
     titles + badges only).
   - The fold/unfold state is PERSISTED across pages and visits
     (localStorage, keyed by page + element identity).
   - Visual language: folded elements wear a light tint of their own
     badge color (drawers), handles tint on hover.
   ============================================================ */
"use strict";

(() => {
  const PAGE = (location.pathname.split("/").pop() || "index.html").split("?")[0];

  function stored(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, val); } catch (e) { /* private mode: ignore */ }
  }

  /** Wrap all of host's children from `start` into a .fold-body div. */
  function wrapBody(host, start) {
    const body = document.createElement("div");
    body.className = "fold-body";
    let seen = false;
    for (const k of [...host.childNodes]) {
      if (k === start) seen = true;
      if (seen) body.appendChild(k);
    }
    host.appendChild(body);
    return body;
  }

  /** Group the leading inline nodes (badge, crumb, stray text) of a box
      into a .fold-head row. */
  function headRow(box) {
    const head = document.createElement("div");
    head.className = "fold-head";
    for (const k of [...box.childNodes]) {
      if (k.nodeType === 1 && !(k.tagName === "SPAN")) break;
      head.appendChild(k);
    }
    box.insertBefore(head, box.firstChild);
    return head;
  }

  /** Apply + persist the fold state of an element.
      Default: folded, unless the stored state says "open". */
  function applyState(el, key) {
    const state = stored(key) || "folded";
    if (state === "open") el.classList.remove("folded");
    else el.classList.add("folded");
  }

  /** The toggling behavior, shared by all handles. */
  function wireToggle(handle, target, key) {
    handle.addEventListener("click", (evt) => {
      if (handle === target || handle.contains(evt.target)) {
        // whole-box handles: links, buttons and text selection never fold
        if (handle !== evt.target &&
            (evt.target.closest("a") || evt.target.closest("button"))) return;
        const sel = window.getSelection();
        if (sel && sel.toString().length) return;
      }
      const nowFolded = target.classList.toggle("folded");
      save(key, nowFolded ? "folded" : "open");
    });
  }

  function foldify() {
    const counters = {};
    const keyOf = (kind, tag) => {
      const i = (counters[tag] = (counters[tag] || 0) + 1);
      return `cf-fold|${PAGE}|${kind}|${tag}|${i}`;
    };

    // 1. sections: the h2 ALONE is the handle (clicks on the content —
    //    e.g. unfolding a definition inside — must not fold the section)
    document.querySelectorAll("section.th-sec").forEach((sec) => {
      const h2 = sec.querySelector("h2");
      if (!h2) return;
      wrapBody(sec, h2.nextSibling);
      h2.classList.add("fold-handle");
      const key = keyOf("sec", (h2.textContent || "section").trim().slice(0, 40));
      applyState(sec, key);
      wireToggle(h2, sec, key);
    });

    // 2. statement boxes: the whole box folds; the badge row identifies it
    document.querySelectorAll(".defbox, .thmbox, .algobox, .exbox").forEach((box) => {
      const badge = box.querySelector(".badge");
      if (!badge) return;
      headRow(box);
      const rest = [...box.childNodes].filter((n) => n !== box.firstChild);
      if (!rest.some((n) => n.nodeType === 1)) return;   // nothing to fold
      const body = document.createElement("div");
      body.className = "fold-body";
      rest.forEach((n) => body.appendChild(n));
      box.appendChild(body);
      box.classList.add("fold-box", "fold-handle");
      const kind = box.className.split(" ")[0];
      const key = keyOf("box", `${kind}:${(badge.textContent || "box").trim()}`);
      applyState(box, key);
      wireToggle(box, box, key);
    });
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", foldify);
  else foldify();
})();
