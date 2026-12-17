// Wadbook - badha vad no sahiyaro gaam / shakh list (Firebase: places, placeFixes)
// - Koi pan sabhya navu gaam/shakh lakhe to badha ne dekhashe
// - Mukhya admin jodni sudhari (placeFixes) kare to badha ne lagu thay
// Fakt gaam/shakh na nam upload thay che, koi personal mahiti nahi.
(function () {
  "use strict";
  if (!window.firebase || !firebase.apps || !firebase.apps.length) return;
  if (typeof wbSetPlacesCache !== "function") return; // samaj-data.js (v2) joiye

  var auth = firebase.auth();
  var db = firebase.firestore();
  var user = null, pushing = false, timer = null;

  function hash(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }
  function pid(type, name) {
    return "p" + type.charAt(0) + hash(type + "|" + cleanSamajName(name));
  }
  window.wbPlaceId = pid;
  window.wbHash = hash;

  function okName(n) {
    n = String(n || "").trim();
    return n.length >= 2 && n.length <= 60 && !/https?:|www\./i.test(n);
  }

  async function pull() {
    try {
      var r = await Promise.all([db.collection("places").get(), db.collection("placeFixes").get()]);
      var c = { village: [], shakh: [], fixes: {} };
      r[0].forEach(function (d) {
        var o = d.data();
        if (!okName(o.name)) return;
        if (o.type === "shakh") c.shakh.push(o.name);
        else if (o.type === "village") c.village.push(o.name);
      });
      r[1].forEach(function (d) {
        var o = d.data();
        if (o.from && o.to) c.fixes[String(o.from).trim().toLowerCase()] = String(o.to).trim();
      });
      wbSetPlacesCache(c);
      return true;
    } catch (e) { return false; }
  }
  window.wbPlacesPull = pull;

  // aa phone ma je nam che pan sahiyari yadi ma nathi te
  function localNew() {
    var out = [];
    var L = getDynamicSamajLists();
    var pc = wbGetPlacesCache();
    function known(type, name, base) {
      var key = cleanSamajName(name);
      var cl = (type === "shakh" ? pc.shakh : pc.village) || [];
      return base.concat(cl).some(function (n) { return samajNameVariants(n).indexOf(key) > -1; });
    }
    L.shakh.forEach(function (n) { if (okName(n) && !known("shakh", n, BASE_SHAKH_LIST)) out.push({ type: "shakh", name: n }); });
    L.villages.forEach(function (n) { if (okName(n) && !known("village", n, BASE_VILLAGE_LIST)) out.push({ type: "village", name: n }); });
    return out;
  }

  function put(type, name) {
    return db.collection("places").doc(pid(type, name)).set({
      type: type, name: String(name).trim(), by: user.uid, createdAt: new Date().toISOString()
    });
  }

  async function pushNew() {
    if (!user || pushing) return;
    pushing = true;
    try {
      var list = localNew(), n = 0;
      for (var i = 0; i < list.length && i < 40; i++) {
        try { await put(list[i].type, list[i].name); n++; } catch (e) {}
      }
      if (n) await pull();
    } catch (e) {}
    pushing = false;
  }

  window.wbPushPlace = function (type, name) {
    if (!user || !okName(name)) return;
    put(type, name).then(pull).catch(function () {});
  };

  // profile save thay tyare thodi vare nava nam upload
  if (typeof window.cloudAutoSave === "function") {
    var orig = window.cloudAutoSave;
    window.cloudAutoSave = function () {
      var r = orig.apply(this, arguments);
      clearTimeout(timer);
      timer = setTimeout(pushNew, 6000);
      return r;
    };
  }

  auth.onAuthStateChanged(function (u) {
    user = u;
    if (u) pull().then(function () { setTimeout(pushNew, 3000); });
  });
})();
