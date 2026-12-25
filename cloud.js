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

  auth.onAuthStateChanged(function (u) { user = u; if (!u) { myVad = null; coVad = null; myReq = null; pendingCount = 0; vadLoaded = false; } refreshAll(); if (u) { autoLink(); window.cloudAutoSave(); loadMyVad(); } });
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
    [K, K + "-prev", HK, LS, UK, AK, "wadbook-last-backup", "wadbook-vad-data", "wadbook-vad-mode", "wadbook-vad-sig", "wadbook-vad-hash", "wadbook-vad-optout", "wadbook-vad-code"].forEach(function (k) {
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
    if (window.wbMemberMode) { toast("વડ-સભ્ય મોડમાં તમારો પોતાનો ડેટા સેવ થતો નથી"); return; }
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
    if (window.wbMemberMode) { toast("પહેલા વડ-મોડ માંથી બહાર નીકળો"); return; }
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
    if (window.wbMemberMode) return true;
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
  var coVad = null; // bija (sah) admin: vad no tree enej-pak nathi, fakt panel

  var myReq = null, pendingCount = 0;

  async function loadMyReq() {
    myReq = null;
    if (!user) return;
    try {
      var m = await db.collection("users").doc(user.uid).collection("meta").doc("vadReq").get();
      if (m.exists) {
        var code = m.data().code;
        var r = await db.collection("vads").doc(code).collection("requests").doc(user.uid).get();
        if (r.exists) myReq = Object.assign({ code: code }, r.data());
      }
    } catch (e) { myReq = null; }
  }

  async function loadPending() {
    pendingCount = 0;
    var PV = myVad || coVad;
    if (!user || !PV) return;
    try {
      var s = await db.collection("vads").doc(PV.code).collection("requests").where("status", "==", "pending").get();
      pendingCount = s.size;
    } catch (e) { pendingCount = 0; }
    try {
      var dq = await db.collection("vads").doc(PV.code).collection("deathReqs").where("status", "==", "pending").get();
      pendingCount += myVad ? dq.size : 0;
    } catch (e) {}
  }

  // aa user bija (sah) admin chhe? (vads/{code}.adminUids ma uid hoy)
  async function loadCoVad() {
    coVad = null;
    lset("wadbook-vad-admin", "0");
    if (!user || !myReq || myReq.status !== "approved") return;
    try {
      var d = await db.collection("vads").doc(myReq.code).get();
      if (!d.exists) return;
      var o = d.data();
      if (Array.isArray(o.adminUids) && o.adminUids.indexOf(user.uid) > -1) { coVad = { code: myReq.code, name: o.name || "", jati: o.jati || "" }; lset("wadbook-vad-admin", "1"); }
    } catch (e) { coVad = null; }
  }

  async function loadMyVad() {
    if (!user) { myVad = null; coVad = null; myReq = null; pendingCount = 0; vadLoaded = false; return; }
    try {
      var d = await db.collection("users").doc(user.uid).collection("meta").doc("vad").get();
      myVad = d.exists ? d.data() : null;
    } catch (e) { myVad = null; }
    memberLinked = false;
    coVad = null;
    if (myVad) { await loadPending(); myReq = null; } else { await loadMyReq(); pendingCount = 0; if (myReq && myReq.status === "approved") { await loadMemberData(); await loadCoVad(); if (coVad) await loadPending(); } }
    vadLoaded = true;
    var cd = myVad ? myVad.code : ((myReq && myReq.status === "approved") ? myReq.code : "");
    lset("wadbook-vad-code", cd);
    if (myVad) { try { await applyAdminActions(); } catch (e) {} pullVad().then(publishVad); }
    if (pendingCount > 0) toast("🔔 " + pendingCount + " નવી વિનંતી છે. મેનૂ માં એડમિન પેનલ જુઓ");
    refreshSettings();
  }
  // ---- mukhya admin ni vinanti (edit / delete) lagu karvi ----
  // vads/{code}/adminActions ma pending vinanti hoy to vad admin ni app khule tyare lagu thay.
  var AA_KEYS = ["n", "sur", "ja", "gam", "rah", "mob", "edu", "job", "dob", "mos", "poh", "sas"];
  async function applyAdminActions() {
    if (!user || !myVad || window.wbMemberMode) return;
    if (!D || !D.ps || !D.ps.length) return; // aa phone ma tree nathi, pending ja rakho
    var col = db.collection("vads").doc(myVad.code).collection("adminActions");
    var snap = await col.where("status", "==", "pending").get();
    if (snap.empty) return;
    var acts = [];
    snap.forEach(function (d) { var o = d.data(); o._ref = d.ref; acts.push(o); });
    acts.sort(function (a, b) { return String(a.createdAt).localeCompare(String(b.createdAt)); });
    var changed = false, nApplied = 0;
    for (var i = 0; i < acts.length; i++) {
      var a = acts[i], status = "applied", result = "";
      var p = D.ps.filter(function (x) { return String(x.id) === String(a.personId); })[0];
      if (!p) { status = "failed"; result = "પ્રોફાઇલ મળી નહીં"; }
      else if (a.type === "delete") {
        if (String(p.id) === String(D.me)) { status = "failed"; result = "એડમિનની મુખ્ય પ્રોફાઇલ ડિલીટ ન થાય"; }
        else {
          var id = p.id;
          D.ps = D.ps.filter(function (x) { return String(x.id) !== String(id); });
          D.ps.forEach(function (x) { if (x.f == id) x.f = null; if (x.m == id) x.m = null; if (x.sp == id) x.sp = null; });
          changed = true;
        }
      } else if (a.type === "edit" && a.changes && typeof a.changes === "object") {
        Object.keys(a.changes).forEach(function (k) {
          if (AA_KEYS.indexOf(k) < 0) return;
          var v = a.changes[k];
          if (typeof v !== "string") return;
          p[k] = v.trim();
          if (k === "dob" && /^\d{4}/.test(p.dob)) p.yr = +p.dob.slice(0, 4);
        });
        changed = true;
      } else { status = "failed"; result = "અજાણી વિનંતી"; }
      try { await a._ref.update({ status: status, appliedAt: new Date().toISOString(), result: result }); } catch (e) {}
      if (status === "applied") nApplied++;
    }
    if (changed) {
      save();
      try { tab("tv", true); } catch (e) {}
    }
    if (nApplied) toast("👑 મુખ્ય એડમિનના " + nApplied + " ફેરફાર લાગુ થયા");
  }

  window.wbMyVadCode = function () {
    if (myVad) return myVad.code;
    if (myReq && myReq.status === "approved") return myReq.code;
    return lget("wadbook-vad-code") || "";
  };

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

  function myInfoForRequest() {
    var meP = (D.me && typeof get === "function") ? get(D.me) : null;
    return {
      name: (meP && typeof full === "function") ? full(meP) : (user.displayName || ""),
      ja: meP ? (meP.ja || "") : "",
      village: meP ? (meP.gam || meP.rah || "") : "",
      birthYear: meP ? String(meP.yr || "") : ""
    };
  }

  // પોતાનો વડ છોડીને બીજા વડમાં જોડાવું (ફક્ત વડમાં બીજો કોઈ સભ્ય ન હોય તો)
  window.vadSwitch = async function () {
    if (!user || !myVad) return;
    try {
      var m = await db.collection("vads").doc(myVad.code).collection("members").get();
      var others = 0; m.forEach(function (d) { if (d.id !== user.uid) others++; });
      if (others) { alert("તમારા વડ (" + myVad.code + ") માં બીજા સભ્યો જોડાયેલા છે, એટલે તેને છોડી શકાય નહીં."); return; }
    } catch (e) { alert("તપાસ થઈ શકી નહીં: " + ((e && e.code) || e)); return; }
    if (!confirm("બીજા વડમાં જોડાવાથી તમારો પોતાનો વડ-કોડ " + myVad.code + " બંધ થશે.\n\nએડમિન મંજૂર કરે પછી તમને તે વડનું ઝાડ દેખાશે. આગળ વધવું છે?")) return;
    await window.vadJoin("", true);
  };

  // પ્રોફાઇલમાં બીજો કોડ લખ્યો હોય તો
  window.vadCodeTyped = function (code) {
    if (!user || !vadLoaded || !/^[A-Z]{2,4}[0-9]{5}$/.test(code)) return;
    if (code === window.wbMyVadCode()) return;
    if (myVad) { alert("કોડ સેવ થયો, પણ વિનંતી ગઈ નથી.\n\nબીજા વડમાં જોડાવા Settings > વડ-કોડ જુઓ."); return; }
    if (myReq && myReq.status !== "rejected") { alert("કોડ સેવ થયો, પણ નવી વિનંતી ગઈ નથી. તમે પહેલેથી " + myReq.code + " માં જોડાયેલા છો અથવા વિનંતી બાકી છે."); return; }
    window.vadJoin(code);
  };

  window.vadJoin = async function (preCode, switching) {
    if (!user) { toast("પહેલા લોગિન કરો"); return; }
    if (myVad && !switching) { alert("તમે પોતે આ વડના એડમિન છો: " + myVad.code); return; }
    var code = preCode || prompt("તમારા વડનો કોડ લખો (દા.ત. TDV91483)", "");
    if (code === null) return;
    code = code.trim().toUpperCase();
    if (!/^[A-Z]{2,4}[0-9]{5}$/.test(code)) { alert("કોડ બરાબર નથી. દા.ત. TDV91483"); return; }
    if (myVad && code === myVad.code) { alert("આ તો તમારા પોતાના વડનો કોડ છે."); return; }
    toast("⏳ કોડ તપાસી રહ્યા છીએ...");
    var v;
    try { v = await db.collection("vads").doc(code).get(); }
    catch (e) { alert("તપાસ થઈ શકી નહીં: " + ((e && e.code) || e)); return; }
    if (!v.exists) { alert("આ કોડનો કોઈ વડ મળ્યો નથી. કોડ ફરી તપાસો."); return; }
    var vd = v.data();
    if (!confirm("શું તમે '" + vd.name + "' ના સભ્ય છો?\n\nએડમિન: " + (vd.adminName || "") + (vd.adminVillage ? " (" + vd.adminVillage + ")" : "") + "\nકોડ: " + code + "\n\nવિનંતી એડમિનને મોકલવી છે?")) return;
    var inf = myInfoForRequest();
    var req = { uid: user.uid, code: code, status: "pending", name: inf.name, ja: inf.ja, village: inf.village, birthYear: inf.birthYear, email: user.email || "", createdAt: new Date().toISOString() };
    try {
      var rref = db.collection("vads").doc(code).collection("requests").doc(user.uid);
      try { await rref.delete(); } catch (e0) {}
      await rref.set(req);
      await db.collection("users").doc(user.uid).collection("meta").doc("vadReq").set({ code: code });
      if (switching && myVad) {
        var mref = db.collection("users").doc(user.uid).collection("meta");
        await mref.doc("vadOld").set(myVad);
        await mref.doc("vad").delete();
        myVad = null;
        lset("wadbook-vad-code", "");
      }
      try { localStorage.removeItem("wadbook-vad-optout"); } catch (e1) {}
      myReq = req;
      refreshSettings();
      alert("✓ વિનંતી એડમિનને મોકલાઈ ગઈ છે. એડમિન મંજૂર કરે ત્યાં સુધી રાહ જુઓ.");
    } catch (e) {
      alert("વિનંતી મોકલી શકાઈ નહીં: " + ((e && e.code) || e));
    }
  };

  window.vadCancelReq = async function () {
    if (!user || !myReq) return;
    if (!confirm("વિનંતી રદ કરવી છે?")) return;
    try {
      await db.collection("vads").doc(myReq.code).collection("requests").doc(user.uid).delete();
      await db.collection("users").doc(user.uid).collection("meta").doc("vadReq").delete();
      myReq = null;
      refreshSettings();
      toast("✓ વિનંતી રદ થઈ");
    } catch (e) { alert("રદ થઈ શક્યું નહીં: " + ((e && e.code) || e)); }
  };

  // ================= Bhag 2: shared vad data =================
  var memberLinked = false, VH = "wadbook-vad-hash", pubTimer = null, pubBusy = false;

  // ---- admin: tree vad ma publish ----
  async function publishVad() {
    if (!user || !myVad || pubBusy || window.wbMemberMode) return;
    if (!D.ps || !D.ps.length) return;
    pubBusy = true;
    try {
      var base = db.collection("vads").doc(myVad.code);
      var col = base.collection("people");
      var old = {}; try { old = JSON.parse(lget(VH) || "{}"); } catch (e) { old = {}; }
      var snap = snapshot();
      var ops = [];
      Object.keys(snap.items).forEach(function (id) {
        if (old[id] !== snap.cur[id]) ops.push(["set", id, JSON.parse(snap.items[id])]);
      });
      Object.keys(old).forEach(function (id) {
        if (id !== "__meta" && snap.cur[id] === undefined) ops.push(["del", id]);
      });
      for (var k = 0; k < ops.length; k += 20) {
        var b = db.batch();
        ops.slice(k, k + 20).forEach(function (o) {
          var r = col.doc(o[1]);
          if (o[0] === "set") b.set(r, o[2]); else b.delete(r);
        });
        await b.commit();
      }
      if (old.__meta !== snap.cur.__meta || ops.length) {
        await base.collection("meta").doc("tree").set({ ja: D.ja || "", wadCover: D.wadCover || "", adminMe: D.me == null ? null : D.me, updatedAt: new Date().toISOString() });
      }
      lset(VH, JSON.stringify(snap.cur));
    } catch (e) { /* next time */ }
    pubBusy = false;
  }
  function schedulePublish() {
    if (window.wbMemberMode || !myVad) return;
    clearTimeout(pubTimer);
    pubTimer = setTimeout(publishVad, 5000);
  }
  var _origAuto = window.cloudAutoSave;
  window.cloudAutoSave = function () { if (_origAuto) _origAuto(); schedulePublish(); };

  // ---- owner: bija (sah-admin / sabhyo) e kareli fer-far pachha lavo ----
  async function pullVad() {
    if (!user || !myVad || window.wbMemberMode || !D.ps || !D.ps.length) return;
    try {
      var res = await db.collection("vads").doc(myVad.code).collection("people").get();
      var old = {}; try { old = JSON.parse(lget(VH) || "{}"); } catch (e) { old = {}; }
      var local = {}; D.ps.forEach(function (p) { local[String(p.id)] = p; });
      var changed = false;
      res.forEach(function (d) {
        var o = d.data(), id = String(o.id);
        var ch = hash(JSON.stringify(o));
        var mine = local[id];
        if (!mine) {
          if (old[id] !== undefined) return; // me j kadhelu
          D.ps.push(o); changed = true; return;
        }
        var mineChanged = old[id] !== hash(JSON.stringify(mine));
        var cloudChanged = old[id] !== ch && hash(JSON.stringify(mine)) !== ch;
        if (cloudChanged && !mineChanged) {
          var i = D.ps.indexOf(mine); D.ps[i] = o; changed = true;
        }
      });
      if (changed) {
        D.ps.sort(function (x, y) { return x.id - y.id; });
        var snap = snapshot();
        var nh = {}; try { nh = JSON.parse(lget(VH) || "{}"); } catch (e) {}
        Object.keys(snap.cur).forEach(function (id) { if (id !== "__meta" && nh[id] === undefined) nh[id] = snap.cur[id]; });
        res.forEach(function (d) { var id = String(d.data().id); nh[id] = snap.cur[id]; });
        lset(VH, JSON.stringify(nh));
        try { localStorage.setItem(K, JSON.stringify(D)); } catch (e) {}
        toast("\uD83C\uDF33 \u0AAC\u0AC0\u0A9C\u0ABE\u0A8F \u0A95\u0AB0\u0AC7\u0AB2\u0ABE \u0AAB\u0AC7\u0AB0\u0AAB\u0ABE\u0AB0 \u0A86\u0AB5\u0ACD\u0AAF\u0ABE");
        try { if (typeof show === "function" && typeof cur !== "undefined" && cur) show(cur, true); } catch (e) {}
      }
    } catch (e) {}
  }

  // ---- member: admin no vad data lavo ----
  async function loadMemberData() {
    if (lget("wadbook-vad-optout") === "1") return;
    var code = myReq.code;
    var mem = await db.collection("vads").doc(code).collection("members").doc(user.uid).get();
    if (!mem.exists || !mem.data().personId) return;
    var base = db.collection("vads").doc(code);
    var res = await Promise.all([base.collection("people").get(), base.collection("meta").doc("tree").get()]);
    var ps = []; res[0].forEach(function (d) { ps.push(d.data()); });
    if (!ps.length) return;
    var mp = ps.filter(function (p) { return String(p.id) === String(mem.data().personId); })[0];
    if (!mp) return;
    var meta = res[1].exists ? res[1].data() : {};
    ps.sort(function (x, y) { return x.id - y.id; });
    var nd = { ps: ps, me: mp.id, ja: meta.ja || "", wadCover: meta.wadCover || "" };
    memberLinked = true;
    var sig = hash(JSON.stringify(nd));
    var changed = lget("wadbook-vad-sig") !== sig || lget("wadbook-vad-mode") !== code || !window.wbMemberMode;
    if (changed) {
      var ph = {}; nd.ps.forEach(function (p) { ph[String(p.id)] = hash(JSON.stringify(clean(p))); });
      lset("wadbook-vad-ph", JSON.stringify(ph));
      lset("wadbook-vad-data", JSON.stringify(nd));
      lset("wadbook-vad-sig", sig);
      lset("wadbook-vad-mode", code);
      var done = false; try { done = sessionStorage.getItem("wb-vad-reloaded") === "1"; } catch (e) {}
      if (!done) {
        try { sessionStorage.setItem("wb-vad-reloaded", "1"); } catch (e) {}
        toast("🌳 વડનો ડેટા આવી રહ્યો છે...");
        setTimeout(function () { location.reload(); }, 600);
      }
    }
  }

  var mTimer = null;
  window.wbMemberSave = function () {
    try { lset("wadbook-vad-data", JSON.stringify(D)); } catch (e) {}
    clearTimeout(mTimer);
    mTimer = setTimeout(pushMine, 1500);
  };
  async function pushMine() {
    var code = lget("wadbook-vad-mode");
    if (!user || !code) return;
    var col = db.collection("vads").doc(code).collection("people");
    var old = {}; try { old = JSON.parse(lget("wadbook-vad-ph") || "{}"); } catch (e) { old = {}; }
    var cur = {}, ops = [];
    D.ps.forEach(function (p) {
      var id = String(p.id), j = JSON.stringify(clean(p));
      cur[id] = hash(j);
      if (old[id] !== cur[id]) ops.push(["set", id, JSON.parse(j)]);
    });
    if (lget("wadbook-vad-admin") === "1") {
      Object.keys(old).forEach(function (id) { if (cur[id] === undefined) ops.push(["del", id]); });
    }
    if (!ops.length) return;
    try {
      for (var k = 0; k < ops.length; k += 20) {
        var b = db.batch();
        ops.slice(k, k + 20).forEach(function (o) {
          if (o[0] === "set") b.set(col.doc(o[1]), o[2]); else b.delete(col.doc(o[1]));
        });
        await b.commit();
      }
      var nph = {}; Object.keys(cur).forEach(function (id) { nph[id] = cur[id]; });
      lset("wadbook-vad-ph", JSON.stringify(nph));
      toast("\u2713 \u0AAB\u0AC7\u0AB0\u0AAB\u0ABE\u0AB0 \u0AB5\u0AA1\u0AAE\u0ABE\u0A82 \u0AB8\u0AC7\u0AB5 \u0AA5\u0AAF\u0ABE");
    } catch (e) { toast("\u0AB8\u0AC7\u0AB5 \u0AA5\u0A88 \u0AB6\u0A95\u0ACD\u0AAF\u0AC1\u0A82 \u0AA8\u0AA5\u0AC0\u0A82: " + ((e && e.code) || e)); }
  }

  window.vadLeaveMode = function () {
    if (!confirm("વડ-મોડ માંથી બહાર નીકળવું છે?\n\nતમારો પોતાનો ડેટા પાછો દેખાશે. વડ જોવા ફરી ચાલુ કરી શકો છો.")) return;
    ["wadbook-vad-data", "wadbook-vad-mode", "wadbook-vad-sig", "wadbook-vad-ph"].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    lset("wadbook-vad-optout", "1");
    location.reload();
  };
  window.vadEnterMode = function () {
    try { localStorage.removeItem("wadbook-vad-optout"); sessionStorage.removeItem("wb-vad-reloaded"); } catch (e) {}
    location.reload();
  };

  // ---- admin: sabhya ne potani profile sathe jodvo ----
  function pickPerson(r, taken) {
    return new Promise(function (resolve) {
      var ov = document.createElement("div");
      ov.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center";
      var box = document.createElement("div");
      box.style.cssText = "background:#fffaf3;border-radius:20px 20px 0 0;padding:16px;width:100%;max-width:560px;max-height:88vh;overflow:auto;color:#3b0a0e";
      ov.appendChild(box);
      function close(v) { if (ov.parentNode) ov.parentNode.removeChild(ov); resolve(v); }
      var first = String(r.name || "").trim().split(/\s+/)[0] || "";
      function score(p) {
        var n = String(p.n || "").trim(), s = 0;
        for (var i = 0; i < Math.min(n.length, first.length); i++) { if (n[i] === first[i]) s++; else break; }
        if (r.village && p.gam && String(p.gam).indexOf(String(r.village).split(" ")[0]) >= 0) s += 2;
        if (r.birthYear && String(p.yr || "") === String(r.birthYear)) s += 3;
        return s;
      }
      var BTN = "display:block;width:100%;text-align:left;margin:6px 0;padding:10px 12px;border-radius:12px;border:1.5px solid #e7d8be;background:#fff;font-size:14.5px;font-weight:700;color:#3b0a0e";
      function draw(filter) {
        var f = String(filter || "").trim();
        var arr = D.ps.slice();
        if (f) arr = arr.filter(function (p) { return (pre(p) + full(p) + " " + (p.gam || "")).indexOf(f) >= 0; });
        else arr.sort(function (x, y) { return score(y) - score(x); });
        var h = "";
        arr.slice(0, 30).forEach(function (p) {
          var tk = taken[String(p.id)];
          h += '<button data-p="' + esc(p.id) + '" style="' + BTN + '">' + esc(pre(p) + full(p)) +
            '<div style="font-size:12px;color:#78716c;font-weight:700">' + [p.gam ? esc(p.gam) : "", p.yr ? esc(p.yr) : "", tk ? "⚠️ પહેલેથી જોડાયેલ" : ""].filter(Boolean).join(" • ") + '</div></button>';
        });
        if (!arr.length) h = '<div style="color:#78716c;font-weight:700;padding:8px 0">કોઈ નામ મળ્યું નથી.</div>';
        box.querySelector("#pkList").innerHTML = h;
        box.querySelectorAll("button[data-p]").forEach(function (b) {
          b.onclick = function () {
            var pid = b.getAttribute("data-p");
            if (taken[pid] && !confirm("આ પ્રોફાઇલ બીજા સભ્ય સાથે જોડાયેલી છે. છતાં જોડવી છે?")) return;
            close(pid);
          };
        });
      }
      box.innerHTML = '<div style="font-size:17px;font-weight:800">🔗 આ સભ્ય કોણ છે?</div>' +
        '<div style="font-size:13px;color:#57534e;font-weight:700;margin:4px 0 8px">' + esc(r.name || "") + (r.village ? " • " + esc(r.village) : "") + (r.birthYear ? " • " + esc(r.birthYear) : "") + '</div>' +
        '<input id="pkQ" placeholder="નામ શોધો..." style="width:100%;padding:10px;border-radius:10px;border:1.5px solid #fde68a;font-size:15px">' +
        '<div id="pkList"></div>' +
        '<button id="pkNone" style="' + BTN + ';border-color:#a8a29e">મારા tree માં નથી (હમણાં જોડ્યા વગર મંજૂર)</button>' +
        '<button id="pkCancel" style="' + BTN + ';border-color:#dc2626;color:#dc2626">રદ કરો</button>';
      document.body.appendChild(ov);
      draw("");
      box.querySelector("#pkQ").oninput = function (e) { draw(e.target.value); };
      box.querySelector("#pkNone").onclick = function () { close(null); };
      box.querySelector("#pkCancel").onclick = function () { close(false); };
    });
  }

  window.vadAdminPanel = async function () {
    if (!user) { toast("પહેલા લોગિન કરો"); return; }
    var V = myVad || coVad;
    var isOwner = !!myVad;
    if (!V) { alert("એડમિન પેનલ ફક્ત વડના એડમિન માટે છે.\n\nપહેલા Settings માં 'મારા વડનો કોડ બનાવો' કરો."); return; }
    var ov = document.createElement("div");
    ov.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center";
    var box = document.createElement("div");
    box.style.cssText = "background:#fffaf3;border-radius:20px 20px 0 0;padding:16px;width:100%;max-width:560px;max-height:86vh;overflow:auto;color:#3b0a0e";
    ov.appendChild(box);
    function close() { if (ov.parentNode) ov.parentNode.removeChild(ov); }
    var CARD = "background:#fff;border:1.5px solid #e7d8be;border-radius:14px;padding:12px;margin:8px 0";
    var BG = "padding:9px 16px;border-radius:10px;border:0;font-weight:800;font-size:14px;color:#fff;background:#15803d";
    var BR = "padding:9px 16px;border-radius:10px;border:1.5px solid #dc2626;font-weight:800;font-size:14px;color:#dc2626;background:#fff";
    var BB = "padding:8px 14px;border-radius:10px;border:1.5px solid #b45309;font-weight:800;font-size:13.5px;color:#b45309;background:#fff";
    function when(t) { try { return new Date(t).toLocaleDateString("gu-IN"); } catch (e) { return ""; } }
    var members = {}, vadDoc = {};
    function takenMap() { var t = {}; Object.keys(members).forEach(function (u) { if (members[u].personId) t[String(members[u].personId)] = u; }); return t; }
    // ---- vad na admin (1 thi 3) ----
    function coUids() { return Array.isArray(vadDoc.adminUids) ? vadDoc.adminUids : []; }
    function adminsHtml() {
      var co = coUids();
      var h = '<div style="font-weight:800;margin-top:8px">👥 વડના એડમિન (' + (1 + co.length) + '/3)</div>' +
        '<div style="' + CARD + '"><b>' + esc(vadDoc.adminName || "-") + '</b> <span style="font-size:12px;color:#a16207;font-weight:800">• મુખ્ય (વડ બનાવનાર)</span></div>';
      co.forEach(function (u) {
        var m = members[u];
        h += '<div style="' + CARD + ';display:flex;justify-content:space-between;align-items:center;gap:8px"><b>' + esc((m && m.name) || "એડમિન") + (m && m.ja ? ' ' + esc(m.ja) : '') + '</b>' +
          (isOwner ? '<button data-rmadm="' + esc(u) + '" style="' + BR + '">કાઢો</button>' : '') + '</div>';
      });
      if (isOwner && co.length < 2) h += '<button id="adAddAdm" style="' + BB + ';width:100%;margin:4px 0">➕ બીજા એડમિન ઉમેરો (સભ્યોમાંથી)</button>';
      if (isOwner && co.length >= 2) h += '<div style="font-size:12px;color:#78716c;font-weight:700">વડમાં વધુમાં વધુ 3 એડમિન રાખી શકાય.</div>';
      if (!isOwner) h += '<div style="font-size:12px;color:#78716c;font-weight:700">તમે આ વડના સહ-એડમિન છો: વિનંતી જોઈ/મંજૂર કરી શકો. મરણ નોંધ મંજૂર અને એડમિન બદલવું ફક્ત વડ બનાવનાર કરી શકે.</div>';
      return h;
    }
    async function addAdminPicker() {
      var co = coUids();
      var elig = Object.keys(members).filter(function (u) { return u !== user.uid && co.indexOf(u) < 0; });
      var h = '<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-size:18px;font-weight:800">➕ એડમિન પસંદ કરો</div><button id="adBack" style="' + BB + '">← પાછા</button></div>' +
        '<div style="font-size:12.5px;color:#78716c;font-weight:700;margin:6px 0">ફક્ત તમારા વડમાં જોડાયેલા (લોગિન) સભ્યો પસંદ થઈ શકે.</div>';
      if (!elig.length) h += '<div style="font-weight:700;padding:10px 0">કોઈ સભ્ય ઉપલબ્ધ નથી. પહેલા સભ્યને વડમાં જોડાવા કહો (તમારો વડ-કોડ આપો).</div>';
      elig.forEach(function (u) {
        var m = members[u];
        h += '<div style="' + CARD + ';display:flex;justify-content:space-between;align-items:center;gap:8px"><b>' + esc(m.name || "-") + (m.ja ? ' ' + esc(m.ja) : '') + '</b>' +
          '<button data-pick="' + esc(u) + '" style="' + BG + '">એડમિન બનાવો</button></div>';
      });
      box.innerHTML = h;
      box.querySelector("#adBack").onclick = render;
      box.querySelectorAll("button[data-pick]").forEach(function (bt) {
        bt.onclick = async function () {
          var u = bt.getAttribute("data-pick"), m = members[u];
          if (!confirm("'" + (m.name || "") + "' ને આ વડના એડમિન બનાવવા છે?\n\nએ સભ્ય વિનંતી મંજૂર/નામંજૂર કરી શકશે.")) return;
          try {
            await db.collection("vads").doc(V.code).update({ adminUids: firebase.firestore.FieldValue.arrayUnion(u) });
            toast("✓ એડમિન ઉમેરાયા");
          } catch (e) { alert("થઈ શક્યું નહીં: " + ((e && e.code) || e)); }
          render();
        };
      });
    }
    async function removeAdmin(u) {
      var m = members[u];
      if (!confirm("'" + ((m && m.name) || "") + "' ને એડમિન માંથી કાઢવા છે?")) return;
      try {
        await db.collection("vads").doc(V.code).update({ adminUids: firebase.firestore.FieldValue.arrayRemove(u) });
        toast("✓ એડમિન કાઢ્યા");
      } catch (e) { alert("થઈ શક્યું નહીં: " + ((e && e.code) || e)); }
      render();
    }

    async function render() {
      box.innerHTML = '<div style="text-align:center;font-weight:800;padding:20px">⏳ લોડ થઈ રહ્યું છે...</div>';
      var pend = [], deaths = [];
      members = {};
      try {
        var base = db.collection("vads").doc(V.code);
        var vd = await base.get(); vadDoc = vd.exists ? vd.data() : {};
        var a = await base.collection("requests").where("status", "==", "pending").get();
        var b = await base.collection("members").get();
        a.forEach(function (d) { pend.push(d.data()); });
        b.forEach(function (d) { members[d.id] = d.data(); });
        try {
          var dq = await base.collection("deathReqs").where("status", "==", "pending").get();
          dq.forEach(function (d) { var o = d.data(); o.id = d.id; deaths.push(o); });
        } catch (e2) {}
      } catch (e) {
        box.innerHTML = '<div style="font-weight:800;padding:14px">લોડ થઈ શક્યું નહીં: ' + esc((e && e.code) || e) + '</div><button id="adX" style="' + BR + '">બંધ કરો</button>';
        box.querySelector("#adX").onclick = close; return;
      }
      pend.sort(function (x, y) { return String(x.createdAt).localeCompare(String(y.createdAt)); });
      deaths.sort(function (x, y) { return String(x.createdAt).localeCompare(String(y.createdAt)); });
      pendingCount = pend.length + deaths.length;
      var mids = Object.keys(members);
      var h = '<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-size:18px;font-weight:800">🛡️ એડમિન પેનલ</div><button id="adX" style="' + BR + '">બંધ</button></div>' +
        '<div style="font-size:13px;color:#78716c;font-weight:700;margin:4px 0 8px">' + esc(V.name || "") + ' • કોડ: <b style="color:#5c190d">' + esc(V.code) + '</b></div>' +
        adminsHtml() +
        '<div style="font-weight:800;margin-top:8px">નવી વિનંતીઓ (' + pend.length + ')</div>';
      if (!pend.length) h += '<div style="color:#78716c;font-weight:700;padding:8px 0">હાલ કોઈ નવી વિનંતી નથી.</div>';
      pend.forEach(function (r) {
        h += '<div style="' + CARD + '"><div style="font-size:16px;font-weight:800">' + esc(r.name || "-") + (r.ja ? ' ' + esc(r.ja) : '') + '</div>' +
          '<div style="font-size:13px;color:#57534e;font-weight:700;margin:3px 0">' + [r.village ? "ગામ: " + esc(r.village) : "", r.birthYear ? "જન્મ વર્ષ: " + esc(r.birthYear) : ""].filter(Boolean).join(" • ") + '</div>' +
          '<div style="font-size:12.5px;color:#78716c;font-weight:700">' + esc(r.email || "") + ' • ' + esc(when(r.createdAt)) + '</div>' +
          '<div style="display:flex;gap:10px;margin-top:10px"><button data-ok="' + esc(r.uid) + '" style="' + BG + '">✓ મંજૂર + જોડો</button><button data-no="' + esc(r.uid) + '" style="' + BR + '">✕ નામંજૂર</button></div></div>';
      });
      h += '<div style="font-weight:800;margin-top:14px">🕊️ મરણ નોંધ વિનંતી (' + deaths.length + ')</div>';
      if (!deaths.length) h += '<div style="color:#78716c;font-weight:700;padding:8px 0">હાલ કોઈ વિનંતી નથી.</div>';
      deaths.forEach(function (r) {
        h += '<div style="' + CARD + '"><div style="font-size:16px;font-weight:800">સ્વ. ' + esc(r.name || "-") + '</div>' +
          '<div style="font-size:13px;color:#57534e;font-weight:700;margin:3px 0">' + [r.fatherName ? "પિતા: " + esc(r.fatherName) : "", r.village ? "ગામ: " + esc(r.village) : ""].filter(Boolean).join(" • ") + '</div>' +
          '<div style="font-size:12.5px;color:#78716c;font-weight:700">વિનંતી: ' + esc(r.byName || "") + ' ' + esc(r.byEmail || "") + ' • ' + esc(when(r.createdAt)) + '</div>' +
          '<div style="font-size:12.5px;color:#b45309;font-weight:700;margin-top:4px">મંજૂર કરશો તો પ્રોફાઇલમાં નામ આગળ "સ્વ." આવશે (પત્નીમાં "ગં.સ્વ.")</div>' +
          '<div style="display:flex;gap:10px;margin-top:10px">' + (isOwner ? '<button data-dok="' + esc(r.id) + '" style="' + BG + '">✓ મંજૂર</button>' : '') + '<button data-dno="' + esc(r.id) + '" style="' + BR + '">✕ નામંજૂર</button></div></div>';
      });
      h += '<div style="font-weight:800;margin-top:14px">વડના સભ્યો (' + mids.length + ')</div>';
      if (!mids.length) h += '<div style="color:#78716c;font-weight:700;padding:8px 0">હજુ કોઈ નથી.</div>';
      mids.forEach(function (u) {
        var m = members[u];
        var pp = m.personId ? D.ps.filter(function (x) { return String(x.id) === String(m.personId); })[0] : null;
        h += '<div style="' + CARD + '"><b>' + esc(m.name || "-") + (m.ja ? ' ' + esc(m.ja) : '') + '</b>' +
          '<div style="font-size:12.5px;color:#78716c;font-weight:700;margin:3px 0">' + (pp ? "✓ જોડાયેલ પ્રોફાઇલ: " + esc(pre(pp) + full(pp)) : "⏳ પ્રોફાઇલ હજુ જોડાઈ નથી") + '</div>' +
          '<button data-link="' + esc(u) + '" style="' + BB + '">🔗 ' + (pp ? "બદલો" : "પ્રોફાઇલ જોડો") + '</button></div>';
      });
      box.innerHTML = h;
      box.querySelector("#adX").onclick = close;
      var addBtn = box.querySelector("#adAddAdm"); if (addBtn) addBtn.onclick = addAdminPicker;
      box.querySelectorAll("button[data-rmadm]").forEach(function (bt) { bt.onclick = function () { removeAdmin(bt.getAttribute("data-rmadm")); }; });
      var all = {}; pend.forEach(function (r) { all[r.uid] = r; });
      box.querySelectorAll("button[data-ok]").forEach(function (bt) { bt.onclick = function () { approve(all[bt.getAttribute("data-ok")]); }; });
      box.querySelectorAll("button[data-no]").forEach(function (bt) { bt.onclick = function () { reject(all[bt.getAttribute("data-no")]); }; });
      var allD = {}; deaths.forEach(function (r) { allD[r.id] = r; });
      box.querySelectorAll("button[data-dok]").forEach(function (bt) { bt.onclick = function () { decideDeath(allD[bt.getAttribute("data-dok")], "approved"); }; });
      box.querySelectorAll("button[data-dno]").forEach(function (bt) { bt.onclick = function () { decideDeath(allD[bt.getAttribute("data-dno")], "rejected"); }; });
      box.querySelectorAll("button[data-link]").forEach(function (bt) { bt.onclick = function () { relink(bt.getAttribute("data-link")); }; });
    }
    function needTree() {
      if (!isOwner && !window.wbMemberMode) { alert("વડનું ઝાડ તમારા ફોનમાં હજુ આવ્યું નથી.\n\nપહેલા તમારી પ્રોફાઇલ વડ સાથે જોડાયેલી હોવી જોઈએ અને 'વડ-મોડ' ચાલુ હોવો જોઈએ (Settings)."); return false; }
      return true;
    }
    async function approve(r) {
      if (!r) return;
      if (!needTree()) return;
      var pid = await pickPerson(r, takenMap());
      if (pid === false) return;
      try {
        var vref = db.collection("vads").doc(V.code);
        var batch = db.batch();
        batch.update(vref.collection("requests").doc(r.uid), { status: "approved", decidedAt: new Date().toISOString() });
        batch.set(vref.collection("members").doc(r.uid), { uid: r.uid, name: r.name || "", ja: r.ja || "", village: r.village || "", joinedAt: new Date().toISOString(), personId: pid });
        await batch.commit();
        publishVad();
        toast("✓ મંજૂર થયું");
      } catch (e) { alert("થઈ શક્યું નહીં: " + ((e && e.code) || e)); }
      render();
    }
    async function reject(r) {
      if (!r) return;
      if (!confirm("નામંજૂર કરવું છે?\n\n" + (r.name || ""))) return;
      try {
        await db.collection("vads").doc(V.code).collection("requests").doc(r.uid).update({ status: "rejected", decidedAt: new Date().toISOString() });
        toast("✓ નામંજૂર કર્યું");
      } catch (e) { alert("થઈ શક્યું નહીં: " + ((e && e.code) || e)); }
      render();
    }
    async function decideDeath(r, status) {
      if (!r) return;
      if (status === "approved" && !isOwner) { alert("મરણ નોંધ મંજૂર ફક્ત વડ બનાવનાર એડમિન કરી શકે."); return; }
      var p = null;
      if (status === "approved") {
        p = D.ps.filter(function (x) { return String(x.id) === String(r.pid) && (!r.n || x.n === r.n); })[0] || null;
        if (!p) p = D.ps.filter(function (x) { return x.n === r.n && (!r.village || (x.gam || x.rah || "") === r.village); })[0] || null;
        if (!p) { alert("આ નામની પ્રોફાઇલ તમારા વડમાં મળી નથી:\n" + (r.name || "")); return; }
        if (p.s === "d") { toast("આ પ્રોફાઇલ પહેલેથી સ્વર્ગવાસ છે"); }
      }
      if (!confirm((status === "approved" ? "મંજૂર કરવું છે? પ્રોફાઇલમાં 'સ્વ.' આવી જશે.\n\n" : "નામંજૂર કરવું છે?\n\n") + (r.name || ""))) return;
      try {
        if (status === "approved" && p) { p.s = "d"; save(); }
        await db.collection("vads").doc(V.code).collection("deathReqs").doc(r.id).update({ status: status, decidedAt: new Date().toISOString() });
        toast(status === "approved" ? "✓ મંજૂર થયું, પ્રોફાઇલમાં સ્વ. આવી ગયું" : "✓ નામંજૂર કર્યું");
      } catch (e) { alert("થઈ શક્યું નહીં: " + ((e && e.code) || e)); }
      render();
    }
    async function relink(u) {
      var m = members[u]; if (!m) return;
      if (!needTree()) return;
      var pid = await pickPerson({ name: m.name, village: m.village, birthYear: "" }, takenMap());
      if (pid === false) return;
      try {
        await db.collection("vads").doc(V.code).collection("members").doc(u).update({ personId: pid });
        publishVad();
        toast("✓ પ્રોફાઇલ જોડાઈ");
      } catch (e) { alert("થઈ શક્યું નહીં: " + ((e && e.code) || e)); }
      render();
    }
    document.body.appendChild(ov);
    render();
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
        '<div class="st-row" onclick="vadShare()"><span>📤 કોડ બીજાને મોકલો</span><em>›</em></div>' +
        '<div class="st-row" onclick="vadAdminPanel()"><span>🛡️ એડમિન પેનલ (નવી વિનંતી)</span><em>' + pendingCount + '</em></div>';
      h += '<div class="st-row" onclick="vadSwitch()"><span>🔑 બીજા વડમાં જોડાઓ</span><em>›</em></div>';
    } else if (myReq && myReq.status === "pending") {
      h += '<div class="st-row"><span>⏳ મંજૂરી બાકી</span><b>' + esc(myReq.code) + '</b></div>' +
        '<div class="st-row" onclick="vadCancelReq()"><span>✕ વિનંતી રદ કરો</span><em>›</em></div>';
    } else if (myReq && myReq.status === "approved") {
      h += '<div class="st-row"><span>✓ તમે વડના સભ્ય બન્યા</span><b>' + esc(myReq.code) + '</b></div>';
      if (coVad) h += '<div class="st-row" onclick="vadAdminPanel()"><span>🛡️ એડમિન પેનલ (સહ-એડમિન)</span><em>' + pendingCount + '</em></div>';
      if (window.wbMemberMode) {
        h += '<div class="st-row"><span>તમે ફક્ત તમારી પ્રોફાઇલ ફેરવી શકો</span></div>' +
          '<div class="st-row" onclick="vadLeaveMode()"><span>🚪 વડ-મોડ માંથી બહાર નીકળો</span><em>›</em></div>';
      } else if (lget("wadbook-vad-optout") === "1") {
        h += '<div class="st-row" onclick="vadEnterMode()"><span>🌳 વડ-મોડ ફરી ચાલુ કરો</span><em>›</em></div>';
      } else if (!memberLinked) {
        h += '<div class="st-row"><span>⏳ એડમિન તમારી પ્રોફાઇલ જોડશે</span></div>';
      }
    } else {
      if (myReq && myReq.status === "rejected") h += '<div class="st-row"><span>❌ તમારી વિનંતી નામંજૂર થઈ</span><b>' + esc(myReq.code) + '</b></div>';
      h += '<div class="st-row" onclick="vadJoin()"><span>🔑 મારા વડનો કોડ છે (જોડાઓ)</span><em>›</em></div>' +
        '<div class="st-row" onclick="vadCreate()"><span>➕ મારા વડનો કોડ બનાવો</span><em>›</em></div>';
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
