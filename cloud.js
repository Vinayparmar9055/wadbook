// Wadbook - Firebase: Google login + online save/restore (phase 1)
(function () {
  "use strict";
  var cfg = window.WADBOOK_FIREBASE;
  if (!window.firebase || !cfg) { window.cloudCardHtml = function () { return ""; }; return; }
  try { firebase.initializeApp(cfg); } catch (e) {}
  var auth = firebase.auth();
  var db = firebase.firestore();
  var user = null;
  var LS = "wadbook-last-cloud";

  function clean(o) { return JSON.parse(JSON.stringify(o)); }
  function refreshSettings() {
    if (document.getElementById("setPage") && window.showSettings) showSettings(true);
  }

  auth.onAuthStateChanged(function (u) { user = u; refreshSettings(); });
  auth.getRedirectResult().catch(function () {});

  window.cloudLogin = async function () {
    var p = new firebase.auth.GoogleAuthProvider();
    p.setCustomParameters({ prompt: "select_account" });
    try {
      await auth.signInWithPopup(p);
    } catch (e) {
      var c = e && e.code;
      if (c === "auth/popup-blocked" || c === "auth/operation-not-supported-in-this-environment") {
        auth.signInWithRedirect(p); return;
      }
      if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return;
      alert("લોગિન થઈ શક્યું નહીં: " + (c || e));
    }
  };

  window.cloudLogout = async function () {
    if (!confirm("લોગઆઉટ કરવું છે? ફોનનો ડેટા એમ જ રહેશે.")) return;
    await auth.signOut();
    toast("લોગઆઉટ થઈ ગયા");
  };

  window.cloudUpload = async function () {
    if (!user) { toast("પહેલા લોગિન કરો"); return; }
    if (!confirm("તમારો બધો ડેટા (" + gu(D.ps.length) + " સભ્યો) ઓનલાઈન સેવ કરવો છે?")) return;
    toast("⏳ સેવ થઈ રહ્યું છે...");
    try {
      var base = db.collection("users").doc(user.uid);
      var col = base.collection("people");
      var old = await col.get();
      var keep = new Set(D.ps.map(function (p) { return String(p.id); }));
      var ops = [];
      D.ps.forEach(function (p) { ops.push(["set", String(p.id), clean(p)]); });
      old.forEach(function (d) { if (!keep.has(d.id)) ops.push(["del", d.id]); });
      for (var i = 0; i < ops.length; i += 20) {
        var b = db.batch();
        ops.slice(i, i + 20).forEach(function (o) {
          var r = col.doc(o[1]);
          if (o[0] === "set") b.set(r, o[2]); else b.delete(r);
        });
        await b.commit();
      }
      var meta = clean(D); delete meta.ps;
      meta.count = D.ps.length;
      meta.savedAt = new Date().toISOString();
      await base.collection("meta").doc("main").set(meta);
      try { localStorage.setItem(LS, new Date().toISOString()); } catch (e) {}
      toast("✓ ઓનલાઈન સેવ થઈ ગયું");
      refreshSettings();
    } catch (e) {
      alert("સેવ થઈ શક્યું નહીં: " + ((e && e.code) || e));
    }
  };

  window.cloudRestore = async function () {
    if (!user) { toast("પહેલા લોગિન કરો"); return; }
    try {
      var base = db.collection("users").doc(user.uid);
      var res = await Promise.all([base.collection("people").get(), base.collection("meta").doc("main").get()]);
      var pp = res[0], mm = res[1];
      if (pp.empty) { alert("ઓનલાઈન હજુ કોઈ ડેટા સેવ કરેલો નથી."); return; }
      var ps = []; pp.forEach(function (d) { ps.push(d.data()); });
      if (!confirm("ઓનલાઈન " + gu(ps.length) + " સભ્યો છે.\nફોનનો હાલનો ડેટા બદલાઈ જશે. આગળ વધવું છે?")) return;
      try { localStorage.setItem(K + "-prev", JSON.stringify(D)); } catch (e) {}
      var nd = Object.assign({}, mm.exists ? mm.data() : {}, { ps: ps });
      delete nd.count; delete nd.savedAt;
      D = nd; save();
      toast("✓ ઓનલાઈનથી ડેટા પાછો આવ્યો");
      setTimeout(function () { location.reload(); }, 700);
    } catch (e) {
      alert("ડેટા લાવી શકાયો નહીં: " + ((e && e.code) || e));
    }
  };

  window.cloudCardHtml = function () {
    var last = ""; try { last = localStorage.getItem(LS) || ""; } catch (e) {}
    var lastTxt = last ? fmtDate(last.slice(0, 10)) : "હજુ સુધી નથી";
    if (!user) {
      return '<h3 class="fh">☁️ ઓનલાઈન ખાતું</h3><div class="st-card">' +
        '<div class="st-row" onclick="cloudLogin()"><span>🔐 Google થી લોગિન કરો</span><em>›</em></div>' +
        '</div><p style="font-size:12.5px;font-weight:700;color:#78716c;margin:2px 4px 8px">લોગિન કરીને તમારો વડ ઓનલાઈન સુરક્ષિત રાખી શકાય છે.</p>';
    }
    return '<h3 class="fh">☁️ ઓનલાઈન ખાતું</h3><div class="st-card">' +
      '<div class="st-row"><span>લોગિન</span><b style="font-size:13px">' + esc(user.email || user.displayName || "") + '</b></div>' +
      '<div class="st-row"><span>છેલ્લું ઓનલાઈન સેવ</span><b>' + lastTxt + '</b></div>' +
      '<div class="st-row" onclick="cloudUpload()"><span>⬆️ ઓનલાઈન સેવ કરો</span><em>›</em></div>' +
      '<div class="st-row" onclick="cloudRestore()"><span>⬇️ ઓનલાઈનથી પાછું લાવો</span><em>›</em></div>' +
      '<div class="st-row" onclick="cloudLogout()"><span>🚪 લોગઆઉટ</span><em>›</em></div>' +
      '</div>';
  };
})();
