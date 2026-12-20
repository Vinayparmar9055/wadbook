// Wadbook - Mukhya Admin panel (v2: jovu + edit/delete ni vinanti, karan sathe, log sathe)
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
        '<div style="font-size:13px;color:#78716c;font-weight:700;margin:4px 0 8px">કુલ વડ: <b style="color:#5c190d">' + vads.length + '</b></div>' +
        '<button id="saPlaces" style="' + BTN + ';width:100%;margin-bottom:6px">📍 ગામ / શાખ યાદી અને સુધારા</button>' +
        '<button id="saPram" style="' + BTN + ';width:100%;margin-bottom:6px">🏛️ શહેર પ્રમુખ (સમિતિ / સૂચના)</button>';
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
      var pb = box.querySelector("#saPlaces"); if (pb) pb.onclick = showPlaces;
      var pr = box.querySelector("#saPram"); if (pr) pr.onclick = showPramukh;
    }

    // ----- gaam / shakh ni sahiyari yadi -----
    async function showPlaces() {
      loading();
      var places = [], fixes = [];
      try {
        var r = await Promise.all([db.collection("places").get(), db.collection("placeFixes").get()]);
        r[0].forEach(function (d) { var o = d.data(); o._id = d.id; places.push(o); });
        r[1].forEach(function (d) { var o = d.data(); o._id = d.id; fixes.push(o); });
      } catch (e) { fail(e, showVads); return; }
      places.sort(function (a, b) { return String(a.type + a.name).localeCompare(String(b.type + b.name)); });
      var h = head("📍 ગામ / શાખ", showVads) +
        '<div style="font-size:12.5px;color:#78716c;font-weight:700;margin:6px 0">સભ્યોએ ઉમેરેલા નવા નામ: ' + places.length + ' • સુધારા: ' + fixes.length + '</div>' +
        '<button id="saAddFix" style="' + BTN + ';width:100%;margin:6px 0">➕ જોડણી સુધારો ઉમેરો (જૂનું → નવું)</button>' +
        '<div style="font-weight:800;margin-top:10px">સુધારા (બધા વડમાં લાગુ)</div>';
      if (!fixes.length) h += '<div style="color:#78716c;font-weight:700;padding:6px 0">હજુ કોઈ સુધારો નથી.</div>';
      fixes.forEach(function (f) {
        h += '<div style="' + CARD + ';display:flex;justify-content:space-between;align-items:center;gap:8px"><b>' + esc(f.from) + ' → ' + esc(f.to) + '</b>' +
          '<button data-df="' + esc(f._id) + '" style="' + BTNR + '">🗑️</button></div>';
      });
      h += '<div style="font-weight:800;margin-top:14px">નવા ઉમેરાયેલા ગામ / શાખ</div>';
      if (!places.length) h += '<div style="color:#78716c;font-weight:700;padding:6px 0">હજુ કોઈ નથી.</div>';
      places.forEach(function (p) {
        h += '<div style="' + CARD + '"><b>' + (p.type === "shakh" ? "શાખ" : "ગામ") + ': ' + esc(p.name) + '</b>' +
          '<div style="display:flex;gap:8px;margin-top:8px"><button data-rn="' + esc(p._id) + '" style="' + BTN + '">✏️ નામ સુધારો</button>' +
          '<button data-dp="' + esc(p._id) + '" style="' + BTNR + '">🗑️</button></div></div>';
      });
      box.innerHTML = h;
      wire(showVads);
      var byId = {}; places.forEach(function (p) { byId[p._id] = p; });
      async function done() { try { if (window.wbPlacesPull) await window.wbPlacesPull(); } catch (e) {} showPlaces(); }
      function fixDoc(from) { return "f" + window.wbHash(from); }
      async function saveFix(from, to, type) {
        from = String(from).replace(/\s+/g, " ").trim().toLowerCase();
        to = String(to).replace(/\s+/g, " ").trim();
        if (!from || !to || from === to.toLowerCase()) throw new Error("ખોટું નામ");
        var b = db.batch();
        b.set(db.collection("placeFixes").doc(fixDoc(from)), { from: from, to: to, type: type || "", by: user.uid, createdAt: new Date().toISOString() });
        b.set(db.collection("places").doc(window.wbPlaceId(type || "village", to)), { type: type || "village", name: to, by: user.uid, createdAt: new Date().toISOString() });
        await b.commit();
      }
      box.querySelector("#saAddFix").onclick = async function () {
        var from = prompt("જૂનું / ખોટું નામ (દા.ત. ટડાય):"); if (!from) return;
        var to = prompt("સાચું નામ (દા.ત. ટડાવ):"); if (!to) return;
        var type = confirm("આ ગામ / શહેર છે? (OK = ગામ, Cancel = શાખ)") ? "village" : "shakh";
        try { await saveFix(from, to, type); await done(); } catch (e) { alert("થયું નહીં: " + ((e && (e.code || e.message)) || e)); }
      };
      box.querySelectorAll("button[data-df]").forEach(function (b) {
        b.onclick = async function () {
          if (!confirm("આ સુધારો કાઢી નાખવો છે?")) return;
          try { await db.collection("placeFixes").doc(b.getAttribute("data-df")).delete(); await done(); } catch (e) { alert("થયું નહીં: " + ((e && e.code) || e)); }
        };
      });
      box.querySelectorAll("button[data-dp]").forEach(function (b) {
        b.onclick = async function () {
          var p = byId[b.getAttribute("data-dp")];
          if (!confirm("'" + p.name + "' યાદીમાંથી કાઢવું છે?\n(કોઈ સભ્યની પ્રોફાઇલમાં આ નામ હશે તો તે ફરી આવી શકે.)")) return;
          try { await db.collection("places").doc(p._id).delete(); await done(); } catch (e) { alert("થયું નહીં: " + ((e && e.code) || e)); }
        };
      });
      box.querySelectorAll("button[data-rn]").forEach(function (b) {
        b.onclick = async function () {
          var p = byId[b.getAttribute("data-rn")];
          var to = prompt("'" + p.name + "' નું સાચું નામ:", p.name); if (!to || to.trim() === p.name) return;
          try {
            await saveFix(p.name, to, p.type);
            await db.collection("places").doc(p._id).delete();
            await done();
          } catch (e) { alert("થયું નહીં: " + ((e && (e.code || e.message)) || e)); }
        };
      });
    }

    // ----- one vad -----
    async function showVad(code) {
      loading();
      var vad, members = [], people = [], tree = {}, actions = [];
      try {
        var base = db.collection("vads").doc(code);
        var r = await Promise.all([base.get(), base.collection("members").get(), base.collection("people").get(), base.collection("meta").doc("tree").get(),
          base.collection("adminActions").get().catch(function () { return null; })]);
        vad = r[0].exists ? r[0].data() : {};
        r[1].forEach(function (d) { var o = d.data(); o._uid = d.id; members.push(o); });
        r[2].forEach(function (d) { people.push(d.data()); });
        tree = r[3].exists ? r[3].data() : {};
        if (r[4]) r[4].forEach(function (d) { var o = d.data(); o._id = d.id; actions.push(o); });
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
      // વડ એડમિન (બનાવનાર) members યાદીમાં હોતા નથી, એટલે અલગથી બતાવો
      var memUids = {}; members.forEach(function (m) { memUids[m._uid] = 1; });
      var adminList = [];
      if (vad.adminUid && !memUids[vad.adminUid]) adminList.push({ uid: vad.adminUid, name: vad.adminName || "વડ એડમિન" });
      (Array.isArray(vad.adminUids) ? vad.adminUids : []).forEach(function (u) { if (u && !memUids[u] && u !== vad.adminUid) adminList.push({ uid: u, name: "વડ એડમિન" }); });
      adminList.forEach(function (a) {
        h += '<div style="' + CARD + '"><b>' + esc(a.name) + '</b>' +
          '<div style="font-size:12.5px;color:#78716c;font-weight:700;margin-top:3px">👑 વડ એડમિન</div>' +
          '<button data-pr="' + esc(a.uid) + '" data-nm="' + esc(a.name) + '" style="' + BTN + ';margin-top:8px">🏛️ શહેર પ્રમુખ બનાવો</button></div>';
      });
      if (!members.length && !adminList.length) h += '<div style="color:#78716c;font-weight:700;padding:6px 0">હજુ કોઈ નથી.</div>';
      members.forEach(function (m) {
        var pp = m.personId != null ? byId[String(m.personId)] : null;
        h += '<div style="' + CARD + '"><b>' + esc(m.name || "-") + (m.ja ? " " + esc(m.ja) : "") + '</b>' +
          '<div style="font-size:12.5px;color:#78716c;font-weight:700;margin-top:3px">' +
          (pp ? "✓ જોડાયેલ: " + esc(nm(pp)) : "⏳ પ્રોફાઇલ જોડાઈ નથી") + '</div>' +
          '<button data-pr="' + esc(m._uid) + '" data-nm="' + esc((pp ? nm(pp) : (m.name || "")) ) + '" style="' + BTN + ';margin-top:8px">🏛️ શહેર પ્રમુખ બનાવો</button></div>';
      });
      actions.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
      h += '<div style="font-weight:800;margin-top:14px">📋 કાર્યવાહી લોગ (' + actions.length + ')</div>';
      if (!actions.length) h += '<div style="color:#78716c;font-weight:700;padding:6px 0">હજુ કોઈ કાર્યવાહી નથી.</div>';
      actions.slice(0, 15).forEach(function (a) {
        var st = a.status === "applied" ? "✓ લાગુ થયું" : (a.status === "failed" ? "✕ ન થયું: " + esc(a.result || "") : "⏳ બાકી (વડ એડમિનની app ખુલે ત્યારે લાગુ થશે)");
        h += '<div style="' + CARD + '"><b>' + (a.type === "delete" ? "🗑️ ડિલીટ" : "✏️ સુધારો") + ': ' + esc(a.personName || "") + '</b>' +
          '<div style="font-size:12.5px;color:#57534e;font-weight:700;margin-top:3px">કારણ: ' + esc(a.reason || "") + '</div>' +
          '<div style="font-size:12px;color:#78716c;font-weight:700;margin-top:3px">' + st + ' • ' + esc(String(a.createdAt || "").slice(0, 10)) + '</div></div>';
      });
      h += '<div style="font-weight:800;margin-top:14px">બધી પ્રોફાઇલ (' + people.length + ')</div>' +
        '<input id="saQ" placeholder="નામ શોધો..." style="width:100%;box-sizing:border-box;margin:8px 0;padding:10px;border:1.5px solid #e7d8be;border-radius:10px;font:inherit;font-size:14px">' +
        '<div id="saList"></div>' +
        '<div style="font-size:12px;color:#a16207;font-weight:700;margin-top:12px">ℹ️ સુધારો / ડિલીટ સીધું થતું નથી. કારણ સાથે વિનંતી બને છે અને વડ એડમિનની app ખુલે ત્યારે લાગુ થાય છે.</div>';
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
            d.innerHTML = (rows || "વિગત નથી") +
              '<div style="display:flex;gap:8px;margin-top:8px"><button data-e="' + esc(id) + '" style="' + BTN + '">✏️ સુધારો</button>' +
              '<button data-x="' + esc(id) + '" style="' + BTNR + '">🗑️ ડિલીટ</button></div>';
            d.hidden = false;
            d.querySelector("button[data-e]").onclick = function () { editForm(code, p, nm(p), showVad); };
            d.querySelector("button[data-x]").onclick = function () { deleteForm(code, p, nm(p), showVad); };
          };
        });
      }
      drawList("");
      box.querySelector("#saQ").oninput = function () { drawList(this.value); };
      box.querySelectorAll("button[data-pr]").forEach(function (b) {
        b.onclick = function () { pramukhForm(b.getAttribute("data-pr"), b.getAttribute("data-nm"), code, function () { showVad(code); }); };
      });
    }


    // ----- shehar pramukh (roles) -----
    function cityDocId(n) { return "c_" + String(n || "").trim().replace(/[\s\/\\.#$\[\]]+/g, "_"); }
    async function showPramukh() {
      loading();
      var rows = [];
      try {
        var sn = await db.collection("roles").get();
        sn.forEach(function (d) { var o = d.data(); o._uid = d.id; rows.push(o); });
      } catch (e) { fail(e, showVads); return; }
      rows = rows.filter(function (r) { return r.role === "cityPramukh"; });
      rows.sort(function (a, b) { return String(a.city).localeCompare(String(b.city)); });
      var h = head("🏛️ શહેર પ્રમુખ", showVads) +
        '<div style="font-size:12.5px;color:#57534e;font-weight:700;margin:6px 0">પ્રમુખ બનાવવા: વડ ખોલો → લોગિન સભ્યમાં "🏛️ શહેર પ્રમુખ બનાવો" દબાવો. પ્રમુખ પોતાના શહેરની સમિતિ અને સૂચના જ ફેરવી શકે.</div>';
      if (!rows.length) h += '<div style="color:#78716c;font-weight:700;padding:8px 0">હજુ કોઈ શહેર પ્રમુખ નથી.</div>';
      rows.forEach(function (r) {
        h += '<div style="' + CARD + '"><b>' + esc(r.name || "-") + '</b>' +
          '<div style="font-size:12.5px;color:#57534e;font-weight:700;margin:3px 0">શહેર: <b>' + esc(r.city) + '</b>' + (r.vad ? " • વડ: " + esc(r.vad) : "") + '</div>' +
          '<button data-rm="' + esc(r._uid) + '" style="' + BTNR + '">કાઢો</button></div>';
      });
      box.innerHTML = h;
      wire(showVads);
      box.querySelectorAll("button[data-rm]").forEach(function (b) {
        b.onclick = async function () {
          if (!confirm("આ શહેર પ્રમુખને કાઢવા છે? (સમિતિની યાદી રહેશે)")) return;
          try { await db.collection("roles").doc(b.getAttribute("data-rm")).delete(); showPramukh(); }
          catch (e) { alert("થયું નહીં: " + ((e && e.code) || e)); }
        };
      });
    }
    function pramukhForm(uid, name, vadCode, back) {
      var h = head("🏛️ શહેર પ્રમુખ બનાવો", back) +
        '<div style="font-weight:800;margin:8px 0">' + esc(name || "-") + '</div>' +
        '<label style="font-weight:800;font-size:13px">કયા શહેરના પ્રમુખ? (સમિતિ મુજબ નામ, દા.ત. ભાવનગર)</label>' +
        '<input id="saCity" placeholder="શહેર" style="width:100%;box-sizing:border-box;margin:4px 0 10px;padding:10px;border:1.5px solid #e7d8be;border-radius:10px;font:inherit;font-size:14px">' +
        '<button id="saPramSave" style="' + BTN + ';width:100%">✔ પ્રમુખ બનાવો</button>' +
        '<div style="font-size:12px;color:#a16207;font-weight:700;margin-top:10px">ℹ️ આ સભ્યે Wadbook માં Google લૉગિન કરેલું હોવું જોઈએ. તે સમિતિ અને સૂચના પોતાના શહેરની જ ફેરવી શકશે. શહેરની સમિતિ આપમેળે બની જશે.</div>';
      box.innerHTML = h;
      wire(back);
      box.querySelector("#saPramSave").onclick = async function () {
        var city = (box.querySelector("#saCity").value || "").trim();
        if (city.length < 2) { alert("શહેરનું નામ લખો."); return; }
        if (!confirm(name + " ને \"" + city + "\" શહેરના પ્રમુખ બનાવવા છે?")) return;
        try {
          var b = db.batch();
          b.set(db.collection("roles").doc(uid), { role: "cityPramukh", city: city, name: name || "", vad: vadCode || "", by: user.uid, createdAt: new Date().toISOString() });
          b.set(db.collection("wadbook_committee").doc(cityDocId(city)), { name: city, createdAt: Date.now() }, { merge: true });
          await b.commit();
          alert("✓ " + city + " ના પ્રમુખ બની ગયા.");
          showPramukh();
        } catch (e) { alert("થયું નહીં: " + ((e && e.code) || e)); }
      };
    }

    // ----- vinanti banavvi (edit / delete) -----
    var INP = "width:100%;box-sizing:border-box;margin:4px 0 10px;padding:10px;border:1.5px solid #e7d8be;border-radius:10px;font:inherit;font-size:14px";
    var FIELDS = [["n", "નામ"], ["sur", "અટક"], ["ja", "જાતિ / શાખ"], ["gam", "ગામ (વતન)"], ["rah", "રહેઠાણ"], ["mob", "મોબાઇલ"],
      ["edu", "ભણતર"], ["job", "વ્યવસાય"], ["dob", "જન્મ તારીખ (YYYY-MM-DD)"], ["mos", "મોસાળ"], ["poh", "પોહાળ"], ["sas", "સાસરી"]];

    async function sendAction(code, act) {
      act.byUid = user.uid;
      act.byEmail = user.email || "";
      act.createdAt = new Date().toISOString();
      act.status = "pending";
      await db.collection("vads").doc(code).collection("adminActions").add(act);
    }

    function editForm(code, p, name, back) {
      var h = head("✏️ સુધારો", function () { back(code); }) +
        '<div style="font-weight:800;margin:8px 0">' + esc(name) + '</div>';
      FIELDS.forEach(function (f) {
        h += '<label style="font-size:12.5px;font-weight:800;color:#57534e">' + f[1] + '</label>' +
          '<input data-k="' + f[0] + '" value="' + esc(p[f[0]] == null ? "" : p[f[0]]) + '" style="' + INP + '">';
      });
      h += '<label style="font-size:12.5px;font-weight:800;color:#b91c1c">કારણ (જરૂરી) *</label>' +
        '<input id="saWhy" placeholder="દા.ત. સ્પેલિંગ સુધારો" style="' + INP + '">' +
        '<button id="saSend" style="padding:11px 18px;border-radius:10px;border:0;font-weight:800;font-size:15px;color:#fff;background:#15803d;width:100%">વિનંતી મોકલો</button>';
      box.innerHTML = h;
      wire(function () { back(code); });
      box.querySelector("#saSend").onclick = async function () {
        var why = box.querySelector("#saWhy").value.trim();
        if (why.length < 3) { alert("કારણ લખવું જરૂરી છે."); return; }
        var changes = {}, before = {}, n = 0;
        box.querySelectorAll("input[data-k]").forEach(function (i) {
          var k = i.getAttribute("data-k"), v = i.value.trim(), o = String(p[k] == null ? "" : p[k]);
          if (v !== o) { changes[k] = v; before[k] = o; n++; }
        });
        if (!n) { alert("કોઈ ફેરફાર કર્યો નથી."); return; }
        if (changes.n === "") { alert("નામ ખાલી ન રખાય."); return; }
        this.disabled = true;
        try {
          await sendAction(code, { type: "edit", personId: p.id, personName: name, changes: changes, before: before, reason: why });
          alert("✓ વિનંતી મોકલાઈ.\n\nવડ એડમિનની app ખુલશે ત્યારે લાગુ થશે.\n(તમારો જ વડ હોય તો app refresh કરો.)");
          back(code);
        } catch (e) { alert("મોકલાયું નહીં: " + ((e && e.code) || e)); this.disabled = false; }
      };
    }

    function deleteForm(code, p, name, back) {
      var h = head("🗑️ ડિલીટ", function () { back(code); }) +
        '<div style="font-weight:800;margin:10px 0">' + esc(name) + '</div>' +
        '<div style="background:#fef2f2;border:1.5px solid #fecaca;border-radius:12px;padding:10px;font-size:13px;font-weight:700;color:#991b1b;margin-bottom:10px">' +
        'આ પ્રોફાઇલ વડમાંથી કાઢી નખાશે (કુટુંબ જોડાણ પણ હટશે). કારણ લખવું જરૂરી છે અને તે લોગમાં રહેશે. વડ એડમિનની મુખ્ય પ્રોફાઇલ ડિલીટ નહીં થાય.</div>' +
        '<label style="font-size:12.5px;font-weight:800;color:#b91c1c">કારણ (જરૂરી) *</label>' +
        '<input id="saWhy" placeholder="દા.ત. ડુપ્લીકેટ પ્રોફાઇલ" style="' + INP + '">' +
        '<button id="saSend" style="padding:11px 18px;border-radius:10px;border:0;font-weight:800;font-size:15px;color:#fff;background:#dc2626;width:100%">ડિલીટ વિનંતી મોકલો</button>';
      box.innerHTML = h;
      wire(function () { back(code); });
      box.querySelector("#saSend").onclick = async function () {
        var why = box.querySelector("#saWhy").value.trim();
        if (why.length < 3) { alert("કારણ લખવું જરૂરી છે."); return; }
        if (!confirm("ખરેખર '" + name + "' ડિલીટ કરવા વિનંતી મોકલવી છે?")) return;
        this.disabled = true;
        try {
          await sendAction(code, { type: "delete", personId: p.id, personName: name, reason: why });
          alert("✓ વિનંતી મોકલાઈ.\n\nવડ એડમિનની app ખુલશે ત્યારે લાગુ થશે.\n(તમારો જ વડ હોય તો app refresh કરો.)");
          back(code);
        } catch (e) { alert("મોકલાયું નહીં: " + ((e && e.code) || e)); this.disabled = false; }
      };
    }

    showVads();
  }

  window.superAdminPanel = openPanel;
})();
