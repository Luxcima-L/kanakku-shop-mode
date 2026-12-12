/*! Kanakku (கணக்கு) Live mode (beta) © 2026 Luxcima L. All rights reserved. */
// A real-time, phone-call style conversation with Gemini Live.
// Kept fully separate from the normal tap-to-speak flow: if anything here fails, the normal flow is untouched.
//
// Safety and accuracy (same rules as the normal flow):
//   • The real API key never reaches the browser. /api/live-token gives a short-lived, single-use token.
//   • The AI never does maths. It only passes the numbers the owner said to record_entry();
//     Kanakku's own code (kApp.toDraft) calculates the profit and shows the receipt.
//   • Nothing is saved until the owner says yes and the AI calls confirm_save().
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const WS_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
  const IN_RATE = 16000, OUT_RATE = 24000;
  let ws = null, stream = null, micCtx = null, proc = null, src = null, outCtx = null, outNode = null;
  let quietUntil = 0, heardVoice = 0, deafTimer = null;   // echo safety: the mic is muted while Kanakku speaks, and a moment after
  let heard = '', playHead = 0, sources = [], ready = false, endTimer = null, setupTimer = null, step = '', lineEl = null, lineWho = '', lastLang = 'ta';

  const K = () => globalThis.kApp;
  const en = () => (globalThis.KLANG || 'ta') === 'en';
  const tx = (ta, e) => (en() ? e : ta);

  /* ---------- what the AI may do: only these 5 actions ---------- */
  const S = (type, description, extra = {}) => ({ type, description, ...extra });
  const TOOLS = [{ functionDeclarations: [
    { name: 'record_entry',
      description: 'Call this for every sale, return, expense, price-list change (add or change a product\'s cost, selling price, MRP or category) or price-list removal the owner says. Pass ONLY the numbers the owner actually said. Never calculate anything yourself: the app calculates the profit and shows a receipt. For a quick sale like "5 laddu", pass only product and qty: the app takes the prices from the saved price list.',
      parameters: { type: 'OBJECT', properties: {
        type: S('STRING', 'sale, return, expense, product_price (add or change an item in the price list) or remove_product (remove an item from the price list)', { enum: ['sale', 'return', 'expense', 'product_price', 'remove_product'] }),
        said: S('STRING', "The owner's words for this entry, as spoken."),
        product: S('STRING', 'Product name in English or Tanglish, e.g. saree'),
        product_ta: S('STRING', 'Product name in Tamil script, if known'),
        qty: S('NUMBER', 'Number of pieces'),
        price_each: S('NUMBER', 'Selling price for ONE piece, only if said per piece'),
        total: S('NUMBER', 'Selling amount for ALL pieces together, only if said as a total'),
        cost_each: S('NUMBER', 'Buying cost for ONE piece'),
        cost_total: S('NUMBER', 'Buying cost for ALL pieces together'),
        mrp: S('NUMBER', 'MRP (maximum retail price printed on the pack) for ONE piece, only if the owner says MRP'),
        category: S('STRING', 'Category of the product, e.g. sweets, snacks, bags, only if said'),
        courier: S('NUMBER', 'Courier or delivery charge'),
        packing: S('NUMBER', 'Packing charge'),
        return_charge: S('NUMBER', 'Return courier charge, for returns'),
        expense_amount: S('NUMBER', 'Amount spent, for expenses'),
        expense_label: S('STRING', 'What the expense was for'),
      }, required: ['type', 'said'] } },
    { name: 'confirm_save', description: 'Save the entry shown on screen. Call ONLY after the owner clearly says yes (சரி, ஆமா, ok, correct, save, हाँ).' },
    { name: 'discard_pending', description: 'The owner says the entry on screen is wrong (தப்பு, இல்ல, no). Removes it without saving.' },
    { name: 'undo_last_saved', description: 'The owner wants to remove the last entry that was already saved.' },
    { name: 'get_day_advice', description: 'Use when the owner asks how the day (or week, month) went, or asks for advice or a tip ("இன்னைக்கு எப்படி போச்சு?", "how did today go?"). Returns the profit, best seller, lowest-profit item, discounts given and ONE tip, all worked out by the app.',
      parameters: { type: 'OBJECT', properties: {
        period: S('STRING', 'today, yesterday, week or month', { enum: ['today', 'yesterday', 'week', 'month'] }),
      }, required: ['period'] } },
    { name: 'get_profit', description: 'Get profit figures to answer questions like "how much profit today?" or "which product made a loss?".',
      parameters: { type: 'OBJECT', properties: {
        period: S('STRING', 'today, yesterday, week or month', { enum: ['today', 'yesterday', 'week', 'month'] }),
        focus: S('STRING', 'total, profit (which products made profit) or loss (which products made a loss)', { enum: ['total', 'profit', 'loss'] }),
      }, required: ['period'] } },
  ] }];

  const SYSTEM = [
    'You are Kanakku (கணக்கு), a friendly voice profit assistant for small business owners in India.',
    'Speak naturally and briefly: one or two short sentences at a time, like a helpful shop assistant on a phone call.',
    'LANGUAGE: always reply in the same language the owner is speaking right now, whatever it is (Tamil, English, Hindi, Telugu, Malayalam, Kannada, Bengali, Marathi, Gujarati, Urdu, or any other language, and mixes like Tanglish or Hinglish). If they switch language, switch with them. Never refuse a language and never say a language is not supported. Speak it the natural, polite, everyday way people talk, with common local words. The app language setting does not matter for this.',
    'RULES:',
    '0. Owners often tell a sale like a story over several sentences, with pauses ("a girl came to the shop… she bought a chocolate… then she paid 150"). Remember EVERYTHING they said since the last saved entry and combine it into one entry. If the story sounds unfinished, say a short "then?" in their language (in Tamil: "ம்ம், அப்புறம்?") and wait. When you call record_entry, put ALL of their sentences for this entry in "said".',
    '1. Never do arithmetic yourself. For every sale, return, expense or product price, call record_entry with only the numbers the owner said.',
    '2. Only speak numbers that a tool returned. Never invent or round numbers.',
    '3. When record_entry returns status "pending", say the profit (or loss) in a short sentence and ask, in the owner\'s language, whether it is right (Tamil: "இது சரியா?", English: "Is this right?", Hindi: "क्या यह सही है?").',
    '4. Save only by calling confirm_save after a clear yes in any language (for example சரி, ஆமா, ok, yes, correct, हाँ, सही है, అవును, ಹೌದು, അതെ). If the owner says no or wrong in any language, call discard_pending and ask them to say it again.',
    '5. If record_entry returns need "cost", ask how much ONE piece cost them. When they answer, call record_entry again with the whole sale including cost_each. If need is "price", ask the selling price for one piece the same way.',
    '6. If a tool returns a loss_reason or is_loss true, gently warn the owner and give the reason.',
    '7. For ANY question about their sales, profit, loss or products, call get_profit (today, yesterday, week or month) and answer with its numbers: the total, then each product that made a profit or a loss. Give more detail when they ask.',
    '8. You may explain simple money words in plain language, for example: profit (லாபம்) = selling price minus buying cost; gross profit = sales minus buying cost; net profit = what is left after all expenses like rent and power; margin = profit on one piece. Kanakku\'s profit takes off buying cost, courier and packing, and any expense the owner tells you (like rent or electricity) is taken off the day, week and month profit. It does not yet add repeating monthly expenses automatically or calculate tax.',
    '8b. Never refuse a question about the owner\'s business, money, prices or products. Only for topics that have nothing to do with their business, politely say you help with sales and profit.',
    '9. Never ask for or repeat passwords, bank details or other private information.',
    '10. If a few words are unclear, ask briefly in the owner\'s language to repeat that part, then carry on helping. Never stop helping.',
    '11. Write your replies in the normal script of the language you are speaking (for example Tamil script for Tamil, Devanagari for Hindi, Telugu script for Telugu).',
    '13. PRICE LIST: the owner can add, change or remove items any time in the conversation. "Laddu bought 10, sell 20" or "laddu MRP 25" or "laddu price is now 22" -> record_entry type product_price with only the numbers said (MRP is the printed maximum price, different from the selling price). "Remove laddu" -> record_entry type remove_product. Read back what will change and save only after a clear yes, as rule 4. Then carry on the conversation.',
    '14. QUICK SALE: "5 laddu" with no price -> record_entry type sale with only product and qty; the app uses the saved price list. If a tool result has discount_vs_usual, mention the discount briefly (the price was lower than the usual price).',
    '15. When the owner asks how the day went or wants advice, call get_day_advice and say, in two or three short sentences: the profit, the best seller, and the tip it returns (kind loss: check that product\'s price; discounts: give a little less discount; low_margin: raising that product\'s price by raise_by rupees earns extra_per_day more a day if they sell as many as today; good_day: praise). Use only its numbers. Never invent other advice.',
    '12. If the owner says hello, asks whether you can hear them (for example "can you hear me?", "கேக்குதா?"), or makes friendly small talk, reply naturally in one short sentence in their language first (for example, say yes, you can hear them clearly), then gently ask them to tell a sale or a question. Never ignore what they asked.',
  ].join('\n');

  /* ---------- UI ---------- */
  const panel = () => $('#livePanel');
  function setState(ta, e, kind) {
    const el = $('#liveState'); if (!el) return;
    const a = document.createElement('span'), b = document.createElement('span');
    a.dataset.l = 'ta'; a.textContent = ta; b.dataset.l = 'en'; b.textContent = e;   // both kept; the page shows the chosen language
    el.replaceChildren(a, b);
    panel().dataset.state = kind || '';
    const mic = document.getElementById('mic'); if (mic) mic.classList.toggle('connecting', kind === 'work');   // the big mic spins while Gemini connects
  }
  /* ---------- every live conversation is kept on this phone (30 days) so History can show it by date ---------- */
  const TALK_KEY = 'kanakku-talks-v1';
  let talk = null, talkTimer = null;
  function saveTalkLine(who, text) {
    if (!talk || !text) return;
    const last = talk.lines[talk.lines.length - 1];
    if (last && last.who === who && Date.now() - last.t < 20000) last.text = (last.text + text).slice(0, 2000);
    else talk.lines.push({ who, text: text.slice(0, 2000), t: Date.now() });
    talk.end = Date.now();
    clearTimeout(talkTimer); talkTimer = setTimeout(storeTalk, 800);
  }
  function storeTalk() {
    if (!talk || !talk.lines.some((l) => /[\p{L}\p{N}]/u.test(l.text))) return;
    try {
      const cut = Date.now() - 30 * 864e5;
      let all = []; try { all = JSON.parse(localStorage.getItem(TALK_KEY)) || []; } catch (e) { all = []; }
      all = all.filter((x) => x && x.id !== talk.id && x.start >= cut); all.push({ ...talk, lines: talk.lines.map((l) => ({ ...l, text: l.text.trim() })) });
      while (all.length > 1 && JSON.stringify(all).length > 1500000) all.shift();
      localStorage.setItem(TALK_KEY, JSON.stringify(all));
    } catch (e) { /* storage full: skip */ }
  }
  globalThis.kTalkDelete = (id) => { try { const all = JSON.parse(localStorage.getItem(TALK_KEY)) || []; localStorage.setItem(TALK_KEY, JSON.stringify(all.filter((x) => x.id !== id))); return true; } catch (e) { return false; } };
  globalThis.kTalks = () => { try { return JSON.parse(localStorage.getItem(TALK_KEY)) || []; } catch (e) { return []; } };
  function addLine(who, text) {
    const log = $('#liveLog'); if (!log || !text) return;
    // Show Indian scripts (Devanagari to Malayalam and Sinhala), English letters, numbers and common punctuation.
    text = text.replace(/[^\u0900-\u0DFF\u0020-\u007E\u00A0\u20B9\u2018-\u201D\u2013\u2014\u2026\u200C\u200D\u0600-\u06FF\n]/g, '');
    saveTalkLine(who, text);
    const newLine = !lineEl || lineWho !== who;
    if (newLine && !/[\p{L}\p{N}]/u.test(text)) return;   // never start a bubble with no words in it
    if (newLine) {
      lineEl = document.createElement('p'); lineEl.className = 'lline ' + who; lineWho = who;
      const b = document.createElement('b'); b.textContent = who === 'you' ? tx('நீங்கள்', 'You') : 'Kanakku';
      lineEl.append(b, document.createElement('span')); log.append(lineEl);
      while (log.children.length > 40) log.firstChild.remove();
    }
    lineEl.lastChild.textContent += text;
    log.scrollTop = log.scrollHeight;
    if (who === 'you') { heard = (heard + text).slice(-600); const all = lineEl.lastChild.textContent; lastLang = /[஀-௿]/.test(all) ? 'ta' : /[a-z]{3,}/i.test(all) ? 'en' : lastLang; }
  }

  /* ---------- audio out: 24 kHz PCM from Gemini, played in order; stopped at once when the owner interrupts ---------- */
  function playPcm(b64) {
    if (!outCtx) return;
    const bin = atob(b64), n = bin.length >> 1, buf = outCtx.createBuffer(1, n, OUT_RATE), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v >= 32768) v -= 65536; ch[i] = v / 32768; }
    if (outCtx.state === 'suspended') outCtx.resume().catch(() => {});
    const s = outCtx.createBufferSource(); s.buffer = buf; s.connect(outNode || outCtx.destination);
    const t = Math.max(outCtx.currentTime + 0.02, playHead); s.start(t); playHead = t + buf.duration;
    sources.push(s); s.onended = () => { sources = sources.filter((x) => x !== s); if (!sources.length) quietUntil = performance.now() + 450; };
    setState('Kanakku பேசுகிறது… (குறுக்கிட திரையைத் தட்டுங்கள்)', 'Kanakku is speaking… (tap to interrupt)', 'speak');
  }
  function stopPlayback() {
    for (const s of sources) { try { s.stop(); } catch (e) { /* already stopped */ } }
    sources = []; playHead = 0; quietUntil = 0;
  }
  // Echo safety: while Kanakku's voice plays (and ~0.45 s after), the mic sends silence, so on a loudspeaker
  // Kanakku never hears and answers its own voice. The owner interrupts by tapping the screen.
  // Time-based, so it can never stay stuck: muted only while the audio clock is inside Kanakku's reply (+0.45 s).
  const micMuted = () => !!outCtx && outCtx.state === 'running' && playHead > 0 && outCtx.currentTime < playHead + 0.45;

  /* ---------- audio in: microphone → 16 kHz 16-bit PCM → Gemini ---------- */
  function toB64(int16) {
    const u8 = new Uint8Array(int16.buffer); let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function resample(f32, from) {
    if (from === IN_RATE) return f32;
    const ratio = from / IN_RATE, out = new Float32Array(Math.floor(f32.length / ratio));
    for (let i = 0; i < out.length; i++) { const p = i * ratio, j = Math.floor(p), k = Math.min(j + 1, f32.length - 1); out[i] = f32[j] + (f32[k] - f32[j]) * (p - j); }
    return out;
  }
  async function startMic() {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });   // phone echo cancellation switches Android to quiet call volume; Kanakku mutes the mic while it speaks instead
    const AC = window.AudioContext || window.webkitAudioContext;
    try { src = micCtx.createMediaStreamSource(stream); }
    catch (e) { try { micCtx.close(); } catch (e2) { /* ignore */ } micCtx = new AC(); src = micCtx.createMediaStreamSource(stream); }   // e.g. Firefox: resample ourselves
    if (micCtx.state === 'suspended') { try { await micCtx.resume(); } catch (e) { /* ignore */ } }
    proc = micCtx.createScriptProcessor(2048, 1, 1);
    proc.onaudioprocess = (e) => {
      if (!ready || !ws || ws.readyState !== 1) return;
      const f = resample(e.inputBuffer.getChannelData(0), micCtx.sampleRate), pcm = new Int16Array(f.length);
      if (!micMuted()) {
        let sum = 0;
        for (let i = 0; i < f.length; i++) { const v = Math.max(-1, Math.min(1, f[i])); pcm[i] = v < 0 ? v * 32768 : v * 32767; sum += v * v; }
        if (Math.sqrt(sum / (f.length || 1)) > 0.03) heardVoice += f.length / IN_RATE;   // seconds of voice-level sound sent since Gemini last wrote down the owner's words
      }   // muted: stays all zeros (silence)
      ws.send(JSON.stringify({ realtimeInput: { audio: { data: toB64(pcm), mimeType: 'audio/pcm;rate=16000' } } }));
    };
    src.connect(proc); proc.connect(micCtx.destination);   // outputs silence; needed so the processor runs
  }

  /* ---------- the 5 actions, run by Kanakku's own code ---------- */
  const R = (n) => Math.round(n || 0);
  const cleanArgs = (a) => {
    const o = {}, str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n) : null);
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1e8 ? v : null);
    o.type = ['sale', 'return', 'expense', 'product_price', 'remove_product'].includes(a.type) ? a.type : 'sale';
    for (const k of ['product', 'product_ta', 'expense_label', 'category']) o[k] = str(a[k], 40);
    for (const k of ['qty', 'price_each', 'total', 'cost_each', 'cost_total', 'courier', 'packing', 'return_charge', 'expense_amount', 'mrp']) o[k] = num(a[k]);
    o.noAmb = true;   // in Live mode the AI states "each" or "total" explicitly
    // Everything the owner said for this entry (a story told over several sentences), plus the product
    // name, so Kanakku's own checks see the whole story, not just the last sentence.
    let said = (str(heard, 600) || '') + ' ' + (str(a.said, 400) || '');
    for (const k of ['product', 'product_ta']) if (o[k] && !said.toLowerCase().includes(o[k].toLowerCase())) said += ' ' + o[k];
    return { x: o, said: said.trim().slice(0, 900) };
  };
  function runTool(name, args) {
    const app = K(); if (!app) return { error: 'app not ready' };
    const lang = lastLang;
    if (name === 'record_entry') {
      const { x, said } = cleanArgs(args || {});
      const d = app.toDraft(x, said);
      if (!d) return { status: 'not_understood', hint: 'Ask the owner to say the product, how many, and the price.' };
      d.lang = lang; app.showResult(d, { quiet: true });
      const f = app.entryFacts(d);
      if (d.type === 'need_price') return { status: 'need_price', need: 'price', product: d.ta || d.name, qty: d.qty };
      if (d.type === 'remove_product' && d.missing) return { status: 'not_in_price_list', product: d.ta || d.name };
      if (d.type === 'sale' && !d.costKnown) return { status: 'need_cost', need: 'cost', ...f };
      return { status: 'pending', is_loss: (d.net ?? 0) < 0, ...f };
    }
    if (name === 'confirm_save') {
      const d = app.current();
      if (!d) return { status: 'nothing_pending' };
      if (!app.canSave(d)) return { status: 'cannot_save_yet', need: d.type === 'need_price' ? 'price' : d.type === 'remove_product' ? 'nothing' : 'cost' };
      const kind = d.type;
      app.commit({ quiet: true }); heard = '';
      const t = app.summarize('today');
      if (kind === 'product_price') return { status: 'saved_in_price_list' };
      if (kind === 'remove_product') return { status: 'removed_from_price_list' };
      return { status: 'saved', today_profit: R(t.total), today_sales: t.sales };
    }
    if (name === 'discard_pending') { app.discard(); heard = ''; return { status: 'discarded' }; }
    if (name === 'undo_last_saved') { app.undoLast(lang, { quiet: true }); heard = ''; return { status: 'removed_last' }; }
    if (name === 'get_day_advice') {
      const per = ['today', 'yesterday', 'week', 'month'].includes(args && args.period) ? args.period : 'today';
      return app.showAdvice(per, lang, { quiet: true });
    }
    if (name === 'get_profit') {
      const per = ['today', 'yesterday', 'week', 'month'].includes(args && args.period) ? args.period : 'today';
      const focus = args && (args.focus === 'profit' || args.focus === 'loss') ? args.focus : null;
      const m = app.summarize(per);
      app.showSummary(per, focus, lang, { quiet: true });
      return { period: per, saved_entries: m.count, total_profit: R(m.total), sales: m.sales, pieces: m.pieces, expenses: R(m.expense),
        products: m.prods.slice(0, 8).map((g) => ({ name: g.ta || g.name, profit: R(g.net), pieces: g.q })),
        products_in_loss: m.losers.slice(0, 5).map((g) => ({ name: g.ta || g.name, loss: R(-g.net) })) };
    }
    return { error: 'unknown action' };
  }

  /* ---------- messages from Gemini ---------- */
  async function onMessage(ev) {
    let m; try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : await ev.data.text()); } catch (e) { return; }
    if (m.setupComplete) {
      ready = true; clearTimeout(setupTimer); setState('கேட்கிறேன்… பேசுங்கள்', 'Listening… go ahead', 'listen');
      clearInterval(deafTimer); heardVoice = 0;
      // If the owner has been talking for a while and Gemini wrote nothing down, say so instead of waiting silently.
      deafTimer = setInterval(() => { if (!globalThis.kLiveOn) { clearInterval(deafTimer); return; } if (heardVoice > 6) { heardVoice = 0; setState('உங்கள் குரல் கேட்கவில்லை. போனுக்கு அருகில் பேசுங்கள், அல்லது முடி தட்டி மீண்டும் தொடங்குங்கள்.', "I can't hear you clearly. Speak closer to the phone, or tap End and start again.", 'warn'); } }, 2000);
      ws.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts: [{ text: 'The owner has just opened Live mode. Greet them in one short ' + (globalThis.KUI === 'hi' ? 'Hindi' : en() ? 'English' : 'Tamil') + ' sentence and ask them to tell a sale. If they start speaking, stop and answer them.' }] }], turnComplete: true } }));
      return;
    }
    if (m.toolCall && Array.isArray(m.toolCall.functionCalls)) {
      const functionResponses = m.toolCall.functionCalls.slice(0, 5).map((fc) => {
        let response; try { response = runTool(fc.name, fc.args || {}); } catch (e) { response = { error: 'failed' }; }
        return { id: fc.id, name: fc.name, response };
      });
      ws.send(JSON.stringify({ toolResponse: { functionResponses } }));
      return;
    }
    const sc = m.serverContent;
    if (sc) {
      if (sc.interrupted) { stopPlayback(); setState('கேட்கிறேன்…', 'Listening…', 'listen'); }
      if (sc.inputTranscription && sc.inputTranscription.text) { heardVoice = 0; addLine('you', sc.inputTranscription.text); }
      if (sc.modelTurn || sc.outputTranscription) heardVoice = 0;
      if (sc.outputTranscription && sc.outputTranscription.text) addLine('kanakku', sc.outputTranscription.text);
      const parts = sc.modelTurn && Array.isArray(sc.modelTurn.parts) ? sc.modelTurn.parts : [];
      for (const p of parts) if (p.inlineData && typeof p.inlineData.data === 'string' && /audio\/pcm/.test(p.inlineData.mimeType || '')) playPcm(p.inlineData.data);
      if (sc.turnComplete) { lineEl = null; setTimeout(() => { if (!sources.length && ready) setState('கேட்கிறேன்… பேசுங்கள்', 'Listening… go ahead', 'listen'); }, 300); }
    }
    if (m.goAway) setState('நேரம் முடியப்போகிறது…', 'Session ending soon…', 'warn');
  }

  /* ---------- start / stop ---------- */
  async function start() {
    const app = K();
    if (!app) return;
    if (app.voiceOff()) { app.status('குரல் இயங்கவில்லை. API key அமைக்கப்படவில்லை. · Voice is off. API key not set.', true, 'key'); return; }
    if (!navigator.mediaDevices || !window.WebSocket) { app.status(tx('இந்த பிரவுசரில் நேரடி உரையாடல் இயங்காது.', 'Live mode does not work in this browser.'), true); return; }
    app.stopVoice(); globalThis.kLiveOn = true;
    panel().hidden = false; $('#liveLog').textContent = ''; lineEl = null; heard = ''; talk = { id: Date.now(), start: Date.now(), end: Date.now(), lines: [] }; lastLang = globalThis.KLANG || 'ta';
    $('#app').classList.add('is-live');
    setState('இணைக்கிறேன்…', 'Connecting…', 'work');
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      // Both audio contexts are created inside the tap, so phones allow sound and the microphone.
      outCtx = new AC(); try { micCtx = new AC({ sampleRate: IN_RATE }); } catch (e) { micCtx = new AC(); }
      // Louder, clearer voice: a gentle compressor evens out the level, then a boost (the compressor keeps it from distorting).
      try {
        const comp = outCtx.createDynamicsCompressor(); comp.threshold.value = -24; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
        const gain = outCtx.createGain(); gain.gain.value = 2.2;
        comp.connect(gain); gain.connect(outCtx.destination); outNode = comp;
      } catch (e) { outNode = null; }
      if (outCtx.state === 'suspended') await outCtx.resume();
      step = '1 pass';
      const r = await fetch('/api/live-token', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{}' });
      let d = null; try { d = await r.json(); } catch (e) { /* below */ }
      if (r.status === 401 && globalThis.kShowLogin) { stop(); globalThis.kShowLogin(); return; }
      if (!r.ok || !d || !d.token) throw new Error((d && d.error) || 'Could not start a live session.');
      step = '2 microphone'; setState('மைக்ரோஃபோன் அனுமதி…', 'Microphone permission…', 'work');
      await startMic();
      step = '3 opening'; setState('Gemini-உடன் இணைக்கிறேன்…', 'Connecting to Gemini…', 'work');
      ws = new WebSocket(WS_URL + '?access_token=' + encodeURIComponent(d.token));
      clearTimeout(setupTimer);
      setupTimer = setTimeout(() => { if (!ready && globalThis.kLiveOn) {
        const w = ws; ws = null; try { if (w) w.close(); } catch (e) { /* ignore */ } cleanup(false); fallBack('no answer, step ' + step); } }, 12000);
      ws.onopen = () => { step = '4 setup sent'; setState('இணைந்தது, காத்திருக்கிறேன்…', 'Connected, waiting for Gemini…', 'work'); ws.send(JSON.stringify({ setup: {
        model: 'models/' + d.model,
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } } },
        systemInstruction: { parts: [{ text: SYSTEM }] },
        tools: TOOLS,
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        // Owners tell a sale like a story, with pauses. Wait for a longer silence before answering.
        realtimeInputConfig: { automaticActivityDetection: { endOfSpeechSensitivity: 'END_SENSITIVITY_LOW', silenceDurationMs: 1500 } },
      } })); };
      ws.onmessage = onMessage;
      ws.onerror = () => { if (!ready) setState('இணைக்கிறேன்…', 'Connecting…', 'work'); };   // the close event below says why
      ws.onclose = (e) => {
        const was = ready; ready = false;
        try { console.warn('[Kanakku live] closed', e && e.code, e && e.reason); } catch (x) { /* ignore */ }
        if (globalThis.kLiveOn) {
          const why = 'step ' + step + ', code ' + (e && e.code) + (e && e.reason ? ': ' + String(e.reason).slice(0, 160) : '');
          cleanup(false);
          if (was) setState('உரையாடல் முடிந்தது', 'Conversation ended', ''); else fallBack(why);
        }
      };
      clearTimeout(endTimer); endTimer = setTimeout(() => stop(), (Math.min(d.maxSeconds || 300, 540)) * 1000);
    } catch (e) {
      cleanup(false); fallBack('step ' + step + ': ' + String(e.message || e).slice(0, 160));
    }
  }
  // Live could not start (blocked network, daily limit, Google busy): switch this page to the tap-to-record backup.
  function fallBack(detail) {
    try { console.warn('[Kanakku live] could not start:', detail); } catch (e) { /* ignore */ }
    setState('நேரடி உரையாடல் இப்போது இயங்கவில்லை. “பதிவு செய்து அனுப்ப” முறைக்கு மாற்றப்பட்டது.',
      'Live conversation isn\'t available right now. Switched to Record and send.', 'err');
    globalThis.kUseRecord = true; setModeLabel();
    const app = K(); if (app) app.status('மைக்கைத் தட்டிப் பேசுங்கள், மீண்டும் தட்டினால் அனுப்பும். · Tap the mic to speak, tap again to send.', false);
  }
  function setModeLabel() {
    document.querySelectorAll('#modeSw .seg').forEach((b) => {
      const on = (b.dataset.mode === 'rec') === !!globalThis.kUseRecord;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
    const lab = $('#lab'); if (!lab || (K() && K().voiceOff())) return;
    lab.innerHTML = globalThis.kUseRecord
      ? '<b data-l="ta">தட்டிப் பேசுங்கள்</b><b data-l="en">Tap to speak</b><span data-l="ta">விற்பனையைச் சொல்லுங்கள், மீண்டும் தட்டினால் அனுப்பும். அழுத்திப் பிடித்தும் பேசலாம்.</span><span data-l="en">Say a sale, tap again to send. You can also press and hold.</span>'
      : '<b data-l="ta">தட்டி Kanakku-உடன் பேசுங்கள்</b><b data-l="en">Tap to talk with Kanakku</b><span data-l="ta">போனில் பேசுவது போல் விற்பனையைச் சொல்லுங்கள் அல்லது லாபத்தைக் கேளுங்கள்.</span><span data-l="en">Like a phone call: tell a sale or ask about your profit.</span>';
  }
  function cleanup(hidePanel) {
    ready = false; clearTimeout(endTimer); clearTimeout(setupTimer); clearInterval(deafTimer); stopPlayback(); clearTimeout(talkTimer); storeTalk(); talk = null;
    try { if (proc) { proc.onaudioprocess = null; proc.disconnect(); } } catch (e) { /* ignore */ }
    try { if (src) src.disconnect(); } catch (e) { /* ignore */ }
    try { if (stream) stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* ignore */ }
    try { if (micCtx) micCtx.close(); } catch (e) { /* ignore */ }
    try { if (outCtx) outCtx.close(); } catch (e) { /* ignore */ }
    proc = src = stream = micCtx = outCtx = outNode = null;
    globalThis.kLiveOn = false; $('#app').classList.remove('is-live');
    if (hidePanel) panel().hidden = true;
  }
  function stop() {
    const w = ws; ws = null; globalThis.kLiveOn = false;
    try { if (w && w.readyState <= 1) w.close(1000, 'owner ended'); } catch (e) { /* ignore */ }
    cleanup(true);
  }

  document.addEventListener('click', (e) => {
    // Tap anywhere on the live panel (not a button) while Kanakku speaks: stop its voice and listen.
    if (globalThis.kLiveOn && sources.length && e.target.closest('#livePanel') && !e.target.closest('button')) {
      stopPlayback(); setState('கேட்கிறேன்… பேசுங்கள்', 'Listening… go ahead', 'listen'); return;
    }
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'liveEnd') stop();
    else if (b.dataset.mode && !globalThis.kLiveOn) { globalThis.kUseRecord = b.dataset.mode === 'rec'; setModeLabel(); const app = K(); if (app) app.status(''); }
  });
  // The big mic button calls this (see src-app.js): tap once to start, tap again to end.
  globalThis.kLive = Object.freeze({ toggle: () => (globalThis.kLiveOn ? stop() : start()) });
  document.addEventListener('visibilitychange', () => { if (document.hidden && globalThis.kLiveOn) stop(); });
})();
