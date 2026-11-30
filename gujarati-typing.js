/**
 * Wadbook Smart Gujarati Typing Engine v4
 * - Popup fakt pehli var j dekhay (pachhi kyarey nahi)
 * - Shri/Shrimati vali patti kadhi nakhi
 * - "Gujarati: chalu" nanu button kadhi nakhyu
 * - lang="gu" mukvanu band (keyboard na GU-EN mode ne lidhe space-bar long-press nahoto chalto)
 * - English ma lakho to Gujarati thay e typing engine barabar chalu
 */
(function () {
  if (window.__wbGujaratiTypingLoaded) return;
  window.__wbGujaratiTypingLoaded = true;

  const gujaratiEnabled = true;
  const POPUP_KEY = 'wadbook-gu-popup-seen';

  const wordDictionary = {
    'wadbook': 'Wadbook',
    'prajapati': 'પ્રજાપતિ',
    'gurjar': 'ગુર્જર',
    'banaskantha': 'બનાસકાંઠા',
    'tadava': 'ટડાવા',
    'tadav': 'ટડાવ',
    'taday': 'ટડાય',
    'bhavnagar': 'ભાવનગર',
    'ahmedabad': 'અમદાવાદ',
    'tharad': 'થરાદ',
    'vav': 'વાવ',
    'deesa': 'ડીસા',
    'palanpur': 'પાલનપુર',
    'mehsana': 'મહેસાણા',
    'parmar': 'પરમાર',
    'makwana': 'મકવાણા',
    'chauhan': 'ચૌહાણ',
    'janadiya': 'જાણદિયા',
    'vinay': 'વિનય',
    'vinaybhai': 'વિનયભાઈ',
    'karshanbhai': 'કરશનભાઈ',
    'karshan': 'કરશન',
    'kishanbhai': 'કિશનભાઈ',
    'rameshbhai': 'રમેશભાઈ',
    'maheshbhai': 'મહેશભાઈ',
    'sureshbhai': 'સુરેશભાઈ',
    'nareshbhai': 'નરેશભાઈ',
    'dineshbhai': 'દિનેશભાઈ',
    'bharatbhai': 'ભરતભાઈ',
    'jayeshbhai': 'જયેશભાઈ',
    'shaileshbhai': 'શૈલેષભાઈ',
    'babubhai': 'બાબુભાઈ',
    'mohanbhai': 'મોહનભાઈ',
    'shradhanjali': 'શ્રદ્ધાંજલિ',
    'besanu': 'બેસણું',
    'antimyatra': 'અંતિમયાત્રા',
    'panidhol': 'પાણીઢોળ',
    'punyatithi': 'પુણ્યતિથિ',
    'om': 'ૐ',
    'shanti': 'શાંતિ',
    'sw': 'સ્વ.',
    'shri': 'શ્રી',
    'shrimati': 'શ્રીમતી'
  };

  const vowelsInd = [
    ['au', 'ઔ'], ['ou', 'ઔ'], ['ai', 'ઐ'], ['ei', 'ઐ'],
    ['aa', 'આ'], ['ee', 'ઈ'], ['ii', 'ઈ'],
    ['oo', 'ઊ'], ['uu', 'ઊ'], ['ri', 'ઋ'], ['ru', 'ઋ'],
    ['e', 'એ'], ['o', 'ઓ'],
    ['a', 'અ'], ['i', 'ઇ'], ['u', 'ઉ']
  ];

  const matras = [
    ['au', 'ૌ'], ['ou', 'ૌ'], ['ai', 'ૈ'], ['ei', 'ૈ'],
    ['aa', 'ા'], ['ee', 'ી'], ['ii', 'ી'],
    ['oo', 'ૂ'], ['uu', 'ૂ'], ['ri', 'ૃ'], ['ru', 'ૃ'],
    ['e', 'ે'], ['o', 'ો'],
    ['i', 'િ'], ['u', 'ુ'], ['a', '']
  ];

  const consonants = [
    ['ksh', 'ક્ષ'], ['x', 'ક્ષ'], ['gny', 'જ્ઞ'], ['jny', 'જ્ઞ'], ['gy', 'જ્ઞ'],
    ['shr', 'શ્ર'], ['tr', 'ત્ર'],
    ['kh', 'ખ'], ['gh', 'ઘ'], ['ng', 'ઙ'],
    ['chh', 'છ'], ['ch', 'ચ'], ['jh', 'ઝ'], ['nj', 'ઞ'],
    ['Th', 'ઠ'], ['Dh', 'ઢ'], ['N', 'ણ'],
    ['th', 'થ'], ['dh', 'ધ'], ['T', 'ટ'], ['D', 'ડ'],
    ['ph', 'ફ'], ['f', 'ફ'], ['bh', 'ભ'],
    ['sh', 'શ'], ['Sh', 'ષ'], ['S', 'ષ'], ['L', 'ળ'],
    ['k', 'ક'], ['q', 'ક'], ['g', 'ગ'],
    ['c', 'ચ'], ['j', 'જ'], ['z', 'ઝ'],
    ['t', 'ત'], ['d', 'દ'], ['n', 'ન'],
    ['p', 'પ'], ['b', 'બ'], ['m', 'મ'],
    ['y', 'ય'], ['r', 'ર'], ['l', 'લ'], ['v', 'વ'], ['w', 'વ'],
    ['s', 'સ'], ['h', 'હ']
  ];

  function normalizeForMobileCaps(word) {
    if (word.length > 1 && word[0] >= 'A' && word[0] <= 'Z' && word.slice(1) === word.slice(1).toLowerCase()) {
      return word[0].toLowerCase() + word.slice(1);
    }
    if (word.length === 1 && word >= 'A' && word <= 'Z') {
      return word.toLowerCase();
    }
    return word;
  }

  function transliterateWord(rawWord) {
    if (!rawWord) return rawWord;
    if (/^[0-9@._:/-]+$/.test(rawWord)) return rawWord;

    const lower = rawWord.toLowerCase();
    if (wordDictionary[lower]) return wordDictionary[lower];

    let suffix = '';
    let stem = normalizeForMobileCaps(rawWord);

    if (lower.endsWith('bhai') && lower.length > 4) {
      stem = normalizeForMobileCaps(rawWord.slice(0, -4));
      suffix = 'ભાઈ';
    } else if (lower.endsWith('ben') && lower.length > 3) {
      stem = normalizeForMobileCaps(rawWord.slice(0, -3));
      suffix = 'બેન';
    } else if (lower.endsWith('kumar') && lower.length > 5) {
      stem = normalizeForMobileCaps(rawWord.slice(0, -5));
      suffix = 'કુમાર';
    } else if (lower.endsWith('lal') && lower.length > 3) {
      stem = normalizeForMobileCaps(rawWord.slice(0, -3));
      suffix = 'લાલ';
    }

    if (wordDictionary[stem.toLowerCase()]) {
      return wordDictionary[stem.toLowerCase()] + suffix;
    }

    let out = '';
    let i = 0;
    const len = stem.length;

    while (i < len) {
      const rest = stem.slice(i);

      if ((rest[0] === 'n' || rest[0] === 'm') && i > 0 && i + 1 < len) {
        const nextChar = rest[1];
        if (!'aeiouAEIOUyYhHnNmM'.includes(nextChar) && /[a-zA-Z]/.test(nextChar)) {
          out += 'ં';
          i += 1;
          continue;
        }
      }

      let matchedC = null;
      for (const [en, gu] of consonants) {
        if (rest.startsWith(en)) {
          matchedC = [en, gu];
          break;
        }
      }

      if (matchedC) {
        const [cEn, cGu] = matchedC;
        i += cEn.length;
        const afterC = stem.slice(i);

        let matchedM = null;
        for (const [vEn, mGu] of matras) {
          if (afterC.startsWith(vEn)) {
            matchedM = [vEn, mGu];
            break;
          }
        }

        if (matchedM) {
          out += cGu + matchedM[1];
          i += matchedM[0].length;
        } else {
          if (i < len && /[a-zA-Z]/.test(stem[i])) {
            out += cGu + '્';
          } else {
            out += cGu;
          }
        }
        continue;
      }

      let matchedV = null;
      for (const [vEn, vGu] of vowelsInd) {
        if (rest.startsWith(vEn)) {
          matchedV = [vEn, vGu];
          break;
        }
      }
      if (matchedV) {
        out += matchedV[1];
        i += matchedV[0].length;
        continue;
      }

      out += stem[i];
      i += 1;
    }

    return out + suffix;
  }

  function isEligibleInput(el) {
    if (!el) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName === 'INPUT') {
      const t = (el.type || 'text').toLowerCase();
      return ['text', 'search'].includes(t) && !el.readOnly && !el.disabled;
    }
    return false;
  }

  function convertTrailingWord(el, extraChar) {
    const pos = el.selectionStart;
    if (pos === null) return;
    const val = el.value;
    const before = val.slice(0, pos);
    const after = val.slice(pos);

    const m = before.match(/([a-zA-Z]+)$/);
    if (!m) return;

    const engWord = m[1];
    const guWord = transliterateWord(engWord);
    const newBefore = before.slice(0, before.length - engWord.length) + guWord + extraChar;
    el.value = newBefore + after;
    el.setSelectionRange(newBefore.length, newBefore.length);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  document.addEventListener('keydown', function (e) {
    if (!gujaratiEnabled) return;
    const el = e.target;
    if (!isEligibleInput(el)) return;

    if (e.key === ' ' || e.key === ',' || e.key === '.') {
      const pos = el.selectionStart;
      const before = el.value.slice(0, pos);
      if (/[a-zA-Z]+$/.test(before)) {
        e.preventDefault();
        convertTrailingWord(el, e.key);
      }
    }
  }, true);

  document.addEventListener('input', function (e) {
    if (!gujaratiEnabled) return;
    const el = e.target;
    if (!isEligibleInput(el)) return;

    const pos = el.selectionStart;
    if (!pos || pos < 2) return;
    const before = el.value.slice(0, pos);
    const lastCh = before.slice(-1);
    if (lastCh === ' ' || lastCh === ',' || lastCh === '.') {
      const wordPart = before.slice(0, -1);
      const m = wordPart.match(/([a-zA-Z]+)$/);
      if (m) {
        const eng = m[1];
        const gu = transliterateWord(eng);
        const updatedBefore = wordPart.slice(0, wordPart.length - eng.length) + gu + lastCh;
        el.value = updatedBefore + el.value.slice(pos);
        el.setSelectionRange(updatedBefore.length, updatedBefore.length);
      }
    }
  }, true);

  document.addEventListener('focusout', function (e) {
    if (!gujaratiEnabled) return;
    const el = e.target;
    if (!isEligibleInput(el)) return;
    const val = el.value;
    const m = val.match(/([a-zA-Z]+)$/);
    if (m) {
      el.value = val.slice(0, val.length - m[1].length) + transliterateWord(m[1]);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }, true);

  // ---------- Pehli var no popup (fakt ek j var) ----------
  function popupAlreadySeen() {
    try { return localStorage.getItem(POPUP_KEY) === '1'; } catch (e) { return false; }
  }
  function markPopupSeen() {
    try { localStorage.setItem(POPUP_KEY, '1'); } catch (e) {}
  }

  function createPopupUI() {
    const style = document.createElement('style');
    style.textContent = `
      #wbGuPopupOverlay {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.55);
        z-index: 10000;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      #wbGuPopupCard {
        background: #fffdf8;
        border: 2px solid #c9963b;
        border-radius: 18px;
        max-width: 330px;
        width: 100%;
        padding: 20px 18px;
        text-align: center;
        box-shadow: 0 10px 30px rgba(0,0,0,0.35);
        font-family: 'Noto Sans Gujarati', sans-serif;
        color: #2b1d14;
      }
      #wbGuPopupCard .p-icon {
        font-size: 32px;
        margin-bottom: 6px;
      }
      #wbGuPopupCard .p-title {
        font-size: 16.5px;
        font-weight: 800;
        color: #5c190d;
        margin-bottom: 8px;
      }
      #wbGuPopupCard .p-msg {
        font-size: 14px;
        line-height: 1.5;
        font-weight: 600;
        color: #3d281a;
        margin-bottom: 14px;
      }
      #wbGuPopupCard .p-tip {
        font-size: 12px;
        background: #f7eedc;
        border: 1px dashed #c9963b;
        border-radius: 10px;
        padding: 7px 10px;
        color: #5c190d;
        margin-bottom: 15px;
      }
      #wbGuPopupCard .p-btn {
        background: #2b1d14;
        color: #fff;
        border: 1.5px solid #d4a347;
        border-radius: 22px;
        padding: 9px 26px;
        font-size: 14.5px;
        font-weight: 800;
        cursor: pointer;
      }
    `;
    document.head.appendChild(style);

    const popupOverlay = document.createElement('div');
    popupOverlay.id = 'wbGuPopupOverlay';
    popupOverlay.innerHTML = `
      <div id="wbGuPopupCard">
        <div class="p-icon">⌨️🇮🇳</div>
        <div class="p-title">Wadbook ગુજરાતી સૂચના</div>
        <div class="p-msg">બને ત્યાં સુધી ગુજરાતી કીબોર્ડ યૂઝ કરો.</div>
        <div class="p-tip">જો ફોનમાં ગુજરાતી કીબોર્ડ ન હોય, તો English માં લખશો તો પણ આપમેળે ગુજરાતી થશે.</div>
        <button type="button" class="p-btn" id="wbGuPopupOkBtn">સમજાઈ ગયું ✓</button>
      </div>
    `;
    document.body.appendChild(popupOverlay);

    function showPopupOnce(targetInput) {
      if (popupAlreadySeen()) return;
      markPopupSeen(); // pehli var j: dekhadta j yaad rakhi lo
      popupOverlay.style.display = 'flex';
      document.getElementById('wbGuPopupOkBtn').onclick = function () {
        popupOverlay.style.display = 'none';
        if (targetInput) {
          setTimeout(function () { targetInput.focus(); }, 50);
        }
      };
    }
    window.__showWbGuPopup = function () { showPopupOnce(null); };

    document.addEventListener('focusin', function (e) {
      if (!isEligibleInput(e.target)) return;
      // keyboard ne Gujarati-English mode ma nathi dhakelvu: fakt capital-auto band
      try { e.target.setAttribute('autocapitalize', 'off'); } catch (err) {}
      showPopupOnce(e.target);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createPopupUI);
  } else {
    createPopupUI();
  }
})();
