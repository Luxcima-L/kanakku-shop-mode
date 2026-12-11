// Kanakku Settings rows © 2026 Luxcima L.
// Theme and "How to talk" are shown as simple dropdown rows; they press the original buttons, so the behaviour is unchanged.
(() => {
  const theme = document.getElementById('themeSel'), mode = document.getElementById('modeSel');
  const click = (sel) => { const b = document.querySelector(sel); if (b) b.click(); };
  const sync = () => {
    const t = document.querySelector('#themeSw .seg.on'); if (theme && t) theme.value = t.dataset.themeSet;
    const m = document.querySelector('#modeSw .seg.on'); if (mode && m) mode.value = m.dataset.mode;
  };
  if (theme) theme.addEventListener('change', () => click(`#themeSw [data-theme-set="${theme.value}"]`));
  if (mode) mode.addEventListener('change', () => click(`#modeSw [data-mode="${mode.value}"]`));
  // labels follow the app language
  const L = { system: ['Phone', 'தானாக', 'फ़ोन'], light: ['Light', 'வெளிச்சம்', 'लाइट'], dark: ['Dark', 'இருட்டு', 'डार्क'], live: ['Live conversation', 'நேரடி உரையாடல்', 'लाइव बातचीत'], rec: ['Record and send', 'பதிவு செய்து அனுப்ப', 'रिकॉर्ड करके भेजें'] };
  const relabel = () => {
    const i = { en: 0, ta: 1, hi: 2 }[globalThis.KUI || 'en'] || 0;
    [theme, mode].forEach((sel) => sel && [...sel.options].forEach((o) => { if (L[o.value]) o.textContent = L[o.value][i]; }));
  };
  const obs = new MutationObserver(() => { sync(); relabel(); });
  document.querySelectorAll('#themeSw .seg, #modeSw .seg').forEach((b) => obs.observe(b, { attributes: true, attributeFilter: ['class'] }));
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  // Shop Mode updates: every 30 s (default), every 10 s, or live captions (computers only: phones give the mic to one listener at a time)
  const speedSel = document.getElementById('speedSel'), note = document.getElementById('speedNote');
  const SL = { '30': ['Every 30 seconds', 'ஒவ்வொரு 30 வினாடி', 'हर 30 सेकंड'], '10': ['Every 10 seconds', 'ஒவ்வொரு 10 வினாடி', 'हर 10 सेकंड'], live: ['Live captions', 'நேரலை எழுத்து', 'लाइव कैप्शन'] };
  const ix = () => ({ en: 0, ta: 1, hi: 2 }[globalThis.KUI || 'en'] || 0);
  const showNote = () => {
    if (!note || !speedSel) return; const v = speedSel.value, i = ix();
    const ok = globalThis.kCaptionsOk ? globalThis.kCaptionsOk() : false;
    note.textContent = v === 'live' ? (ok ? ['Words show while you speak. Sales are still checked every 30 seconds.', 'பேசும்போதே எழுத்து வரும். விற்பனை 30 வினாடிக்கு ஒருமுறை சரிபார்க்கப்படும்.', 'बोलते समय शब्द दिखेंगे। बिक्री हर 30 सेकंड जाँची जाएगी।'][i] : ['Live captions work in the Kanakku app (Android 13 or newer) or Chrome on a computer. Here Shop Mode updates every 30 seconds.', 'நேரலை எழுத்து Kanakku app-இல் (Android 13+) அல்லது கணினி Chrome-இல் வேலை செய்யும். இங்கே 30 வினாடிக்கு ஒருமுறை.', 'लाइव कैप्शन Kanakku ऐप (Android 13+) या कंप्यूटर के Chrome में चलते हैं। यहाँ हर 30 सेकंड।'][i])
      : v === '10' ? ['Faster text. Changes start the next time you turn on Shop Mode.', 'வேகமான எழுத்து. அடுத்த முறை Shop Mode ஆன் செய்யும்போது மாறும்.', 'तेज़ टेक्स्ट। अगली बार शॉप मोड चालू करने पर लागू।'][i] : '';
  };
  if (speedSel) {
    try { speedSel.value = localStorage.getItem('kanakku-speed') || '30'; } catch (e) { /* ignore */ }
    speedSel.addEventListener('change', () => { try { localStorage.setItem('kanakku-speed', speedSel.value); } catch (e) { /* ignore */ } showNote(); });
    const relabelSpeed = () => { [...speedSel.options].forEach((o) => { o.textContent = SL[o.value][ix()]; }); showNote(); };
    new MutationObserver(relabelSpeed).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    setTimeout(relabelSpeed, 300);
  }
  sync(); relabel();
})();
