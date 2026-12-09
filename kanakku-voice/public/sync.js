// Kanakku cloud sync © 2026 Luxcima L.
// The same account shows the same data on every phone. Everything is saved on the phone first (works offline),
// then sent to the cloud every few seconds; changes made on the owner's other phones come back the same way.
// Newest change wins. When a different person logs in on this phone, the previous person's data is cleared from it
// (it stays safe in their cloud account).
(() => {
  'use strict';
  const K = { app: 'kanakku-voice-v2', rec: 'kanakku-records-v1', shop: 'kanakku-shop-v1', talk: 'kanakku-talks-v1', owner: 'kanakku-sync-owner' };
  const stateKey = (o) => 'kanakku-sync-' + o;
  const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const en = () => (globalThis.KLANG || document.documentElement.lang) === 'en';
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + ':' + s.length; };

  let owner = null, running = false, timer = null, lastOk = 0, lastErr = '', cloud = false;

  /* ---------- what is on this phone, as {kind, id, data} items ---------- */
  function slimSession(s) {
    const j = JSON.stringify(s); if (j.length <= 350000) return s;
    return { ...s, slim: true, pieces: (s.pieces || []).filter((p) => (p.items && p.items.length) || p.note).map((p) => (p.note ? { time: p.time, t: p.t, note: p.note } : { time: p.time, t: p.t, items: p.items })) };
  }
  function snapshot() {
    const out = new Map(), add = (kind, id, data) => out.set(kind + '|' + id, { kind, id: String(id), data });
    const app = get(K.app, { entries: [], products: [] });
    (app.entries || []).forEach((e) => add('entry', e.ts, e));
    (app.products || []).forEach((p) => p && p.name && add('product', p.name.toLowerCase().slice(0, 60), p));
    get(K.rec, []).forEach((r) => r && r.id && add('record', r.id, r));
    get(K.shop, []).forEach((s) => s && s.id && s.end && add('session', s.id, slimSession(s)));   // only finished sessions
    get(K.talk, []).forEach((t) => t && t.id && add('talk', t.id, t));
    return out;
  }
  /* ---------- write items that came from the cloud ---------- */
  function apply(items) {
    if (!items.length) return 0;
    const app = get(K.app, { entries: [], products: [] }), rec = get(K.rec, []), shop = get(K.shop, []), talk = get(K.talk, []);
    const idx = { entry: (x) => String(x.ts), product: (x) => (x.name || '').toLowerCase().slice(0, 60), record: (x) => x.id, session: (x) => String(x.id), talk: (x) => String(x.id) };
    const lists = { entry: app.entries, product: app.products, record: rec, session: shop, talk };
    let n = 0;
    for (const it of items) {
      const list = lists[it.kind]; if (!list) continue;
      const i = list.findIndex((x) => x && idx[it.kind](x) === it.id);
      if (it.deleted) { if (i >= 0) { list.splice(i, 1); n++; } continue; }
      if (!it.data) continue;
      if (it.kind === 'session' && i >= 0 && it.data.slim && !list[i].slim) continue;   // keep the fuller copy this phone already has
      if (i >= 0) { if (JSON.stringify(list[i]) !== JSON.stringify(it.data)) { list[i] = it.data; n++; } } else { list.push(it.data); n++; }
    }
    if (!n) return 0;
    app.entries.sort((a, b) => a.ts - b.ts); rec.sort((a, b) => a.ts - b.ts); shop.sort((a, b) => a.start - b.start); talk.sort((a, b) => a.start - b.start);
    put(K.app, app); put(K.rec, rec); put(K.shop, shop); put(K.talk, talk);
    if (globalThis.kApp && globalThis.kApp.reloadData) globalThis.kApp.reloadData();
    if (globalThis.kRenderHome) globalThis.kRenderHome();
    document.dispatchEvent(new CustomEvent('kanakku:synced'));
    return n;
  }
  function wipeLocal() {
    [K.rec, K.shop, K.talk].forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
    put(K.app, { entries: [], products: [] });
    if (globalThis.kApp && globalThis.kApp.reloadData) globalThis.kApp.reloadData();
  }

  /* ---------- one sync round ---------- */
  async function call(since, changes) {
    const r = await fetch('/api/sync', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ since, changes }) });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d) throw new Error((d && d.error) || 'Sync failed');
    return d;
  }
  async function round() {
    if (running || !owner || !navigator.onLine) return;
    running = true;
    try {
      let st = get(stateKey(owner), null);
      if (!st) {   // first time for this owner on this phone: take the cloud copy first, then send what only this phone has
        const prev = localStorage.getItem(K.owner);
        if (prev && prev !== JSON.stringify(owner)) wipeLocal();
        const d = await call(0, []);
        apply(d.items);
        st = { since: d.now, hashes: {} };
        for (const it of d.items) if (!it.deleted && it.data) st.hashes[it.kind + '|' + it.id] = hash(JSON.stringify(it.kind === 'session' ? it.data : it.data));
        put(K.owner, owner); put(stateKey(owner), st);
      }
      const snap = snapshot(), now = Date.now(), changes = [];
      for (const [k, it] of snap) { const h = hash(JSON.stringify(it.data)); if (st.hashes[k] !== h) changes.push({ ...it, updated_at: now, _h: h, _k: k }); }
      for (const k of Object.keys(st.hashes)) if (!snap.has(k)) { const [kind, ...rest] = k.split('|'); changes.push({ kind, id: rest.join('|'), deleted: true, updated_at: now, _k: k }); }
      // send in batches (keeps each request small), then one final pull
      let since = st.since, got = [];
      const batches = []; let cur = [], size = 0;
      for (const c of changes) { const sz = c.data ? JSON.stringify(c.data).length : 50; if (cur.length && (size + sz > 2000000 || cur.length >= 250)) { batches.push(cur); cur = []; size = 0; } cur.push(c); size += sz; }
      if (cur.length || !batches.length) batches.push(cur);
      for (const b of batches) {
        const d = await call(since, b.map(({ _h, _k, ...c }) => c));
        b.forEach((c) => { if (c.deleted) delete st.hashes[c._k]; else st.hashes[c._k] = c._h; });
        got = got.concat(d.items); since = d.now;
      }
      // apply what other phones changed (ignore our own echoes)
      const fresh = got.filter((it) => { const k = it.kind + '|' + it.id; return it.deleted ? (k in st.hashes) || snap.has(k) : st.hashes[k] !== hash(JSON.stringify(it.data)); });
      apply(fresh);
      for (const it of fresh) { const k = it.kind + '|' + it.id; if (it.deleted) delete st.hashes[k]; else st.hashes[k] = hash(JSON.stringify(it.data)); }
      st.since = since; put(stateKey(owner), st);
      lastOk = Date.now(); lastErr = '';
    } catch (e) { lastErr = String(e.message || e).slice(0, 100); }
    finally { running = false; show(); }
  }

  /* ---------- status line in Settings ---------- */
  function show() {
    const el = document.getElementById('syncState'); if (!el) return;
    if (!cloud) { el.textContent = en() ? 'Cloud sync is not set up.' : 'கிளவுட் ஒத்திசைவு அமைக்கப்படவில்லை.'; return; }
    if (!owner) { el.textContent = en() ? 'Log in to sync.' : 'ஒத்திசைக்க உள்ளே நுழையுங்கள்.'; return; }
    if (lastErr && !lastOk) { el.textContent = (en() ? 'Not synced yet: ' : 'இன்னும் ஒத்திசைக்கவில்லை: ') + lastErr; return; }
    const mins = lastOk ? Math.round((Date.now() - lastOk) / 60000) : null;
    el.textContent = lastOk ? (en() ? `Synced ${mins < 1 ? 'just now' : mins + ' min ago'} · same data on every phone you log in` : `${mins < 1 ? 'இப்போது' : mins + ' நிமிடம் முன்'} ஒத்திசைந்தது · நீங்கள் உள்நுழையும் எல்லா போனிலும் அதே தரவு`) : (en() ? 'Syncing…' : 'ஒத்திசைக்கிறது…');
    if (lastErr && lastOk) el.textContent += en() ? ' (last try failed, will retry)' : ' (கடைசி முயற்சி தோல்வி, மீண்டும் முயற்சிக்கும்)';
  }
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#syncNow')) round(); });

  /* ---------- start: only when logged in and the cloud is set up ---------- */
  async function start() {
    try {
      const d = await fetch('/api/status', { credentials: 'same-origin' }).then((r) => r.json());
      cloud = !!(d && d.cloud); owner = d && d.user ? String(d.user) : null;
    } catch (e) { /* offline: try later */ }
    show();
    if (!cloud || !owner) return;
    round();
    clearInterval(timer); timer = setInterval(() => { if (!document.hidden) round(); }, 15000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) round(); });
  window.addEventListener('online', () => round());
  setInterval(show, 30000);
  // after a login the app reloads or unlocks: check again
  new MutationObserver(() => { if (!owner && !document.getElementById('app').classList.contains('locked')) start(); }).observe(document.getElementById('app'), { attributes: true, attributeFilter: ['class'] });
  start();
})();
