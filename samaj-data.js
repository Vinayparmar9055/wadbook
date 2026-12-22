/**
 * શ્રી બનાસકાંઠા ગુર્જર પ્રજાપતિ સમાજ - Wadbook
 * ડાયનેમિક ગામ અને પેટા જાતિ (શાખ) ડેટાબેઝ
 * નોંધ: ભવિષ્યમાં નવું નામ ઉમેરવા માટે ફક્ત યાદીમાં અલ્પવિરામ (,) કરીને નામ લખો.
 *
 * v2: app.js નો અસલી ડેટા ("wadbook-v1" -> D.ps) વાંચે છે,
 *     "ટડાય ( બનાસકાંઠા )" જેવા નામ "ટડાય" સાથે મેચ થાય છે.
 */

const BASE_SHAKH_LIST = [
  "ટડાવા", "જાણદિયા", "ભોરેલા", "ડોડગામા", "ભૈડુસા",
  "ડાડી", "ચૌહાણ", "સાતરીયા", "આબુવા", "સાયડિયા",
  "વાવેસા", "રામેડીયા", "મકવાણા", "ઘોડા", "બગેડીયા",
  "સરવાળિયા", "ભાટવેરા", "સપરેડીયા", "મોરવાડીયા", "ભાટી",
  "થરાદરા", "ડાંગરીયા", "ધુણેલા", "ધોણેસલા", "સેણુવા",
  "ચિબડીયા", "ગોહેલ / ગોહિલ"
];

const BASE_VILLAGE_LIST = [
  "ટડાવ", "પાલડી", "હરસડ", "ઉચપા", "જામપુર", "પળાદર",
  "ભાટવર", "ખોયડા - ખોરડા", "જમડા", "નેહડા - નેહડી", "કોડ",
  "વડમ", "વાણાસણ", "ગોળીયું - ગોળીયા", "દાંતીયાનીઢાણી - દાંટિયાઢાણી", "સોતાના - સોતાણા",
  "પાલડી મીઠી", "વાઘાસણ", "વાવ", "ખીમાણાવાસ", "મારવાડ",
  "જોડીયા", "રડકા", "તાકવા", "ભાવનગર", "અમદાવાદ",
  "કલોલ", "કડી", "મહેસાણા", "ઉંઝા", "સિદ્ધપુર",
  "પાટણ", "પાલનપુર", "ડીસા", "થરાદ", "અભેપુરા",
  "હારીજ", "દેવપુરા", "ચેમ્બુઆ", "જેટલા", "પારલુ",
  "બાવળીયારી", "સાયડા", "કણભુણ", "મમાણા", "વેડલા",
  "સપ્રેડા", "સાંગા", "મોરવાડા"
];

