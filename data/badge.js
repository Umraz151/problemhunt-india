(() => {
  if (window.mindcase && window.mindcase.badge) return;
  const s = document.currentScript, key = s && s.dataset.key;
  if (!key) return console.warn("[Mindcase badge] data-key is missing");
  const base = new URL(s.src).origin;
  const f = document.createElement("iframe");
  f.src = base + "/badge/frame?k=" + encodeURIComponent(key);
  f.title = "Built with Mindcase";
  const size = (w, h) => { f.style.width = w + "px"; f.style.height = h + "px"; };
  f.style.cssText = "border:0;position:fixed;right:12px;bottom:12px;z-index:2147483000;color-scheme:light";
  size(156, 34);
  let ready = false, queue = [];
  // Who this browser is, kept in the TOOL's storage. Real Safari forgets what an
  // embedded frame stores, and a returning person was counted again (2026-12-24).
  const slot = "mc-badge:" + key;
  const load = () => { try { return JSON.parse(localStorage.getItem(slot)) || {}; } catch { return {}; } };
  const keep = (s) => { try { localStorage.setItem(slot, JSON.stringify(s)); } catch {} };
  const send = (type, action) => {
    const m = { mindcase: type, at: Date.now(), action };
    if (ready) f.contentWindow.postMessage(m, base);
    else queue.push(m);
  };
  // What the visitor did just before start(): the kind of action and the name of the
  // button or field. Never what they typed; handles and numbers in a name are blanked.
  const FIELD = "input:not([type=button],[type=submit],[type=reset],[type=image]),textarea,select,[contenteditable]:not([contenteditable=false])";
  const clean = (t) => String(t || "").slice(0, 300).replace(/\S*@\S*/g, "@").replace(/\d+/g, "#").replace(/\s+/g, " ").trim().slice(0, 60);
  let last = null, before = null;
  const note = (e) => {
    try {
      if (!e.isTrusted) return;
      if (e.type === "pointercancel") { last = before; return; }  // it was a scroll
      const at = e.composedPath()[0], t = at.closest ? at : document.body;
      const field = t.closest(FIELD), el = field || t.closest("button,a,label,summary,input,[role],[onclick]");
      let how = "click";
      if (e.type === "input") {
        if (!field || /^(checkbox|radio)$/.test(field.type)) return;  // the click said it
        how = /^(select-one|select-multiple|range|file|color|date|time|month|week|datetime-local)$/.test(field.type) ? "choose" : "type";
      } else if (e.type === "keydown") {
        if (e.key === "Enter") how = "enter";
        else if (field || e.metaKey || e.ctrlKey || e.altKey || /^(Tab|Shift|Control|Alt|Meta|Escape)$/.test(e.key)) return;
        else how = "key";
      }
      const get = (n) => el && el.getAttribute(n);
      const what = how === "key" ? "" : field
        ? get("aria-label") || (field.labels && field.labels[0] && !field.labels[0].querySelector("select,textarea") && field.labels[0].textContent) || get("placeholder") || get("name") || field.id
        : el && (get("aria-label") || (el.matches("input") ? el.value : el.innerText) || get("title") || el.id) || (t.closest("[id]") || {}).id;
      if (e.type === "pointerdown") before = last;
      last = { how, what: clean(what), at: Date.now() };
    } catch {}
  };
  ["pointerdown", "pointercancel", "click", "keydown", "input"].forEach((n) => addEventListener(n, note, { capture: true, passive: true }));
  const action = () => {
    try {
      const [, a, b] = location.pathname.split("/");
      const page = "/" + clean(a) + (b ? "/…" : "");
      if (last && Date.now() - last.at < 10000) return { how: last.how, what: last.what, page };
      const how = performance.now() > 15000 ? "none" : document.referrer.startsWith(location.origin + "/") ? "link" : "open";
      return { how, what: "", page };
    } catch { return null; }
  };
  addEventListener("message", (e) => {
    if (e.origin !== base || e.source !== f.contentWindow || !e.data) return;
    const d = e.data;
    if (d.mindcase === "ready") { ready = true; queue.splice(0).forEach((m) => f.contentWindow.postMessage(m, base)); }
    if (d.mindcase === "save") keep(d.state);
    if (d.mindcase === "size") size(d.w, d.h);
    if (d.mindcase === "log") console.info("[Mindcase badge] " + d.text);
  });
  window.mindcase = Object.assign(window.mindcase || {}, { badge: true, 
    // Saved here at once: the tool may open its next page before the frame hears about it.
    start: () => { const a = action(); keep({ ...load(), start: String(Date.now()), action: a }); send("start", a); },
     finish: () => send("finish") });
  const add = () => { document.body.append(f); };
  f.addEventListener("load", () => f.contentWindow.postMessage({ mindcase: "hello", state: load() }, base));
  document.body ? add() : addEventListener("DOMContentLoaded", add);
})();
