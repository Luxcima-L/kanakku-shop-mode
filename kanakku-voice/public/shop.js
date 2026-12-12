/*! Kanakku (கணக்கு) Shop Mode (TEST) © 2026 Luxcima L. All rights reserved. */
// Shop Mode: the phone sits on the counter and keeps listening. Every ~30 seconds a piece of audio goes to
// Gemini (/api/shop-listen), which writes down what was said and finds the sales, prices, payments and notes.
// When the owner turns it off, Gemini writes one summary of everything (/api/shop-summary).
// Nothing is added to the owner's accounts until the owner reviews the list and taps Save.
// Kept fully separate from the rest of the app: it only adds the Shop Mode card.
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const KEY = 'kanakku-shop-v1', FULL_SESSIONS = 3, KEEP_DAYS = 30, REC_KEY = 'kanakku-records-v1';
  const en = () => (globalThis.KLANG || 'ta') === 'en';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rs = (n) => (n == null ? '—' : '₹' + Math.round(n).toLocaleString('en-IN'));
  const hhmm = (t) => new Date(t).toTimeString().slice(0, 5);
  const lab = (t) => (TOPIC[t] ? (en() ? TOPIC[t][1] : TOPIC[t][0]) : t);
  let sumEn = false;   // owner tapped "English" on the summary
  const pickL = (v) => (v && typeof v === 'object' ? (sumEn ? v.en || v.sp || v.ta : v.sp || (en() ? v.en || v.ta : v.ta || v.en)) || '' : String(v || ''));   // the spoken language first (English on request)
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
  // "Speaker 1: … Speaker 2: …" → one line per speaker
  const speakerLines = (txt, max) => { let t = String(txt || '').trim(); if (max && t.length > max) t = t.slice(0, max) + '…'; return t.split(/(?=(?:Speaker\s*\d+|Owner|Customer|Staff)\s*:)/).map((x) => x.trim()).filter(Boolean).map((x) => { const m = x.match(/^(Speaker\s*\d+|Owner|Customer|Staff)\s*:\s*(.*)$/s); return `<div class="spk">${m ? `<span class="who">${esc(m[1])}:</span> ${esc(m[2])}` : esc(x)}</div>`; }).join(''); };
  // Which language was mostly spoken? Count the words heard by their script (Tamil letters, Hindi letters, English letters…).
  // The app counts, Gemini writes: so the "so far" and final summaries always pick the same language.
  const SCRIPTS = [[/[\u0B80-\u0BFF]/, 'ta'], [/[\u0C00-\u0C7F]/, 'te'], [/[\u0C80-\u0CFF]/, 'kn'], [/[\u0D00-\u0D7F]/, 'ml'], [/[\u0900-\u097F]/, 'hi'], [/[\u0980-\u09FF]/, 'bn'], [/[\u0A80-\u0AFF]/, 'gu'], [/[\u0A00-\u0A7F]/, 'pa'], [/[\u0B00-\u0B7F]/, 'or'], [/[\u0600-\u06FF]/, 'ur'], [/[A-Za-z]/, 'en']];
  function mainLang(list) {
    const count = {};
    for (const p of list) {
      const text = (p.talk && p.talk.length ? p.talk.map((t) => t.text || '').join(' ') : (p.heard || '')).replace(/(Speaker\s*\d+|Unknown)\s*:/gi, ' ');
      for (const w of text.split(/\s+/)) { if (!w) continue; const hit = SCRIPTS.find(([re]) => re.test(w)); if (hit) count[hit[1]] = (count[hit[1]] || 0) + 1; }
    }
    const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    return best && best[1] >= 3 ? best[0] : null;   // too few words to tell: Gemini decides
  }
  // Speaker names stay neutral (Gemini only guesses who is the owner or a customer): Owner, Customer… become Speaker 1, Speaker 2…
  // Gemini names a role (Owner, Customer, Staff) only when the words make it clear, otherwise Speaker 1, Speaker 2…; anything else becomes Speaker N
  const speakerNamer = () => { const m = new Map(); return (w) => { w = String(w || '').trim(); const sn = /^speaker\s*(\d+)$/i.exec(w); if (sn) return 'Speaker ' + sn[1]; if (/^(owner|customer|staff)$/i.test(w)) return w[0].toUpperCase() + w.slice(1).toLowerCase(); if (!w || /^unknown$/i.test(w)) return ''; const k = w.toLowerCase(); if (!m.has(k)) m.set(k, 'Speaker ' + (m.size + 1)); return m.get(k); }; };
  const talkLine = (t, nameOf) => { const n = nameOf(t.who); return `<div class="${t.topic === 'background' ? 'tbg' : ''}">${n ? `<span class="who">${esc(n)}:</span> ` : ''}<span>${esc(t.text)}</span></div>`; };
  const TOPIC = { business: ['வியாபாரம்', 'Business'], customer: ['வாடிக்கையாளர் பேச்சு', 'Customer talk'], family: ['குடும்பம்', 'Family'], personal: ['தனிப்பட்டது', 'Personal'], phone_call: ['போன் கால்', 'Phone call'], background: ['பின்னணி (TV, சத்தம்)', 'Background (TV, noise)'], other: ['மற்றவை', 'Other'] };

  let on = false, stream = null, rec = null, mime = '', pieceTimer = null, clock = null, wake = null;
  let actx = null, analyser = null, levelTimer = null, loud = 0;
  let session = null, pending = new Set(), pieceAt = 0, nativeUp = 0, flushAt = 0, nowMsg = '';
  // Is Gemini working on a piece right now? (shown in the live feed so the owner knows something is happening)
  const working = () => pending.size > 0 || devBusy || nativeUp > 0 || (flushAt && Date.now() - flushAt < 45000);

  // Inside the Android app, a native listener keeps going with the phone locked (phase 2).
  // On the website, Shop Mode listens only while the page is on screen (phase 1).
  let nativeL = null;
  try {
    const cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform()) nativeL = cap.registerPlugin ? cap.registerPlugin('ShopListener') : (cap.Plugins && cap.Plugins.ShopListener) || null;
  } catch (e) { nativeL = null; }
  let poll = null, nativeOn = false;
  // Device mode: a Kanakku mic device records and uploads; the phone only collects what Gemini heard (/api/device/shop).
  let devOn = false, devId = '', devBusy = false;
  async function devCall(body) {
    const r = await fetch('/api/device/shop', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) });
    const d = await r.json().catch(() => null);
    if (r.status === 401 && globalThis.kShowLogin) globalThis.kShowLogin();
    if (!r.ok || !d) throw new Error((d && d.error) || 'Server error');
    return d;
  }
  async function devPull(flush) {
    if (!session || !devId || devBusy) return null;
    devBusy = true;
    try {
      for (let i = 0; i < 4; i++) {   // catch up when several pieces are waiting
        const before = session.pieces[session.pieces.length - 1], prev = before && before.heard ? before.heard.slice(-1200) : '';
        const d = await devCall({ mode: 'next', device: devId, products: products(), previous: prev, flush: Boolean(flush) });
        addNativePieces(d.pieces);
        if (!d.running || !d.left || d.left < (flush ? 1 : 2)) return d;
      }
      return { running: true };
    } catch (e) {
      if (session) { session.pieces.push({ time: hhmm(Date.now()), t: Date.now(), heard: '', items: [], error: String(e.message || e).slice(0, 80) }); saveSession(); render(); }
      return null;
    } finally { devBusy = false; }
  }
  async function startDevice(dev) {
    const app = globalThis.kApp;
    try { await devCall({ mode: 'start', device: dev.id }); } catch (e) { if (app) app.status(String(e.message || e).slice(0, 120), true); render(); return; }
    devId = dev.id; devOn = true; on = true; globalThis.kShopOn = true;
    session = { id: Date.now(), start: Date.now(), end: null, pieces: [], summary: null, device: dev.id, deviceName: dev.name };
    saveSession();
    poll = setInterval(async () => { const r = await devPull(false); if (r && r.running === false && on) turnOff(true); }, 5000);
    clock = setInterval(render, 1000); render();
    if (globalThis.kDevices) globalThis.kDevices.redraw();
    if (app) app.status(en() ? `Shop Mode is on with ${dev.name}. The phone can be locked; the device keeps listening.` : `Shop Mode ${dev.name} மூலம் ஆன். போனை லாக் செய்யலாம்; சாதனம் தொடர்ந்து கேட்கும்.`, false, 'ok');
  }
  function addNativePieces(list) {
    if (!session || !Array.isArray(list) || !list.length) return;
    for (const p of list) session.pieces.push({ time: hhmm(p.t || Date.now()), t: p.t || Date.now(), heard: String(p.heard || '').slice(0, 900), items: Array.isArray(p.items) ? p.items : [], talk: Array.isArray(p.talk) ? p.talk.slice(0, 20) : [], error: p.error || undefined, note: p.note || undefined });
    session.pieces.sort((a, b) => a.t - b.t); saveSession(); render();
  }
  async function pull() {
    if (!nativeL || !session) return null;
    try { const r = await nativeL.drain(); addNativePieces(r.pieces); nativeUp = Number(r.uploading) || 0; if (r.pieces && r.pieces.length) flushAt = 0; return r; } catch (e) { return null; }
  }

  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  // Sessions are kept for 30 days. The newest 3 keep everything Gemini heard; older ones keep the summary and what was found.
  const slim = (s) => (s.slim ? s : { ...s, slim: true, pieces: s.pieces.filter((p) => (p.items && p.items.length) || p.note).map((p) => (p.note ? { time: p.time, t: p.t, note: p.note } : { time: p.time, t: p.t, items: p.items })) });
  const store = (all) => {
    const cut = Date.now() - KEEP_DAYS * 864e5;
    let keep = all.filter((s) => s.start >= cut).sort((a, b) => a.start - b.start);
    keep = keep.map((s, i) => (i < keep.length - FULL_SESSIONS ? slim(s) : s));
    for (let tries = 0; tries < 4; tries++) {
      try { localStorage.setItem(KEY, JSON.stringify(keep)); return; } catch (e) { keep = keep.map((s, i) => (i < keep.length - 1 ? slim(s) : s)); if (tries >= 1) keep = keep.slice(Math.ceil(keep.length / 3)); }
    }
  };
  // Saved Shop Mode records that are not sales or expenses (credit, payments, stock bought, returns, notes).
  const recLoad = () => { try { const v = JSON.parse(localStorage.getItem(REC_KEY)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const recStore = (list) => { try { localStorage.setItem(REC_KEY, JSON.stringify(list.filter((r) => r.ts >= Date.now() - 400 * 864e5).slice(-3000))); return true; } catch (e) { return false; } };
  globalThis.kRecords = Object.freeze({
    all: () => recLoad(),
    add: (list) => { const all = recLoad(); all.push(...list); all.sort((a, b) => a.ts - b.ts); return recStore(all); },
    update: (id, patch) => { const all = recLoad(); const r = all.find((x) => x.id === id); if (!r) return false; Object.assign(r, patch); all.sort((a, b) => a.ts - b.ts); return recStore(all); },
    remove: (id) => recStore(recLoad().filter((x) => x.id !== id)),
  });
  globalThis.kShopSessions = () => load();
  globalThis.kShopDelete = (id) => { store(load().filter((s) => s.id !== id)); if (shown && shown.id === id) { $('#shopResult').innerHTML = ''; shown = null; } render(); return true; };
  const saveSession = () => { if (!session) return; const all = load().filter((s) => s.id !== session.id); all.push(session); store(all); };
  const products = () => { try { const v = JSON.parse(localStorage.getItem('kanakku-voice-v2')); return (v && Array.isArray(v.products) ? v.products : []).slice(0, 60).map((p) => ({ name: p.name, cost: p.cost || null, price: p.price || null, mrp: p.mrp || null })); } catch (e) { return []; } };

  /* ---------- update speed (Settings): every 30 s (default), every 10 s, or live captions on a laptop ---------- */
  const speed = () => { try { return localStorage.getItem('kanakku-speed') || '30'; } catch (e) { return '30'; } };
  const pieceMs = () => (speed() === '10' ? 10000 : 30000);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  // Phones give the mic to one listener at a time, so live captions run only on a computer, where they never take sound away from Shop Mode
  globalThis.kCaptionsOk = () => !!nativeL || (!!SR && !/Android|iPhone|iPad/i.test(navigator.userAgent));
  const CAPLANG = { ta: 'ta-IN', hi: 'hi-IN', en: 'en-IN', te: 'te-IN', kn: 'kn-IN', ml: 'ml-IN', bn: 'bn-IN', mr: 'mr-IN', gu: 'gu-IN', pa: 'pa-IN', ur: 'ur-IN' };
  let cap = null, capFinal = [], capLive = '';
  function startCaptions() {
    if (speed() !== 'live' || !globalThis.kCaptionsOk()) return;
    const last = load().filter((x) => x.summary && x.summary.spoken_language).slice(-1)[0];
    const lang = (last && last.summary.spoken_language) || globalThis.KUI || 'en';
    try {
      cap = new SR(); cap.lang = CAPLANG[lang] || 'en-IN'; cap.continuous = true; cap.interimResults = true; capFinal = []; capLive = '';
      cap.onresult = (e) => { let live = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript.trim(); if (e.results[i].isFinal) { if (t) capFinal.push(t); capFinal = capFinal.slice(-3); } else live += t + ' '; } capLive = live.trim(); render(); };
      cap.onend = () => { if (on && cap) { try { cap.start(); } catch (x) { /* ignore */ } } };   // the browser stops after a pause: keep it going while Shop Mode is on
      cap.onerror = () => {};
      cap.start();
    } catch (e) { cap = null; }
  }
  let capPoll = null, capErr = '';
  function startNativeCaptions() {   // the Android app: its listener feeds the same sound to the phone's speech recognizer; we just read the words
    if (speed() !== 'live' || !nativeL) return;
    cap = { native: true }; capFinal = []; capLive = ''; capErr = '';
    capPoll = setInterval(async () => {
      try { const r = await nativeL.captions(); capFinal = Array.isArray(r.final) ? r.final.slice(-3) : []; capLive = r.live || ''; capErr = r.supported === false ? 'old' : (r.error || ''); }
      catch (e) { capErr = 'app'; }   // an older Kanakku app without captions
      render();
    }, 350);
  }
  function stopCaptions() { const c = cap; cap = null; capFinal = []; capLive = ''; capErr = ''; clearInterval(capPoll); capPoll = null; try { if (c && c.stop) c.stop(); } catch (e) { /* ignore */ } }
  const capNote = () => capErr === 'language' ? (en() ? 'Captions for this language are not available on this phone. Shop Mode still works.' : 'இந்த மொழிக்கு எழுத்து இந்த ஃபோனில் இல்லை. Shop Mode வேலை செய்யும்.')
    : capErr ? (en() ? 'Live captions need the latest Kanakku app on Android 13 or newer. Shop Mode still works.' : 'நேரலை எழுத்துக்கு புதிய Kanakku app (Android 13+) தேவை. Shop Mode வேலை செய்யும்.') : '';
  const capLangCode = () => { const last = load().filter((x) => x.summary && x.summary.spoken_language).slice(-1)[0]; return CAPLANG[(last && last.summary.spoken_language) || globalThis.KUI || 'en'] || 'en-IN'; };

  /* ---------- the card ---------- */
  function setStatus(ta, e) { const el = $('#shopState'); if (el) el.innerHTML = `<span data-l="ta">${esc(ta)}</span><span data-l="en">${esc(e)}</span>`; }
  // One live-feed chip: "Sale · saree · 500 × ₹300 = ₹1,50,000 · bought ₹250 each"
  function chipText(i) {
    const out = [kindL(i.kind)];
    if (i.product) out.push(i.product);
    if (i.qty && i.price_each != null) out.push(`${i.qty} × ${rs(i.price_each)}` + (i.qty > 1 ? ` = ${rs(i.total != null ? i.total : i.qty * i.price_each)}` : ''));
    else if (i.qty) out.push(`${en() ? 'qty' : 'எண்'} ${i.qty}` + (i.total != null ? ` · ${rs(i.total)}` : ''));
    else if (i.price_each != null || i.total != null) out.push(rs(i.total != null ? i.total : i.price_each));
    if (i.cost_each > 0) out.push(en() ? `bought ${rs(i.cost_each)} each` : `வாங்கியது ${rs(i.cost_each)}`);
    return out.join(' · ');
  }
  function render() {
    const sw = $('#shopToggle'); if (!sw) return;
    sw.checked = on; $('#shopCard').classList.toggle('on', on);
    const items = session ? session.pieces.flatMap((p) => p.items || []).filter((i) => i.kind !== 'price') : [];
    const big = $('#shopBig');
    if (on && session) {
      const secs = Math.floor((Date.now() - session.start) / 1000), hh = Math.floor(secs / 3600), mm = Math.floor(secs / 60) % 60, ss = secs % 60;
      const t = (hh ? hh + ':' + String(mm).padStart(2, '0') : mm) + ':' + String(ss).padStart(2, '0');
      setStatus('கேட்கிறேன்', 'Listening');
      const found = `${items.length} ${en() ? (items.length === 1 ? 'item' : 'items') : 'பொருள்'}`;
      if (big && big.dataset.state === 'on' + (en() ? 'en' : 'ta')) { big.querySelector('.sbt').textContent = t; big.querySelector('.sbfound').textContent = found; }
      else if (big) {
        big.dataset.state = 'on' + (en() ? 'en' : 'ta');
        big.innerHTML = `<div class="sbstat"><div><small>${esc(en() ? 'Duration' : 'நேரம்')}</small><b class="num sbt">${esc(t)}</b></div><div><small>${esc(en() ? 'Items found' : 'கண்டவை')}</small><b class="num sbfound">${esc(found)}</b></div></div>
        <button class="btn sofarbtn nowbtn" id="shopNow" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg><span>${esc(en() ? 'Process now' : 'இப்போதே அனுப்பு')}</span></button>
        <button class="btn tur sofarbtn" id="shopSoFar" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg><span>${esc(en() ? 'Hear what was heard so far' : 'இதுவரை கேட்டதைக் கேள்')}</span></button>
        <p class="note" style="margin:0">${esc(en() ? 'Shop Mode keeps listening. Nothing is saved yet: turn it off when you are ready to review and save.' : 'Shop Mode தொடர்ந்து கேட்கும். இன்னும் எதுவும் சேமிக்கவில்லை: சரிபார்த்துச் சேமிக்கத் தயாரானதும் ஆஃப் செய்யுங்கள்.')}</p>`;
      }
    } else {
      setStatus('ஆஃப்', 'Off');
      if (big) big.dataset.state = 'off';
      if (big) big.innerHTML = `<div class="sboff"><span class="sbicon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span>
        <b>${esc(en() ? 'Shop Mode is off' : 'Shop Mode ஆஃப்')}</b><p>${esc(en() ? 'Kanakku listens to the shop and finds sales for you. Nothing is saved until you check and tap Save.' : 'Kanakku கடையில் பேசுவதைக் கேட்டு விற்பனைகளைக் கண்டுபிடிக்கும். நீங்கள் சரிபார்த்து “சேமி” தட்டும் வரை எதுவும் சேமிக்காது.')}</p></div>`;
    }
    const last = $('#shopLast'); if (!last) return;
    const recent = on && session ? mergeNotes(session.pieces).slice(-3).reverse() : [];
    const wait = on && session && cap && capErr ? `<div class="shoprow" data-keep><b>${esc(hhmm(Date.now()))}</b> <small>${esc(capNote())}</small></div>` : on && session && cap ? `<div class="shoprow caprow" data-keep><b>${esc(en() ? 'Live' : 'நேரலை')}</b> <div class="capx">${capFinal.map((t) => `<span>${esc(t)}</span>`).join(' ')} <span class="capi">${esc(capLive || (capFinal.length ? '' : (en() ? 'Listening… start talking' : 'கேட்கிறது… பேசுங்கள்')))}</span></div></div>` : on && session ? (() => { const left = (pieceMs() / 1000) - (Math.floor((Date.now() - session.start) / 1000) % (pieceMs() / 1000)); return `<div class="shoprow"><b>${esc(hhmm(Date.now()))}</b> <small>${esc(en() ? `Listening… what Kanakku hears shows here about every ${pieceMs() / 1000} seconds (next piece in ${left} s).` : `கேட்கிறது… Kanakku கேட்டது சுமார் ${pieceMs() / 1000} வினாடிக்கு ஒருமுறை இங்கே வரும் (அடுத்தது ${left} வினாடியில்).`)}</small></div>`; })() : '';
    const busyRow = on && session && working() ? `<div class="shoprow workrow" data-keep role="status"><span class="spin" aria-hidden="true"></span><small>${esc(en() ? 'Gemini is listening to the last piece…' : 'Gemini கடைசி பகுதியைக் கேட்கிறது…')}</small></div>` : '';
    const nowRow = on && nowMsg ? `<div class="shoprow" data-keep><small class="neg">${esc(nowMsg)}</small></div>` : '';
    last.innerHTML = busyRow + nowRow + wait + recent.map((p) => `<div class="shoprow"><b>${esc(p.note ? noteTime(p) : p.time)}</b> ${p.note ? `<small>${esc(noteLabel(p))}</small>` : p.error ? `<span class="neg">${esc(p.error)}</span>` : p.items && p.items.length
      ? p.items.slice(0, 4).map((i) => `<span class="tchip k-${esc(i.kind)}">${esc(chipText(i))}</span>`).join(' ')
      : (p.heard ? `<div class="spklist">${speakerLines(p.heard, 220)}</div>` : `<small>${esc(en() ? '(no speech)' : '(பேச்சு இல்லை)')}</small>`)}</div>`).join('');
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
    const at = Date.now(), r = rec; pieceAt = at;
    r.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    r.onstop = () => { const blob = new Blob(chunks, { type: (r.mimeType || mime || 'audio/webm') }); const spoke = r.kLoud != null ? r.kLoud : loud; send(blob, at, spoke); };   // the count taken when this piece stopped (the next piece has already reset it)
    r.start();
    pieceTimer = setTimeout(() => { r.kLoud = loud; try { if (r.state !== 'inactive') r.stop(); } catch (e) { /* ignore */ } if (on) startPiece(); }, pieceMs());
  }
  function watchLevel() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; actx = new AC();
      const src = actx.createMediaStreamSource(stream); analyser = actx.createAnalyser(); analyser.fftSize = 1024; src.connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);
      try { actx.resume(); } catch (e) { /* ignore */ }   // a browser may start it paused after the mic prompt
      levelTimer = setInterval(() => {
        if (actx.state !== 'running') { loud++; try { actx.resume(); } catch (e) { /* ignore */ } return; }   // can't measure: never call real talk "quiet"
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

  // "Process now": send what was heard so far to Gemini at once, without waiting for the 10/30 s timer.
  async function processNow() {
    if (!on || !session) return;
    nowMsg = '';
    if (devOn) { flushAt = Date.now(); render(); await devPull(true); flushAt = 0; render(); return; }
    if (nativeOn) {
      try { await nativeL.flush(); flushAt = Date.now(); setTimeout(pull, 4000); }
      catch (e) { nowMsg = en() ? 'Update the Kanakku app to use Process now.' : 'Process now-க்கு Kanakku app-ஐ புதுப்பியுங்கள்.'; }
      render(); return;
    }
    if (rec && rec.state === 'recording' && Date.now() - pieceAt > 1500) {
      clearTimeout(pieceTimer); const r = rec; r.kLoud = loud;
      try { r.stop(); } catch (e) { /* ignore */ }
      startPiece(); render();
    }
  }

  async function turnOn() {
    const app = globalThis.kApp;
    if (globalThis.kLiveOn) { if (app) app.status(en() ? 'End the live conversation first, then turn on Shop Mode.' : 'முதலில் நேரடி உரையாடலை முடியுங்கள், பிறகு Shop Mode-ஐ ஆன் செய்யுங்கள்.', true); render(); return; }
    if (app && app.voiceOff()) { app.status('குரல் இயங்கவில்லை. API key அமைக்கப்படவில்லை. · Voice is off. API key not set.', true, 'key'); render(); return; }
    const dev = globalThis.kDevices && globalThis.kDevices.chosen();
    if (dev) { if (app) app.stopVoice(); return startDevice(dev); }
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
        await nativeL.start({ origin: location.origin, products: JSON.stringify(products()), pieceSec: pieceMs() / 1000, captions: speed() === 'live', captionLang: capLangCode() });
        on = true; nativeOn = true; globalThis.kShopOn = true;
        session = { id: Date.now(), start: Date.now(), end: null, pieces: [], summary: null, native: true };
        saveSession(); poll = setInterval(async () => { const r = await pull(); if (r && !r.running && on) turnOff(true); }, 4000); startNativeCaptions();
        clock = setInterval(render, 1000); render();
        if (app) app.status(en() ? 'Shop Mode is on. You can lock the phone or use other apps.' : 'Shop Mode ஆன். போனை லாக் செய்யலாம், வேறு app பயன்படுத்தலாம்.', false, 'ok');
        return;
      } catch (e) { nativeOn = false; if (app) app.status(String((e && e.message) || e).slice(0, 120), true); render(); return; }
    }
    on = true; globalThis.kShopOn = true; mime = pickMime();
    session = { id: Date.now(), start: Date.now(), end: null, pieces: [], summary: null };
    saveSession(); watchLevel(); startPiece(); startCaptions();
    try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { wake = null; }   // keep the screen on while listening
    clock = setInterval(render, 1000); render();
    if (app) app.status(en() ? 'Shop Mode is on. Keep the app open on the counter.' : 'Shop Mode ஆன். App-ஐ திறந்தபடி கவுண்டரில் வையுங்கள்.', false, 'ok');
  }
  // The green "Shop Mode is on" banner belongs to the listening time only: clear it when listening stops.
  function clearOnBanner() { const st = document.getElementById('status'); if (st && st.classList.contains('ok') && /Shop Mode/.test(st.textContent) && globalThis.kApp) globalThis.kApp.status(''); }
  async function turnOff(fromNotification) {
    clearOnBanner();
    if (devOn) {
      on = false; devOn = false; globalThis.kShopOn = false; clearInterval(clock); clearInterval(poll);
      if (globalThis.kDevices) globalThis.kDevices.redraw();
      if (!session) { render(); return; }
      setStatus('கடைசி பகுதியை எடுக்கிறது…', 'Collecting the last piece…'); showWorking();
      for (let i = 0; i < 10 && devBusy; i++) await new Promise((res) => setTimeout(res, 1000));
      if (!fromNotification) await devPull(true);
      try { await devCall({ mode: 'stop', device: devId }); } catch (e) { /* ends by itself after 4 h */ }
      session.end = Date.now(); saveSession();
      setStatus('Gemini சுருக்கம் எழுதுகிறது…', 'Gemini is writing the summary…');
      await summarize(session); return;
    }
    if (nativeOn) {
      on = false; nativeOn = false; globalThis.kShopOn = false; clearInterval(clock); clearInterval(poll); stopCaptions(); autoSpeak = true;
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
    clearTimeout(pieceTimer); clearInterval(clock); clearInterval(levelTimer); stopCaptions(); autoSpeak = true;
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
  let autoSpeak = false;   // set when the owner turns Shop Mode off: the summary is read out as soon as it is ready
  function speakIfAsked(s) { if (!autoSpeak) return; autoSpeak = false; const x = s.summary || {}; if (!x.error && (x.summary || x.summary_en) && !document.hidden) { try { speakSummary(s); } catch (e) { /* ignore */ } } }
  async function summarize(s) {
    // A whole day (10-12 hours) fits: only pieces where Gemini found something are sent, with a short part of what was heard.
    // TEST: every piece with any talk is sent (business and all other talk), in compact form so a whole day still fits.
    const pieces = s.pieces.filter((p) => !p.skipped && !p.error && !p.note && (p.heard || (p.items && p.items.length))).map((p) => ({ time: p.time, heard: (p.heard || '').slice(0, 400), items: p.items || [], talk: (p.talk || []).slice(0, 12) }));
    if (!pieces.length) { autoSpeak = false; s.summary = s.pieces.some((p) => p.heard) ? { noBusiness: true } : { empty: true }; saveSession(); showSummary(s); render(); setStatus('ஆஃப். சுருக்கம் கீழே உள்ளது.', 'Off. The summary is below.'); return; }
    try {
      const r = await fetch('/api/shop-summary', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pieces, products: products(), lang: mainLang(pieces) }) });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d) throw new Error((d && d.error) || 'Gemini error');
      s.summary = d;
    } catch (e) { s.summary = { error: String(e.message || e).slice(0, 120) }; }
    saveSession(); showSummary(s); render(); speakIfAsked(s);
    setStatus('ஆஃப். சுருக்கம் கீழே உள்ளது.', 'Off. The summary is below.');
  }

  /* ---------- "so far" summary while Shop Mode keeps listening ---------- */
  let soFar = null, soFarBusy = false;
  function soFarBtn(wait) {   // "Hear what was heard so far" while Gemini prepares it: the button shows it, nothing else is blocked
    const b = $('#shopSoFar'); if (!b) return; b.disabled = wait; b.classList.toggle('loading', wait);
    const sp = b.querySelector('.spin'), lab = b.querySelector('span:not(.spin)');
    if (wait && !sp) b.insertAdjacentHTML('afterbegin', '<span class="spin" aria-hidden="true"></span>'); if (!wait && sp) sp.remove();
    if (lab) lab.textContent = wait ? (en() ? 'Preparing what was heard so far…' : 'இதுவரை கேட்டதைத் தயாரிக்கிறது…') : (en() ? 'Hear what was heard so far' : 'இதுவரை கேட்டதைக் கேள்');
  }
  async function summarizeSoFar() {
    if (soFarBusy || !session) return;
    const pieces = session.pieces.filter((p) => !p.skipped && !p.error && !p.note && (p.heard || (p.items && p.items.length))).map((p) => ({ time: p.time, heard: (p.heard || '').slice(0, 400), items: p.items || [], talk: (p.talk || []).slice(0, 12) }));
    const card = (inner) => { $('#shopResult').innerHTML = `<article class="card sofar"><span class="tag">${esc(en() ? 'SO FAR · STILL LISTENING' : 'இதுவரை · இன்னும் கேட்கிறது')}</span><p class="note" style="margin:0">${esc(hhmm(session.start))} – ${esc(hhmm(Date.now()))}</p>${inner}<div class="acts"><button class="btn" id="shopClose"><span data-l="ta">மூடு</span><span data-l="en">Close</span></button></div></article>`; };
    stopSpeaking(); shown = null;
    if (!pieces.length) { soFar = null; card(`<div class="box note">${esc(en() ? 'Nothing clear has been heard yet. Shop Mode is still listening.' : 'இன்னும் தெளிவாக எதுவும் கேட்கவில்லை. Shop Mode தொடர்ந்து கேட்கிறது.')}</div>`); return; }
    soFarBusy = true; soFarBtn(true);
    // no card while waiting: the button shows it (non-blocking)
    try {
      const r = await fetch('/api/shop-summary', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pieces, products: products(), lang: mainLang(pieces) }) });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d) throw new Error((d && d.error) || 'Gemini error');
      soFar = { summary: d };
      const t = totalsOf(reviewItems({ summary: d, pieces: [], start: session ? session.start : Date.now(), end: Date.now() }), appProducts()), sum = d.summary || d.summary_en || '';
      const rowsT = [['விற்பனை', 'Sales', t.sales_amount], ['லாபம் (தெரிந்தது)', 'Profit (known cost)', t.profit_known], ['வந்த பணம்', 'Payments received', t.payments_received], ['கடன்', 'Credit owed', t.credit_owed], ['செலவு', 'Expenses', t.expenses]].filter((x) => x[2]);
      card(`<div class="box reply"><div><span class="rt" data-keep>${esc(sum)}</span></div></div>
        <button class="btn tur" id="shopSpeak" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg><span data-l="ta">சுருக்கத்தைக் கேள்</span><span data-l="en">Listen to the summary</span></button>
        <div class="rows" data-keep>${rowsT.map((x) => `<div class="row"><span><span data-l="ta">${x[0]}</span><span data-l="en">${x[1]}</span></span><b class="num">${rs(x[2])}</b></div>`).join('')}</div>
        <p class="note" style="margin:0">${esc(en() ? 'This is a preview. When you turn Shop Mode off, you get the full list to check and save.' : 'இது முன்னோட்டம் மட்டும். Shop Mode-ஐ ஆஃப் செய்ததும் சரிபார்த்துச் சேமிக்க முழுப் பட்டியல் வரும்.')}</p>`);
      speakSummary(soFar);   // the owner asked to hear it: start reading at once
    } catch (e) { soFar = null; card(`<div class="warn" role="note"><div><b>${esc(en() ? 'No summary right now' : 'இப்போது சுருக்கம் கிடைக்கவில்லை')}</b><span>${esc(String(e.message || e).slice(0, 120))}</span></div></div>`); }
    finally { soFarBusy = false; soFarBtn(false); }
  }

  const LNAME = { ta: 'Tamil', hi: 'Hindi', te: 'Telugu', kn: 'Kannada', ml: 'Malayalam', bn: 'Bengali', mr: 'Marathi', gu: 'Gujarati', pa: 'Punjabi', ur: 'Urdu', or: 'Odia' };
  const LNAME_TA = { ta: 'தமிழ்', hi: 'இந்தி', te: 'தெலுங்கு', kn: 'கன்னடம்', ml: 'மலையாளம்', bn: 'வங்காளம்', mr: 'மராத்தி', gu: 'குஜராத்தி', pa: 'பஞ்சாபி', ur: 'உருது' };
  /* ---------- the summary card ---------- */
  function showWorking() {
    $('#shopResult').innerHTML = `<article class="card workcard" role="status" aria-live="polite"><span class="tag">SHOP MODE</span><div class="workline"><span class="spin" aria-hidden="true"></span><b><span data-l="ta">சுருக்கம் எழுதுகிறது…</span><span data-l="en">Writing the summary…</span></b></div><p class="note" style="margin:6px 0 0"><span data-l="ta">Gemini கேட்டதை எல்லாம் சேர்க்கிறது. சில வினாடிகள் ஆகும்.</span><span data-l="en">Gemini is putting together everything it heard. This takes a few seconds.</span></p></article>`;
  }
  function showSummary(s) {
    stopSpeaking(); soFar = null; if (!shown || shown.id !== s.id) { editing = -1; sumEn = false; }
    const x = s.summary || {}, t = totalsOf(reviewItems(s), appProducts());
    const heardPieces = s.pieces.filter((p) => !p.skipped);
    const dur = Math.max(1, Math.round(((s.end || Date.now()) - s.start) / 60000));
    let body;
    if (x.error) body = `<div class="warn" role="note"><div><b data-l="ta">சுருக்கம் கிடைக்கவில்லை</b><b data-l="en">No summary</b><span>${esc(x.error)}</span></div></div><button class="btn" id="shopRetry"><span data-l="ta">மீண்டும் முயற்சி</span><span data-l="en">Try again</span></button>`;
    else if (x.noBusiness) body = `${x.summary || x.summary_en ? `<div class="box reply rvsum"><div><span class="rt" data-keep>${esc(x.summary || x.summary_en)}</span></div></div>` : ''}${reviewBar(s)}`;
    else if (x.empty) body = `<div class="box note"><span data-l="ta">இந்த நேரத்தில் Gemini எந்தப் பேச்சையும் கேட்கவில்லை.</span><span data-l="en">Gemini heard no speech in this session.</span></div>${reviewBar(s)}`;
    else {
      const sum = sumEn ? (x.summary_en || x.summary) : (x.summary || (en() ? (x.summary_en || x.summary_ta) : (x.summary_ta || x.summary_en)));
      const canEn = x.summary && x.summary_en && x.spoken_language && x.spoken_language !== 'en';
      const rowsT = [
        ['விற்பனை மொத்தம்', 'Total sales', t.sales_amount], ['லாபம் (தெரிந்தது)', 'Profit (known cost)', t.profit_known], ['விலை தெரியாத விற்பனை', 'Sales without cost', t.sales_without_cost],
        ['செலவு', 'Expenses', t.expenses], ['வாங்கியது', 'Purchases', t.purchases], ['வந்த பணம்', 'Payments received', t.payments_received], ['கடன்', 'Credit owed', t.credit_owed],
      ].filter((r) => r[2]);
      body = `<div class="box reply rvsum"><div><span class="rt" data-keep>${esc(sum)}</span>${canEn ? `<button type="button" class="linkbtn sumlang" id="sumLang">${esc(sumEn ? (en() ? `Show in ${LNAME[x.spoken_language] || 'the spoken language'}` : `${LNAME_TA[x.spoken_language] || 'பேசிய மொழி'}-இல் காட்டு`) : (en() ? 'Show in English' : 'ஆங்கிலத்தில் காட்டு'))}</button>` : ''}</div></div>
        <button class="btn tur" id="shopSpeak" type="button" aria-label="Read the summary aloud"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg><span data-l="ta">சுருக்கத்தைக் கேள்</span><span data-l="en">Listen to the summary</span></button>
        <div class="rows" data-keep>${rowsT.map((r) => `<div class="row"><span><span data-l="ta">${r[0]}</span><span data-l="en">${r[1]}</span></span><b class="num">${rs(r[2])}</b></div>`).join('')}</div>
        ${reviewHtml(s)}${reviewBar(s)}
        ${(x.talk_groups || []).length || (x.notes || []).length ? `<details class="shopdet" data-keep><summary><span data-l="ta">மற்ற பேச்சு, குறிப்புகள்</span><span data-l="en">Other talk and notes</span></summary>` : ''}
        ${(x.talk_groups || []).length ? `<div class="note" data-keep><p class="shopsec"><span data-l="ta">மற்ற பேச்சு · தலைப்பு வாரியாக</span><span data-l="en">Other talk · by topic</span></p><div class="tgroups">${x.talk_groups.map((g) => `<div class="tgroup"><span><span class="tchip t-${esc(g.topic)}">${esc(lab(g.topic))}</span></span><p>${esc(pickL(g))}</p></div>`).join('')}</div></div>` : ''}
        ${(x.notes || []).length ? `<div class="note" data-keep><p class="shopsec"><span data-l="ta">குறிப்புகள்</span><span data-l="en">Notes</span></p><ul style="margin:0;padding-left:18px">${x.notes.map((n) => `<li>${esc(pickL(n))}</li>`).join('')}</ul></div>` : ''}
        ${(x.talk_groups || []).length || (x.notes || []).length ? '</details>' : ''}
        ${(x.unclear || []).length ? `<div class="warn" role="note" data-keep><div><b data-l="ta">சரிபாருங்கள்</b><b data-l="en">Please check</b><ul style="margin:4px 0 0;padding-left:18px">${x.unclear.map((n) => `<li>${esc(pickL(n))}</li>`).join('')}</ul></div></div>` : ''}`;
    }
    const nameOf = speakerNamer();
    const transcript = mergeNotes(heardPieces.filter((p) => p.note || p.error || p.heard || (p.talk && p.talk.length))).map((p) => `<div class="tline"><span class="tt">${esc(p.note ? noteTime(p) : p.time)}</span><div class="tx">${p.note ? `<div class="tbg">${esc(noteLabel(p))}</div>` : p.error ? `<div class="neg">${esc(p.error)}</div>` : (p.talk && p.talk.length) ? p.talk.map((t) => talkLine(t, nameOf)).join('') : speakerLines(p.heard)}</div></div>`).join('');
    $('#shopResult').innerHTML = `<article class="card rvcard"><div class="rvhead"><div><b><span data-l="ta">அமர்வைச் சரிபார்</span><span data-l="en">Review session</span></b>
      <small><span data-l="ta">${esc(hhmm(s.start))} முதல் ${dur} நிமிடம் · ${heardPieces.filter((p) => !p.note).length} பகுதி</span><span data-l="en">${esc(hhmm(s.start))} · ${dur} min · ${heardPieces.filter((p) => !p.note).length} pieces heard</span></small></div>
      ${on && session && session.id === s.id ? '' : `<button class="hib del rvdel" id="rvDel" type="button" aria-label="${esc(en() ? 'Delete this session' : 'இந்த அமர்வை நீக்கு')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/></svg></button>`}
      <button class="hib" id="shopClose" type="button" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      ${body}
      <details class="shopdet" data-keep><summary><span data-l="ta">கேட்டது முழுதும்</span><span data-l="en">What was heard</span></summary><div class="tlist">${transcript || '—'}</div></details></article>`;
    shown = s;

  }

  /* ---------- review: the owner decides what goes into the accounts ---------- */
  let shown = null, editing = -1;   // the session whose summary is on screen; the review item being edited
  const KIND = { sale: ['விற்பனை', 'Sale'], expense: ['செலவு', 'Expense'], purchase: ['சரக்கு வாங்கியது', 'Stock bought'], payment: ['பணம் வந்தது', 'Payment received'], credit: ['கடன்', 'Credit'], return: ['திருப்பியது', 'Return'], note: ['குறிப்பு', 'Note'] };
  const kindL = (k) => (KIND[k] ? KIND[k][en() ? 1 : 0] : k);
  const amountOf = (i) => (i.total != null ? i.total : i.price_each != null ? i.price_each * (i.qty || 1) : null);
  // Totals for the summary card, worked out here from the owner's review list (never Gemini's own totals).
  // Profit follows src-app.js shapeEntry: known product cost (same name match as findProd), net = price - cost x qty, rounded per sale.
  // A sale whose cost is not known adds nothing to profit and goes into "sales without cost".
  function totalsOf(list, prods) {
    const t = { sales_amount: 0, profit_known: 0, sales_without_cost: 0, expenses: 0, purchases: 0, payments_received: 0, credit_owed: 0 };
    const costOf = (name) => { const n = String(name || '').toLowerCase(); const p = (prods || []).find((x) => { const pn = String(x.name || '').toLowerCase(); return pn === n || (n && (n.startsWith(pn) || pn.startsWith(n))); }); return p && p.cost > 0 ? +p.cost : 0; };
    for (const i of list) {
      const amt = amountOf(i), k = i.kind;
      if (amt == null || !Number.isFinite(+amt)) continue;
      if (k === 'sale') {
        t.sales_amount += +amt;
        const c = i.cost_each > 0 ? +i.cost_each : costOf(i.product || i.detail || 'Sale');   // a buying price said out loud wins over the product list
        if (c > 0) t.profit_known += Math.round(+amt - c * (i.qty || 1)); else t.sales_without_cost += +amt;
      } else if (k === 'expense') t.expenses += Math.abs(+amt);
      else if (k === 'purchase') t.purchases += +amt;
      else if (k === 'payment') t.payments_received += +amt;
      else if (k === 'credit') t.credit_owed += +amt;
    }
    return t;
  }
  const appProducts = () => (globalThis.kApp && globalThis.kApp.products ? globalThis.kApp.products() : products());
  function atTime(s, hm, n) {   // "HH:MM" said during the session -> a time on that day
    const m = /^(\d{1,2}):(\d{2})$/.exec(hm || ''); if (!m) return s.start + n;
    const d = new Date(s.start); d.setHours(+m[1], +m[2], 0, 0); let t = d.getTime(); if (t < s.start - 36e5) t += 864e5;
    const end = (s.end || Date.now()) + 6e5;
    if (t < s.start - 6e5 || t > end || t > Date.now() + 6e5) t = s.start;   // a time outside the session (or in the future) is not trusted: keep the sale on the session's day
    return t + n;
  }
  function reviewItems(s) {
    const out = [], merged = s.summary && Array.isArray(s.summary.items) && s.summary.items.length ? s.summary.items : null;
    if (merged) merged.forEach((i, n) => { if (i.kind && i.kind !== 'price' && KIND[i.kind]) out.push({ ...i, total: i.amount != null ? i.amount : i.total, t: atTime(s, i.time, n), time: i.time || hhmm(s.start) }); });   // Gemini's final list: each event once
    else s.pieces.forEach((p) => (p.items || []).forEach((i, n) => { if (i.kind && i.kind !== 'price' && KIND[i.kind]) out.push({ ...i, t: (p.t || s.start) + n, time: p.time }); }));
    const ed = s.edits || {};
    return out.map((i, n) => (ed[n] ? { ...i, ...ed[n], edited: true } : i));   // the owner's corrections
  }
  const needsCheck = (i) => i.confidence === 'low' || ((i.kind === 'sale' || i.kind === 'expense' || i.kind === 'payment' || i.kind === 'credit' || i.kind === 'purchase') && amountOf(i) == null);
  function reviewHtml(s) {
    const list = reviewItems(s);
    if (!list.length) return '';
    const done = s.review && s.review.state;
    const picks = document.querySelector('#shopResult [data-rv]') ? new Map([...document.querySelectorAll('#shopResult [data-rv]')].map((c) => [+c.dataset.rv, c.checked])) : null;   // keep ticks while editing
    const rows = list.map((i, n) => {
      const unsure = needsCheck(i), name = i.product || i.person || i.detail || kindL(i.kind), amt = amountOf(i);
      const checked = done ? (s.review.picked || []).includes(n) : picks && picks.has(n) ? picks.get(n) : (i.edited || !unsure);
      if (editing === n && !done) return `<form class="rvedit" data-rvform="${n}">
        <label>${esc(i.kind === 'credit' || i.kind === 'payment' ? (en() ? 'Name' : 'பெயர்') : (en() ? 'Item' : 'பொருள்'))}<input name="name" maxlength="60" value="${esc(name)}"></label>
        <div class="two2">${i.kind !== 'note' ? `<label>${esc(en() ? 'Qty' : 'எண்ணிக்கை')}<input name="qty" type="number" inputmode="decimal" min="0" step="any" value="${esc(i.qty ?? '')}"></label><label>${esc(en() ? 'Amount (₹)' : 'தொகை (₹)')}<input name="amount" type="number" inputmode="decimal" min="0" step="any" value="${esc(amt ?? '')}"></label>` : ''}</div>
        <div class="rvbar" style="position:static;margin:0"><button type="button" class="btn" data-rvcancel>${esc(en() ? 'Cancel' : 'ரத்து')}</button><button type="submit" class="btn rvyes">${esc(en() ? 'Done' : 'சரி')}</button></div></form>`;
      return `<div class="rvrow"><label class="rv${unsure ? ' unsure' : ''}${done ? ' done' : ''}"><input type="checkbox" data-rv="${n}"${checked ? ' checked' : ''}${done ? ' disabled' : ''}>
        <span class="rvt"><small class="rvk">${esc(kindL(i.kind))}</small><b>${esc(name)}${i.qty && i.kind !== 'note' ? ' × ' + esc(i.qty) : ''}</b><small>${esc(i.time)}${i.person && i.product ? ' • ' + esc(i.person) : ''}${i.edited ? ' • ' + esc(en() ? 'edited' : 'திருத்தப்பட்டது') : unsure ? ' • ' + esc(en() ? 'Unsure, please check' : 'உறுதியில்லை, சரிபாருங்கள்') : ''}</small></span>
        <span class="rva num ${i.kind === 'sale' || i.kind === 'payment' ? 'pos' : i.kind === 'expense' || i.kind === 'purchase' ? 'neg' : ''}">${amt != null ? esc(rs(amt)) : ''}</span></label>${done ? '' : `<button type="button" class="hib rvpen" data-rvedit="${n}" aria-label="${esc(en() ? 'Edit' : 'திருத்து')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>`}</div>`;
    }).join('');
    return `<div class="rvlist" data-keep><p class="shopsec">${esc(en() ? `Found items (${list.length})` : `கண்டவை (${list.length})`)}</p>${rows}</div>`;
  }
  function reviewBar(s) {
    const r = s.review;
    if (!reviewItems(s).length) {
      if (s.summary && s.summary.error) return '';
      if (r && r.state) return `<div class="box note">${esc(en() ? 'Reviewed. Nothing to save in this session.' : 'சரிபார்க்கப்பட்டது. இந்த அமர்வில் சேமிக்க எதுவும் இல்லை.')}</div>`;
      return `<div class="rvnone"><b>${esc(en() ? 'No sales found' : 'விற்பனை எதுவும் இல்லை')}</b><small>${esc(en() ? 'Nothing to save from this session.' : 'இந்த அமர்விலிருந்து சேமிக்க எதுவும் இல்லை.')}</small></div><div class="rvbar rvbar1"><button class="btn rvyes" id="rvDone" type="button">${esc(en() ? 'Mark as reviewed' : 'சரிபார்த்ததாகக் குறி')}</button></div>`;
    }
    if (r && r.state === 'saved') return `<div class="status ok" style="display:flex">${esc(en() ? `Saved ${r.count} item${r.count === 1 ? '' : 's'}. See them in History.` : `${r.count} பதிவு சேமிக்கப்பட்டது. வரலாறில் பார்க்கலாம்.`)}</div>`;
    if (r && r.state === 'discarded') return `<div class="box note">${esc(en() ? 'Not saved. Nothing was added to your accounts.' : 'சேமிக்கவில்லை. உங்கள் கணக்கில் எதுவும் சேர்க்கப்படவில்லை.')}</div>`;
    const n = reviewItems(s).filter((i) => !needsCheck(i)).length;
    return `<div class="rvbar"><button class="btn rvno" id="rvNo" type="button">${esc(en() ? "Don't save" : 'சேமிக்காதே')}</button><button class="btn rvyes" id="rvYes" type="button"><span id="rvCount">${esc(en() ? `Save ${n}` : `${n} சேமி`)}</span></button></div>`;
  }
  function pickedIdx() { return [...document.querySelectorAll('#shopResult [data-rv]')].filter((c) => c.checked).map((c) => +c.dataset.rv); }
  function saveReview() {
    const s = shown; if (!s || (s.review && s.review.state)) return;
    const list = reviewItems(s), picked = pickedIdx(), app = globalThis.kApp;
    const entries = [], records = [];
    for (const n of picked) {
      const i = list[n]; if (!i) continue; const amt = amountOf(i);
      if (i.kind === 'sale') entries.push({ ts: i.t, k: 'sale', p: i.product || i.detail || 'Sale', q: i.qty || 1, r: amt || 0, ...(i.cost_each > 0 ? { cost: +i.cost_each } : {}), text: i.words, s: 'shop' });
      else if (i.kind === 'expense') entries.push({ ts: i.t, k: 'expense', p: i.product || i.detail || 'Expense', amount: amt || 0, text: i.words, s: 'shop' });
      else records.push({ id: 'r' + i.t + '-' + n, ts: i.t, kind: i.kind, product: i.product || null, qty: i.qty || null, amount: amt, person: i.person || null, words: i.words || '', detail: i.detail || '', s: 'shop', sid: s.id });
    }
    if (entries.length && app && app.addEntries) app.addEntries(entries);
    if (records.length) globalThis.kRecords.add(records);
    s.review = { state: 'saved', at: Date.now(), picked, count: picked.length };
    const all = load().map((x) => (x.id === s.id ? { ...x, review: s.review } : x)); store(all);
    if (session && session.id === s.id) session.review = s.review;
    showSummary(s); closeSoon(s);
    if (globalThis.kRenderHome) globalThis.kRenderHome();
    document.dispatchEvent(new CustomEvent('kanakku:data'));
  }
  function markReviewed() {
    const s = shown; if (!s || (s.review && s.review.state)) return;
    s.review = { state: 'reviewed', at: Date.now(), picked: [] };
    const all = load().map((x) => (x.id === s.id ? { ...x, review: s.review } : x)); store(all);
    if (session && session.id === s.id) session.review = s.review;
    showSummary(s); closeSoon(s); document.dispatchEvent(new CustomEvent('kanakku:data'));
  }
  // after Save / Don't save / Mark as reviewed the sheet closes by itself, once the owner has seen the result
  function closeSoon(s) { setTimeout(() => { if (shown && shown.id === s.id) { stopSpeaking(); $('#shopResult').innerHTML = ''; shown = null; } }, 1300); }
  function discardReview() {
    const s = shown; if (!s || (s.review && s.review.state)) return;
    s.review = { state: 'discarded', at: Date.now(), picked: [] };
    const all = load().map((x) => (x.id === s.id ? { ...x, review: s.review } : x)); store(all);
    if (session && session.id === s.id) session.review = s.review;
    showSummary(s); closeSoon(s); document.dispatchEvent(new CustomEvent('kanakku:data'));
  }
  document.addEventListener('change', (e) => {
    if (!e.target.matches || !e.target.matches('#shopResult [data-rv]')) return;
    e.target.closest('.rv').classList.toggle('on', e.target.checked);
    const c = $('#rvCount'), n = pickedIdx().length; if (c) c.textContent = en() ? `Save ${n}` : `${n} சேமி`;
  });
  function redrawReview() {   // redraw only the list, keeping the page where it is
    const box = $('#shopResult .rvlist'); if (!box || !shown) return;
    const tmp = document.createElement('div'); tmp.innerHTML = reviewHtml(shown); box.replaceWith(tmp.firstElementChild);
    const f = $('#shopResult form[data-rvform] input'); if (f) f.focus();
    const c = $('#rvCount'); if (c) { const k = pickedIdx().length; c.textContent = en() ? `Save ${k}` : `${k} சேமி`; }
  }
  document.addEventListener('submit', (e) => {
    const f = e.target.closest && e.target.closest('form[data-rvform]'); if (!f || !shown) return; e.preventDefault();
    const n = +f.dataset.rvform, i = reviewItems(shown)[n]; if (!i) return;
    const v = Object.fromEntries(new FormData(f).entries()), name = String(v.name || '').trim().slice(0, 60);
    const ed = { ...(shown.edits || {})[n] };
    if (name) { if ((i.kind === 'credit' || i.kind === 'payment') && !i.product) ed.person = name; else if (i.kind === 'note') ed.detail = name; else ed.product = name; }
    if (v.qty != null && v.qty !== '') ed.qty = Math.max(0, +v.qty || 0);
    if (v.amount != null) { ed.total = v.amount === '' ? null : Math.max(0, +v.amount || 0); ed.amount = ed.total; ed.price_each = null; }
    ed.confidence = 'high';
    shown.edits = { ...(shown.edits || {}), [n]: ed };
    const all = load().map((x) => (x.id === shown.id ? { ...x, edits: shown.edits } : x)); store(all);
    editing = -1; redrawReview();
    const box = $(`#shopResult [data-rv="${n}"]`); if (box) { box.checked = true; box.closest('.rv').classList.add('on'); const c = $('#rvCount'); if (c) { const k = pickedIdx().length; c.textContent = en() ? `Save ${k}` : `${k} சேமி`; } }
  });
  // Review opens as a sheet over whatever page the owner is on (History, Shop Mode…): no jumping between pages.
  (() => {
    const wrap = $('#rvSheet'), res = $('#shopResult'); if (!wrap || !res) return;
    const sync = () => { const open = !!res.innerHTML.trim(); wrap.hidden = !open; document.documentElement.classList.toggle('sheet-open', open); if (open) res.parentElement.scrollTop = 0; };
    new MutationObserver((m) => { if (m.some((r) => r.target === res && r.type === 'childList')) sync(); }).observe(res, { childList: true });
    wrap.addEventListener('click', (e) => { if (e.target === wrap) { stopSpeaking(); res.innerHTML = ''; shown = null; soFar = null; } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !wrap.hidden) { stopSpeaking(); res.innerHTML = ''; shown = null; soFar = null; } });
  })();
  globalThis.kShowShopSession = (id) => { const s = load().find((x) => x.id === id); if (!s) return; if (s.summary && !s.summary.error) showSummary(s); else { shown = null; showWorking(); summarize(s); } };   // a failed summary is tried again

  /* ---------- read the summary aloud (only when the owner taps the speaker button) ---------- */
  let speaking = null;
  function stopSpeaking() { if (speaking) { speaking.stop = true; try { speaking.audio && speaking.audio.pause(); } catch (e) { /* ignore */ } } speaking = null; setSpeakBtn(false); }
  function setSpeakBtn(playing) { const b = $('#shopSpeak'); if (!b) return; const wait = playing === 'loading'; b.classList.toggle('on', !!playing); b.classList.toggle('loading', wait);
    const sp = b.querySelector('.spin'); if (wait && !sp) b.insertAdjacentHTML('afterbegin', '<span class="spin" aria-hidden="true"></span>'); if (!wait && sp) sp.remove();
    b.querySelectorAll('[data-l]').forEach((x) => { x.textContent = wait ? (x.dataset.l === 'ta' ? 'குரல் தயாராகிறது…' : 'Getting the voice…') : playing ? (x.dataset.l === 'ta' ? 'நிறுத்து' : 'Stop') : (x.dataset.l === 'ta' ? 'சுருக்கத்தைக் கேள்' : 'Listen to the summary'); }); }
  function pieces(text) {   // the voice service takes short text: split at sentence ends, about 350 letters each
    const out = []; let cur = '';
    for (const part of text.split(/(?<=[.!?।])\s+/)) { if ((cur + ' ' + part).length > 350 && cur) { out.push(cur); cur = part; } else cur = cur ? cur + ' ' + part : part; }
    if (cur) out.push(cur); return out.map((t) => t.slice(0, 390));
  }
  async function speakSummary(s) {
    if (speaking) { stopSpeaking(); return; }
    const x = s.summary || {}, lang = sumEn ? 'en' : (x.spoken_language || (en() ? 'en' : 'ta')), text = sumEn ? (x.summary_en || x.summary) : (x.summary || (en() ? (x.summary_en || x.summary_ta) : (x.summary_ta || x.summary_en)));
    if (!text) return;
    const me = { stop: false, audio: null }; speaking = me; setSpeakBtn('loading');
    try {
      for (const part of pieces(text)) {
        if (me.stop) break;
        const r = await fetch('/api/tts', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: part, lang }) });
        const d = await r.json().catch(() => null);
        if (!r.ok || !d || !d.audio) throw new Error((d && d.error) || 'voice');
        if (me.stop) break;
        await new Promise((res) => { const a = new Audio(`data:${d.mime || 'audio/mpeg'};base64,${d.audio}`); me.audio = a; a.onended = res; a.onerror = res; a.onplaying = () => setSpeakBtn(true); a.play().catch(res); });
      }
    } catch (e) { const app = globalThis.kApp; if (app) app.status(en() ? 'Could not play the voice. Please try again.' : 'குரலை இயக்க முடியவில்லை. மீண்டும் முயற்சி செய்யுங்கள்.', true); }
    if (speaking === me) { speaking = null; setSpeakBtn(false); }
  }

  /* ---------- events ---------- */
  document.addEventListener('change', (e) => { if (e.target && e.target.id === 'shopToggle') { if (e.target.checked) turnOn(); else turnOff(); } });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'shopLastBtn') { const all = load(); const s = all[all.length - 1]; if (s) { if (s.summary) showSummary(s); else { session = s; showWorking(); summarize(s); } } }
    else if (b.id === 'shopSpeak') { const s = soFar || shown || load().slice(-1)[0]; if (s) speakSummary(s); }
    else if (b.id === 'shopSoFar') summarizeSoFar();
    else if (b.id === 'shopNow') processNow();
    else if (b.id === 'shopClose') { stopSpeaking(); $('#shopResult').innerHTML = ''; shown = null; soFar = null; }
    else if (b.id === 'rvYes') saveReview();
    else if (b.id === 'rvDone') markReviewed();
    else if (b.id === 'rvDel' && shown) {   // two taps: the first asks, the second deletes the session (saved sales stay in the accounts)
      if (!b.classList.contains('arm')) { b.classList.add('arm'); b.textContent = en() ? 'Tap again to delete' : 'நீக்க மீண்டும் தட்டுங்கள்'; setTimeout(() => { if (b.isConnected && b.classList.contains('arm')) showSummary(shown); }, 4000); }
      else { const id = shown.id; stopSpeaking(); globalThis.kShopDelete(id); document.dispatchEvent(new CustomEvent('kanakku:data')); }
    }
    else if (b.dataset.rvedit != null && shown) { editing = +b.dataset.rvedit; redrawReview(); }
    else if (b.hasAttribute('data-rvcancel') && shown) { editing = -1; redrawReview(); }
    else if (b.id === 'sumLang' && shown) { sumEn = !sumEn; showSummary(shown); }
    else if (b.id === 'rvNo') { if (b.classList.contains('arm')) discardReview(); else { b.classList.add('arm'); b.textContent = en() ? 'Sure? Tap again' : 'உறுதியா? மீண்டும் தட்டுங்கள்'; setTimeout(() => { if (b.isConnected && b.classList.contains('arm')) { b.classList.remove('arm'); b.textContent = '✕ ' + (en() ? "Don't save" : 'சேமிக்காதே'); } }, 4000); } }
    else if (b.id === 'shopRetry') { const all = load(); const s = all[all.length - 1]; if (s) { session = s; showWorking(); summarize(s); } }
  });
  // While Shop Mode listens, the big mic (live conversation) waits: both cannot use the microphone at once.
  document.addEventListener('pointerdown', (e) => {
    if (on && e.target.closest('#mic')) { e.preventDefault(); e.stopImmediatePropagation();
      const app = globalThis.kApp; if (app) app.status(en() ? 'Shop Mode is listening. Turn it off to talk with Kanakku.' : 'Shop Mode கேட்டுக்கொண்டிருக்கிறது. Kanakku-உடன் பேச அதை ஆஃப் செய்யுங்கள்.', true); }
  }, true);
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', async () => {
    if (!on || !session || nativeOn || devOn) { if (nativeOn && !document.hidden) pull(); if (devOn && !document.hidden) devPull(false); return; }   // native listening keeps going: just collect what came in
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 3000) {   // the owner used another app or locked the phone: listening paused meanwhile
      session.pieces.push({ time: hhmm(hiddenAt), t: hiddenAt, heard: '', items: [], error: en() ? `Paused ${Math.round((Date.now() - hiddenAt) / 1000)} s: Kanakku was not on screen` : `${Math.round((Date.now() - hiddenAt) / 1000)} வினாடி இடைநிறுத்தம்: Kanakku திரையில் இல்லை` });
      session.pieces.sort((a, b) => a.t - b.t); saveSession(); render();
    }
    hiddenAt = 0;
    if (navigator.wakeLock && !wake) { try { wake = await navigator.wakeLock.request('screen'); } catch (e) { /* ignore */ } }
  });
  (() => {   // the app was closed while a device session was on: pick it up again
    const all = load(), last = all[all.length - 1];
    if (!last || !last.device || last.end) return;
    session = last; devId = last.device; devOn = true; on = true; globalThis.kShopOn = true;
    poll = setInterval(async () => { const r = await devPull(false); if (r && r.running === false && on) turnOff(true); }, 5000);
    clock = setInterval(render, 1000); devPull(false);
  })();
  (async () => {
    if (!nativeL || devOn) return;
    try {
      const st = await nativeL.status(); const all = load(); const last = all[all.length - 1];
      if (st.running && last && last.native && !last.end) {
        session = last; on = true; nativeOn = true; globalThis.kShopOn = true;
        await pull(); poll = setInterval(async () => { const r = await pull(); if (r && !r.running && on) turnOff(true); }, 4000); clock = setInterval(render, 1000); render();
      } else if (!st.running && last && last.native && !last.end) {
        clearOnBanner();   // stopped from the notification while the app was closed
        session = last; await pull(); session.end = Date.now(); saveSession(); showWorking(); await summarize(session);
      }
    } catch (e) { /* not available */ }
  })();
  // Language switched: redraw the card and any summary on screen.
  new MutationObserver(() => { render(); if (shown && $('#shopResult .card')) showSummary(shown); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  render();
})();