// સામાન્ય જોડણી અને અંગ્રેજી સર્ચ માટે સ્માર્ટ કીવર્ડ મેપિંગ (વૈકલ્પિક)
const SEARCH_ALIASES = {
  "ટડાવા": "tadava tadawa ટડાવ",
  "જાણદિયા": "janadiya jandiya જાણદીયા",
  "ભોરેલા": "bhorela",
  "ડોડગામા": "dodgama",
  "ભૈડુસા": "bhaidusa bhendsa ભેંડસા",
  "ડાડી": "dadi",
  "ચૌહાણ": "chauhan chouhan",
  "સાતરીયા": "satariya satriya સાતરિયા",
  "આબુવા": "abuva abuwa",
  "સાયડિયા": "saydiya sayadiya સાયડીયા",
  "વાવેસા": "vavesa wavesa",
  "રામેડીયા": "ramediya રામેડિયા",
  "મકવાણા": "makwana makvana",
  "ઘોડા": "ghoda",
  "બગેડીયા": "bagediya bagadiya બગેડિયા બગડીયા",
  "સરવાળિયા": "sarvaliya sarwaliya સરવાળીયા",
  "ભાટવેરા": "bhatvera bhatwera",
  "સપરેડીયા": "saprediya સપરેડિયા",
  "મોરવાડીયા": "morvadiya morwadiya મોરવાડિયા",
  "ભાટી": "bhati",
  "થરાદરા": "tharadra",
  "ડાંગરીયા": "dangariya ડાંગરિયા",
  "ધુણેલા": "dhunela",
  "ધોણેસલા": "dhonesla",
  "સેણુવા": "senuva senuwa",
  "ચિબડીયા": "chibdiya chibadiya ચિબડિયા",
  "ગોહેલ / ગોહિલ": "gohel gohil ગોહેલ ગોહિલ",
  "પાલડી": "paldi paladi",
  "હરસડ": "harsad",
  "ઉચપા": "uchpa uchapa",
  "જામપુર": "jampur jamapur જમપુર",
  "ટડાવ": "tadav tadaw tadai ટડાય",
  "પળાદર": "paladar pladar",
  "ભાટવર": "bhatvar bhatwar",
  "ખોયડા - ખોરડા": "khoyda khorda ખોયડા ખોરડા",
  "જમડા": "jamda",
  "નેહડા - નેહડી": "nehda nehdi નેહડા નેહડી",
  "કોડ": "kod",
  "વડમ": "vadam wadam",
  "વાણાસણ": "vanasan wanasan",
  "ગોળીયું - ગોળીયા": "goliyu goliya ગોળીયું ગોળીયા",
  "દાંતીયાનીઢાણી - દાંટિયાઢાણી": "dantiyanidhani dantiyadhani dhani ઢાણી દાંતીયા",
  "સોતાના - સોતાણા": "sotana sontana સોતાના સોતાણા સોંતાણા",
  "પાલડી મીઠી": "paldi mithi mithi paldi મીઠી",
  "વાઘાસણ": "vaghasan waghasan",
  "વાવ": "vav wav",
  "ખીમાણાવાસ": "khimanavas khimanawas ખીમાણા",
  "મારવાડ": "marvad marwad",
  "જોડીયા": "jodiya જોડિયા",
  "રડકા": "radka",
  "તાકવા": "takva takwa ટાકવા",
  "ભાવનગર": "bhavnagar",
  "અમદાવાદ": "ahmedabad amdavad",
  "કલોલ": "kalol",
  "કડી": "kadi",
  "મહેસાણા": "mehsana mahesana",
  "ઉંઝા": "unjha unja ઊંઝા",
  "સિદ્ધપુર": "sidhpur siddhpur",
  "પાટણ": "patan",
  "પાલનપુર": "palanpur",
  "ડીસા": "deesa disa",
  "થરાદ": "tharad",
  "અભેપુરા": "abhepura abepura અબેપુરા",
  "હારીજ": "harij",
  "દેવપુરા": "devpura dewpura",
  "ચેમ્બુઆ": "chembua shembua શેમ્બુઆ",
  "જેટલા": "jetla jetala",
  "પારલુ": "parlu paralu",
  "બાવળીયારી": "bavaliyari bawaliyari બાવળિયારી",
  "સાયડા": "sayda sayada",
  "કણભુણ": "kanbhun કણભુણા",
  "મમાણા": "mamana",
  "વેડલા": "vedla wedla",
  "સપ્રેડા": "sapreda",
  "સાંગા": "sanga",
  "મોરવાડા": "morvada morwada"
};

/**
 * નામ સાફ કરે: "ટડાય ( બનાસકાંઠા )" -> "ટડાય", વધારાની જગ્યા કાઢે, નાના અક્ષર
 */
// જૂની / ખોટી જોડણી -> સાચું નામ (જૂની પ્રોફાઇલ સુધારવાની જરૂર નથી, ગણતરી આપમેળે સાચી થાય)
const SAMAJ_NAME_FIXES = {
  "ટડાય": "ટડાવ",
  "જમપુર": "જામપુર"
};

// બધા વડ માટેની સહિયારી યાદી / સુધારા (Firebase માંથી આવે છે, ફોનમાં કેશ થાય છે)
const PLACES_CACHE_KEY = "wadbook-places-cache";
let _PC = (function () { try { return JSON.parse(localStorage.getItem(PLACES_CACHE_KEY) || "{}") || {}; } catch (e) { return {}; } })();
let _FIXMAP = {};
function _rebuildFixMap() { _FIXMAP = Object.assign({}, SAMAJ_NAME_FIXES, (_PC && _PC.fixes) || {}); }
_rebuildFixMap();
function wbSetPlacesCache(o) {
  _PC = o || {};
  _rebuildFixMap();
  try { localStorage.setItem(PLACES_CACHE_KEY, JSON.stringify(_PC)); } catch (e) {}
}
function wbGetPlacesCache() { return _PC || {}; }

