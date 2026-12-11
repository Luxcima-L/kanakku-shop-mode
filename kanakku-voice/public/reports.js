// Kanakku reports © 2026 Luxcima L.
// Today / This week / This month for the whole business (voice entries and saved Shop Mode sales): a short spoken story on top,
// then one row per kind (sales, profit, credit, payments, stock bought, sessions) that opens its details.
// Everything is worked out on the phone from saved data. Only the "Listen" voice uses the server.
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const root = $('#shopReports');
  if (!root) return;
  const ui = () => globalThis.KUI || document.documentElement.lang || 'en';
  const en = () => (globalThis.KLANG || document.documentElement.lang) === 'en';
  const L = (ta, e, hi) => (ui() === 'hi' && hi ? hi : en() ? e : ta);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rs = (n) => '₹' + Math.round(Math.abs(n || 0)).toLocaleString('en-IN');
  const signed = (n) => (n < 0 ? '−' : '+') + rs(n);
  const hhmm = (t) => new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const dshort = (t) => new Date(t).toLocaleDateString(ui() === 'hi' ? 'hi-IN' : en() ? 'en-IN' : 'ta-IN', { day: 'numeric', month: 'short' });
  const I = {
    sales: '<path d="M3 9l2-5h14l2 5"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>',
    profit: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
    credit: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M19 8v5M19 16v.5"/>',
    pay: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    stock: '<path d="M6 7h12l-1 14H7z"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none"/>',
    vol: '<path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    dl: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;

  let per = 'week';
  try { per = localStorage.getItem('kanakku-report-per') || 'week'; } catch (e) { /* ignore */ }
  function range(p) {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    if (p === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    else if (p === 'month') d.setDate(1);
    return [d.getTime(), Date.now() + 1];
  }

  /* ---------- numbers ---------- */
  function data(p = per) {
    const [from, to] = range(p);
    const entries = (globalThis.kApp && globalThis.kApp.entries ? globalThis.kApp.entries() : []);   // every sale: spoken to Kanakku or saved from Shop Mode
    const records = (globalThis.kRecords ? globalThis.kRecords.all() : []);
    const sessions = (globalThis.kShopSessions ? globalThis.kShopSessions() : []);
    const inR = (t) => t >= from && t < to;
    const sales = entries.filter((e) => e.k === 'sale' && inR(e.ts));
    const exps = entries.filter((e) => e.k === 'expense' && inR(e.ts));
    const recs = records.filter((r) => inR(r.ts));
    const salesAmt = sales.reduce((a, e) => a + (e.r || 0), 0);
    const known = sales.filter((e) => !e.nc), profit = known.reduce((a, e) => a + (e.net || 0), 0) - exps.reduce((a, e) => a + Math.abs(e.net || 0), 0);
    const knownRev = known.reduce((a, e) => a + (e.r || 0), 0);
    const items = new Map();
    for (const e of sales) { const k = (e.ta || e.p || '').trim() || '?'; const v = items.get(k) || { name: k, q: 0, r: 0 }; v.q += e.q || 1; v.r += e.r || 0; items.set(k, v); }
    const top = [...items.values()].sort((a, b) => b.r - a.r);
    const shopAmt = sales.filter((e) => e.s === 'shop').reduce((a, e) => a + (e.r || 0), 0);
    const pays = recs.filter((r) => r.kind === 'payment');
    const stock = recs.filter((r) => r.kind === 'purchase');
    // credit still owed now (not just this period): each person's latest credit, minus payments they made after it
    const owe = new Map();
    for (const r of records.filter((x) => x.kind === 'credit' && (x.person || x.product)).sort((a, b) => a.ts - b.ts)) owe.set((r.person || r.product).trim(), { name: (r.person || r.product).trim(), amt: r.amount || 0, since: r.ts, note: r.detail || '' });
    for (const p of records.filter((x) => x.kind === 'payment' && x.person)) { const o = owe.get(p.person.trim()); if (o && p.ts > o.since) o.amt = Math.max(0, o.amt - (p.amount || 0)); }
    const owed = [...owe.values()].filter((o) => o.amt > 0).sort((a, b) => b.amt - a.amt);
    const ses = sessions.filter((s) => inR(s.start));
    const waiting = sessions.filter((s) => s.summary && !s.summary.error && !s.summary.empty && !(s.review && s.review.state));
    return { from, to, sales, salesAmt, shopAmt, profit, knownRev, unknown: sales.length - known.length, top, pays, payAmt: pays.reduce((a, r) => a + (r.amount || 0), 0), stock, stockAmt: stock.reduce((a, r) => a + (r.amount || 0), 0), owed, owedAmt: owed.reduce((a, o) => a + o.amt, 0), ses, listened: ses.reduce((a, s) => a + Math.max(0, (s.end || s.start) - s.start), 0), waiting };
  }
  const dur = (ms) => { const m = Math.round(ms / 60000), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} m` : `${m} min`; };

  /* ---------- the story (what Listen reads), in the language the shop was speaking ---------- */
  const LANGS = { en: 'English', ta: 'Tamil', hi: 'Hindi', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada', bn: 'Bengali', mr: 'Marathi', gu: 'Gujarati', pa: 'Punjabi', ur: 'Urdu', or: 'Odia', as: 'Assamese' };
  function spokenLang(d) {
    const count = new Map();
    for (const x of d.ses) { const l = x.summary && x.summary.spoken_language; if (l) count.set(l, (count.get(l) || 0) + 1); }
    if (count.size) return [...count.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const last = (globalThis.kShopSessions ? globalThis.kShopSessions() : []).filter((x) => x.summary && x.summary.spoken_language).slice(-1)[0];
    return last ? last.summary.spoken_language : (ui() || 'en');
  }
  // Today empty? Point to this week (or this month) instead of a dead "nothing" line.
  function wider(d) {
    if (d.sales.length) return null;
    for (const p of (per === 'today' ? ['week', 'month'] : per === 'week' ? ['month'] : [])) { const w = data(p); if (w.sales.length) return { p, d: w }; }
    return null;
  }
  const PER = { today: { en: 'Today', ta: 'இன்று', hi: 'आज' }, week: { en: 'This week', ta: 'இந்த வாரம்', hi: 'इस हफ़्ते' }, month: { en: 'This month', ta: 'இந்த மாதம்', hi: 'इस महीने' } };
  function localStory(d, lang) {   // Tamil, English and Hindi are written on the phone; other languages come from Gemini
    const P = PER[per][lang] || PER[per].en;
    const empty = !d.sales.length && !d.owed.length && !d.pays.length;
    const w = wider(d), WP = w ? (PER[w.p][lang] || PER[w.p].en) : '';
    if (!d.sales.length && w) {   // nothing yet in this period, but the week/month has sales
      const pr = w.d.knownRev;
      if (lang === 'hi') return `${P} अभी कोई बिक्री नहीं। ${WP}: ${rs(w.d.salesAmt)} की बिक्री` + (pr ? `, ${rs(w.d.profit)} ${w.d.profit < 0 ? 'नुकसान' : 'मुनाफ़ा'}।` : '।');
      if (lang === 'ta') return `${P} இன்னும் விற்பனை இல்லை. ${WP}: ${rs(w.d.salesAmt)} விற்பனை` + (pr ? `, ${rs(w.d.profit)} ${w.d.profit < 0 ? 'நஷ்டம்' : 'லாபம்'}.` : '.');
      return `No sales yet ${P.toLowerCase()}. ${WP}: ${rs(w.d.salesAmt)} in sales` + (pr ? ` and ${rs(w.d.profit)} ${w.d.profit < 0 ? 'loss' : 'profit'}.` : '.');
    }
    if (lang === 'hi') {
      if (empty) return `${P} अभी कोई बिक्री दर्ज नहीं। बोलकर बिक्री जोड़ें या काम करते समय शॉप मोड चालू रखें।`;
      return [`${P} आपने ${rs(d.salesAmt)} की बिक्री की` + (d.knownRev ? ` और ${rs(d.profit)} का ${d.profit < 0 ? 'नुकसान' : 'मुनाफ़ा'} हुआ।` : '।'), d.top[0] ? `सबसे ज़्यादा ${d.top[0].name} बिका।` : '', d.owed[0] ? `${d.owed[0].name} पर अभी ${rs(d.owed[0].amt)} उधार है` + (d.owed.length > 1 ? `, कुल उधार ${rs(d.owedAmt)}।` : '।') : ''].filter(Boolean).join(' ');
    }
    if (lang === 'ta') {
      if (empty) return `${P} இன்னும் விற்பனை எதுவும் பதிவாகவில்லை. பேசிச் சேர்க்கலாம், அல்லது வேலை செய்யும்போது Shop Mode-ஐ ஆன் செய்யுங்கள்.`;
      return [`${P} ${rs(d.salesAmt)}-க்கு விற்றீர்கள்` + (d.knownRev ? `, ${rs(d.profit)} ${d.profit < 0 ? 'நஷ்டம்' : 'லாபம்'}.` : '.'), d.top[0] ? `${d.top[0].name} தான் அதிகம் விற்றது.` : '', d.owed[0] ? `${d.owed[0].name} இன்னும் ${rs(d.owed[0].amt)} தர வேண்டும்` + (d.owed.length > 1 ? `, மொத்தக் கடன் ${rs(d.owedAmt)}.` : '.') : ''].filter(Boolean).join(' ');
    }
    if (empty) return `No business recorded ${P.toLowerCase()} yet. Tap to talk to add a sale, or turn on Shop Mode while you work.`;
    return [`${P} you sold ${rs(d.salesAmt)}` + (d.knownRev ? ` and made ${rs(d.profit)} ${d.profit < 0 ? 'loss' : 'profit'}.` : '.'), d.top[0] ? `${d.top[0].name} sold the most.` : '', d.owed[0] ? `${d.owed[0].name} still owes ${rs(d.owed[0].amt)}` + (d.owed.length > 1 ? `, ${rs(d.owedAmt)} owed in total.` : '.') : ''].filter(Boolean).join(' ');
  }
  // Gemini-written stories are kept on the phone, so the same report is not paid for twice.
  const CACHE = 'kanakku-story-cache';
  const facts = (d) => { const w = wider(d); return { period: PER[per].en, wider: w ? { period: PER[w.p].en, sales: w.d.salesAmt, profit: w.d.profit, profitKnown: !!w.d.knownRev } : null, sales: d.salesAmt, profit: d.profit, profitKnown: !!d.knownRev, top: d.top[0] ? d.top[0].name : '', owedName: d.owed[0] ? d.owed[0].name : '', owedAmt: d.owed[0] ? d.owed[0].amt : 0, owedTotal: d.owedAmt, owedCount: d.owed.length, empty: !d.sales.length && !d.owed.length && !d.pays.length }; };
  const pending = new Set();
  function story(d) {
    const lang = spokenLang(d);
    if (['en', 'ta', 'hi'].includes(lang)) return { text: localStory(d, lang), lang, ready: true };
    const key = lang + '|' + JSON.stringify(facts(d));
    let cache = {}; try { cache = JSON.parse(localStorage.getItem(CACHE)) || {}; } catch (e) { cache = {}; }
    if (cache[key]) return { text: cache[key], lang, ready: true };
    if (!pending.has(key)) {
      pending.add(key);
      fetch('/api/shop-summary', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'story', lang, facts: facts(d) }) })
        .then((r) => r.json().then((x) => ({ ok: r.ok, x }))).then(({ ok, x }) => {
          if (ok && x && x.text) { let c = {}; try { c = JSON.parse(localStorage.getItem(CACHE)) || {}; } catch (e) { c = {}; } const ks = Object.keys(c); if (ks.length > 40) delete c[ks[0]]; c[key] = x.text; try { localStorage.setItem(CACHE, JSON.stringify(c)); } catch (e) { /* full */ } }
        }).catch(() => {}).finally(() => { pending.delete(key); refresh(); });
    }
    return { text: localStory(d, 'en'), lang, ready: false };   // English until the spoken-language version arrives
  }
  const storyHtml = (d, st) => {   // the same sentences, with the money in colour
    let t = esc(st.text);
    if (d.knownRev) t = t.replace(esc(rs(d.profit)), `<b class="${d.profit < 0 ? 'neg' : 'pos'}">${esc(rs(d.profit))}</b>`);
    if (d.salesAmt) t = t.replace(esc(rs(d.salesAmt)), `<b>${esc(rs(d.salesAmt))}</b>`);
    if (d.owed[0]) t = t.replace(esc(rs(d.owed[0].amt)), `<b class="tur">${esc(rs(d.owed[0].amt))}</b>`);
    const w = wider(d);
    if (w) { t = t.replace(esc(rs(w.d.salesAmt)), `<b>${esc(rs(w.d.salesAmt))}</b>`); if (w.d.knownRev) t = t.replace(esc(rs(w.d.profit)), `<b class="${w.d.profit < 0 ? 'neg' : 'pos'}">${esc(rs(w.d.profit))}</b>`); }
    return t;
  };

  /* ---------- draw ---------- */
  let open = '';
  function row(key, icon, cls, title, sub, amt, amtCls, body) {
    const isOpen = open === key;
    return `<div class="rprow${isOpen ? ' open' : ''}"><button type="button" class="rphead" data-rp="${key}" aria-expanded="${isOpen}"><span class="rpi ${cls}">${svg(icon)}</span><span class="rpt"><b>${esc(title)}</b><small>${esc(sub)}</small></span><span class="rpa num ${amtCls || ''}">${esc(amt)}</span>${svg('chev')}</button>${isOpen ? `<div class="rpbody" data-keep>${body || `<p class="note">${esc(L('இந்த நேரத்தில் எதுவும் இல்லை.', 'Nothing in this period.', 'इस समय में कुछ नहीं।'))}</p>`}</div>` : ''}</div>`;
  }
  const li = (a, b, c) => `<div class="rpli"><span>${a}</span><b class="num ${c || ''}">${b}</b></div>`;
  function render() {
    const d = data();
    const st = story(d), langName = LANGS[st.lang] || st.lang.toUpperCase();
    const secs = Math.max(4, Math.round(st.text.length / 14));
    drawWaiting(d);
    const quiet = !d.sales.length && !d.owed.length && !d.pays.length && !d.stock.length;   // nothing yet: one calm line, no empty ₹0 rows
    const margin = d.knownRev ? Math.round((d.profit / d.knownRev) * 100) : null;
    root.innerHTML = `
      <div class="rphdr"><h3>${esc(L('அறிக்கைகள்', 'Reports', 'रिपोर्ट'))}</h3><button type="button" class="btn rpsm" data-rplisten>${svg('vol')}<span>${esc(L('கேள்', 'Listen', 'सुनें'))}</span></button><button type="button" class="btn rpsm" data-rpxl>${svg('dl')}<span>Excel</span></button></div>
      <div class="hchips" role="group" aria-label="Period">${[['today', L('இன்று', 'Today', 'आज')], ['week', L('இந்த வாரம்', 'This week', 'इस हफ़्ते')], ['month', L('இந்த மாதம்', 'This month', 'इस महीने')]].map(([k, t]) => `<button type="button" class="hchip${per === k ? ' on' : ''}" data-rper="${k}" aria-pressed="${per === k}">${esc(t)}</button>`).join('')}</div>
      <div class="rpstory"><p data-keep${st.ready ? '' : ' class="rpwaitlang"'}>${storyHtml(d, st)}</p>${st.ready ? '' : `<p class="note" style="margin:0">${esc(L(`${langName}-இல் எழுதுகிறது…`, `Writing it in ${langName}…`, `${langName} में लिख रहा है…`))}</p>`}
        ${quiet ? '' : `<button type="button" class="rpplay" data-rplisten><span class="rpbtn">${svg(speaking ? 'stop' : 'play')}</span><span class="rplbl">${esc(speaking ? L('நிறுத்து', 'Stop', 'रोकें') : L(`${langName}-இல் கேளுங்கள்`, `Hear this in ${langName}`, `${langName} में सुनें`))} · 0:${String(secs).padStart(2, '0')}</span><span class="rpwave" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>`}${(() => { const w = wider(d); return w ? `<button type="button" class="linkbtn" data-rper="${w.p}">${esc(L('பார்: ', 'See ', 'देखें: ') + (PER[w.p][en() ? 'en' : ui() === 'hi' ? 'hi' : 'ta']).toLowerCase())} ›</button>` : ''; })()}</div>
      <div class="rplist${quiet ? ' rpquiet' : ''}">
        ${quiet ? '' : row('sales', 'sales', 'b', L('விற்பனை', 'Sales', 'बिक्री'), `${d.sales.length} ${L('பதிவுகள்', d.sales.length === 1 ? 'entry' : 'entries', 'एंट्री')}`, rs(d.salesAmt), '', d.top.length ? `${li(esc(L('பேசிச் சேர்த்தது', 'Added by voice', 'बोलकर जोड़ा')), esc(rs(d.salesAmt - d.shopAmt)))}${li(esc(L('Shop Mode', 'Shop Mode', 'शॉप मोड')), esc(rs(d.shopAmt)))}` + `<p class="shopsec">${esc(L('அதிகம் விற்றவை', 'Top selling', 'सबसे ज़्यादा बिका'))}</p>${d.top.slice(0, 5).map((t) => li(`${esc(t.name)} <span class="note">× ${t.q}</span>`, esc(rs(t.r)))).join('')}` : '')}
        ${quiet ? '' : row('profit', 'profit', 'g', L('லாபம்', 'Profit', 'मुनाफ़ा'), margin != null ? `${L('லாப சதவீதம்', 'Net margin', 'मार्जिन')} ${margin}%` : L('விலை தெரிந்த விற்பனை இல்லை', 'No sales with a known cost', 'लागत पता वाली बिक्री नहीं'), d.knownRev ? signed(d.profit) : '—', d.profit < 0 ? 'neg' : 'pos', `${li(esc(L('விலை தெரிந்த விற்பனை', 'Sales with known cost', 'पता लागत वाली बिक्री')), esc(rs(d.knownRev)))}${d.unknown ? `<p class="note">${esc(L(`${d.unknown} விற்பனைக்கு வாங்கிய விலை தெரியாது. விலைப் பட்டியலில் சேர்த்தால் லாபம் கணக்கிடப்படும்.`, `${d.unknown} sale${d.unknown > 1 ? 's have' : ' has'} no buying cost. Add it in the Price list to count the profit.`, `${d.unknown} बिक्री की लागत पता नहीं। दाम सूची में जोड़ें तो मुनाफ़ा गिना जाएगा।`))}</p>` : ''}`)}
        ${!d.owed.length ? '' : row('credit', 'credit', 'a', L('கடன் பாக்கி', 'Credit owed', 'बाकी उधार'), `${d.owed.length} ${L('பேர்', d.owed.length === 1 ? 'person' : 'people', 'लोग')} · ${L('இப்போது', 'right now', 'अभी')}`, rs(d.owedAmt), 'tur', d.owed.map((o) => li(`${esc(o.name)} <span class="note">· ${esc(L('முதல்', 'since', 'से'))} ${esc(dshort(o.since))}</span>`, esc(rs(o.amt)), 'tur')).join(''))}
        ${!d.pays.length ? '' : row('pay', 'pay', 'b', L('வந்த பணம்', 'Payments in', 'मिला पैसा'), `${d.pays.length} ${L('முறை', d.pays.length === 1 ? 'payment' : 'payments', 'भुगतान')}`, rs(d.payAmt), '', d.pays.slice().reverse().map((r) => li(`${esc(r.person || '—')} <span class="note">· ${esc(dshort(r.ts))} ${esc(hhmm(r.ts))}</span>`, esc(rs(r.amount)))).join(''))}
        ${!d.stock.length ? '' : row('stock', 'stock', 'r', L('சரக்கு வாங்கியது', 'Stock bought', 'माल ख़रीदा'), `${d.stock.length} ${L('பில்', d.stock.length === 1 ? 'bill' : 'bills', 'बिल')}`, d.stockAmt ? '−' + rs(d.stockAmt) : rs(0), 'neg', d.stock.slice().reverse().map((r) => li(`${esc(r.product || r.detail || '—')} <span class="note">· ${esc(dshort(r.ts))}</span>`, esc('−' + rs(r.amount)), 'neg')).join(''))}
        ${quiet && !d.ses.length ? '' : row('ses', 'mic', 'm', L('அமர்வுகள்', 'Sessions', 'सत्र'), `${d.ses.length} · ${dur(d.listened)}`, String(d.ses.length), '', d.ses.slice().reverse().map((s) => `<button type="button" class="rpli rpses" data-rpses="${s.id}"><span>${esc(dshort(s.start))} · ${esc(hhmm(s.start))}–${esc(hhmm(s.end || s.start))}</span><b>${esc(s.review && s.review.state === 'saved' ? L('சேமித்தது', 'Saved', 'सेव') : s.review && s.review.state ? L('சேமிக்கவில்லை', 'Not saved', 'सेव नहीं') : L('சரிபார்க்க', 'Review', 'जाँचें'))} ›</b></button>`).join(''))}
      </div>`;
  }

  /* ---------- sessions waiting for review: shown right under the Shop Mode card ---------- */
  function drawWaiting(d) {
    const box = $('#shopWaiting'); if (!box) return;
    const list = d.waiting.slice().reverse();
    const label = esc(L(`${list.length} அமர்வு சரிபார்க்கக் காத்திருக்கிறது`, `${list.length} session${list.length > 1 ? 's' : ''} to review`, `${list.length} सत्र जाँच के लिए बाकी`));
    const rows = list.slice(0, 4).map((x) => `<button type="button" class="rpwaitrow" data-rpwait="${x.id}"><span>${esc(dshort(x.start))} · ${esc(hhmm(x.start))}–${esc(hhmm(x.end || x.start))}</span><b>${esc(L('சரிபார்', 'Review', 'जाँचें'))}</b>${svg('chev')}</button>`).join('')
      + (list.length > 4 ? `<p class="note" style="margin:4px 0 0">${esc(L(`மேலும் ${list.length - 4} அமர்வுகள் வரலாறில் உள்ளன`, `${list.length - 4} more in History`, `${list.length - 4} और इतिहास में`))}</p>` : '');
    // one quiet row: a single session opens straight away; several open a short list
    box.innerHTML = !list.length ? '' : list.length === 1
      ? `<button type="button" class="rpwaitone" data-rpwait="${list[0].id}"><span>${label}</span><small>${esc(dshort(list[0].start))} · ${esc(hhmm(list[0].start))}</small>${svg('chev')}</button>`
      : `<details class="rpwaitbox"><summary class="rpwaitone"><span>${label}</span>${svg('chev')}</summary>${rows}</details>`;
  }

  /* ---------- Listen ---------- */
  let speaking = null;
  function chunks(text) { const out = []; let cur = ''; for (const p of text.split(/(?<=[.!?।])\s+/)) { if ((cur + ' ' + p).length > 350 && cur) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p; } if (cur) out.push(cur); return out; }
  async function listen() {
    if (speaking) { speaking.stop = true; if (speaking.audio) speaking.audio.pause(); speaking = null; render(); return; }
    const me = { stop: false, audio: null }; speaking = me; render();
    try {
      const st = story(data());
      for (const part of chunks(st.text)) {
        if (me.stop) break;
        const r = await fetch('/api/tts', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: part, lang: st.lang }) });
        const d = await r.json().catch(() => null);
        if (!r.ok || !d || !d.audio) throw new Error((d && d.error) || 'voice');
        if (me.stop) break;
        await new Promise((res) => { const a = new Audio(`data:${d.mime || 'audio/mpeg'};base64,${d.audio}`); me.audio = a; a.onended = res; a.onerror = res; a.play().catch(res); });
      }
    } catch (e) { if (globalThis.kApp) globalThis.kApp.status(L('குரலை இயக்க முடியவில்லை.', 'Could not play the voice. Please try again.', 'आवाज़ नहीं चल सकी।'), true); }
    if (speaking === me) { speaking = null; render(); }
  }

  /* ---------- events ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#shopReports button, #shopWaiting button'); if (!b) return;
    if (b.dataset.rper) { per = b.dataset.rper; try { localStorage.setItem('kanakku-report-per', per); } catch (x) { /* ignore */ } open = ''; render(); }
    else if (b.dataset.rp) { open = open === b.dataset.rp ? '' : b.dataset.rp; render(); }
    else if (b.hasAttribute('data-rplisten')) listen();
    else if (b.hasAttribute('data-rpxl')) { const [from, to] = range(per); if (globalThis.kDownloadRange) globalThis.kDownloadRange(from, to, false, `kanakku-${per}`); }
    else if (b.dataset.rpwait || b.dataset.rpses) { if (globalThis.kShowShopSession) { globalThis.kShowShopSession(+(b.dataset.rpwait || b.dataset.rpses)); const r = $('#shopResult'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
  });
  const refresh = () => { if ($('#app').dataset.page === 'shop' && !speaking) render(); };
  document.addEventListener('kanakku:page', (e) => { if (e.detail === 'shop') render(); });
  document.addEventListener('kanakku:synced', refresh);
  document.addEventListener('kanakku:data', refresh);
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  setInterval(refresh, 20000);
  render();
})();
