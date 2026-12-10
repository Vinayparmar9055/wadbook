// Wadbook - profile form ma jati/shakh, gaam, rahethan lakhta suggestions
// - Yadi ma hoy to sujhav batave (Gujarati ane English banne lakhine)
// - Na hoy to "navu che, save karsho tyare aapmele yadi ma umerashe" batave
// Aa file samaj-data.js na function vape che (searchSamajAutoComplete, findSimilarPlaces, vagere)
(function () {
  "use strict";

  var FIELDS = { f_ja: "shakh", f_jas: "shakh", f_gam: "village", f_rah: "village" };
  var picking = false;
  var openFor = null;

  function hasFns() {
    return typeof searchSamajAutoComplete === "function" && typeof getDynamicSamajLists === "function" &&
      typeof placeExists === "function" && typeof fixSamajName === "function";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function stripBrackets(s) {
    return String(s || "").replace(/[\(\[（][^\)\]）]*[\)\]）]/g, " ").replace(/\s+/g, " ").trim();
  }
  function firstVariant(name) {
    return String(name).split(/\s*[-\/]\s*/)[0].trim() || name;
  }
  function closeAll() {
    document.querySelectorAll(".wb-sug").forEach(function (d) { d.parentNode && d.parentNode.removeChild(d); });
    openFor = null;
  }

  function build(input) {
    var type = FIELDS[input.id];
    var raw = stripBrackets(input.value);
    var q = raw.toLowerCase();
    var rows = []; // {name, note, kind}

    var res = searchSamajAutoComplete(q, type) || [];
    res.sort(function (a, b) {
      var as = q && a.name.toLowerCase().indexOf(q) === 0 ? 1 : 0;
      var bs = q && b.name.toLowerCase().indexOf(q) === 0 ? 1 : 0;
      if (as !== bs) return bs - as;
      return (b.count || 0) - (a.count || 0);
    });

    // juni khoti jodni hoy to sachi jodni sauthi upar
    var fixed = fixSamajName(raw);
    if (raw && fixed !== raw) rows.push({ name: fixed, note: "✔ સાચી જોડણી", kind: "fix" });

    res.slice(0, 6).forEach(function (r) {
      if (rows.some(function (x) { return x.name === r.name; })) return;
      rows.push({ name: r.name, note: (r.count || 0) + " સભ્યો", kind: "match" });
    });

    var hint = "";
    var isGu = /[\u0A80-\u0AFF]/.test(raw);
    if (isGu && raw.length >= 2 && !placeExists(type, raw)) {
      var sim = (typeof findSimilarPlaces === "function") ? findSimilarPlaces(type, raw).slice(0, 3) : [];
      sim.forEach(function (n) {
        if (!rows.some(function (x) { return x.name === n; })) rows.unshift({ name: n, note: "શું આ જ?", kind: "sim" });
      });
      hint = "🆕 “" + esc(raw) + "” નવું નામ છે. સેવ કરશો ત્યારે યાદીમાં આપમેળે ઉમેરાઈ જશે.";
    }
    return { rows: rows, hint: hint };
  }

  function show(input) {
    if (!hasFns() || !FIELDS[input.id]) return;
    var label = input.closest("label") || input.parentNode;
    closeAll();
    var b = build(input);
    if (!b.rows.length && !b.hint) return;

    if (getComputedStyle(label).position === "static") label.style.position = "relative";
    var d = document.createElement("div");
    d.className = "wb-sug";
    d.style.cssText = "position:absolute;left:0;right:0;top:100%;z-index:60;margin-top:2px;background:#fff;border:1.5px solid #d4a347;" +
      "border-radius:12px;box-shadow:0 6px 18px rgba(0,0,0,.18);max-height:230px;overflow:auto;font-weight:700;font-size:14px;color:#3b0a0e";
    var h = "";
    b.rows.forEach(function (r, i) {
      h += '<div data-i="' + i + '" style="padding:10px 12px;border-bottom:1px solid #f3e9d2;display:flex;justify-content:space-between;gap:8px;align-items:center;cursor:pointer">' +
        '<span>' + esc(firstVariant(r.name)) + '</span><span style="font-size:11.5px;color:' + (r.kind === "fix" ? "#15803d" : "#a16207") + ';white-space:nowrap">' + esc(r.note) + '</span></div>';
    });
    if (b.hint) h += '<div style="padding:9px 12px;font-size:12.5px;color:#15803d;background:#f0fdf4">' + b.hint + '</div>';
    d.innerHTML = h;
    label.appendChild(d);
    openFor = input;

    d.querySelectorAll("div[data-i]").forEach(function (el) {
      var pick = function (e) {
        e.preventDefault(); e.stopPropagation();
        var r = b.rows[+el.getAttribute("data-i")];
        picking = true;
        input.value = firstVariant(r.name);
        try { input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); } catch (x) {}
        picking = false;
        closeAll();
      };
      el.addEventListener("mousedown", pick);
      el.addEventListener("touchstart", pick, { passive: false });
    });
  }

  document.addEventListener("focusin", function (e) {
    var t = e.target;
    if (t && t.id && FIELDS[t.id]) show(t); else closeAll();
  });
  document.addEventListener("input", function (e) {
    if (picking) return;
    var t = e.target;
    if (t && t.id && FIELDS[t.id]) show(t);
  });
  document.addEventListener("mousedown", function (e) {
    if (!openFor) return;
    if (e.target === openFor || (e.target.closest && e.target.closest(".wb-sug"))) return;
    closeAll();
  });
  document.addEventListener("touchstart", function (e) {
    if (!openFor) return;
    if (e.target === openFor || (e.target.closest && e.target.closest(".wb-sug"))) return;
    closeAll();
  }, { passive: true });
})();
