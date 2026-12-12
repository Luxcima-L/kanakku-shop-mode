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

  let per = 'today';
  try { per = localStorage.getItem('kanakku-report-per') || 'today'; } catch (e) { /* ignore */ }
  function range(p) {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    if (p === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    else if (p === 'month') d.setDate(1);
    return [d.getTime(), Date.now() + 1];
  }

  /* ---------- numbers ---------- */
  function data(p = per) { const [from, to] = range(p); return dataRange(from, to); }
  function prevRange(p = per) {   // the same stretch of time one period earlier (yesterday so far, last week so far, last month so far)
    const [from, to] = range(p), d = new Date(from);
    if (p === 'today') return [from - 864e5, to - 864e5];
    if (p === 'week') return [from - 7 * 864e5, to - 7 * 864e5];
    d.setMonth(d.getMonth() - 1); return [d.getTime(), d.getTime() + (to - from)];
  }
  function dataRange(from, to) {
    const entries = (globalThis.kApp && globalThis.kApp.entries ? globalThis.kApp.entries() : []);   // every sale: spoken to Kanakku or saved from Shop Mode
    const records = (globalThis.kRecords ? globalThis.kRecords.all() : []);
    const sessions = (globalThis.kShopSessions ? globalThis.kShopSessions() : []);
    const inR = (t) => t >= from && t < to;
    const sales = entries.filter((e) => e.k === 'sale' && inR(e.ts));
    const exps = entries.filter((e) => e.k === 'expense' && inR(e.ts));
    const spentAmt = exps.reduce((a, e) => a + Math.abs(e.net || e.amount || 0), 0);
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
    const waiting = sessions.filter((s) => s.end && !(s.summary && s.summary.empty) && !(s.review && s.review.state));   // the same rule as the 'To review' label below (no summary yet counts: opening it writes one)
    return { from, to, sales, salesAmt, shopAmt, spentAmt, profit, knownRev, unknown: sales.length - known.length, top, pays, payAmt: pays.reduce((a, r) => a + (r.amount || 0), 0), stock, stockAmt: stock.reduce((a, r) => a + (r.amount || 0), 0), owed, owedAmt: owed.reduce((a, o) => a + o.amt, 0), ses, listened: ses.reduce((a, s) => a + Math.max(0, (s.end || s.start) - s.start), 0), waiting };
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

  /* ---------- draw: the Reports tab ---------- */
  let open = '';
  const li = (a, b, c) => `<div class="rpli"><span>${a}</span><b class="num ${c || ''}">${b}</b></div>`;
  const ent = () => (globalThis.kApp && globalThis.kApp.entries ? globalThis.kApp.entries() : []);
  // sales per day for the chart: the last 7 days (Today, Week) or every day of this month so far
  function days() {
    const out = [], d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const n = per === 'month' ? new Date().getDate() : 7, E = ent().filter((e) => e.k === 'sale');
    for (let i = n - 1; i >= 0; i--) {
      const a = new Date(d0); a.setDate(a.getDate() - i); const from = a.getTime(), to = from + 864e5;
      out.push({ t: from, v: E.filter((e) => e.ts >= from && e.ts < to).reduce((s2, e) => s2 + (e.r || 0), 0) });
    }
    return out;
  }
  function chart(list) {
    const W = 360, H = 96, max = Math.max(1, ...list.map((x) => x.v)), n = list.length;
    const pts = list.map((x, i) => [n === 1 ? W : (i * W) / (n - 1), H - 10 - (x.v / max) * (H - 26)]);
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], cx = (x0 + x1) / 2; d += ` C${cx} ${y0} ${cx} ${y1} ${x1} ${y1}`; }
    const last = pts[pts.length - 1];
    const lab = (t) => new Date(t).toLocaleDateString(ui() === 'hi' ? 'hi-IN' : en() ? 'en-IN' : 'ta-IN', per === 'month' ? { day: 'numeric' } : { weekday: 'short' });
    const ticks = per === 'month' ? list.filter((x, i) => i === 0 || i === n - 1 || (i % 7 === 0 && n - 1 - i > 2)) : list;
    return `<svg class="rpchart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d} L${W} ${H} L0 ${H}Z" class="rpfill"/><path d="${d}" class="rpline"/><circle cx="${Math.min(last[0], W - 5)}" cy="${last[1]}" r="4.5" class="rpdot"/></svg>
      <div class="rpx">${ticks.map((x, i) => `<span${i === ticks.length - 1 ? ' class="now"' : ''}>${esc(i === ticks.length - 1 ? L('இன்று', 'Today', 'आज') : lab(x.t))}</span>`).join('')}</div>`;
  }
  const initials = (n) => { const w = String(n).trim().split(/\s+/); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : '')).toUpperCase(); };
  function render() {
    renderShop();
    const d = data(), [pf, pt] = prevRange(), p = dataRange(pf, pt);
    const st = story(d), langName = LANGS[st.lang] || st.lang.toUpperCase();
    const useProfit = d.knownRev > 0, big = useProfit ? d.profit : d.salesAmt, prevBig = useProfit ? p.profit : p.salesAmt;
    const PL = { today: [L('இன்றைய லாபம்', "Today's profit", 'आज का मुनाफ़ा'), L('இன்றைய விற்பனை', "Today's sales", 'आज की बिक्री'), L('நேற்றை விட', 'vs yesterday', 'कल से')],
      week: [L('இந்த வார லாபம்', "This week's profit", 'इस हफ़्ते का मुनाफ़ा'), L('இந்த வார விற்பனை', "This week's sales", 'इस हफ़्ते की बिक्री'), L('கடந்த வாரத்தை விட', 'vs last week', 'पिछले हफ़्ते से')],
      month: [L('இந்த மாத லாபம்', "This month's profit", 'इस महीने का मुनाफ़ा'), L('இந்த மாத விற்பனை', "This month's sales", 'इस महीने की बिक्री'), L('கடந்த மாதத்தை விட', 'vs last month', 'पिछले महीने से')] }[per];
    const diff = big - prevBig, showCmp = p.sales.length > 0;
    const margin = useProfit ? Math.max(0, Math.min(100, Math.round((d.profit / d.knownRev) * 100))) : null;
    const C = 2 * Math.PI * 24;
    const w = wider(d);
    const segs = `<div class="segs rpsegs" role="group" aria-label="Period">${[['today', L('இன்று', 'Today', 'आज')], ['week', L('வாரம்', 'Week', 'हफ़्ता')], ['month', L('மாதம்', 'Month', 'महीना')]].map(([k, t]) => `<button type="button" class="seg${per === k ? ' on' : ''}" data-rper="${k}" aria-pressed="${per === k}">${esc(t)}</button>`).join('')}</div>`;
    const head = `<div class="rphdr"><h2 class="ptitle">${esc(L('அறிக்கைகள்', 'Reports', 'रिपोर्ट'))}</h2><button type="button" class="rppill" data-rplisten>${speaking && speaking.loading ? '<span class="spin" aria-hidden="true"></span>' : svg(speaking ? 'stop' : 'play')}<span>${esc(speaking && speaking.loading ? L('குரல் தயாராகிறது…', 'Getting the voice…', 'आवाज़ तैयार हो रही है…') : speaking ? L('நிறுத்து', 'Stop', 'रोकें') : L('கேள்', 'Listen', 'सुनें'))}</span></button><button type="button" class="hib" data-rpxl aria-label="${esc(L('Excel பதிவிறக்கு', 'Download Excel', 'Excel डाउनलोड'))}">${svg('dl')}</button></div>`;
    const owedBlock = d.owed.length ? `<div class="rpsec"><span>${esc(L('உங்களுக்கு வர வேண்டியது', 'Owed to you', 'आपको मिलना है'))} · ${esc(rs(d.owedAmt))}</span>${d.owed.length > 4 || open === 'credit' ? `<button type="button" class="linkbtn" data-rp="credit">${esc(open === 'credit' ? L('மூடு', 'Hide', 'छुपाएँ') : L('எல்லாம்', 'All', 'सभी'))} ›</button>` : ''}</div>
      <div class="rpppl">${d.owed.slice(0, 4).map((o) => `<button type="button" data-rp="credit" data-keep><b>${esc(initials(o.name))}</b><span data-keep>${esc(o.name)}</span><em class="num">${esc(rs(o.amt))}</em></button>`).join('')}${d.owed.length > 4 ? `<button type="button" data-rp="credit"><b>+${d.owed.length - 4}</b><span>&nbsp;</span></button>` : ''}</div>
      ${open === 'credit' ? `<div class="rpbody" data-keep>${d.owed.map((o) => li(`${esc(o.name)} <span class="note">· ${esc(L('முதல்', 'since', 'से'))} ${esc(dshort(o.since))}</span>`, esc(rs(o.amt)), 'tur')).join('')}</div>` : ''}` : '';
    const line = (key, title, amt, cls, body) => `<button type="button" class="rpline1" data-rp="${key}"><span>${esc(title)}</span><b class="num ${cls || ''}">${esc(amt)}</b>${svg('chev')}</button>${open === key ? `<div class="rpbody" data-keep>${body}</div>` : ''}`;
    const extra = `${d.pays.length ? line('pay', L('வந்த பணம்', 'Payments in', 'मिला पैसा'), rs(d.payAmt), '', d.pays.slice().reverse().map((r) => li(`${esc(r.person || '—')} <span class="note">· ${esc(dshort(r.ts))}</span>`, esc(rs(r.amount)))).join('')) : ''}
      ${d.stock.length ? line('stock', L('சரக்கு வாங்கியது', 'Stock bought', 'माल ख़रीदा'), '−' + rs(d.stockAmt), 'neg', d.stock.slice().reverse().map((r) => li(`${esc(r.product || r.detail || '—')} <span class="note">· ${esc(dshort(r.ts))}</span>`, esc('−' + rs(r.amount)), 'neg')).join('')) : ''}
      <button type="button" class="rpline1 rpses" data-go="shop"><span>Shop Mode · ${d.ses.length} ${esc(L('அமர்வு', d.ses.length === 1 ? 'session' : 'sessions', 'सत्र'))}${d.ses.length ? ' · ' + esc(dur(d.listened)) : ''}</span>${svg('chev')}</button>`;
    if (!d.sales.length) {   // nothing sold in this period: one calm block
      root.innerHTML = `${head}${segs}
        <div class="rpempty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>
          <b>${esc({ today: L('இன்று இன்னும் விற்பனை இல்லை', 'No sales today yet', 'आज अभी कोई बिक्री नहीं'), week: L('இந்த வாரம் இன்னும் விற்பனை இல்லை', 'No sales this week yet', 'इस हफ़्ते अभी कोई बिक्री नहीं'), month: L('இந்த மாதம் இன்னும் விற்பனை இல்லை', 'No sales this month yet', 'इस महीने अभी कोई बिक्री नहीं') }[per])}</b>
          ${w ? `<span>${esc((PER[w.p][en() ? 'en' : ui() === 'hi' ? 'hi' : 'ta']))}: ${esc(rs(w.d.salesAmt))} ${esc(L('விற்பனை', 'sales', 'बिक्री'))}</span><button type="button" class="linkbtn" data-rper="${w.p}">${esc(L('பார்க்க', 'See it', 'देखें'))} ›</button>` : `<span>${esc(L('பேசிச் சேர்க்கலாம், அல்லது Shop Mode-ஐ ஆன் செய்யலாம்.', 'Tap to talk to add a sale, or turn on Shop Mode.', 'बोलकर बिक्री जोड़ें या शॉप मोड चालू करें।'))}</span>`}</div>
        ${owedBlock}<div class="rplines">${extra}</div>`;
      return;
    }
    root.innerHTML = `${head}${segs}
      <div class="rphero"><span class="rplab">${esc(useProfit ? PL[0] : PL[1])}</span>
        <div class="rpbig num ${big < 0 ? 'neg' : ''}">${esc(big < 0 ? '−' + rs(big) : rs(big))}${showCmp ? `<span class="rpcmp ${diff < 0 ? 'down' : 'up'}">${diff < 0 ? '▼' : '▲'} ${esc(rs(diff))} ${esc(PL[2])}</span>` : ''}</div>
        ${chart(days())}</div>
      ${margin != null ? `<div class="rpring"><svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true"><circle cx="29" cy="29" r="24" class="rg0"/><circle cx="29" cy="29" r="24" class="rg1" stroke-dasharray="${(C * margin) / 100} ${C}" transform="rotate(-90 29 29)"/><text x="29" y="33" text-anchor="middle">${margin}%</text></svg>
        <div><b>${esc(L(`${margin}% லாபமாக மிஞ்சியது`, `${margin}% kept as profit`, `${margin}% मुनाफ़े में बचा`))}</b><small>${esc(L('விற்பனை', 'Sales', 'बिक्री'))} ${esc(rs(d.salesAmt))}${d.spentAmt ? ` · ${esc(L('செலவு', 'Spent', 'ख़र्च'))} ${esc(rs(d.spentAmt))}` : ''}</small></div></div>`
        : `<p class="rpnote">${esc(L(`${d.unknown} விற்பனைக்கு வாங்கிய விலை தெரியாது. விலைப் பட்டியலில் சேர்த்தால் லாபம் தெரியும்.`, `Profit shows once buying costs are known. Add them in the Price list.`, `लागत पता होने पर मुनाफ़ा दिखेगा। दाम सूची में जोड़ें।`))}</p>`}
      <p class="rpstoryline" data-keep>${storyHtml(d, st)}${st.ready ? '' : ` <span class="note"><span class="spin sm" aria-hidden="true"></span> ${esc(L(`(${langName}-இல் எழுதுகிறது…)`, `(writing it in ${langName}…)`, `(${langName} में…)`))}</span>`}</p>
      <div class="rpsec"><span>${esc(L('அதிகம் விற்றவை', 'Top selling', 'सबसे ज़्यादा बिका'))}</span></div>
      <div class="rpbars">${d.top.slice(0, 3).map((t, i) => `<span class="rpbn" data-keep>${i === 0 ? '★ ' : ''}${esc(t.name)}</span><i style="width:${Math.max(6, Math.round((t.r / d.top[0].r) * 100))}%"></i><em class="num">${esc(rs(t.r))}</em>`).join('')}</div>
      ${owedBlock}
      <div class="rplines">${extra}</div>`;
  }

  /* ---------- the Shop tab: one row (review waiting, or the last summary) and today's sessions ---------- */
  function renderShop() {
    const d = data('today'), box = $('#shopWaiting'), today = $('#shopToday'); if (!box) return;
    const all = (globalThis.kShopSessions ? globalThis.kShopSessions() : []);
    const t00 = new Date(); t00.setHours(0, 0, 0, 0);
    const list = d.waiting.filter((x) => x.start >= t00.getTime()).sort((a, b) => b.end - a.end);   // today only, newest first: the same sessions as the list below
    const last = all.filter((x) => x.summary && !x.summary.error && x.end).slice(-1)[0];
    const bell = '<svg class="rwi tur" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/></svg>';
    const clock = '<svg class="rwi pri" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/></svg>';
    const found = (x) => { const n = ((x.summary && x.summary.items) || []).length; return n ? `${n} ${L('கண்டவை', n === 1 ? 'item found' : 'items found', 'मिले')}` : L('விற்பனை இல்லை', 'no sales', 'कोई बिक्री नहीं'); };
    box.innerHTML = list.length
      ? `<button type="button" class="rwone" data-keep data-rpwait="${list[0].id}">${bell}<span><b>${esc(L(`${list.length} அமர்வு சரிபார்க்க`, `${list.length} session${list.length > 1 ? 's' : ''} to review`, `${list.length} सत्र जाँच के लिए`))}</b><small>${esc(dshort(list[0].start))} · ${esc(hhmm(list[0].start))}–${esc(hhmm(list[0].end || list[0].start))} · ${esc(!list[0].summary || list[0].summary.error ? L('சுருக்கம் இன்னும் இல்லை', 'no summary yet', 'सारांश अभी नहीं') : found(list[0]))}</small></span>${svg('chev')}</button>`
      : last ? `<button type="button" class="rwone" data-keep data-rpses="${last.id}">${clock}<span><b>${esc(L('கடைசி சுருக்கம்', 'Open last summary', 'पिछला सारांश'))}</b><small>${esc(dshort(last.start))} · ${esc(hhmm(last.start))}–${esc(hhmm(last.end))}</small></span>${svg('chev')}</button>` : '';
    if (!today) return;
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const todays = all.filter((x) => x.start >= t0.getTime() && x.end && !(x.summary && x.summary.empty)).sort((a, b) => b.end - a.end);   // newest first
    const stat = (x) => x.summary && x.summary.empty && !(x.review && x.review.state) ? ['', L('எதுவும் கேட்கவில்லை', 'Nothing heard', 'कुछ नहीं सुना')]   // nothing to review: not counted above either
      : x.review && x.review.state === 'saved' ? ['pos', L('சேமித்தது', 'Saved', 'सेव')] : x.review && x.review.state ? ['', x.review.state === 'reviewed' ? L('சரிபார்த்தது', 'Reviewed', 'देखा') : L('சேமிக்கவில்லை', 'Not saved', 'सेव नहीं')] : ['tur', L('சரிபார்க்க', 'To review', 'जाँचें')];
    const line1 = (x) => { const sm = x.summary || {}; const t = (sm.summary || sm.summary_en || '').split(/(?<=[.!?।])\s/)[0]; return t || (!x.summary || sm.error ? L('சுருக்கம் இன்னும் இல்லை, தொட்டுப் பாருங்கள்', 'No summary yet, tap to open', 'सारांश अभी नहीं, खोलें') : sm.noBusiness ? L('விற்பனை இல்லை, பேச்சு மட்டும்', 'No sales, only talk', 'कोई बिक्री नहीं') : found(x)); };
    today.innerHTML = todays.length ? `<div class="rpsec"><span>${esc(L('இன்றைய அமர்வுகள்', "Today's sessions", 'आज के सत्र'))}</span></div>${todays.slice(0, 8).map((x) => { const [c, l] = stat(x); return `<button type="button" class="rwrow" data-keep data-rpses="${x.id}"><span><b>${esc(hhmm(x.start))} – ${esc(hhmm(x.end))}</b><small data-keep>${esc(line1(x))}</small></span><em class="${c}">${esc(l)}</em></button>`; }).join('')}` : '';
  }

  /* ---------- Listen ---------- */
  let speaking = null;
  function chunks(text) { const out = []; let cur = ''; for (const p of text.split(/(?<=[.!?।])\s+/)) { if ((cur + ' ' + p).length > 350 && cur) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p; } if (cur) out.push(cur); return out; }
  async function listen() {
    if (speaking) { speaking.stop = true; if (speaking.audio) speaking.audio.pause(); speaking = null; render(); return; }
    const me = { stop: false, audio: null, loading: true }; speaking = me; render();
    try {
      const st = story(data());
      for (const part of chunks(st.text)) {
        if (me.stop) break;
        const r = await fetch('/api/tts', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: part, lang: st.lang }) });
        const d = await r.json().catch(() => null);
        if (!r.ok || !d || !d.audio) throw new Error((d && d.error) || 'voice');
        if (me.stop) break;
        await new Promise((res) => { const a = new Audio(`data:${d.mime || 'audio/mpeg'};base64,${d.audio}`); me.audio = a; a.onended = res; a.onerror = res; a.onplaying = () => { if (me.loading) { me.loading = false; render(); } }; a.play().catch(res); });
      }
    } catch (e) { if (globalThis.kApp) globalThis.kApp.status(L('குரலை இயக்க முடியவில்லை.', 'Could not play the voice. Please try again.', 'आवाज़ नहीं चल सकी।'), true); }
    if (speaking === me) { speaking = null; render(); }
  }

  /* ---------- events ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#shopReports button, #shopWaiting button, #shopToday button'); if (!b || b.dataset.go) return;
    if (b.dataset.rper) { per = b.dataset.rper; try { localStorage.setItem('kanakku-report-per', per); } catch (x) { /* ignore */ } open = ''; render(); }
    else if (b.dataset.rp) { open = open === b.dataset.rp ? '' : b.dataset.rp; render(); }
    else if (b.hasAttribute('data-rplisten')) listen();
    else if (b.hasAttribute('data-rpxl')) { const [from, to] = range(per); if (globalThis.kDownloadRange) globalThis.kDownloadRange(from, to, false, `kanakku-${per}`); }
    else if (b.dataset.rpwait || b.dataset.rpses) { if (globalThis.kShowShopSession) { globalThis.kShowShopSession(+(b.dataset.rpwait || b.dataset.rpses)); const r = null; if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
  });
  const refresh = () => { const pg = $('#app').dataset.page; if ((pg === 'shop' || pg === 'reports') && !speaking) render(); if (globalThis.kRenderHome && pg === 'home') globalThis.kRenderHome(); };
  document.addEventListener('kanakku:page', (e) => { if (e.detail === 'shop' || e.detail === 'reports') render(); });
  globalThis.kOwedNow = () => data('today').owedAmt;   // Home shows it under today's profit
  document.addEventListener('kanakku:synced', refresh);
  document.addEventListener('kanakku:data', refresh);
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  setInterval(refresh, 20000);
  render();
  if (globalThis.kRenderHome) globalThis.kRenderHome();   // Home's "Owed to you" needs the numbers worked out here
})();
