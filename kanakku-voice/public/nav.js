// Kanakku 2026 layout © 2026 Luxcima L.
// Pages (Home, Shop Mode, History, Settings) with a bottom bar, the theme switch, and the Home profit card.
// Reads the same saved data as the rest of the app; it never changes entries itself.
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const app = $('#app');
  const KEY = 'kanakku-voice-v2';
  const en = () => (globalThis.KLANG || document.documentElement.lang) === 'en';
  const L = (ta, e) => (en() ? e : ta);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rs = (n) => '₹' + Math.round(Math.abs(n)).toLocaleString('en-IN');
  const signed = (n) => (n < 0 ? '−' : '+') + rs(n);

  /* ---------- pages ---------- */
  function go(page) {
    if (!['home', 'shop', 'history', 'settings'].includes(page)) page = 'home';
    if (app.dataset.page !== page) { app.dataset.page = page; window.scrollTo({ top: 0 }); }
    document.querySelectorAll('.nb[data-go]').forEach((b) => { if (b.dataset.go === page) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (page === 'home') renderHome();
    document.dispatchEvent(new CustomEvent('kanakku:page', { detail: page }));
  }
  globalThis.kGo = go;
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) { e.preventDefault(); go(b.dataset.go); } });
  // Talking always happens on Home, where the conversation and results are shown.
  const mic = $('#mic');
  if (mic) mic.addEventListener('pointerdown', () => { if (app.dataset.page !== 'home') go('home'); }, true);
  // Price list and advice open on Home too.
  ['#priceBtn', '#adviceBtn'].forEach((s) => { const b = $(s); if (b) b.addEventListener('click', () => { if (app.dataset.page !== 'home') go('home'); }, true); });

  /* ---------- theme: phone setting, light or dark ---------- */
  const THEME_KEY = 'kanakku-theme';
  function setTheme(t) {
    if (!['system', 'light', 'dark'].includes(t)) t = 'system';
    if (t === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = t;
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* ignore */ }
    document.querySelectorAll('[data-theme-set]').forEach((b) => { const on = b.dataset.themeSet === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }
  let theme = 'system'; try { theme = localStorage.getItem(THEME_KEY) || 'system'; } catch (e) { /* ignore */ }
  setTheme(theme);
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-theme-set]'); if (b) setTheme(b.dataset.themeSet); });
  const tb = $('#themeBtn');
  if (tb) tb.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    setTheme(dark ? 'light' : 'dark');
  });

  /* ---------- Home: greeting, profit card, recent entries ---------- */
  let per = 'today';
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-sum]'); if (b) { per = b.dataset.sum; renderHome(); } }, true);
  function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && Array.isArray(v.entries) ? v : { entries: [], products: [] }; } catch (e) { return { entries: [], products: [] }; } }
  function start(p) {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    if (p === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    else if (p === 'month') d.setDate(1);
    return d.getTime();
  }
  function totals(list) {
    let profit = 0, sales = 0, spent = 0;
    for (const e of list) { profit += e.net || 0; if (e.k === 'sale') sales += e.r || 0; else if ((e.net || 0) < 0) spent += -e.net; }
    return { profit, sales, spent };
  }
  const hhmm = (ts) => new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  let lastSig = '';
  function renderHome(force) {
    const S = load();
    const sig = S.entries.length + ':' + (S.entries.length ? S.entries[S.entries.length - 1].ts : 0) + ':' + S.products.length + ':' + per + ':' + (globalThis.KLANG || '') + ':' + new Date().getDate();
    if (!force && sig === lastSig) return;
    lastSig = sig;
    const h = new Date().getHours();
    let who = ($('#whoName') && $('#whoName').textContent.trim()) || ''; if (/^\+?[\d\s]+$/.test(who)) who = '';   // a mobile number is not a name
    $('#hello').textContent = (h < 12 ? L('காலை வணக்கம்', 'Good morning') : h < 17 ? L('மதிய வணக்கம்', 'Good afternoon') : L('மாலை வணக்கம்', 'Good evening')) + (who ? ', ' + who : '');
    const from = start(per), now = totals(S.entries.filter((e) => e.ts >= from));
    let cmp = '';
    if (per === 'today') {
      const y0 = from - 864e5, yest = totals(S.entries.filter((e) => e.ts >= y0 && e.ts < from));
      const diff = now.profit - yest.profit;
      if (S.entries.some((e) => e.ts < from)) cmp = `<span class="pill ${diff < 0 ? 'down' : 'up'}">${esc(signed(diff))} ${esc(L('நேற்றை விட', 'vs yesterday'))}</span>`;
    }
    const title = { today: L('இன்றைய லாபம்', "Today's profit"), week: L('இந்த வார லாபம்', "This week's profit"), month: L('இந்த மாத லாபம்', "This month's profit") }[per];
    const lossTitle = { today: L('இன்றைய நஷ்டம்', "Today's loss"), week: L('இந்த வார நஷ்டம்', "This week's loss"), month: L('இந்த மாத நஷ்டம்', "This month's loss") }[per];
    $('#homeCard').innerHTML = `<div class="pchead"><span>${esc(now.profit < 0 ? lossTitle : title)}</span>${cmp}</div>
      <div class="pbig num ${now.profit < 0 ? 'neg' : 'pos'}">${esc(now.profit < 0 ? '−' + rs(now.profit) : rs(now.profit))}</div>
      <div class="psplit"><div><small>${esc(L('விற்பனை', 'Sales'))}</small><b class="num">${esc(rs(now.sales))}</b></div><div><small>${esc(L('செலவு', 'Expenses'))}</small><b class="num neg">${esc(rs(now.spent))}</b></div></div>`;
    const tp = $('#tilePrice'); if (tp) tp.textContent = S.products.length + ' ' + L('பொருட்கள்', S.products.length === 1 ? 'item' : 'items');
    const recent = S.entries.slice(-3).reverse();
    $('#recentList').innerHTML = recent.length ? recent.map((e) => {
      const name = (en() ? (e.p || e.ta) : (e.ta || e.p)) || e.text || '';
      const kind = e.k === 'sale' ? L('விற்பனை', 'Sale') + (e.r ? ` (${rs(e.r)})` : '') : e.k === 'expense' ? L('செலவு', 'Expense') : (e.k || '');
      return `<div class="erow"><span><b data-keep>${esc(name)}${e.k === 'sale' && e.q ? ' × ' + esc(e.q) : ''}</b><small>${esc(hhmm(e.ts))} • ${esc(kind)}</small></span><span class="amt num ${e.net < 0 ? 'neg' : 'pos'}">${esc(signed(e.net || 0))}</span></div>`;
    }).join('') : `<div class="empty">${esc(L('இன்னும் பதிவு இல்லை. கீழே உள்ள மைக்கைத் தட்டி ஒரு விற்பனையைச் சொல்லுங்கள்.', 'No entries yet. Tap the mic below and tell a sale.'))}</div>`;
  }
  globalThis.kRenderHome = () => renderHome(true);
  // The rest of the app saves to the same storage: refresh the card when something changed.
  setInterval(() => { if (app.dataset.page === 'home' && !document.hidden) renderHome(); }, 1500);
  new MutationObserver(() => { lastSig = ''; renderHome(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  new MutationObserver(() => { lastSig = ''; renderHome(); }).observe($('#whoName') || document.body, { childList: true, characterData: true, subtree: true });
  go('home');
})();

// Login: mobile number + 4-digit PIN by default; "Use username instead" keeps the old way (evaluators).
(() => {
  'use strict';
  const form = document.getElementById('loginForm');
  if (!form) return;
  const user = document.getElementById('lgUser'), pass = document.getElementById('lgPass'), err = document.getElementById('lgErr');
  const pins = [...form.querySelectorAll('.pin')];
  const en = () => (globalThis.KLANG || document.documentElement.lang) === 'en';
  let mode = 'phone'; try { mode = localStorage.getItem('kanakku-login-mode') || 'phone'; } catch (e) { /* ignore */ }
  function setMode(m) {
    mode = m === 'user' ? 'user' : 'phone'; form.dataset.mode = mode;
    try { localStorage.setItem('kanakku-login-mode', mode); } catch (e) { /* ignore */ }
    user.inputMode = mode === 'phone' ? 'numeric' : 'text';
    user.placeholder = mode === 'phone' ? '98400 12345' : '';
    user.autocomplete = mode === 'phone' ? 'tel-national' : 'username';
    user.maxLength = mode === 'phone' ? 14 : 40;
    err.textContent = '';
  }
  setMode(mode);
  pins.forEach((p, i) => {
    p.addEventListener('input', () => { p.value = p.value.replace(/\D/g, '').slice(-1); if (p.value && pins[i + 1]) pins[i + 1].focus(); pass.value = pins.map((x) => x.value).join(''); });
    p.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !p.value && pins[i - 1]) { pins[i - 1].focus(); pins[i - 1].value = ''; pass.value = pins.map((x) => x.value).join(''); } });
    p.addEventListener('paste', (e) => { const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 4); if (d.length > 1) { e.preventDefault(); pins.forEach((x, k) => { x.value = d[k] || ''; }); pass.value = d; (pins[d.length] || pins[3]).focus(); } });
  });
  // Runs before the app's own login handler: checks the phone and PIN, then hands over the clean values.
  document.addEventListener('submit', (e) => {
    if (e.target !== form || mode !== 'phone') return;
    const digits = user.value.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    const pin = pins.map((x) => x.value).join('');
    if (digits.length !== 10) { e.preventDefault(); e.stopPropagation(); err.textContent = en() ? 'Enter your 10-digit mobile number' : '10 இலக்க மொபைல் எண்ணைப் போடுங்கள்'; user.focus(); return; }
    if (!/^\d{4}$/.test(pin)) { e.preventDefault(); e.stopPropagation(); err.textContent = en() ? 'Enter your 4-digit PIN' : '4 இலக்க PIN-ஐப் போடுங்கள்'; (pins.find((x) => !x.value) || pins[0]).focus(); return; }
    user.value = digits; pass.value = pin;
    setTimeout(() => pins.forEach((x) => { x.value = ''; }), 0);
  }, true);
  document.getElementById('lgSwap').addEventListener('click', () => { setMode(mode === 'phone' ? 'user' : 'phone'); user.value = ''; pass.value = ''; pins.forEach((x) => { x.value = ''; }); user.focus(); });
  document.getElementById('lgForgot').addEventListener('click', () => { err.textContent = en() ? 'Ask the Kanakku team to reset your PIN.' : 'PIN-ஐ மாற்ற Kanakku குழுவிடம் கேளுங்கள்.'; });
})();
// App language dropdown in Settings (English, Tamil, Hindi).
(() => { const sel = document.getElementById('langSel'); if (!sel) return;
  const mark = () => { sel.value = document.documentElement.lang || 'en'; };
  sel.addEventListener('change', () => { if (globalThis.setKLang) globalThis.setKLang(sel.value); });
  mark(); new MutationObserver(mark).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); })();