function cleanSamajName(s) {
  const c = String(s || "")
    .replace(/[\(\[（][^\)\]）]*[\)\]）]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  return _FIXMAP[c] || c;
}

/**
 * દેખાવ માટે નામ: જૂની જોડણી હોય તો સાચી જોડણી આપે
 */
function fixSamajName(raw) {
  const v = String(raw || "").replace(/[\(\[（][^\)\]）]*[\)\]）]/g, " ").replace(/\s+/g, " ").trim();
  return _FIXMAP[v.toLowerCase()] || v;
}

/**
 * યાદીના નામના બધા રૂપ: "ખોયડા - ખોરડા" -> ["ખોયડા - ખોરડા", "ખોયડા", "ખોરડા"]
 */
function samajNameVariants(name) {
  const full = cleanSamajName(name);
  const parts = full.split(/\s*[-\/]\s*/).map(x => x.trim()).filter(Boolean);
  return Array.from(new Set([full, ...parts]));
}

/**
 * સભ્યની શાખ / ગામ (સાફ કરેલ)
 */
function getMemberValue(type, m) {
  return type === "shakh"
    ? cleanSamajName(m.shakh || m.subcaste || m.gotra || "")
    : cleanSamajName(m.village || m.gam || m.nativePlace || m.city || "");
}

/**
 * સભ્ય યાદીના નામ સાથે મેચ થાય છે કે નહીં
 */
function samajMatch(type, m, listName) {
  return samajPlaceRoles(type, m, listName).length > 0;
}

/**
 * કયા કારણે મેચ થયું: ["વતન"], ["હાલ રહેઠાણ"], બંને, અથવા ["શાખ"]
 */
function samajPlaceRoles(type, m, listName) {
  const variants = samajNameVariants(listName);
  const roles = [];
  if (type === "shakh") {
    if (variants.includes(getMemberValue("shakh", m))) roles.push("શાખ");
    return roles;
  }
  // ગામ / શહેર: સભ્ય હાલ જ્યાં રહે છે ત્યાં ગણાય (હાલ રહેઠાણ ખાલી હોય તો જ વતન)
  const live = cleanSamajName(m.res || "") || cleanSamajName(m.village || m.gam || m.nativePlace || m.city || "");
  if (live && variants.includes(live)) roles.push("હાલ રહેઠાણ");
  return roles;
}

/**
 * Wadbook (app.js) નો અસલી ડેટા વાંચે છે: localStorage "wadbook-v1" -> { ps:[...], ja:"..." }
 * ps માં દરેક સભ્ય: n=નામ, sur=અટક, ja=જાતિ/શાખ, gam=મૂળ ગામ, img=ફોટો, f=પિતાનો id
 */
