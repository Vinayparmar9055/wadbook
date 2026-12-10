// Wadbook - Mukhya Admin panel (v1: jovu j, kai badalatu nathi)
// Fakt SUPER ma lakhela Gmail ne j menu ma button dekhashe.
// Asli suraksha Firebase Rules ma che; aa fakt button chhupavva mate che.
(function () {
  "use strict";
  var SUPER = ["vinayparmar412@gmail.com"]; // rules ma je Gmail che te j ahi rakho
  if (!window.firebase || !firebase.apps || !firebase.apps.length) return;

  var auth = firebase.auth();
  var db = firebase.firestore();
  var user = null;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function isSuper() {
    return !!(user && user.emailVerified && SUPER.indexOf(String(user.email || "").toLowerCase()) > -1);
  }

  // ---------- menu button ----------
  function addMenuButton() {
    var dl = document.getElementById("dl");
    if (!dl || !isSuper()) return;
    if (document.getElementById("wbSuperBtn")) return;
    var a = document.createElement("a");
    a.id = "wbSuperBtn";
    a.href = "#";
    a.innerHTML =
      '<span style="font-size:24px;">👑</span><div>' +
      '<div style="font-weight:800;font-size:14.5px;color:#5c190d;">મુખ્ય એડમિન</div>' +
      '<div style="font-size:11.5px;color:#7a4b32;font-weight:600;">બધા વડ, સભ્યો અને પ્રોફાઇલ જુઓ</div></div>';
    a.onclick = function (e) {
      e.preventDefault();
      try { if (window.menu) window.menu(0); } catch (x) {}
      openPanel();
    };
    dl.insertBefore(a, dl.firstChild);
  }
  function watchMenu() {
    var dl = document.getElementById("dl");
    if (!dl) return;
    new MutationObserver(addMenuButton).observe(dl, { childList: true });
    addMenuButton();
  }

  auth.onAuthStateChanged(function (u) {
    user = u;
    addMenuButton();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchMenu);
  else watchMenu();

  // ---------- panel ----------
  var CARD = "background:#fff;border:1.5px solid #e7d8be;border-radius:14px;padding:12px;margin:8px 0";
  var BTN = "padding:8px 14px;border-radius:10px;border:1.5px solid #b45309;font-weight:800;font-size:13.5px;color:#b45309;background:#fff";
  var BTNR = "padding:8px 14px;border-radius:10px;border:1.5px solid #dc2626;font-weight:800;font-size:13.5px;color:#dc2626;background:#fff";

  function openPanel() {
    if (!isSuper()) { alert("આ ફક્ત મુખ્ય એડમિન માટે છે."); return; }
    var ov = document.createElement("div");
    ov.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center";
    var box = document.createElement("div");
    box.style.cssText = "background:#fffaf3;border-radius:20px 20px 0 0;padding:16px;width:100%;max-width:560px;max-height:90vh;overflow:auto;color:#3b0a0e";
    ov.appendChild(box);
    document.body.appendChild(ov);
    function close() { if (ov.parentNode) ov.parentNode.removeChild(ov); }
    function head(title, backFn) {
      return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
        '<div style="font-size:18px;font-weight:800">' + title + '</div>' +
        '<div style="display:flex;gap:8px">' + (backFn ? '<button id="saBack" style="' + BTN + '">← પાછા</button>' : "") +
        '<button id="saX" style="' + BTNR + '">બંધ</button></div></div>';
    }
    function wire(backFn) {
      var x = box.querySelector("#saX"); if (x) x.onclick = close;
      var b = box.querySelector("#saBack"); if (b && backFn) b.onclick = backFn;
    }
    function loading() {
      box.innerHTML = '<div style="text-align:center;font-weight:800;padding:24px">⏳ લોડ થઈ રહ્યું છે...</div>';
    }
    function fail(e, backFn) {
      box.innerHTML = head("👑 મુખ્ય એડમિન", backFn) +
        '<div style="font-weight:800;padding:14px">લોડ થઈ શક્યું નહીં: ' + esc((e && e.code) || e) + '</div>';
      wire(backFn);
    }

    // ----- vad list -----
    async function showVads() {
      loading();
      var vads = [];
      try {
        var s = await db.collection("vads").get();
        s.forEach(function (d) { var o = d.data(); o._id = d.id; vads.push(o); });
      } catch (e) { fail(e); return; }
      vads.sort(function (a, b) { return String(a.name || a._id).localeCompare(String(b.name || b._id)); });
      var h = head("👑 મુખ્ય એડમિન") +
        '<div style="font-size:13px;color:#78716c;font-weight:700;margin:4px 0 8px">કુલ વડ: <b style="color:#5c190d">' + vads.length + '</b></div>';
      if (!vads.length) h += '<div style="color:#78716c;font-weight:700;padding:8px 0">હજુ કોઈ વડ નથી.</div>';
      vads.forEach(function (v) {
        h += '<div style="' + CARD + '"><div style="font-size:16px;font-weight:800">' + esc(v.name || v._id) + '</div>' +
          '<div style="font-size:12.5px;color:#57534e;font-weight:700;margin:3px 0">કોડ: <b>' + esc(v._id) + '</b>' +
          (v.adminName ? " • એડમિન: " + esc(v.adminName) : "") +
          (v.adminVillage ? " • " + esc(v.adminVillage) : "") + '</div>' +
          '<button data-v="' + esc(v._id) + '" style="' + BTN + '">ખોલો ›</button></div>';
      });
      box.innerHTML = h;
      wire();
      box.querySelectorAll("button[data-v]").forEach(function (b) {
        b.onclick = function () { showVad(b.getAttribute("data-v")); };
      });
    }

    // ----- one vad -----
    async function showVad(code) {
      loading();
      var vad, members = [], people = [], tree = {};
      try {
        var base = db.collection("vads").doc(code);
        var r = await Promise.all([base.get(), base.collection("members").get(), base.collection("people").get(), base.collection("meta").doc("tree").get()]);
        vad = r[0].exists ? r[0].data() : {};
        r[1].forEach(function (d) { var o = d.data(); o._uid = d.id; members.push(o); });
        r[2].forEach(function (d) { people.push(d.data()); });
        tree = r[3].exists ? r[3].data() : {};
      } catch (e) { fail(e, showVads); return; }

      var byId = {};
      people.forEach(function (p) { byId[String(p.id)] = p; });
      function nm(p) {
        var f = p.f != null ? byId[String(p.f)] : null;
        return (p.s === "d" ? "સ્વ. " : "") + (p.n || "-") + (f ? " " + (f.n || "") : "");
      }
      people.sort(function (a, b) { return (a.id || 0) - (b.id || 0); });

      var dead = people.filter(function (p) { return p.s === "d"; }).length;
      var admins = 1 + (Array.isArray(vad.adminUids) ? vad.adminUids.length : 0);

      var h = head("🌳 " + esc(vad.name || code), showVads) +
        '<div style="font-size:12.5px;color:#57534e;font-weight:700;margin:4px 0">કોડ: <b>' + esc(code) + '</b>' +
        (vad.adminName ? " • એડમિન: " + esc(vad.adminName) : "") + '</div>' +
        '<div style="font-size:13px;font-weight:800;margin:6px 0">' +
        'પ્રોફાઇલ: ' + people.length + ' • સ્વર્ગવાસ: ' + dead + ' • લોગિન સભ્યો: ' + members.length + ' • એડમિન: ' + admins + '</div>' +
        '<div style="font-weight:800;margin-top:10px">લોગિન સભ્યો (' + members.length + ')</div>';
      if (!members.length) h += '<div style="color:#78716c;font-weight:700;padding:6px 0">હજુ કોઈ નથી.</div>';
      members.forEach(function (m) {
        var pp = m.personId != null ? byId[String(m.personId)] : null;
        h += '<div style="' + CARD + '"><b>' + esc(m.name || "-") + (m.ja ? " " + esc(m.ja) : "") + '</b>' +
          '<div style="font-size:12.5px;color:#78716c;font-weight:700;margin-top:3px">' +
          (pp ? "✓ જોડાયેલ: " + esc(nm(pp)) : "⏳ પ્રોફાઇલ જોડાઈ નથી") + '</div></div>';
      });
      h += '<div style="font-weight:800;margin-top:14px">બધી પ્રોફાઇલ (' + people.length + ')</div>' +
        '<input id="saQ" placeholder="નામ શોધો..." style="width:100%;box-sizing:border-box;margin:8px 0;padding:10px;border:1.5px solid #e7d8be;border-radius:10px;font:inherit;font-size:14px">' +
        '<div id="saList"></div>' +
        '<div style="font-size:12px;color:#a16207;font-weight:700;margin-top:12px">ℹ️ આ વર્ઝનમાં ફક્ત જોઈ શકાય છે. Edit / Delete આગળના સ્ટેપમાં ઉમેરીશું.</div>';
      box.innerHTML = h;
      wire(showVads);

      function drawList(q) {
        q = (q || "").trim();
        var out = "";
        people.forEach(function (p) {
          var t = nm(p);
          if (q && t.indexOf(q) < 0) return;
          out += '<div style="' + CARD + '"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center">' +
            '<b>' + esc(t) + '</b><button data-p="' + esc(p.id) + '" style="' + BTN + '">વિગત</button></div>' +
            '<div data-d="' + esc(p.id) + '" hidden style="margin-top:8px;font-size:12.5px;font-weight:700;color:#44403c"></div></div>';
        });
        var L = box.querySelector("#saList");
        L.innerHTML = out || '<div style="color:#78716c;font-weight:700">કોઈ મળ્યું નહીં.</div>';
        L.querySelectorAll("button[data-p]").forEach(function (b) {
          b.onclick = function () {
            var id = b.getAttribute("data-p");
            var d = L.querySelector('div[data-d="' + id + '"]');
            if (!d.hidden) { d.hidden = true; return; }
            var p = byId[id], rows = "";
            Object.keys(p).forEach(function (k) {
              var v = p[k];
              if (v === "" || v == null || typeof v === "object") return;
              if (typeof v === "string" && v.length > 80) return; // photo vagere
              rows += '<div style="padding:2px 0"><span style="color:#78716c">' + esc(k) + ':</span> ' + esc(v) + '</div>';
            });
            d.innerHTML = rows || "વિગત નથી";
            d.hidden = false;
          };
        });
      }
      drawList("");
      box.querySelector("#saQ").oninput = function () { drawList(this.value); };
    }

    showVads();
  }

  window.superAdminPanel = openPanel;
})();
