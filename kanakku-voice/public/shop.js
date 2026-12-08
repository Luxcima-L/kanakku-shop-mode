/*! Kanakku (கணக்கு) Shop Mode (TEST) © 2026 Luxcima L. All rights reserved. */
// Shop Mode: the phone sits on the counter and keeps listening. Every ~30 seconds a piece of audio goes to
// Gemini (/api/shop-listen), which writes down what was said and finds the sales, prices, payments and notes.
// When the owner turns it off, Gemini writes one summary of everything (/api/shop-summary).
// TEST version: Gemini does the whole job; nothing is added to the owner's accounts automatically.
// Kept fully separate from the rest of the app: it only adds the Shop Mode card.
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const KEY = 'kanakku-shop-v1', PIECE_MS = 30000, MAX_SESSIONS = 3;
  const en = () => (globalThis.KLANG || 'ta') === 'en';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rs = (n) => (n == null ? '—' : '₹' + Math.round(n).toLocaleString('en-IN'));
  const hhmm = (t) => new Date(t).toTimeString().slice(0, 5);
  const lab = (t) => (TOPIC[t] ? (en() ? TOPIC[t][1] : TOPIC[t][0]) : t);
  const pickL = (v) => (v && typeof v === 'object' ? (en() ? v.en || v.ta : v.ta || v.en) || '' : String(v || ''));   // Gemini gives Tamil and English
  const NOTES = {
    video: ['விடப்பட்டது: போனில் வீடியோ/பாட்டு ஓடியது', 'Skipped: video or music was playing on the phone'],
    call: ['விடப்பட்டது: போன் / WhatsApp அழைப்பு நடந்தது', 'Skipped: a phone or WhatsApp call was on'],
    quiet: ['அமைதி: யாரும் பேசவில்லை, Gemini-க்கு அனுப்பவில்லை', 'Quiet: no one spoke, not sent to Gemini'],
  };
  const noteText = (n) => (NOTES[n] ? NOTES[n][en() ? 1 : 0] : n);
  // Back-to-back skipped pieces with the same reason show as one line ("20:01–20:39 · 78 pieces").
  const mergeNotes = (list) => {
    const out = [];
    for (const p of list) {
      const prev = out[out.length - 1];
      if (p.note && prev && prev.note === p.note) { prev.count++; prev.endTime = p.time; continue; }
      out.push(p.note ? { ...p, count: 1, endTime: p.time } : p);
    }
    return out;
  };
  const noteTime = (p) => (p.count > 1 ? `${p.time}–${p.endTime}` : p.time);
  const noteLabel = (p) => noteText(p.note) + (p.count > 1 ? ` · ${p.count} ${en() ? 'pieces' : 'பகுதி'}` : '');
  const TOPIC = { business: ['வியாபாரம்', 'Business'], customer: ['வாடிக்கையாளர் பேச்சு', 'Customer talk'], family: ['குடும்பம்', 'Family'], personal: ['தனிப்பட்டது', 'Personal'], phone_call: ['போன் கால்', 'Phone call'], background: ['பின்னணி (TV, சத்தம்)', 'Background (TV, noise)'], other: ['மற்றவை', 'Other'] };

  let on = false, stream = null, rec = null, mime = '', pieceTimer = null, clock = null, wake = null;
  let actx = null, analyser = null, levelTimer = null, loud = 0;
  let session = null, pending = new Set();

  // Inside the Android app, a native listener keeps going with the phone locked (phase 2).
  // On the website, Shop Mode listens only while the page is on screen (phase 1).
  let nativeL = null;
  try {
    const cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform()) nativeL = cap.registerPlugin ? cap.registerPlugin('ShopListener') : (cap.Plugins && cap.Plugins.ShopListener) || null;
  } catch (e) { nativeL = null; }
  let poll = null, nativeOn = false;
  function addNativePieces(list) {
    if (!session || !Array.isArray(list) || !list.length) return;
    for (const p of list) session.pieces.push({ time: hhmm(p.t || Date.now()), t: p.t || Date.now(), heard: String(p.heard || '').slice(0, 900), items: Array.isArray(p.items) ? p.items : [], talk: Array.isArray(p.talk) ? p.talk.slice(0, 20) : [], error: p.error || undefined, note: p.note || undefined });
    session.pieces.sort((a, b) => a.t - b.t); saveSession(); render();
  }
  async function pull() {
    if (!nativeL || !session) return null;
    try { const r = await nativeL.drain(); addNativePieces(r.pieces); return r; } catch (e) { return null; }
  }

  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const store = (all) => { try { localStorage.setItem(KEY, JSON.stringify(all.slice(-MAX_SESSIONS))); } catch (e) { /* storage full */ } };
  const saveSession = () => { if (!session) return; const all = load().filter((s) => s.id !== session.id); all.push(session); store(all); };
  const products = () => { try { const v = JSON.parse(localStorage.getItem('kanakku-voice-v2')); return (v && Array.isArray(v.products) ? v.products : []).slice(0, 60).map((p) => ({ name: p.name, cost: p.cost || null, price: p.price || null, mrp: p.mrp || null })); } catch (e) { return []; } };

  /* ---------- the card ---------- */
  function setStatus(ta, e) { const el = $('#shopState'); if (el) el.innerHTML = `<span data-l="ta">${esc(ta)}</span><span data-l="en">${esc(e)}</span>`; }
  function render() {
    const sw = $('#shopToggle'); if (!sw) return;
    sw.checked = on; $('#shopCard').classList.toggle('on', on);
    if (!session) { setStatus('ஆஃப். ஆன் செய்தால் கடையில் பேசுவதை Kanakku கேட்கும்.', 'Off. Turn on and Kanakku listens to the shop.'); }
    const items = session ? session.pieces.flatMap((p) => p.items || []) : [];
    const sales = items.filter((i) => i.kind === 'sale').length;
    if (on && session) {
      const mins = Math.floor((Date.now() - session.start) / 60000), secs = Math.floor((Date.now() - session.start) / 1000) % 60;
      const t = `${mins}:${String(secs).padStart(2, '0')}`;
      setStatus(`கேட்கிறேன் · ${t} · ${session.pieces.length} பகுதி · ${sales} விற்பனை கண்டது`, `Listening · ${t} · ${session.pieces.length} pieces · ${sales} sales found`);
    }
    const last = $('#shopLast'); if (!last) return;
    const recent = session ? mergeNotes(session.pieces).slice(-3).reverse() : [];
    last.innerHTML = recent.map((p) => `<div class="shoprow"><b>${esc(p.note ? noteTime(p) : p.time)}</b> ${p.note ? `<small>${esc(noteLabel(p))}</small>` : p.error ? `<span class="neg">${esc(p.error)}</span>` : p.items && p.items.length
      ? p.items.slice(0, 4).map((i) => `<span class="tchip k-${esc(i.kind)}">${esc(i.kind)}${i.product ? ' · ' + esc(i.product) : ''}${i.qty ? ' ×' + esc(i.qty) : ''}${i.total || i.price_each ? ' · ' + rs(i.total || i.price_each) : ''}</span>`).join(' ')
      : `<small>${esc((p.heard || '').slice(0, 90)) || (en() ? '(no speech)' : '(பேச்சு இல்லை)')}</small>`}</div>`).join('');
    $('#shopLastBtn').hidden = on || !load().some((s) => s.summary || (s.pieces && s.pieces.length));
  }

  /* ---------- listening ---------- */
  function pickMime() {
    for (const m of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']) if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m;
    return '';
  }
  function startPiece() {
    if (!on || !stream) return;
    const chunks = []; loud = 0;
    rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const at = Date.now(), r = rec;
    r.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    r.onstop = () => { const blob = new Blob(chunks, { type: (r.mimeType || mime || 'audio/webm') }); const spoke = loud; send(blob, at, spoke); };
    r.start();
    pieceTimer = setTimeout(() => { try { if (r.state !== 'inactive') r.stop(); } catch (e) { /* ignore */ } if (on) startPiece(); }, PIECE_MS);
  }
  function watchLevel() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; actx = new AC();
      const src = actx.createMediaStreamSource(stream); analyser = actx.createAnalyser(); analyser.fftSize = 1024; src.connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);
      levelTimer = setInterval(() => {
        analyser.getByteTimeDomainData(buf); let sum = 0;
        for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
        if (Math.sqrt(sum / buf.length) > 0.02) loud++;   // counts moments with voice-level sound
      }, 200);
    } catch (e) { loud = 999; }   // can't measure: send every piece
  }
  async function send(blob, at, spoke) {
    if (!session) return;
    const piece = { time: hhmm(at), t: at, heard: '', items: [] };
    if (blob.size < 1500) { piece.heard = ''; piece.skipped = true; session.pieces.push(piece); saveSession(); render(); return; }   // empty recording: nothing to send
    if (spoke < 5) { piece.note = 'quiet'; session.pieces.push(piece); saveSession(); render(); return; }   // under 1 second of voice: Gemini is never asked to hear silence
    const fd = new FormData();
    fd.append('file', blob, /mp4/.test(blob.type) ? 'piece.m4a' : /ogg/.test(blob.type) ? 'piece.ogg' : 'piece.webm');
    fd.append('products', JSON.stringify(products()));
    const before = session.pieces[session.pieces.length - 1], prev = before && before.heard ? before : null;   // only the piece just before, never older words across a quiet gap
    if (prev) fd.append('previous', prev.heard.slice(-1200));
    const job = (async () => {
      try {
        const r = await fetch('/api/shop-listen', { method: 'POST', body: fd, credentials: 'same-origin' });
        const d = await r.json().catch(() => null);
        if (r.status === 401 && globalThis.kShowLogin) { globalThis.kShowLogin(); throw new Error(en() ? 'Please log in' : 'உள்நுழையுங்கள்'); }
        if (!r.ok || !d) throw new Error((d && d.error) || 'Gemini error');
        piece.heard = (d.heard || '').slice(0, 900); piece.talk = Array.isArray(d.talk) ? d.talk.slice(0, 20) : [];   // kept short so a whole day fits in the phone's storage
        piece.items = Array.isArray(d.items) ? d.items : [];
      } catch (e) { piece.error = String(e.message || e).slice(0, 80); }
      session.pieces.push(piece); session.pieces.sort((a, b) => a.t - b.t); saveSession(); render();
    })();
    pending.add(job); job.finally(() => pending.delete(job));
  }

  async function turnOn() {
    const app = globalThis.kApp;
    if (globalThis.kLiveOn) { if (app) app.status(en() ? 'End the live conversation first, then turn on Shop Mode.' : 'முதலில் நேரடி உரையாடலை முடியுங்கள், பிறகு Shop Mode-ஐ ஆன் செய்யுங்கள்.', true); render(); return; }
    if (app && app.voiceOff()) { app.status('குரல் இயங்கவில்லை. API key அமைக்கப்படவில்லை. · Voice is off. API key not set.', true, 'key'); render(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { if (app) app.status(en() ? 'This browser cannot record.' : 'இந்த பிரவுசரில் பதிவு செய்ய முடியாது.', true); render(); return; }
    try {
      if (app) app.stopVoice();
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 } });   // the phone's noise filter can blur words; Gemini hears better without it
    } catch (e) { if (app) app.status(en() ? 'Microphone permission is needed for Shop Mode.' : 'Shop Mode-க்கு மைக்ரோஃபோன் அனுமதி தேவை.', true); render(); return; }
    if (nativeL) {
      try { if (stream) stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ }   // the native listener uses the mic itself
      stream = null;
      try {
        await nativeL.drain();   // clear anything old
        await nativeL.start({ origin: location.origin, products: JSON.stringify(products()) });
        on = true; nativeOn = true; globalThis.kShopOn = true;
        session = { id: Date.now(), start: Date.now(), end: null, pieces: [], summary: null, native: true };
        saveSession(); poll = setInterval(async () => { const r = await pull(); if (r && !r.running && on) turnOff(true); }, 4000);
        clock = setInterval(render, 1000); render();
        if (app) app.status(en() ? 'Shop Mode is on. You can lock the phone or use other apps.' : 'Shop Mode ஆன். போனை லாக் செய்யலாம், வேறு app பயன்படுத்தலாம்.', false, 'ok');
        return;
      } catch (e) { nativeOn = false; if (app) app.status(String((e && e.message) || e).slice(0, 120), true); render(); return; }
    }
    on = true; globalThis.kShopOn = true; mime = pickMime();
    session = { id: Date.now(), start: Date.now(), end: null, pieces: [], summary: null };
    saveSession(); watchLevel(); startPiece();
    try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { wake = null; }   // keep the screen on while listening
    clock = setInterval(render, 1000); render();
    if (app) app.status(en() ? 'Shop Mode is on. Keep the app open on the counter.' : 'Shop Mode ஆன். App-ஐ திறந்தபடி கவுண்டரில் வையுங்கள்.', false, 'ok');
  }
  async function turnOff(fromNotification) {
    if (nativeOn) {
      on = false; nativeOn = false; globalThis.kShopOn = false; clearInterval(clock); clearInterval(poll);
      if (!session) { render(); return; }
      setStatus('கடைசி பகுதியை அனுப்புகிறது…', 'Sending the last piece…'); showWorking();
      if (!fromNotification) { try { await nativeL.stop(); } catch (e) { /* ignore */ } }
      for (let i = 0; i < 30; i++) { const r = await pull(); if (r && r.finished && !r.running) break; await new Promise((res) => setTimeout(res, 2500)); }
      await pull();
      session.end = Date.now(); saveSession();
      setStatus('Gemini சுருக்கம் எழுதுகிறது…', 'Gemini is writing the summary…');
      await summarize(session); return;
    }
    on = false; globalThis.kShopOn = false;
    clearTimeout(pieceTimer); clearInterval(clock); clearInterval(levelTimer);
    try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) { /* ignore */ }   // sends the last piece
    try { if (stream) stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ }
    try { if (actx) actx.close(); } catch (e) { /* ignore */ }
    try { if (wake) wake.release(); } catch (e) { /* ignore */ }
    stream = rec = actx = analyser = wake = null;
    if (!session) { render(); return; }
    session.end = Date.now(); saveSession();
    setStatus('Gemini சுருக்கம் எழுதுகிறது…', 'Gemini is writing the summary…'); render();
    showWorking();
    await new Promise((res) => setTimeout(res, 300));
    await Promise.allSettled([...pending]);
    await summarize(session);
  }
  async function summarize(s) {
    // A whole day (10-12 hours) fits: only pieces where Gemini found something are sent, with a short part of what was heard.
    // TEST: every piece with any talk is sent (business and all other talk), in compact form so a whole day still fits.
    const pieces = s.pieces.filter((p) => !p.skipped && !p.error && !p.note && (p.heard || (p.items && p.items.length))).map((p) => ({ time: p.time, heard: (p.heard || '').slice(0, 400), items: p.items || [], talk: (p.talk || []).slice(0, 12) }));
    if (!pieces.length) { s.summary = s.pieces.some((p) => p.heard) ? { noBusiness: true } : { empty: true }; saveSession(); showSummary(s); render(); setStatus('ஆஃப். சுருக்கம் கீழே உள்ளது.', 'Off. The summary is below.'); return; }
    try {
      const r = await fetch('/api/shop-summary', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pieces, products: products() }) });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d) throw new Error((d && d.error) || 'Gemini error');
      s.summary = d;
    } catch (e) { s.summary = { error: String(e.message || e).slice(0, 120) }; }
    saveSession(); showSummary(s); render();
    setStatus('ஆஃப். சுருக்கம் கீழே உள்ளது.', 'Off. The summary is below.');
  }

  /* ---------- the summary card ---------- */
  function showWorking() {
    $('#shopResult').innerHTML = `<article class="card"><span class="tag">SHOP MODE</span><div class="box note"><span data-l="ta">Gemini கேட்டதை எல்லாம் சேர்த்து சுருக்கம் எழுதுகிறது…</span><span data-l="en">Gemini is putting together everything it heard…</span></div></article>`;
  }
  function showSummary(s) {
    stopSpeaking();
    const x = s.summary || {}, t = x.totals || {};
    const heardPieces = s.pieces.filter((p) => !p.skipped);
    const dur = Math.max(1, Math.round(((s.end || Date.now()) - s.start) / 60000));
    let body;
    if (x.error) body = `<div class="warn" role="note"><div><b data-l="ta">சுருக்கம் கிடைக்கவில்லை</b><b data-l="en">No summary</b><span>${esc(x.error)}</span></div></div><button class="btn" id="shopRetry"><span data-l="ta">மீண்டும் முயற்சி</span><span data-l="en">Try again</span></button>`;
    else if (x.noBusiness) body = `<div class="box note"><span data-l="ta">Gemini பேச்சைக் கேட்டது, ஆனால் விற்பனை, விலை, செலவு எதுவும் கண்டுபிடிக்கவில்லை. கீழே “Gemini கேட்டது” திறந்து பாருங்கள்.</span><span data-l="en">Gemini heard talk but found no sales, prices or expenses. Open “What Gemini heard” below to see it.</span></div>`;
    else if (x.empty) body = `<div class="box note"><span data-l="ta">இந்த நேரத்தில் Gemini எந்தப் பேச்சையும் கேட்கவில்லை.</span><span data-l="en">Gemini heard no speech in this session.</span></div>`;
    else {
      const sum = en() ? (x.summary_en || x.summary_ta) : (x.summary_ta || x.summary_en);
      const rowsT = [
        ['விற்பனை மொத்தம்', 'Total sales', t.sales_amount], ['லாபம் (தெரிந்தது)', 'Profit (known cost)', t.profit_known],
        ['செலவு', 'Expenses', t.expenses], ['வாங்கியது', 'Purchases', t.purchases], ['வந்த பணம்', 'Payments received', t.payments_received], ['கடன்', 'Credit owed', t.credit_owed],
      ].filter((r) => r[2]);
      body = `<div class="box reply"><div><span class="rt" data-keep>${esc(sum)}</span></div></div>
        <button class="btn tur" id="shopSpeak" type="button" aria-label="Read the summary aloud"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg><span data-l="ta">சுருக்கத்தைக் கேள்</span><span data-l="en">Listen to the summary</span></button>
        <div class="rows" data-keep>${rowsT.map((r) => `<div class="row"><span><span data-l="ta">${r[0]}</span><span data-l="en">${r[1]}</span></span><b class="num">${rs(r[2])}</b></div>`).join('')}</div>
        ${(x.sales || []).length ? `<div class="box note" data-keep><p class="shopsec"><span data-l="ta">விற்பனைகள்</span><span data-l="en">Sales</span></p>${x.sales.map((v) => `<div class="row"><span>${esc(v.time)} · ${esc(v.item)}${v.qty ? ' ×' + esc(v.qty) : ''}</span><b class="num">${rs(v.amount)}</b></div>`).join('')}</div>` : ''}
        ${(x.credit || []).length ? `<div class="box note" data-keep><p class="shopsec"><span data-l="ta">கடன்</span><span data-l="en">Credit</span></p>${x.credit.map((c) => `<div class="row"><span>${esc(c.person)} ${esc(c.detail)}</span><b class="num">${rs(c.amount)}</b></div>`).join('')}</div>` : ''}
        ${(x.talk_groups || []).length ? `<div class="box note" data-keep><p class="shopsec"><span data-l="ta">மற்ற பேச்சு · தலைப்பு வாரியாக</span><span data-l="en">Other talk · by topic</span></p><div class="tgroups">${x.talk_groups.map((g) => `<div class="tgroup"><span><span class="tchip t-${esc(g.topic)}">${esc(lab(g.topic))}</span></span><p>${esc(pickL(g))}</p></div>`).join('')}</div></div>` : ''}
        ${(x.notes || []).length ? `<div class="box note" data-keep><p class="shopsec"><span data-l="ta">குறிப்புகள்</span><span data-l="en">Notes</span></p><ul style="margin:0;padding-left:18px">${x.notes.map((n) => `<li>${esc(pickL(n))}</li>`).join('')}</ul></div>` : ''}
        ${(x.unclear || []).length ? `<div class="warn" role="note" data-keep><div><b data-l="ta">சரிபாருங்கள்</b><b data-l="en">Please check</b><ul style="margin:4px 0 0;padding-left:18px">${x.unclear.map((n) => `<li>${esc(pickL(n))}</li>`).join('')}</ul></div></div>` : ''}`;
    }
    const transcript = mergeNotes(heardPieces.filter((p) => p.note || p.error || p.heard || (p.talk && p.talk.length))).map((p) => `<div class="tline"><span class="tt">${esc(p.note ? noteTime(p) : p.time)}</span><div class="tx">${p.note ? `<div><span class="tchip t-background">${esc(noteLabel(p))}</span></div>` : p.error ? `<div class="neg">${esc(p.error)}</div>` : (p.talk && p.talk.length) ? p.talk.map((t) => `<div><span class="tchip t-${esc(t.topic)}">${esc(lab(t.topic))}</span>${t.who && t.who !== 'Unknown' ? `<span class="who">${esc(t.who)}:</span>` : ''}<span>${esc(t.text)}</span></div>`).join('') : `<div>${esc(p.heard)}</div>`}</div></div>`).join('');
    $('#shopResult').innerHTML = `<article class="card"><span class="tag">SHOP MODE · TEST</span>
      <p class="note" style="margin:0"><span data-l="ta">${esc(hhmm(s.start))} முதல் ${dur} நிமிடம் · ${heardPieces.filter((p) => !p.note).length} பகுதி கேட்டது</span><span data-l="en">From ${esc(hhmm(s.start))} for ${dur} min · ${heardPieces.filter((p) => !p.note).length} pieces heard</span></p>
      ${body}
      <details class="box note shopdet" data-keep><summary><span data-l="ta">Gemini கேட்டது முழுதும்</span><span data-l="en">Everything Gemini heard</span></summary><div class="tlist">${transcript || '—'}</div></details>
      <p class="note" style="margin:0"><span data-l="ta">சோதனை: இது உங்கள் கணக்கில் தானாகச் சேர்க்கப்படாது.</span><span data-l="en">Test: this is not added to your accounts automatically.</span></p>
      <div class="acts"><button class="btn" id="shopClose"><span data-l="ta">மூடு</span><span data-l="en">Close</span></button></div></article>`;
    requestAnimationFrame(() => { const c = $('#shopResult .card'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  }

  /* ---------- read the summary aloud (only when the owner taps the speaker button) ---------- */
  let speaking = null;
  function stopSpeaking() { if (speaking) { speaking.stop = true; try { speaking.audio && speaking.audio.pause(); } catch (e) { /* ignore */ } } speaking = null; setSpeakBtn(false); }
  function setSpeakBtn(playing) { const b = $('#shopSpeak'); if (!b) return; b.classList.toggle('on', playing);
    b.querySelectorAll('[data-l]').forEach((x) => { x.textContent = playing ? (x.dataset.l === 'ta' ? 'நிறுத்து' : 'Stop') : (x.dataset.l === 'ta' ? 'சுருக்கத்தைக் கேள்' : 'Listen to the summary'); }); }
  function pieces(text) {   // the voice service takes short text: split at sentence ends, about 350 letters each
    const out = []; let cur = '';
    for (const part of text.split(/(?<=[.!?।])\s+/)) { if ((cur + ' ' + part).length > 350 && cur) { out.push(cur); cur = part; } else cur = cur ? cur + ' ' + part : part; }
    if (cur) out.push(cur); return out.map((t) => t.slice(0, 390));
  }
  async function speakSummary(s) {
    if (speaking) { stopSpeaking(); return; }
    const x = s.summary || {}, lang = en() ? 'en' : 'ta', text = lang === 'en' ? (x.summary_en || x.summary_ta) : (x.summary_ta || x.summary_en);
    if (!text) return;
    const me = { stop: false, audio: null }; speaking = me; setSpeakBtn(true);
    try {
      for (const part of pieces(text)) {
        if (me.stop) break;
        const r = await fetch('/api/tts', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: part, lang }) });
        const d = await r.json().catch(() => null);
        if (!r.ok || !d || !d.audio) throw new Error((d && d.error) || 'voice');
        if (me.stop) break;
        await new Promise((res) => { const a = new Audio(`data:${d.mime || 'audio/mpeg'};base64,${d.audio}`); me.audio = a; a.onended = res; a.onerror = res; a.play().catch(res); });
      }
    } catch (e) { const app = globalThis.kApp; if (app) app.status(en() ? 'Could not play the voice. Please try again.' : 'குரலை இயக்க முடியவில்லை. மீண்டும் முயற்சி செய்யுங்கள்.', true); }
    if (speaking === me) { speaking = null; setSpeakBtn(false); }
  }

  /* ---------- events ---------- */
  document.addEventListener('change', (e) => { if (e.target && e.target.id === 'shopToggle') { if (e.target.checked) turnOn(); else turnOff(); } });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'shopLastBtn') { const all = load(); const s = all[all.length - 1]; if (s) { if (s.summary) showSummary(s); else { session = s; showWorking(); summarize(s); } } }
    else if (b.id === 'shopSpeak') { const all = load(); const s = all[all.length - 1]; if (s) speakSummary(s); }
    else if (b.id === 'shopClose') { stopSpeaking(); $('#shopResult').innerHTML = ''; }
    else if (b.id === 'shopRetry') { const all = load(); const s = all[all.length - 1]; if (s) { session = s; showWorking(); summarize(s); } }
  });
  // While Shop Mode listens, the big mic (live conversation) waits: both cannot use the microphone at once.
  document.addEventListener('pointerdown', (e) => {
    if (on && e.target.closest('#mic')) { e.preventDefault(); e.stopImmediatePropagation();
      const app = globalThis.kApp; if (app) app.status(en() ? 'Shop Mode is listening. Turn it off to talk with Kanakku.' : 'Shop Mode கேட்டுக்கொண்டிருக்கிறது. Kanakku-உடன் பேச அதை ஆஃப் செய்யுங்கள்.', true); }
  }, true);
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', async () => {
    if (!on || !session || nativeOn) { if (nativeOn && !document.hidden) pull(); return; }   // native listening keeps going: just collect what came in
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 3000) {   // the owner used another app or locked the phone: listening paused meanwhile
      session.pieces.push({ time: hhmm(hiddenAt), t: hiddenAt, heard: '', items: [], error: en() ? `Paused ${Math.round((Date.now() - hiddenAt) / 1000)} s: Kanakku was not on screen` : `${Math.round((Date.now() - hiddenAt) / 1000)} வினாடி இடைநிறுத்தம்: Kanakku திரையில் இல்லை` });
      session.pieces.sort((a, b) => a.t - b.t); saveSession(); render();
    }
    hiddenAt = 0;
    if (navigator.wakeLock && !wake) { try { wake = await navigator.wakeLock.request('screen'); } catch (e) { /* ignore */ } }
  });
  (async () => {
    if (!nativeL) return;
    try {
      const st = await nativeL.status(); const all = load(); const last = all[all.length - 1];
      if (st.running && last && last.native && !last.end) {
        session = last; on = true; nativeOn = true; globalThis.kShopOn = true;
        await pull(); poll = setInterval(async () => { const r = await pull(); if (r && !r.running && on) turnOff(true); }, 4000); clock = setInterval(render, 1000); render();
      } else if (!st.running && last && last.native && !last.end) {   // stopped from the notification while the app was closed
        session = last; await pull(); session.end = Date.now(); saveSession(); showWorking(); await summarize(session);
      }
    } catch (e) { /* not available */ }
  })();
  render();
})();