function getWadbookRecords() {
  const out = [];
  try {
    let raw = localStorage.getItem("wadbook-v1");
    // વડ-સભ્ય મોડ: એડમિનનો વડ "wadbook-vad-data" માં હોય છે (app.js ની જેમ)
    try {
      if (localStorage.getItem("wadbook-vad-mode")) {
        const vd = localStorage.getItem("wadbook-vad-data");
        const vo = vd && JSON.parse(vd);
        if (vo && Array.isArray(vo.ps) && vo.ps.length) raw = vd;
        // directory ખુલે ત્યારે Firebase માંથી તાજો વડ-ડેટા (place-stats.js મૂકે છે)
        const dd = JSON.parse(localStorage.getItem("wadbook-dir-data") || "null");
        if (dd && dd.code === localStorage.getItem("wadbook-vad-mode") && Array.isArray(dd.ps) && dd.ps.length) raw = JSON.stringify(dd);
      }
    } catch (e) {}
    if (raw) {
      const D = JSON.parse(raw);
      const ps = (D && Array.isArray(D.ps)) ? D.ps : [];
      const byId = id => ps.find(x => x && x.id == id);
      const fullName = p => {
        if (p.g === "F") {
          const husb = ps.find(x => x && (x.sp == p.id || (p.sp && x.id == p.sp)));
          if (husb) return p.n + " " + husb.n;
          const dad = p.f && byId(p.f);
          if (dad) return p.n + " " + dad.n;
          return p.n || "";
        }
        const dad = p.f && byId(p.f);
        return (p.n || "") + (dad ? " " + dad.n : "");
      };
      ps.forEach(p => {
        if (!p) return;
        out.push({
          id: p.id,
          familyId: p.f || "",
          name: fullName(p).trim(),
          sur: p.sur || "",
          // સ્ત્રીની શાખ = પિયરની (પિતાની) શાખ, સાસરીની નહીં
          shakh: (function () {
            if (p.g === "F") {
              // સ્ત્રી: પોતાની પિયરની શાખ (લગ્ન પહેલાંની) પહેલી, પછી પિતાની શાખ. સાસરીની (પતિની) શાખ નહીં.
              if (p.ja) return p.ja;
              const dad = p.f && byId(p.f);
              if (dad && dad.ja) return dad.ja;
              const married = !!(p.sp || ps.some(x => x.sp == p.id));
              return married ? "" : ((D && D.ja) || "");
            }
            return p.ja || (D && D.ja) || "";
          })(),
          village: p.gam || "",
          res: p.rah || "",
          photo: p.img || ""
        });
      });
    }
  } catch (e) {
    console.warn("Wadbook data read warning:", e);
  }
  return out;
}

/**
 * હાથે ઉમેરેલા ગામ / શાખ (આ ફોનમાં સેવ થાય છે)
 */
const EXTRA_PLACES_KEY = "wadbook-extra-places";
function getExtraPlaces() {
  try {
    const o = JSON.parse(localStorage.getItem(EXTRA_PLACES_KEY) || "{}");
    return { village: Array.isArray(o.village) ? o.village : [], shakh: Array.isArray(o.shakh) ? o.shakh : [] };
  } catch (e) { return { village: [], shakh: [] }; }
}

/**
 * મળતા આવતા નામ (એક અક્ષરનો ફરક) શોધે: "ટડાય" ~ "ટડાવ"
 */
function samajEditDistanceLE1(a, b) {
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, diff = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++diff > 1) return false;
    if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
  }
  return diff + (la - i) + (lb - j) <= 1;
}
function findSimilarPlaces(type, raw) {
  const key = cleanSamajName(raw);
  if (key.length < 3) return [];
  const { shakh, villages } = getDynamicSamajLists();
  const list = type === "shakh" ? shakh : villages;
  return list.filter(n => samajNameVariants(n).some(v => v !== key && samajEditDistanceLE1(v, key)));
}
function placeExists(type, raw) {
  const key = cleanSamajName(raw);
  const { shakh, villages } = getDynamicSamajLists();
  return (type === "shakh" ? shakh : villages).some(n => samajNameVariants(n).includes(key));
}
/**
 * નવું ગામ / શાખ ઉમેરે. પહેલેથી હોય તો ઉમેરતું નથી (નામ પાછું આપે છે).
 * return { added: true/false, name }
 */
function addExtraPlace(type, raw) {
  const name = fixSamajName(raw);
  if (!name || name.length < 2) return { added: false, name: "" };
  if (placeExists(type, name)) return { added: false, name };
  const extra = getExtraPlaces();
  const k = type === "shakh" ? "shakh" : "village";
  extra[k].push(name);
  try { localStorage.setItem(EXTRA_PLACES_KEY, JSON.stringify(extra)); } catch (e) {}
  try { if (window.wbPushPlace) window.wbPushPlace(k, name); } catch (e) {}
  return { added: true, name };
}

/**
 * બેઝ લિસ્ટ + યુઝરે નવા ઉમેરેલા ગામ/શાખ બંનેને ભેગા કરીને સંપૂર્ણ ડાયનેમિક યાદી આપે છે
 */
