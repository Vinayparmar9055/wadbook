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
  var HK = "wadbook-sync-hash";   // id -> hash of what is saved online
  var AK = "wadbook-autosave";    // "off" = user turned auto-save off
  var UK = "wadbook-sync-uid";    // account this phone is linked to

  function lget(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lset(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function hash(str) { var h = 5381; for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return h + ":" + str.length; }
  function getHashes() { try { return JSON.parse(lget(HK) || "{}"); } catch (e) { return {}; } }
  function metaOf() { var m = clean(D); delete m.ps; delete m.count; delete m.savedAt; return m; }
  function snapshot() {
    var items = {}, cur = {};
    D.ps.forEach(function (p) { var j = JSON.stringify(p); items[String(p.id)] = j; cur[String(p.id)] = hash(j); });
    var mj = JSON.stringify(metaOf());
    cur["__meta"] = hash(mj);
    return { items: items, cur: cur, metaJson: mj };
  }
  function isLinked() { return !!(user && lget(UK) === user.uid); }
  function autoOn() { return isLinked(); }

  function clean(o) { return JSON.parse(JSON.stringify(o)); }
  function refreshSettings() {
    if (document.getElementById("setPage") && window.showSettings) showSettings(true);
  }

  auth.onAuthStateChanged(function (u) { user = u; if (!u) { myVad = null; vadLoaded = false; } refreshAll(); if (u) { autoLink(); window.cloudAutoSave(); loadMyVad(); } });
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
    if (!confirm("બીજી Gmail થી લોગિન કરવા માટે લોગઆઉટ કરવું છે?\n\nઆ ફોનમાંથી ડેટા ભૂંસાશે. તમારો ડેટા ઓનલાઈન સુરક્ષિત રહેશે અને ફરી લોગિન કરતા પાછો આવશે.")) return;
    if (!isLinked()) {
      alert("તમારો ડેટા હજુ ઓનલાઈન સેવ થયો નથી. પહેલા “ઓનલાઈન સેવ કરો” દબાવો, પછી લોગઆઉટ કરો.");
      return;
    }
    toast("⏳ ડેટા ઓનલાઈન સેવ થઈ રહ્યો છે...");
    clearTimeout(timer);
    while (busy) { await new Promise(function (r) { setTimeout(r, 300); }); }
    var ok = await run();
    if (!ok) {
      alert("ડેટા ઓનલાઈન સેવ થઈ શક્યો નહીં, એટલે લોગઆઉટ કર્યું નથી. ઈન્ટરનેટ ચકાસીને ફરી પ્રયત્ન કરો.");
      return;
    }
    window.__wbNoAuto = true;
    await auth.signOut();
    [K, K + "-prev", HK, LS, UK, AK, "wadbook-last-backup"].forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) {}
    });
    // phone ma pan saaf (memory ma junu data na rahe)
    D.ps = []; D.me = null; D.ja = ""; D.wadCover = "";
    window.__wbNoAuto = false;
    linking = false; asked = false;
    if (window.empty) window.empty();
    // seedhu Google no "Gmail pasand karo" box kholo
    await window.cloudLogin();
  };

  window.cloudUpload = async function () {
    if (!user) { toast("પહેલા લોગિન કરો"); return; }
    if (!confirm("તમારો બધો ડેટા (" + gu(D.ps.length) + " સભ્યો) ઓનલાઈન સેવ કરવો છે?")) return;
    return doUpload();
  };

  async function doUpload() {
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
      lset(LS, new Date().toISOString());
      lset(UK, user.uid);
      lset(HK, JSON.stringify(snapshot().cur));
      toast("✓ ઓનલાઈન સેવ થઈ ગયું");
      refreshSettings();
    } catch (e) {
      alert("સેવ થઈ શક્યું નહીં: " + ((e && e.code) || e));
    }
  }

  async function applyOnline(ps, mm) {
    try { localStorage.setItem(K + "-prev", JSON.stringify(D)); } catch (e) {}
    var nd = Object.assign({}, mm && mm.exists ? mm.data() : {}, { ps: ps });
    delete nd.count; delete nd.savedAt;
    D = nd;
    window.__wbNoAuto = true; save(); window.__wbNoAuto = false;
    lset(UK, user.uid);
    lset(HK, JSON.stringify(snapshot().cur));
    lset(LS, new Date().toISOString());
    toast("✓ ઓનલાઈનથી તમારો ડેટા પાછો આવ્યો");
    setTimeout(function () { location.reload(); }, 700);
  }

  window.cloudRestore = async function () {
    if (!user) { toast("પહેલા લોગિન કરો"); return; }
    try {
      var base = db.collection("users").doc(user.uid);
      var res = await Promise.all([base.collection("people").get(), base.collection("meta").doc("main").get()]);
      var pp = res[0], mm = res[1];
      if (pp.empty) { alert("ઓનલાઈન હજુ કોઈ ડેટા સેવ કરેલો નથી."); return; }
      var ps = []; pp.forEach(function (d) { ps.push(d.data()); });
      if (!confirm("ઓનલાઈન " + gu(ps.length) + " સભ્યો છે.\nફોનનો હાલનો ડેટા બદલાઈ જશે. આગળ વધવું છે?")) return;
      await applyOnline(ps, mm);
    } catch (e) {
      alert("ડેટા લાવી શકાયો નહીં: " + ((e && e.code) || e));
    }
  };

  // ---------- Automatic link after Google login ----------
  var linking = false, asked = false;
  async function autoLink() {
    if (!user || isLinked() || linking || asked) return;
    linking = true;
    try {
      var base = db.collection("users").doc(user.uid);
      var res = await Promise.all([base.collection("people").limit(1).get(), base.collection("meta").doc("main").get()]);
      var cloudHas = !res[0].empty;
      var localN = D.ps.length;
      if (!cloudHas) {
        // online is empty: phone data (if any) goes online, auto-save starts
        lset(UK, user.uid); lset(HK, "{}");
        window.__wbFirst = true;
        window.cloudAutoSave();
        toast("☁️ લોગિન થઈ ગયું — હવેથી ડેટા આપોઆપ ઓનલાઈન સેવ થશે");
        refreshAll();
      } else if (localN <= 1) {
        // new phone: bring the online data back, no question
        var all = await base.collection("people").get();
        var ps = []; all.forEach(function (d) { ps.push(d.data()); });
        await applyOnline(ps, res[1]);
      } else {
        asked = true;
        var all2 = await base.collection("people").get();
        if (confirm("ઓનલાઈન તમારો ડેટા મળ્યો (" + gu(all2.size) + " સભ્યો). ફોનમાં " + gu(localN) + " સભ્યો છે.\n\nOK = ઓનલાઈનનો ડેટા વાપરો (ફોનનો ડેટા બદલાશે)\nCancel = ફોનનો ડેટા વાપરો (ઓનલાઈનનો ડેટા બદલાશે)")) {
          var ps2 = []; all2.forEach(function (d) { ps2.push(d.data()); });
          await applyOnline(ps2, res[1]);
        } else if (confirm("ખાતરી? ઓનલાઈનનો જૂનો ડેટા ભૂંસાઈ જશે અને ફોનનો ડેટા રહેશે.")) {
          await doUpload();
          window.cloudAutoSave();
        }
      }
    } catch (e) { /* try again next time */ }
    linking = false;
  }

  function refreshAll() {
    refreshSettings();
    // khali (pehli) screen par login button / email dekhado
    var onEmpty = document.querySelector('#pf .bk[onclick="first()"]');
    if (window.empty && (onEmpty || document.getElementById("wbLoginBtn")) && !D.me) window.empty();
  }

  // ---------- Auto-save (only changed people are uploaded) ----------
  var timer = null, busy = false, pending = false;

  window.cloudAutoSave = function () {
    if (window.__wbNoAuto || !autoOn()) return;
    clearTimeout(timer);
    timer = setTimeout(run, 4000);
  };

  async function run() {
    if (!autoOn()) return false;
    if (busy) { pending = true; return false; }
    busy = true;
    var okRun = true;
    try {
      var base = db.collection("users").doc(user.uid);
      var col = base.collection("people");
      var old = getHashes();
      var snap = snapshot();
      var ops = [];
      Object.keys(snap.items).forEach(function (id) {
        if (old[id] !== snap.cur[id]) ops.push(["set", id, JSON.parse(snap.items[id])]);
      });
      Object.keys(old).forEach(function (id) {
        if (id !== "__meta" && !(id in snap.items)) ops.push(["del", id]);
      });
      if (old["__meta"] !== snap.cur["__meta"]) ops.push(["meta"]);
      for (var i = 0; i < ops.length; i += 20) {
        var b = db.batch();
        ops.slice(i, i + 20).forEach(function (o) {
          if (o[0] === "set") b.set(col.doc(o[1]), o[2]);
          else if (o[0] === "del") b.delete(col.doc(o[1]));
          else {
            var meta = JSON.parse(snap.metaJson);
            meta.count = D.ps.length; meta.savedAt = new Date().toISOString();
            b.set(base.collection("meta").doc("main"), meta);
          }
        });
        await b.commit();
      }
      if (ops.length) {
        lset(HK, JSON.stringify(snap.cur));
        lset(LS, new Date().toISOString());
        if (window.__wbFirst && D.ps.length) { window.__wbFirst = false; toast("✓ તમારો ડેટા ઓનલાઈન સુરક્ષિત થઈ ગયો"); }
      }
    } catch (e) {
      okRun = false;
      toast("☁️ ઓનલાઈન સેવ થયું નહીં, પછી ફરી પ્રયત્ન થશે");
    }
    busy = false;
    if (pending) { pending = false; window.cloudAutoSave(); }
    return okRun;
  }

  window.cloudToggleAuto = function () {
    if (lget(AK) === "off") { lset(AK, "on"); toast("🔄 ઓટો-સેવ ચાલુ"); window.cloudAutoSave(); }
    else { lset(AK, "off"); toast("ઓટો-સેવ બંધ"); }
    refreshSettings();
  };

  // ---------- Vad code (step 1): admin banave che vad no code ----------
  var myVad = null, vadLoaded = false;

  async function loadMyVad() {
    if (!user) { myVad = null; vadLoaded = false; return; }
    try {
      var d = await db.collection("users").doc(user.uid).collection("meta").doc("vad").get();
      myVad = d.exists ? d.data() : null;
    } catch (e) { myVad = null; }
    vadLoaded = true;
    lset("wadbook-vad-code", myVad ? myVad.code : "");
    refreshSettings();
  }
  window.wbMyVadCode = function () { return myVad ? myVad.code : (lget("wadbook-vad-code") || ""); };

  // Gujarati shakh -> 2-4 letter English prefix (fakt vyanjan, jemke ટડાવા -> TDV)
  var GMAP = { "ક":"K","ખ":"K","ગ":"G","ઘ":"G","ચ":"C","છ":"C","જ":"J","ઝ":"J","ટ":"T","ઠ":"T","ડ":"D","ઢ":"D","ણ":"N","ત":"T","થ":"T","દ":"D","ધ":"D","ન":"N","પ":"P","ફ":"P","બ":"B","ભ":"B","મ":"M","ય":"Y","ર":"R","લ":"L","ળ":"L","વ":"V","શ":"S","ષ":"S","સ":"S","હ":"H" };
  function prefixFromShakh(txt) {
    var out = "";
    String(txt || "").split("").forEach(function (ch) { if (GMAP[ch] && out.length < 3) out += GMAP[ch]; });
    if (out.length < 2) { var en = String(txt || "").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 3); out = en.length >= 2 ? en : "WAD"; }
    return out;
  }

  async function freeCodes(prefix, n) {
    var out = [], tries = 0;
    while (out.length < n && tries < 20) {
      tries++;
      var c = prefix + String(10000 + Math.floor(Math.random() * 90000));
      if (out.indexOf(c) >= 0) continue;
      var d = await db.collection("vads").doc(c).get();
      if (!d.exists) out.push(c);
    }
    return out;
  }

  function vadPick(prefix, nm) {
    return new Promise(function (resolve) {
      var ov = document.createElement("div");
      ov.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:18px";
      var box = document.createElement("div");
      box.style.cssText = "background:#fffaf3;border-radius:18px;padding:18px;width:100%;max-width:380px;color:#3b0a0e";
      ov.appendChild(box);
      var BT = "display:block;width:100%;margin:8px 0 0;padding:14px;border-radius:12px;border:1.5px solid #d4a347;background:#fff;font-size:20px;font-weight:800;letter-spacing:1.5px;color:#5c190d";
      var BS = "display:block;width:100%;margin:8px 0 0;padding:11px;border-radius:12px;border:1px solid #d6d3d1;background:#fff;font-size:14px;font-weight:700;color:#57534e";
      function close(v) { if (ov.parentNode) ov.parentNode.removeChild(ov); resolve(v); }
      async function load() {
        box.innerHTML = '<div style="font-weight:800;font-size:16px;text-align:center;padding:14px 0">⏳ કોડ તૈયાર થઈ રહ્યા છે...</div>';
        var codes = [];
        try { codes = await freeCodes(prefix, 3); } catch (e) { codes = []; }
        if (!codes.length) {
          box.innerHTML = '<div style="font-weight:800;font-size:15px;text-align:center">કોડ બની શક્યા નહીં. ઇન્ટરનેટ ચકાસો.</div><button id="vdMore" style="' + BS + '">🔄 ફરી પ્રયત્ન કરો</button><button id="vdCancel" style="' + BS + '">રદ કરો</button>';
        } else {
          var h = '<div style="font-weight:800;font-size:17px">તમારા વડ માટે કોડ પસંદ કરો</div>' +
            '<div style="font-size:12.5px;color:#78716c;font-weight:700;margin-top:3px">' + esc(nm) + '</div>';
          codes.forEach(function (c) { h += '<button data-c="' + c + '" style="' + BT + '">' + c + '</button>'; });
          h += '<button id="vdMore" style="' + BS + '">🔄 બીજા કોડ બતાવો</button><button id="vdCancel" style="' + BS + '">રદ કરો</button>';
          box.innerHTML = h;
          box.querySelectorAll("button[data-c]").forEach(function (b) {
            b.onclick = function () { close(b.getAttribute("data-c")); };
          });
        }
        var m = box.querySelector("#vdMore"); if (m) m.onclick = load;
        var cn = box.querySelector("#vdCancel"); if (cn) cn.onclick = function () { close(null); };
      }
      document.body.appendChild(ov);
      load();
    });
  }

  window.vadCreate = async function () {
    if (!user) { toast("પહેલા લોગિન કરો"); return; }
    if (myVad) { alert("તમારો વડ-કોડ પહેલેથી બની ગયો છે: " + myVad.code); return; }
    var meP = (D.me && typeof get === "function") ? get(D.me) : null;
    var shakh = (meP && meP.ja) || D.ja || "";
    var prefix = prefixFromShakh(shakh);
    var adminName = (meP && typeof full === "function") ? full(meP) : (user.displayName || "");
    var adminVillage = meP ? (meP.gam || meP.rah || "") : "";
    var nm = (shakh ? shakh + " વડ" : "વડ") + (adminVillage ? " - " + adminVillage : "");
    var code = await vadPick(prefix, nm);
    if (!code) return;
    toast("⏳ વડ-કોડ બની રહ્યો છે...");
    try {
      var info = { code: code, name: nm, jati: prefix, adminUid: user.uid, adminName: adminName, adminVillage: adminVillage, createdAt: new Date().toISOString() };
      var vref = db.collection("vads").doc(code);
      await db.runTransaction(function (tx) {
        return tx.get(vref).then(function (d) {
          if (d.exists) throw new Error("code-taken");
          tx.set(vref, info);
          tx.set(db.collection("users").doc(user.uid).collection("meta").doc("vad"), info);
        });
      });
      await loadMyVad();
      alert("✓ તમારો વડ-કોડ બની ગયો: " + code);
    } catch (e) {
      if (e && e.message === "code-taken") alert("આ કોડ હમણાં જ કોઈએ લઈ લીધો છે. ફરી પ્રયત્ન કરો.");
      else alert("વડ-કોડ બની શક્યો નહીં: " + ((e && e.code) || e));
    }
  };

  window.vadShare = async function () {
    if (!myVad) return;
    var base = location.href.split("?")[0].split("#")[0].replace(/[^\/]*$/, "");
    var msg = "🌳 Wadbook - " + myVad.name + "\nમારા વડનો કોડ: " + myVad.code + "\n\nઆ એપ ખોલવા માટે: " + base;
    try {
      if (navigator.share) { await navigator.share({ text: msg }); return; }
    } catch (e) { return; }
    try { await navigator.clipboard.writeText(msg); toast("✓ કોડ કોપી થઈ ગયો"); }
    catch (e) { prompt("આ લખાણ કોપી કરો:", msg); }
  };

  function vadCardHtml() {
    if (!user) return "";
    var h = '<h3 class="fh">🌳 વડ-કોડ</h3><div class="st-card">';
    if (!vadLoaded) {
      h += '<div class="st-row"><span>⏳ તપાસ ચાલુ છે...</span></div>';
    } else if (myVad) {
      h += '<div class="st-row"><span>તમારો વડ-કોડ</span><b style="font-size:17px;letter-spacing:1px">' + esc(myVad.code) + '</b></div>' +
        '<div class="st-row"><span>' + esc(myVad.name || "") + '</span></div>' +
        '<div class="st-row" onclick="vadShare()"><span>📤 કોડ બીજાને મોકલો</span><em>›</em></div>';
    } else {
      h += '<div class="st-row" onclick="vadCreate()"><span>➕ મારા વડનો કોડ બનાવો</span><em>›</em></div>';
    }
    return h + '</div>';
  }

  window.cloudLinked = function () { return isLinked(); };

  window.cloudEmptyHtml = function () {
    if (user) {
      return '<p id="wbLoginBtn" style="text-align:center;font-weight:800;color:#166534;margin:14px 0 0">✓ લોગિન: ' + esc(user.email || "") + '<br><span style="font-size:13px;color:#78716c;font-weight:700">હવે પ્રોફાઇલ બનાવો, ડેટા આપોઆપ ઓનલાઈન સેવ થશે.</span></p>';
    }
    return '<button id="wbLoginBtn" class="bk" style="margin-top:12px;background:#fff;color:#3b0a0e;border:1.5px solid #d6d3d1" onclick="cloudLogin()">🔐 પહેલેથી ખાતું છે? Google થી લોગિન કરો</button>';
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
      (isLinked() ? '' : '<div class="st-row" onclick="cloudUpload()"><span>⬆️ ઓનલાઈન સેવ કરો</span><em>›</em></div>') +
      '<div class="st-row" onclick="cloudLogout()"><span>🚪 બીજી Gmail થી લોગિન કરો</span><em>›</em></div>' +
      '</div>' + vadCardHtml();
  };
})();
