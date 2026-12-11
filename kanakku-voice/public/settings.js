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
  sync(); relabel();
})();