function getDynamicSamajLists() {
  const members = getWadbookRecords();
  const shakh = BASE_SHAKH_LIST.slice();
  const villages = BASE_VILLAGE_LIST.slice();

  const addIfNew = (list, type, rawVal) => {
    const val = fixSamajName(rawVal);
    if (!val) return;
    const key = val.toLowerCase();
    const exists = list.some(n => samajNameVariants(n).includes(key));
    if (!exists) list.push(val);
  };

  // બધા વડમાંથી સહિયારી (Firebase) યાદી
  const pc = wbGetPlacesCache();
  (pc.village || []).forEach(v => addIfNew(villages, "village", v));
  (pc.shakh || []).forEach(v => addIfNew(shakh, "shakh", v));

  // આ ફોનમાં હાથે ઉમેરેલા ગામ / શાખ
  const extra = getExtraPlaces();
  (extra.village || []).forEach(v => addIfNew(villages, "village", v));
  (extra.shakh || []).forEach(v => addIfNew(shakh, "shakh", v));

  members.forEach(m => {
    addIfNew(shakh, "shakh", m.shakh);
    addIfNew(villages, "village", m.village);
    addIfNew(villages, "village", m.res);
  });

  return { shakh, villages, members };
}

/**
 * ઓટો-સજેશન સર્ચ ફંક્શન (ગુજરાતી + English બંનેમાં કામ કરે)
 */
function searchSamajAutoComplete(query, filterType = "all") {
  const { shakh, villages, members } = getDynamicSamajLists();
  const q = (query || "").trim().toLowerCase();
  const results = [];

  const countMatches = (type, name) => members.filter(m => samajMatch(type, m, name)).length;

  if (filterType === "all" || filterType === "village") {
    villages.forEach(name => {
      const alias = (SEARCH_ALIASES[name] || "").toLowerCase();
      if (!q || name.toLowerCase().includes(q) || alias.includes(q)) {
        results.push({
          type: "village",
          label: "ગામ / શહેર",
          name,
          count: countMatches("village", name)
        });
      }
    });
  }

  if (filterType === "all" || filterType === "shakh") {
    shakh.forEach(name => {
      const alias = (SEARCH_ALIASES[name] || "").toLowerCase();
      if (!q || name.toLowerCase().includes(q) || alias.includes(q)) {
        results.push({
          type: "shakh",
          label: "શાખ",
          name,
          count: countMatches("shakh", name)
        });
      }
    });
  }

  return results;
}


/**
 * સભ્યના નામથી શોધ (બધા શબ્દો મળવા જોઈએ; નામ + અટક)
 */
function searchMembersByName(query) {
  const words = String(query || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return getWadbookRecords().filter(m => {
    const hay = ((m.name || "") + " " + (m.sur || "")).toLowerCase();
    return words.every(w => hay.includes(w));
  });
}


/* ===== બધા વડની સહિયારી સંખ્યા (ફક્ત ગામ/શાખનું નામ + સંખ્યા, કોઈ અંગત વિગત નહીં) ===== */
const STATS_KEY = "wadbook-place-stats";
function wbLocalCounts() {
  const members = getWadbookRecords();
  const out = { village: {}, shakh: {} };
  members.forEach(m => {
    const v = fixSamajName(m.res || m.village || "");
    const sh = fixSamajName(m.shakh || "");
    if (v) out.village[v] = (out.village[v] || 0) + 1;
    if (sh) out.shakh[sh] = (out.shakh[sh] || 0) + 1;
  });
  return out;
}
function wbOwnVadCode() {
  try { return localStorage.getItem("wadbook-vad-mode") || localStorage.getItem("wadbook-vad-code") || ""; } catch (e) { return ""; }
}
function wbSetStats(o) { try { localStorage.setItem(STATS_KEY, JSON.stringify(o || {})); } catch (e) {} }
function wbGetStats() { try { return JSON.parse(localStorage.getItem(STATS_KEY) || "{}") || {}; } catch (e) { return {}; } }
/**
 * કુલ સંખ્યા = આ ફોનના વડની (લાઇવ) + બીજા બધા વડની (Firebase માંથી)
 */
function samajCount(type, name, members) {
  const own = members.filter(m => samajMatch(type, m, name)).length;
  const st = wbGetStats(), mine = wbOwnVadCode();
  const variants = samajNameVariants(name);
  let others = 0;
  Object.keys(st).forEach(code => {
    if (code === mine) return;
    ((st[code] && st[code][type]) || []).forEach(r => {
      if (variants.includes(cleanSamajName(r.n))) others += Number(r.c) || 0;
    });
  });
  return own + others;
}
