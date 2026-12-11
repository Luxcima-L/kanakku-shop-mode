// Kanakku History © 2026 Luxcima L.
// Everything saved, day by day: voice entries, Shop Mode sales and expenses, and the other Shop Mode records
// (credit, payments, stock bought, returns, notes), plus each day's Shop Mode summaries and transcripts.
// Edit and delete go through the app (kApp) and the records store (kRecords). Download makes an Excel-friendly CSV.
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const root = $('#historyRoot');
  if (!root) return;
  const en = () => (globalThis.KLANG || document.documentElement.lang) === 'en';
  const L = (ta, e) => (en() ? e : ta);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Speaker names stay neutral (Gemini only guesses who is the owner or a customer): Owner, Customer… become Speaker 1, Speaker 2…
  // Gemini names a role (Owner, Customer, Staff) only when the words make it clear, otherwise Speaker 1, Speaker 2…; anything else becomes Speaker N
  const speakerNamer = () => { const m = new Map(); return (w) => { w = String(w || '').trim(); const sn = /^speaker\s*(\d+)$/i.exec(w); if (sn) return 'Speaker ' + sn[1]; if (/^(owner|customer|staff)$/i.test(w)) return w[0].toUpperCase() + w.slice(1).toLowerCase(); if (!w || /^unknown$/i.test(w)) return ''; const k = w.toLowerCase(); if (!m.has(k)) m.set(k, 'Speaker ' + (m.size + 1)); return m.get(k); }; };
  const talkLine = (t, nameOf) => { const n = nameOf(t.who); return `<div class="${t.topic === 'background' ? 'tbg' : ''}">${n ? `<span class="who">${esc(n)}:</span> ` : ''}<span>${esc(t.text)}</span></div>`; };
  // "Speaker 1: … Speaker 2: …" → one line per speaker
  const speakerLines = (txt, max) => { let t = String(txt || '').trim(); if (max && t.length > max) t = t.slice(0, max) + '…'; return t.split(/(?=(?:Speaker\s*\d+|Owner|Customer|Staff)\s*:)/).map((x) => x.trim()).filter(Boolean).map((x) => { const m = x.match(/^(Speaker\s*\d+|Owner|Customer|Staff)\s*:\s*(.*)$/s); return `<div class="spk">${m ? `<span class="who">${esc(m[1])}:</span> ${esc(m[2])}` : esc(x)}</div>`; }).join(''); };
  const rs = (n) => '₹' + Math.round(Math.abs(n || 0)).toLocaleString('en-IN');
  const signed = (n) => (n < 0 ? '−' : '+') + rs(n);
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const hhmm = (ts) => new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const ICON = {
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>',
    dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  };
  const KIND = { payment: ['பணம் வந்தது', 'Payment received'], credit: ['கடன்', 'Credit'], purchase: ['சரக்கு வாங்கியது', 'Stock bought'], return: ['திருப்பியது', 'Return'], note: ['குறிப்பு', 'Note'] };
  const TOPIC = { business: ['வியாபாரம்', 'Business'], customer: ['வாடிக்கையாளர்', 'Customer'], family: ['குடும்பம்', 'Family'], personal: ['தனிப்பட்டது', 'Personal'], phone_call: ['போன் கால்', 'Phone call'], background: ['பின்னணி', 'Background'], other: ['மற்றவை', 'Other'] };
  const pickL = (v) => (v && typeof v === 'object' ? (v.sp || (en() ? v.en || v.ta : v.ta || v.en)) || '' : String(v || ''));   // the language people spoke

  let filter = 'all', openDay = null;

  /* ---------- data ---------- */
  function gather() {
    const app = globalThis.kApp;
    const entries = app && app.entries ? app.entries() : [];
    const records = globalThis.kRecords ? globalThis.kRecords.all() : [];
    const sessions = globalThis.kShopSessions ? globalThis.kShopSessions().filter((s) => s.end && !(s.summary && s.summary.empty)) : [];   // one rule everywhere: sessions where nothing was heard are left out
    const ok = (src) => filter === 'all' || (filter === 'shop' ? src === 'shop' : src !== 'shop');
    const talks = globalThis.kTalks ? globalThis.kTalks() : [];
    return {
      entries: entries.filter((e) => ok(e.s)),
      records: records.filter(() => ok('shop')),
      sessions: sessions.filter(() => ok('shop')),
      talks: talks.filter(() => ok('voice')),
    };
  }
  function byDay(d) {
    const days = new Map();
    const get = (ts) => { const k = dayKey(ts); if (!days.has(k)) days.set(k, { key: k, ts, entries: [], records: [], sessions: [], talks: [] }); return days.get(k); };
    d.entries.forEach((e) => get(e.ts).entries.push(e));
    d.records.forEach((r) => get(r.ts).records.push(r));
    d.sessions.forEach((s) => get(s.start).sessions.push(s));
    d.talks.forEach((t) => get(t.start).talks.push(t));
    return [...days.values()].sort((a, b) => (a.key < b.key ? 1 : -1));
  }
  const dayTotals = (day) => {
    let sales = 0, profit = 0;
    day.entries.forEach((e) => { profit += e.net || 0; if (e.k === 'sale') sales += e.r || 0; });
    return { sales, profit, count: day.entries.length + day.records.length };
  };
  function dayTitle(key) {
    const [y, m, dd] = key.split('-').map(Number), d = new Date(y, m - 1, dd);
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const diff = Math.round((t - d) / 864e5);
    const loc = globalThis.KUI === 'hi' ? 'hi-IN' : en() ? 'en-IN' : 'ta-IN', date = d.toLocaleDateString(loc, { day: 'numeric', month: 'short' });
    if (diff === 0) return L('இன்று', 'Today') + ' · ' + date;
    if (diff === 1) return L('நேற்று', 'Yesterday') + ' · ' + date;
    return d.toLocaleDateString(loc, { weekday: 'short' }) + ' · ' + date;
  }
  const nameOf = (e) => (en() ? e.p || e.ta : e.ta || e.p) || e.text || '';
  const tag = (src) => (src === 'shop' ? '<span class="srctag shop">Shop Mode</span>' : `<span class="srctag voice">${esc(L('குரல்', 'Voice'))}</span>`);

  /* ---------- days list ---------- */
  function chips() {
    return `<div class="hchips" role="group" aria-label="Filter">${[['all', L('எல்லாம்', 'All')], ['voice', L('குரல்', 'Voice')], ['shop', 'Shop Mode']].map(([k, t]) => `<button type="button" class="hchip${filter === k ? ' on' : ''}" data-hf="${k}" aria-pressed="${filter === k}">${esc(t)}</button>`).join('')}</div>`;
  }
  function renderList() {
    const days = byDay(gather());
    root.innerHTML = `${chips()}
      <button class="btn hdl" type="button" data-dl="all">${ICON.dl}<span>${esc(L('எல்லாவற்றையும் பதிவிறக்கு (Excel)', 'Download all (Excel)'))}</span></button>
      <div class="elist">${days.length ? days.map((d) => { const t = dayTotals(d);
        return `<button class="erow hday" type="button" data-day="${d.key}"><span><b>${esc(dayTitle(d.key))}</b><small>${esc(L('விற்பனை', 'Sales'))} ${esc(rs(t.sales))} • ${t.count} ${esc(L('பதிவுகள்', t.count === 1 ? 'entry' : 'entries'))}${d.sessions.length ? ' • ' + d.sessions.length + ' Shop Mode' : ''}${d.talks.length ? ' • ' + d.talks.length + ' ' + esc(L('உரையாடல்', d.talks.length === 1 ? 'conversation' : 'conversations')) : ''}</small></span><span class="amt num ${t.profit < 0 ? 'neg' : 'pos'}">${esc(signed(t.profit))}</span>${ICON.chev}</button>`; }).join('')
        : `<div class="empty">${esc(L('இன்னும் எதுவும் சேமிக்கவில்லை.', 'Nothing saved yet.'))}</div>`}</div>`;
  }

  /* ---------- one day ---------- */
  function row(src, title, sub, amt, cls, act) {
    return `<div class="erow"><span><b data-keep>${esc(title)}</b> ${tag(src)}<small>${sub}</small></span>${amt != null ? `<span class="amt num ${cls || ''}">${esc(amt)}</span>` : ''}<span class="hacts">${act}</span></div>`;
  }
  const acts = (type, id) => `<button type="button" class="hib" data-edit="${type}:${esc(id)}" aria-label="${esc(L('திருத்து', 'Edit'))}">${ICON.edit}</button><button type="button" class="hib del" data-del="${type}:${esc(id)}" aria-label="${esc(L('நீக்கு', 'Delete'))}">${ICON.del}</button>`;
  function section(title, total, rows) {
    if (!rows.length) return '';
    return `<div class="hsec"><div class="sechead"><h3>${esc(title)}</h3>${total != null ? `<span class="num">${esc(total)}</span>` : ''}</div><div class="elist" data-keep>${rows.join('')}</div></div>`;
  }
  function renderDay(key) {
    const day = byDay(gather()).find((d) => d.key === key);
    if (!day) { openDay = null; renderList(); return; }
    const t = dayTotals(day);
    const newest = (a, b) => b.ts - a.ts;   // every list in a day shows the latest first
    const sales = day.entries.filter((e) => e.k === 'sale').sort(newest);
    const exps = day.entries.filter((e) => e.k === 'expense');
    const credit = day.records.filter((r) => r.kind === 'credit').sort(newest);
    const money = day.records.filter((r) => ['payment', 'purchase', 'return'].includes(r.kind));
    const notes = day.records.filter((r) => r.kind === 'note').sort(newest);
    const salesRows = sales.map((e) => row(e.s, nameOf(e) + (e.q ? ' × ' + e.q : ''), `${esc(hhmm(e.ts))} • ${esc(rs(e.r))}${e.nc ? ' • ' + esc(L('விலை தெரியாது', 'cost unknown')) : ' • ' + esc(L('லாபம்', 'profit')) + ' ' + esc(signed(e.net))}`, rs(e.r), '', acts('e', e.ts)));
    const moneyRows = [
      ...exps.map((e) => ({ ts: e.ts, html: row(e.s, nameOf(e), `${esc(hhmm(e.ts))} • ${esc(L('செலவு', 'Expense'))}`, '−' + rs(e.net), 'neg', acts('e', e.ts)) })),
      ...money.map((r) => ({ ts: r.ts, html: row('shop', r.person || r.product || r.detail || KIND[r.kind][en() ? 1 : 0], `${esc(hhmm(r.ts))} • ${esc(KIND[r.kind][en() ? 1 : 0])}`, r.amount != null ? (r.kind === 'payment' ? '+' : '−') + rs(r.amount) : null, r.kind === 'payment' ? 'pos' : 'neg', acts('r', r.id)) })),
    ].sort((a, b) => b.ts - a.ts).map((x) => x.html);
    const creditRows = credit.map((r) => row('shop', r.person || r.product || L('ஒருவர்', 'Someone'), `${esc(hhmm(r.ts))} • ${esc(r.detail || r.words || '')}`, r.amount != null ? rs(r.amount) : null, 'tur', acts('r', r.id)));
    const noteRows = notes.map((r) => row('shop', r.detail || r.words || '', esc(hhmm(r.ts)), null, '', acts('r', r.id)));
    const lastTalk = (s) => s.end || Math.max(s.start, ...(s.pieces || []).map((p) => p.at || 0));   // when the last words were heard
    const shopBlocks = day.sessions.slice().sort((a, b) => lastTalk(b) - lastTalk(a)).map((s) => {   // newest first
      const x = s.summary || {}, sum = x.summary || (en() ? (x.summary_en || x.summary_ta) : (x.summary_ta || x.summary_en));
      const nameOf = speakerNamer();
      const heard = (s.pieces || []).filter((p) => p.heard || (p.talk && p.talk.length)).map((p) => `<div class="tline"><span class="tt">${esc(p.time)}</span><div class="tx">${(p.talk && p.talk.length) ? p.talk.map((t) => talkLine(t, nameOf)).join('') : speakerLines(p.heard)}</div></div>`).join('');
      const talk = (x.talk_groups || []).map((g) => `<div class="tgroup"><span><span class="tchip t-${esc(g.topic)}">${esc(TOPIC[g.topic] ? TOPIC[g.topic][en() ? 1 : 0] : g.topic)}</span></span><p>${esc(pickL(g))}</p></div>`).join('');
      const snotes = (x.notes || []).map((n) => `<li>${esc(pickL(n))}</li>`).join('');
      const state = s.review && s.review.state === 'saved' ? L('சேமிக்கப்பட்டது', 'Saved') : s.review && s.review.state === 'discarded' ? L('சேமிக்கவில்லை', 'Not saved') : L('சரிபார்க்க வேண்டும்', 'Waiting for review');
      const saved = s.review && s.review.state === 'saved', done = s.review && s.review.state;
      const line = sum || (x.noBusiness ? L('விற்பனை எதுவும் கேட்கவில்லை.', 'No sales heard.') : L('இன்னும் சுருக்கம் இல்லை', 'Not summarised yet'));
      const more = talk || snotes || heard;
      // one quiet row per session; tap it to see the summary, review, what was heard and delete
      return `<details class="hses" data-keep><summary><span class="hsest"><b>${esc(hhmm(s.start))}–${esc(hhmm(s.end || s.start))}</b><small>${esc(line)}</small></span><span class="hsesst ${saved ? 'pos' : done || x.empty ? '' : 'tur'}">${esc(saved ? L('சேமிக்கப்பட்டது', 'Saved') : !done && x.empty ? L('எதுவும் கேட்கவில்லை', 'Nothing heard') : s.review && s.review.state === 'reviewed' ? L('சரிபார்த்தது', 'Reviewed') : done ? L('சேமிக்கவில்லை', 'Not saved') : L('சரிபார்க்க', 'To review'))}</span>${ICON.chev || ''}</summary>
        <div class="hsesb">${sum ? `<p class="hsum">${esc(sum)}</p>` : ''}${s.slim && !heard ? `<p class="note">${esc(L('பழைய அமர்வு: முழு உரை சேமிக்கப்படவில்லை.', 'Older session: the full transcript is no longer kept.'))}</p>` : ''}
        <div class="hseslinks"><button class="linkbtn" type="button" data-sess="${s.id}">${esc(done ? L('முழு சுருக்கம் ›', 'Open summary ›') : L('சரிபார்த்து சேமி ›', 'Review and save ›'))}</button>
        <button type="button" class="hib del" data-del="s:${s.id}" aria-label="${esc(L('நீக்கு', 'Delete'))}">${ICON.del}</button></div>
        ${more ? `<details class="hheard"><summary>${esc(L('கேட்டது ›', 'What was heard ›'))}</summary>${talk ? `<p class="shopsec">${esc(L('மற்ற பேச்சு', 'Other talk'))}</p><div class="tgroups">${talk}</div>` : ''}${snotes ? `<p class="shopsec">${esc(L('குறிப்புகள்', 'Notes'))}</p><ul class="hnotes">${snotes}</ul>` : ''}${heard ? `<div class="tlist">${heard}</div>` : ''}</details>` : ''}</div></details>`;
    }).join('');
    const talkBlocks = day.talks.slice().sort((a, b) => (b.end || b.start) - (a.end || a.start)).map((t) => {   // newest first
      const lines = t.lines.filter((l) => l.text).map((l) => `<p class="lline ${l.who === 'you' ? 'you' : 'kanakku'}"><b>${esc(l.who === 'you' ? L('நீங்கள்', 'You') : 'Kanakku')} · ${esc(hhmm(l.t))}</b><span>${esc(l.text)}</span></p>`).join('');
      const first = (t.lines.find((l) => l.who === 'you') || t.lines[0] || {}).text || '';
      return `<details class="pcard htalk" data-keep><summary><span><b>${esc(hhmm(t.start))}–${esc(hhmm(t.end || t.start))}</b><small>${esc(first.slice(0, 70))}${first.length > 70 ? '…' : ''}</small></span><button type="button" class="hib del" data-del="t:${t.id}" aria-label="${esc(L('நீக்கு', 'Delete'))}">${ICON.del}</button></summary><div class="lplog htlog">${lines}</div></details>`;
    }).join('');
    root.innerHTML = `<div class="hdhead"><button class="iconbtn" type="button" data-hback aria-label="${esc(L('பின்', 'Back'))}">${ICON.back}</button>
        <div><b>${esc(dayTitle(key))}</b><small class="${t.profit < 0 ? 'neg' : 'pos'}">${esc(t.profit < 0 ? L('நஷ்டம்', 'Loss') : L('லாபம்', 'Profit'))} ${esc(signed(t.profit))}</small></div>
        <button class="iconbtn hdlday" type="button" data-dl="${key}" aria-label="${esc(L('பதிவிறக்கு', 'Download'))}">${ICON.dl}</button></div>
      ${chips()}
      ${section(L('விற்பனை', 'Sales'), rs(t.sales), salesRows)}
      ${section(L('கடன் (யார் தர வேண்டும்)', 'Credit (who owes)'), credit.length ? rs(credit.reduce((a, r) => a + (r.amount || 0), 0)) : null, creditRows)}
      ${section(L('பணம் வந்தது, போனது', 'Money in and out'), null, moneyRows)}
      ${section(L('குறிப்புகள்', 'Notes'), null, noteRows)}
      ${shopBlocks ? `<div class="hsec"><div class="sechead"><h3>Shop Mode · ${day.sessions.length} ${esc(day.sessions.length === 1 ? L('அமர்வு', 'session') : L('அமர்வுகள்', 'sessions'))}</h3></div><div class="hseslist">${shopBlocks}</div></div>` : ''}
      ${talkBlocks ? `<div class="hsec"><div class="sechead"><h3>${esc(L('உரையாடல்கள்', 'Conversations'))}</h3></div>${talkBlocks}</div>` : ''}
      ${salesRows.length || creditRows.length || moneyRows.length || noteRows.length || shopBlocks || talkBlocks ? `<button type="button" class="btn hdelday" data-del="d:${key}">${ICON.del}${esc(L('இந்த நாளை நீக்கு', 'Delete this day'))}</button>` : ''}
      ${!salesRows.length && !creditRows.length && !moneyRows.length && !noteRows.length && !shopBlocks && !talkBlocks ? `<div class="empty">${esc(L('இந்த வடிகட்டியில் எதுவும் இல்லை.', 'Nothing here for this filter.'))}</div>` : ''}`;
  }
  function render() { if (openDay) renderDay(openDay); else renderList(); }

  /* ---------- edit sheet and delete confirm ---------- */
  let sheet = null;
  function closeSheet() { if (sheet) { sheet.remove(); sheet = null; } }
  function toTs(oldTs, hm) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(hm || ''); if (!m) return oldTs;
    const d = new Date(oldTs); d.setHours(+m[1], +m[2], new Date(oldTs).getSeconds(), new Date(oldTs).getMilliseconds()); return d.getTime();
  }
  const h24 = (ts) => { const d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  function openEdit(type, id) {
    closeSheet();
    let f;
    if (type === 'e') {
      const e = (globalThis.kApp.entries() || []).find((x) => String(x.ts) === String(id)); if (!e) return;
      f = { type, id: e.ts, kind: e.k, name: nameOf(e), qty: e.q || 1, price: e.k === 'sale' ? (e.q ? Math.round((e.r / e.q) * 100) / 100 : e.r) : null, amount: e.k === 'expense' ? Math.abs(e.net) : null, time: h24(e.ts), ts: e.ts };
    } else {
      const r = globalThis.kRecords.all().find((x) => x.id === id); if (!r) return;
      f = { type, id: r.id, kind: r.kind, name: r.person || r.product || '', detail: r.detail || r.words || '', amount: r.amount, time: h24(r.ts), ts: r.ts };
    }
    const sale = f.kind === 'sale';
    sheet = document.createElement('div'); sheet.className = 'hsheetwrap';
    sheet.innerHTML = `<form class="hsheet" role="dialog" aria-modal="true" aria-label="${esc(L('பதிவைத் திருத்து', 'Edit entry'))}">
      <div class="sechead"><h3>${esc(L('பதிவைத் திருத்து', 'Edit entry'))}</h3><button type="button" class="hib" data-hclose aria-label="${esc(L('மூடு', 'Close'))}">✕</button></div>
      <label>${esc(f.type === 'r' && f.kind !== 'note' ? L('பெயர் / பொருள்', 'Name or item') : f.kind === 'note' ? L('குறிப்பு', 'Note') : L('பொருள்', 'Item'))}<input name="name" maxlength="60" value="${esc(f.kind === 'note' ? f.detail : f.name)}"></label>
      ${sale ? `<div class="two2"><label>${esc(L('எண்ணிக்கை', 'Qty'))}<input name="qty" type="number" inputmode="decimal" min="0" step="any" value="${esc(f.qty)}"></label><label>${esc(L('ஒன்றின் விலை (₹)', 'Price each (₹)'))}<input name="price" type="number" inputmode="decimal" min="0" step="any" value="${esc(f.price)}"></label></div>`
        : f.kind !== 'note' ? `<label>${esc(L('தொகை (₹)', 'Amount (₹)'))}<input name="amount" type="number" inputmode="decimal" min="0" step="any" value="${esc(f.amount ?? '')}"></label>` : ''}
      ${f.type === 'r' && f.kind !== 'note' ? `<label>${esc(L('விவரம்', 'Detail'))}<input name="detail" maxlength="200" value="${esc(f.detail)}"></label>` : ''}
      <label>${esc(L('நேரம்', 'Time'))}<input name="time" type="time" value="${esc(f.time)}"></label>
      <p class="lgerr" data-herr role="alert"></p>
      <div class="rvbar" style="position:static;margin:0"><button type="button" class="btn" data-hclose>${esc(L('ரத்து', 'Cancel'))}</button><button type="submit" class="btn rvyes">${esc(L('சேமி', 'Save'))}</button></div></form>`;
    document.body.appendChild(sheet);
    const form = sheet.querySelector('form');
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(form).entries());
      const err = form.querySelector('[data-herr]');
      const name = String(v.name || '').trim();
      if (!name) { err.textContent = L('பெயரை எழுதுங்கள்', 'Enter a name'); return; }
      const ts = toTs(f.ts, v.time);
      let ok;
      if (f.type === 'e') {
        if (sale && !(+v.qty > 0)) { err.textContent = L('எண்ணிக்கை சரியில்லை', 'Enter a quantity above 0'); return; }
        ok = globalThis.kApp.updateEntry(f.id, sale ? { p: name, q: +v.qty, price: +v.price || 0, ts } : { p: name, amount: +v.amount || 0, ts });
      } else {
        const patch = f.kind === 'note' ? { detail: name, ts } : { amount: v.amount === '' ? null : +v.amount, detail: String(v.detail || '').slice(0, 200), ts };
        if (f.kind !== 'note') { if (f.name && f.name === (globalThis.kRecords.all().find((x) => x.id === f.id) || {}).person) patch.person = name; else patch.product = name; }
        ok = globalThis.kRecords.update(f.id, patch);
      }
      if (!ok) { err.textContent = L('சேமிக்க முடியவில்லை', "Couldn't save. Try again."); return; }
      closeSheet(); render(); if (globalThis.kRenderHome) globalThis.kRenderHome();
    });
    const first = form.querySelector('input'); if (first) first.focus();
  }
  function openDelete(type, id) {
    closeSheet();
    let label = '', amt = '', note = '';
    if (type === 'e') { const e = globalThis.kApp.entries().find((x) => String(x.ts) === String(id)); if (!e) return; label = nameOf(e); amt = e.k === 'sale' ? rs(e.r) : '−' + rs(e.net); }
    else if (type === 's') { const s = (globalThis.kShopSessions() || []).find((x) => String(x.id) === id); if (!s) return; label = `Shop Mode · ${hhmm(s.start)}–${hhmm(s.end || s.start)}`; note = L('சேமித்த விற்பனைகள் கணக்கில் அப்படியே இருக்கும்.', 'Sales you already saved stay in your accounts.'); }
    else if (type === 't') { const t = (globalThis.kTalks() || []).find((x) => String(x.id) === id); if (!t) return; label = `${L('உரையாடல்', 'Conversation')} · ${hhmm(t.start)}`; }
    else if (type === 'd') { const day = byDay(gather()).find((x) => x.key === id); if (!day) return; label = dayTitle(id); amt = String(day.entries.length + day.records.length + day.sessions.length + day.talks.length); note = L('இந்த நாளின் விற்பனை, செலவு, பதிவுகள், Shop Mode, உரையாடல்கள் எல்லாம் நீங்கும்.', 'All sales, expenses, records, Shop Mode sessions and conversations of this day will be removed (only what the filter above shows).'); }
    else { const r = globalThis.kRecords.all().find((x) => x.id === id); if (!r) return; label = r.person || r.product || r.detail || ''; amt = r.amount != null ? rs(r.amount) : ''; }
    sheet = document.createElement('div'); sheet.className = 'hsheetwrap center';
    sheet.innerHTML = `<div class="hsheet hdel" role="alertdialog" aria-modal="true" aria-labelledby="hdelT">
      <div class="hdicon">${ICON.del}</div><h3 id="hdelT">${esc(type === 'd' ? L('இந்த நாளை நீக்கவா?', 'Delete this day?') : type === 's' ? L('இந்த Shop Mode-ஐ நீக்கவா?', 'Delete this Shop Mode session?') : type === 't' ? L('இந்த உரையாடலை நீக்கவா?', 'Delete this conversation?') : L('இந்தப் பதிவை நீக்கவா?', 'Delete this entry?'))}</h3><p class="note">${esc(L('இதைத் திரும்பப் பெற முடியாது.', "This can't be undone."))}${note ? '<br>' + esc(note) : ''}</p>
      <div class="erow"><b data-keep>${esc(label)}</b><span class="amt num">${esc(amt)}</span></div>
      <div class="rvbar" style="position:static;margin:0"><button type="button" class="btn" data-hclose>${esc(L('ரத்து', 'Cancel'))}</button><button type="button" class="btn hdelgo" data-hdelgo="${type}:${esc(id)}">${ICON.del}${esc(L('நீக்கு', 'Delete'))}</button></div></div>`;
    document.body.appendChild(sheet);
    sheet.querySelector('[data-hclose]').focus();
  }

  /* ---------- download (CSV that opens in Excel, Tamil included) ---------- */
  function csv(key, from, to, shopOnly) {
    const all = { entries: (globalThis.kApp.entries() || []), records: globalThis.kRecords ? globalThis.kRecords.all() : [] };
    const rows = [];
    for (const e of all.entries) rows.push({ ts: e.ts, src: e.s === 'shop' ? 'Shop Mode' : 'Voice', type: e.k === 'sale' ? 'Sale' : e.k === 'expense' ? 'Expense' : e.k || '', item: e.ta && e.p && e.ta !== e.p ? `${e.p} (${e.ta})` : e.p || e.ta || '', person: '', qty: e.k === 'sale' ? e.q : '', amount: e.k === 'sale' ? e.r : Math.abs(e.net), profit: e.k === 'sale' && e.nc ? '' : e.net, words: e.text || '' });
    for (const r of all.records) rows.push({ ts: r.ts, src: 'Shop Mode', type: KIND[r.kind] ? KIND[r.kind][1] : r.kind, item: r.product || r.detail || '', person: r.person || '', qty: r.qty || '', amount: r.amount ?? '', profit: '', words: r.words || '' });
    const list = rows.filter((r) => (from != null ? r.ts >= from && r.ts < to : key === 'all' || dayKey(r.ts) === key) && (!shopOnly || r.src === 'Shop Mode')).sort((a, b) => a.ts - b.ts);
    const q = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"' : s; };
    const head = ['Date', 'Time', 'Source', 'Type', 'Item', 'Person', 'Qty', 'Amount (Rs)', 'Profit (Rs)', 'Words heard'];
    const body = list.map((r) => { const d = new Date(r.ts); return [dayKey(r.ts), pad(d.getHours()) + ':' + pad(d.getMinutes()), r.src, r.type, r.item, r.person, r.qty, r.amount, r.profit, r.words].map(q).join(','); });
    return { text: '﻿' + [head.join(','), ...body].join('\r\n'), count: list.length };
  }
  async function download(key, from, to, shopOnly) {
    const { text, count } = csv(key, from, to, shopOnly);
    const app = globalThis.kApp;
    if (!count) { if (app) app.status(L('பதிவிறக்க எதுவும் இல்லை.', 'Nothing to download yet.'), true); return; }
    const name = `kanakku-${key === 'all' ? 'all-' + dayKey(Date.now()) : key}.csv`;
    const cap = window.Capacitor, P = cap && cap.isNativePlatform && cap.isNativePlatform() ? cap.Plugins || {} : null;
    if (P && P.Filesystem && P.Share) {   // inside the Android app: save the file, then let the owner share or save it
      try {
        const b64 = btoa(unescape(encodeURIComponent(text)));
        const w = await P.Filesystem.writeFile({ path: name, data: b64, directory: 'CACHE' });
        await P.Share.share({ title: name, url: w.uri, dialogTitle: L('கோப்பைச் சேமி அல்லது அனுப்பு', 'Save or send the file') });
        return;
      } catch (e) { if (String(e && e.message || e).match(/cancel/i)) return; }
    }
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    if (app) app.status(L(`${count} பதிவுகள் பதிவிறக்கப்பட்டன (${name}).`, `Downloaded ${count} entries (${name}).`), false, 'ok');
  }
  globalThis.kDownload = download;
  globalThis.kDownloadRange = (from, to, shopOnly, label) => download(label + '-' + dayKey(Date.now()), from, to, shopOnly);

  /* ---------- events ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) { if (sheet && e.target === sheet) closeSheet(); return; }
    if (b.closest('summary')) e.preventDefault();
    if (b.dataset.hf) { filter = b.dataset.hf; render(); }
    else if (b.dataset.day) { openDay = b.dataset.day; render(); window.scrollTo({ top: 0 }); }
    else if (b.hasAttribute('data-hback')) { openDay = null; render(); }
    else if (b.dataset.dl) download(b.dataset.dl);
    else if (b.dataset.edit) { const i = b.dataset.edit.indexOf(':'); openEdit(b.dataset.edit.slice(0, i), b.dataset.edit.slice(i + 1)); }
    else if (b.dataset.del) { const i = b.dataset.del.indexOf(':'); openDelete(b.dataset.del.slice(0, i), b.dataset.del.slice(i + 1)); }
    else if (b.dataset.hdelgo) {
      const i = b.dataset.hdelgo.indexOf(':'), type = b.dataset.hdelgo.slice(0, i), id = b.dataset.hdelgo.slice(i + 1);
      if (type === 'e') globalThis.kApp.deleteEntry(+id);
      else if (type === 's') globalThis.kShopDelete(+id);
      else if (type === 't') globalThis.kTalkDelete(+id);
      else if (type === 'd') { const day = byDay(gather()).find((x) => x.key === id); if (day) { day.entries.forEach((e) => globalThis.kApp.deleteEntry(e.ts)); day.records.forEach((r) => globalThis.kRecords.remove(r.id)); day.sessions.forEach((s) => globalThis.kShopDelete(s.id)); day.talks.forEach((t) => globalThis.kTalkDelete(t.id)); } openDay = null; }
      else globalThis.kRecords.remove(id);
      closeSheet(); render(); if (globalThis.kRenderHome) globalThis.kRenderHome();
    }
    else if (b.hasAttribute('data-hclose')) closeSheet();
    else if (b.dataset.sess) { if (globalThis.kShowShopSession) globalThis.kShowShopSession(+b.dataset.sess); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet) closeSheet(); });
  document.addEventListener('kanakku:data', () => { if ($('#app').dataset.page === 'history' && !sheet) render(); });
  document.addEventListener('kanakku:synced', () => { if ($('#app').dataset.page === 'history' && !sheet) render(); });
  document.addEventListener('kanakku:page', (e) => { if (e.detail === 'history') render(); else closeSheet(); });
  new MutationObserver(() => { if ($('#app').dataset.page === 'history') render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
