// Wadbook - badha vad ni gaam / shakh sankhya (fakt nam + sankhya, koi personal mahiti nahi)
(function () {
  "use strict";
  if (!window.firebase || typeof wbLocalCounts !== "function") return;
  try { if (!firebase.apps.length && window.WADBOOK_FIREBASE) firebase.initializeApp(window.WADBOOK_FIREBASE); } catch (e) {}
  if (!firebase.apps.length) return;
  var auth = firebase.auth(), db = firebase.firestore(), user = null;

  function toList(o) { return Object.keys(o || {}).map(function (n) { return { n: n, c: o[n] }; }); }

  async function pushMine() {
    var code = wbOwnVadCode();
    if (!user || !code) return;
    var c = wbLocalCounts();
    var hash = JSON.stringify(c);
    try { if (localStorage.getItem("wadbook-stats-pushed") === code + "|" + hash) return; } catch (e) {}
    try {
      await db.collection("wadbook_place_stats").doc(code).set({
        village: toList(c.village), shakh: toList(c.shakh), updatedAt: Date.now()
      });
      try { localStorage.setItem("wadbook-stats-pushed", code + "|" + hash); } catch (e) {}
    } catch (e) {}
  }
  var unsub = null;
  function listen() {
    if (unsub) return;
    unsub = db.collection("wadbook_place_stats").onSnapshot(function (r) {
      var all = {};
      r.forEach(function (d) { var o = d.data(); all[d.id] = { village: o.village || [], shakh: o.shakh || [] }; });
      wbSetStats(all);
      if (typeof window.wbStatsUpdated === "function") window.wbStatsUpdated();
    }, function () {});
  }
  function pull() { listen(); }
  // વડ-સભ્ય માટે: ગામ/શાખ ડિરેક્ટરી ખુલે ત્યારે એડમિને કરેલા ફેરફાર/ડિલીટ તાજા લાવે
  async function refreshMemberPeople() {
    var code = ""; try { code = localStorage.getItem("wadbook-vad-mode") || ""; } catch (e) {}
    if (!user || !code) return;
    try {
      var r = await db.collection("vads").doc(code).collection("people").get();
      var ps = []; r.forEach(function (d) { ps.push(d.data()); });
      if (!ps.length) return;
      var ja = ""; try { ja = (JSON.parse(localStorage.getItem("wadbook-vad-data") || "{}") || {}).ja || ""; } catch (e) {}
      localStorage.setItem("wadbook-dir-data", JSON.stringify({ code: code, ps: ps, ja: ja }));
      if (typeof window.wbStatsUpdated === "function") window.wbStatsUpdated();
      pushMine();
    } catch (e) {}
  }
  window.wbStatsPush = pushMine;
  if (typeof window.cloudAutoSave === "function") {
    var orig = window.cloudAutoSave, t = null;
    window.cloudAutoSave = function () {
      var r = orig.apply(this, arguments);
      clearTimeout(t); t = setTimeout(pushMine, 8000);
      return r;
    };
  }
  auth.onAuthStateChanged(function (u) {
    user = u;
    if (u) { refreshMemberPeople().then(function(){ return pushMine(); }).then(pull); }
    else if (unsub) { try { unsub(); } catch (e) {} unsub = null; }
  });
  // નવું નામ ઉમેરાય/ફેરફાર થાય તો થોડી વારમાં સંખ્યા આપોઆપ અપડેટ (ફેરફાર ન હોય તો કંઈ લખાતું નથી)
  setInterval(function () { if (!document.hidden) pushMine(); }, 20000);
  document.addEventListener("visibilitychange", function () { if (document.hidden) pushMine(); });
  window.addEventListener("pagehide", function () { pushMine(); });
})();
