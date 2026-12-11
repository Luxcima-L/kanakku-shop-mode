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
    if (!['home', 'shop', 'history', 'reports', 'settings'].includes(page)) page = 'home';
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
  const per = 'today';   // Home is today only; periods live in the Reports tab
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
    document.querySelectorAll('.page[data-page=home] [data-sum]').forEach((b) => { const on = b.dataset.sum === per; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });   // the chosen period stays highlighted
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
      if (S.entries.some((e) => e.ts < from)) cmp = `<span class="rpcmp ${diff < 0 ? 'down' : 'up'}">${diff < 0 ? '▼' : '▲'} ${esc(rs(diff))} ${esc(L('நேற்றை விட', 'vs yesterday'))}</span>`;
    }
    // a small line of today's sales hour by hour (cumulative), drawn under the profit
    const todayE = S.entries.filter((e) => e.ts >= from && e.k === 'sale').sort((x, y) => x.ts - y.ts);
    const hNow = new Date().getHours(), cum = []; let run = 0;
    for (let hr = 0; hr <= hNow; hr++) { const t1 = from + (hr + 1) * 36e5; while (todayE.length && todayE[0].ts < t1) run += (todayE.shift().r || 0); cum.push(run); }
    const mx = Math.max(1, ...cum), W = 360, H = 56, n = cum.length;
    const pts = cum.map((v, i) => [n === 1 ? W : (i * W) / (n - 1), H - 6 - (v / mx) * (H - 16)]);
    let path = `M${pts[0][0]} ${pts[0][1]}`; for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], c = (x0 + x1) / 2; path += ` C${c} ${y0} ${c} ${y1} ${x1} ${y1}`; }
    const lastP = pts[pts.length - 1];
    const owed = globalThis.kOwedNow ? globalThis.kOwedNow() : 0;
    $('#homeCard').innerHTML = `<div class="hhero"><span class="hlab">${esc(now.profit < 0 ? L('இன்றைய நஷ்டம்', "Today's loss") : L('இன்றைய லாபம்', "Today's profit"))}</span>
      <div class="hbig num ${now.profit < 0 ? 'neg' : 'pos'}">${esc(now.profit < 0 ? '−' + rs(now.profit) : rs(now.profit))}${cmp}</div>
      <svg class="hspark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${path} L${W} ${H} L0 ${H}Z" class="rpfill"/><path d="${path}" class="rpline"/><circle cx="${Math.min(lastP[0], W - 5)}" cy="${lastP[1]}" r="4" class="rpdot"/></svg></div>
      <div class="hstats"><div><b class="num">${esc(rs(now.sales))}</b><small>${esc(L('விற்பனை', 'Sales'))}</small></div><div><b class="num">${esc(rs(now.spent))}</b><small>${esc(L('செலவு', 'Spent'))}</small></div><div><b class="num ${owed ? 'tur' : ''}">${esc(rs(owed))}</b><small>${esc(L('வர வேண்டியது', 'Owed to you'))}</small></div></div>`;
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
  const pins = [...form.querySelectorAll('.pins:not(.pins2) .pin')], pins2 = [...form.querySelectorAll('.pin2')];
  const code = document.getElementById('lgCode'), codeL = form.querySelector('.lgcodel'), newBtn = document.getElementById('lgNew');
  const en = () => (globalThis.KLANG || document.documentElement.lang) === 'en';
  let mode = 'phone'; try { mode = localStorage.getItem('kanakku-login-mode') || 'phone'; } catch (e) { /* ignore */ }
  function setMode(m) {
    mode = m === 'user' || m === 'signup' ? m : 'phone'; form.dataset.mode = mode;
    if (mode !== 'signup') { try { localStorage.setItem('kanakku-login-mode', mode); } catch (e) { /* ignore */ } }
    const ph = mode !== 'user';
    user.inputMode = ph ? 'numeric' : 'text';
    user.placeholder = ph ? '98400 12345' : '';
    user.autocomplete = ph ? 'tel-national' : 'username';
    user.maxLength = ph ? 14 : 40;
    err.textContent = '';
  }
  setMode(mode);
  const wire = (pins) => pins.forEach((p, i) => {
    p.addEventListener('input', () => { p.value = p.value.replace(/\D/g, '').slice(-1); if (p.value && pins[i + 1]) pins[i + 1].focus(); if (!p.classList.contains('pin2')) pass.value = pins.map((x) => x.value).join(''); });
    p.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !p.value && pins[i - 1]) { pins[i - 1].focus(); pins[i - 1].value = ''; pass.value = pins.map((x) => x.value).join(''); } });
    p.addEventListener('paste', (e) => { const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 4); if (d.length > 1) { e.preventDefault(); pins.forEach((x, k) => { x.value = d[k] || ''; }); pass.value = d; (pins[d.length] || pins[3]).focus(); } });
  });
  wire(pins); wire(pins2);
  // Runs before the app's own login handler: checks the phone and PIN, then hands over the clean values.
  // Sign-up: available when the server has the accounts database (and maybe needs a shop invite code).
  let needCode = false;
  fetch('/api/status', { credentials: 'same-origin' }).then((r) => r.json()).then((d) => {
    if (d && d.signup) { newBtn.hidden = false; needCode = !!d.signupCode; code.hidden = codeL.hidden = !needCode; }
  }).catch(() => {});
  newBtn.addEventListener('click', () => { setMode('signup'); pins.concat(pins2).forEach((x) => { x.value = ''; }); user.focus(); });
  document.getElementById('lgBack').addEventListener('click', () => { setMode('phone'); pins2.forEach((x) => { x.value = ''; }); user.focus(); });
  document.addEventListener('submit', async (e) => {
    if (e.target !== form || mode !== 'signup') return;
    e.preventDefault(); e.stopPropagation();
    const digits = user.value.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''), pin = pins.map((x) => x.value).join(''), pin2 = pins2.map((x) => x.value).join('');
    if (!/^[6-9]\d{9}$/.test(digits)) { err.textContent = en() ? 'Enter your 10-digit mobile number' : '10 இலக்க மொபைல் எண்ணைப் போடுங்கள்'; user.focus(); return; }
    if (!/^\d{4}$/.test(pin)) { err.textContent = en() ? 'Create a 4-digit PIN' : '4 இலக்க PIN உருவாக்குங்கள்'; (pins.find((x) => !x.value) || pins[0]).focus(); return; }
    if (pin !== pin2) { err.textContent = en() ? "The two PINs don't match. Type it again." : 'இரண்டு PIN-உம் ஒன்றாக இல்லை. மீண்டும் போடுங்கள்.'; pins2.forEach((x) => { x.value = ''; }); pins2[0].focus(); return; }
    if (needCode && !code.value.trim()) { err.textContent = en() ? 'Enter the shop invite code' : 'கடை அழைப்புக் குறியீட்டைப் போடுங்கள்'; code.focus(); return; }
    const go = document.getElementById('lgGo'); go.disabled = true; err.textContent = '';
    try {
      const r = await fetch('/api/signup', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: digits, pin, code: code.value.trim() }) });
      const d = await r.json().catch(() => null);
      if (!r.ok) { err.textContent = (d && d.error) || (en() ? 'Could not create the account. Try again.' : 'கணக்கு உருவாக்க முடியவில்லை. மீண்டும் முயற்சி செய்யுங்கள்.'); go.disabled = false; return; }
      pins.concat(pins2).forEach((x) => { x.value = ''; }); pass.value = '';
      try { localStorage.setItem('kanakku-login-mode', 'phone'); } catch (e2) { /* ignore */ }
      location.reload();   // signed in: open the app
    } catch (e2) { err.textContent = en() ? 'No internet. Try again.' : 'இணையம் இல்லை. மீண்டும் முயற்சி செய்யுங்கள்.'; go.disabled = false; }
  }, true);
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
