/*! Kanakku (கணக்கு) mic devices © 2026 Luxcima L. All rights reserved. */
// Mic devices (the counter "Main" board and the pendants): see hardware/PROTOCOL.md.
//  • Settings → "Mic devices": every device with online dot, battery and Wi-Fi signal (from /api/device/list).
//  • Inside the Android app: "Set up a device" over Bluetooth (Wi-Fi networks, name, server, reboot).
//  • Shop Mode → "Listen with": the phone's mic (as before) or one device. shop.js asks kDevices.chosen().
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const en = () => (globalThis.KLANG || 'ta') === 'en';
  const T = (ta, e) => (en() ? e : ta);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SRC_KEY = 'kanakku-shop-source-v1';
  const SVC = '4b414e4b-4b55-4000-8000-000000000001';
  const STATUS = '4b414e4b-4b55-4000-8000-000000000002';
  const CMD = '4b414e4b-4b55-4000-8000-000000000003';

  let devices = [], deviceKey = '', uploadPath = '/api/device/audio', listTimer = null;

  /* ---------- server list ---------- */
  async function refresh() {
    try {
      const r = await fetch('/api/device/list', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}', credentials: 'same-origin' });
      const d = await r.json().catch(() => null);
      if (r.ok && d && Array.isArray(d.devices)) { devices = d.devices; deviceKey = d.devkey || ''; uploadPath = d.uploadPath || uploadPath; }
    } catch (e) { /* offline: keep the last list */ }
    renderList(); renderSource();
  }
  const sig = (rssi) => (!rssi ? '' : rssi > -60 ? T('வலுவான சிக்னல்', 'strong signal') : rssi > -75 ? T('சரியான சிக்னல்', 'ok signal') : T('பலவீனமான சிக்னல்', 'weak signal'));
  const bat = (p) => (p == null || p < 0 ? T('பேட்டரி —', 'battery —') : `${T('பேட்டரி', 'battery')} ${p}%`);
  const ago = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.round(s / 3600)} h`; };
  function renderList() {
    const box = $('#devList'); if (!box) return;
    if (!devices.length) {
      box.innerHTML = `<p class="note" style="margin:0">${esc(T('இன்னும் எந்த சாதனமும் இல்லை. சாதனத்தை ஆன் செய்து Wi-Fi-ல் இணைத்தால் இங்கே வரும்.', 'No device yet. A device shows here once it is on and connected to Wi-Fi.'))}</p>`;
      return;
    }
    box.innerHTML = devices.map((d) => `<div class="devrow">
      <span class="devdot ${d.online ? 'on' : ''}" aria-hidden="true"></span>
      <div><b>${esc(d.name)}</b> <small>${esc(d.id)}</small><br>
      <small>${esc(d.online ? T('ஆன்லைன்', 'online') : `${T('ஆஃப்லைன்', 'offline')} · ${T('கடைசியாக', 'last seen')} ${ago(d.last_seen)}`)} · ${esc(bat(d.battery_pct))}${d.online && sig(d.rssi) ? ' · ' + esc(sig(d.rssi)) : ''}</small></div>
      ${d.online ? '' : `<button class="linkbtn devrm${armed === d.id ? ' armed' : ''}" type="button" data-devrm="${esc(d.id)}">${esc(armed === d.id ? T('உறுதியா? நீக்கு', 'Tap again to remove') : T('நீக்கு', 'Remove'))}</button>`}</div>`).join('') + (rmMsg ? `<p class="note devmsg">${esc(rmMsg)}</p>` : '');
  }

  // Remove: offline devices only, two taps (the first tap arms it for 4 s). An online device would come back at its next check-in.
  let armed = '', armTimer = null, rmMsg = '';
  async function removeDevice(id) {
    if (armed !== id) { armed = id; rmMsg = ''; clearTimeout(armTimer); armTimer = setTimeout(() => { armed = ''; renderList(); }, 4000); renderList(); return; }
    armed = ''; clearTimeout(armTimer);
    try {
      const r = await fetch('/api/device/remove', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ device: id }), credentials: 'same-origin' });
      const d = await r.json().catch(() => null);
      if (!r.ok) { rmMsg = (d && d.error) || T('நீக்க முடியவில்லை.', 'Could not remove it.'); renderList(); return; }
      devices = devices.filter((x) => x.id !== id);
      const src = getSrc(); if (src.kind === 'device' && src.id === id) setSrc({ kind: 'phone' });   // it was picked in Shop Mode: back to the phone mic
      rmMsg = '';
    } catch (e) { rmMsg = T('இணைய இணைப்பு இல்லை.', 'No internet connection.'); }
    renderList(); renderSource();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-devrm]'); if (b) removeDevice(b.dataset.devrm); });

  /* ---------- Shop Mode source ---------- */
  const getSrc = () => { try { return JSON.parse(localStorage.getItem(SRC_KEY)) || { kind: 'phone' }; } catch (e) { return { kind: 'phone' }; } };
  const setSrc = (v) => { try { localStorage.setItem(SRC_KEY, JSON.stringify(v)); } catch (e) { /* ignore */ } renderSource(); };
  function renderSource() {
    const card = $('#shopCard'); if (!card) return;
    let box = $('#shopSource');
    if (!box) { box = document.createElement('div'); box.id = 'shopSource'; box.className = 'segs shopsrc'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Listen with'); card.parentNode.insertBefore(box, card); }
    const src = getSrc(), busy = Boolean(globalThis.kShopOn);
    const opts = [{ kind: 'phone', id: '', name: T('போன் மைக்', 'Phone mic') }].concat(devices.map((d) => ({ kind: 'device', id: d.id, name: d.name, online: d.online })));
    if (src.kind === 'device' && !devices.some((d) => d.id === src.id)) opts.push({ kind: 'device', id: src.id, name: src.name || src.id, online: false });
    box.innerHTML = `<small class="shopsrclab">${esc(T('இதன் மூலம் கேள்:', 'Listen with:'))}</small>` + opts.map((o) => {
      const sel = o.kind === src.kind && (o.kind === 'phone' || o.id === src.id);
      return `<button class="seg ${sel ? 'on' : ''}" type="button" data-src="${esc(o.kind)}" data-id="${esc(o.id)}" data-name="${esc(o.name)}" aria-pressed="${sel}" ${busy && !sel ? 'disabled' : ''}>${o.kind === 'device' ? `<span class="devdot ${o.online ? 'on' : ''}" aria-hidden="true"></span>` : ''}${esc(o.name)}</button>`;
    }).join('');
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#shopSource [data-src]'); if (!b || globalThis.kShopOn) return;
    setSrc(b.dataset.src === 'device' ? { kind: 'device', id: b.dataset.id, name: b.dataset.name } : { kind: 'phone' });
  });
  globalThis.kDevices = Object.freeze({
    chosen: () => { const s = getSrc(); return s.kind === 'device' && s.id ? { id: s.id, name: (devices.find((d) => d.id === s.id) || s).name || s.id } : null; },
    refresh,
    redraw: renderSource,
  });

  /* ---------- Bluetooth setup (Android app only) ---------- */
  let ble = null;
  try {
    const cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.getPlatform && cap.getPlatform() === 'android') ble = (cap.Plugins && cap.Plugins.BluetoothLe) || (cap.registerPlugin ? cap.registerPlugin('BluetoothLe') : null);   // the remote page has no @capacitor/core, so use the bridge's plugin proxy
  } catch (e) { ble = null; }
  // No Bluetooth plugin (the website, or an app built without it): Chrome on Android and on computers can still talk to
  // the device over Web Bluetooth. Same calls as the plugin, so the setup screen below works unchanged.
  const inApp = (() => { try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (e) { return false; } })();
  if ((!ble || inApp && !(window.Capacitor.Plugins && window.Capacitor.Plugins.BluetoothLe)) && navigator.bluetooth && window.isSecureContext) ble = webBluetooth();
  else if (inApp && !(window.Capacitor.Plugins && window.Capacitor.Plugins.BluetoothLe)) ble = null;   // a proxy for a plugin this app was not built with
  function webBluetooth() {
    let dev = null, chars = {}, watched = false;
    const ls = {};
    const emit = (name, arg) => (ls[name] || []).forEach((f) => { try { f(arg); } catch (e) { /* ignore */ } });
    const hexOf = (dv) => { let h = ''; for (let i = 0; i < dv.byteLength; i++) h += dv.getUint8(i).toString(16).padStart(2, '0'); return h; };
    const bytesOf = (h) => { const b = String(h || ''); const a = new Uint8Array(b.length / 2); for (let i = 0; i < a.length; i++) a[i] = parseInt(b.substr(i * 2, 2), 16); return a; };
    return {
      web: true,
      async initialize() { /* nothing to start: Chrome asks for Bluetooth itself */ },
      async addListener(name, fn) { (ls[name] = ls[name] || []).push(fn); return { remove: async () => { ls[name] = (ls[name] || []).filter((x) => x !== fn); } }; },
      async requestLEScan({ services }) {   // Chrome shows its own list; the owner picks the device there
        dev = await navigator.bluetooth.requestDevice({ filters: [{ services }], optionalServices: services });
        emit('onScanResult', { device: { deviceId: dev.id, name: dev.name }, localName: dev.name, rssi: '' });
        return dev.id;
      },
      async stopLEScan() { /* Chrome's list closes by itself */ },
      async connect({ deviceId }) {
        if (!dev || dev.id !== deviceId) throw new Error(T('சாதனத்தை மீண்டும் தேர்ந்தெடுங்கள்.', 'Pick the device again.'));
        if (!watched) { watched = true; dev.addEventListener('gattserverdisconnected', () => emit(`disconnected|${dev.id}`)); }
        const server = await dev.gatt.connect();
        const svc = await server.getPrimaryService(SVC);
        chars = { status: await svc.getCharacteristic(STATUS), cmd: await svc.getCharacteristic(CMD) };
        chars.status.addEventListener('characteristicvaluechanged', (e) => emit(`notification|${dev.id}|${SVC}|${STATUS}`, { value: hexOf(e.target.value) }));
      },
      async startNotifications() { await chars.status.startNotifications(); },
      async read() { return { value: hexOf(await chars.status.readValue()) }; },
      async write({ value }) { const b = bytesOf(value); if (chars.cmd.writeValueWithResponse) await chars.cmd.writeValueWithResponse(b); else await chars.cmd.writeValue(b); },
      async disconnect() { try { if (dev && dev.gatt.connected) dev.gatt.disconnect(); } catch (e) { /* ignore */ } },
    };
  }
  const toHex = (s) => [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const fromHex = (h) => { const b = String(h || '').replace(/[^0-9a-f]/gi, ''); const a = new Uint8Array(b.length / 2); for (let i = 0; i < a.length; i++) a[i] = parseInt(b.substr(i * 2, 2), 16); return new TextDecoder().decode(a); };
  let conn = null, st = null, scanL = null, notifL = null, discL = null, found = new Map(), wifiFound = [], msg = '';

  function setupHtml() {
    if (!ble) return inApp ? `<p class="note" style="margin:0">${esc(T('இந்த app-இல் Bluetooth அமைப்பு இல்லை. போனில் Chrome-இல் kanakku-shop-mode.vercel.app திறந்து, Settings → மைக் சாதனங்கள் → சாதனத்தை அமை.', 'This app version has no Bluetooth setup. Open kanakku-shop-mode.vercel.app in Chrome on this phone, then Settings → Mic devices → Set up a device.'))}</p>` : '';
    if (!conn) {
      const list = [...found.values()];
      return `<p class="note" style="margin:0 0 8px">${esc(T('சாதனத்தை ஆஃப் செய்து ஆன் செய்யுங்கள், பிறகு 45 வினாடிக்குள் “தேடு” தட்டுங்கள்.', 'Turn the device off and on, then tap Scan within 45 seconds.'))}</p>
        <button class="btn tur" id="devScan" type="button">${esc(T('தேடு', 'Scan'))}</button>
        <div class="devfound">${list.map((d) => `<button class="btn" type="button" data-conn="${esc(d.deviceId)}">${esc(d.name || d.deviceId)} <small>${esc(d.rssi || '')} dBm</small></button>`).join('')}</div>`;
    }
    const s = st || {};
    const w = s.wifi || {};
    const nets = Array.isArray(s.nets) ? s.nets : [];
    return `<div class="devconn"><b>${esc(s.name || conn.name)}</b> <small>${esc(s.id || '')}</small>
      <button class="btn" id="devDisc" type="button">${esc(T('துண்டி', 'Disconnect'))}</button></div>
      <div class="devstat"><small>
        Wi-Fi: ${w.ok ? `${esc(w.ssid)} · ${esc(sig(w.rssi))}` : esc(T('இணைக்கவில்லை', 'not connected'))} ·
        ${esc(bat(s.bat && s.bat.pct))} · ${esc(T('மைக்', 'mic'))} ${s.mic === false ? '✗' : '✓'} ·
        ${esc(T('சர்வர்', 'server'))} ${s.server && s.server.ok ? '✓' : '✗'} (${esc(T('அனுப்பியது', 'sent'))} ${esc(s.server ? s.server.sent : 0)}, ${esc(T('தோல்வி', 'failed'))} ${esc(s.server ? s.server.failed : 0)})
      </small><br><small class="devurl">${esc(s.server ? s.server.url : '')}</small></div>
      <h4>${esc(T('சேமித்த Wi-Fi', 'Saved Wi-Fi'))}</h4>
      ${nets.map((n) => `<div class="devnet"><span>${esc(n)}</span><button class="btn" type="button" data-rmwifi="${esc(n)}">${esc(T('நீக்கு', 'Remove'))}</button></div>`).join('') || `<small>${esc(T('ஒன்றும் இல்லை', 'None'))}</small>`}
      <form id="devWifi" class="devform" autocomplete="off">
        <input name="ssid" list="devWifiList" placeholder="${esc(T('Wi-Fi பெயர்', 'Wi-Fi name'))}" maxlength="32" required>
        <datalist id="devWifiList">${wifiFound.map((n) => `<option value="${esc(n.ssid)}">`).join('')}</datalist>
        <input name="pass" type="password" placeholder="${esc(T('கடவுச்சொல்', 'Password'))}" maxlength="64">
        <button class="btn" type="button" id="devWifiScan">${esc(T('அருகிலுள்ள Wi-Fi', 'Nearby Wi-Fi'))}</button>
        <button class="btn tur" type="submit">${esc(T('சேர்', 'Add'))}</button>
      </form>
      ${wifiFound.length ? `<div class="devfound">${wifiFound.map((n) => `<button class="btn" type="button" data-pickwifi="${esc(n.ssid)}">${esc(n.ssid)} <small>${esc(sig(n.rssi))}${n.open ? '' : ' 🔒'}</small></button>`).join('')}</div>` : ''}
      <form id="devName" class="devform" autocomplete="off">
        <input name="name" placeholder="${esc(T('பெயர் (எ.கா. Pendant A)', 'Name (e.g. Pendant A)'))}" maxlength="20" value="${esc(s.name || '')}" required>
        <button class="btn" type="submit">${esc(T('பெயர் மாற்று', 'Rename'))}</button>
      </form>
      <div class="devform">
        <button class="btn tur" type="button" id="devUseServer">${esc(T('இந்த app-இன் சர்வரைப் பயன்படுத்து', 'Use this app\'s server'))}</button>
        <button class="btn" type="button" id="devReboot">${esc(T('மறுதொடக்கம்', 'Reboot'))}</button>
      </div>`;
  }
  function renderSetup() {
    const box = $('#devSetup'); if (!box) return;
    // Status arrives every 3 s: keep what the owner is typing and where the cursor is.
    const keep = [...box.querySelectorAll('input')].map((i) => [i.form && i.form.id, i.name, i.value, i === document.activeElement]);
    box.innerHTML = setupHtml() + (msg ? `<p class="devmsg">${esc(msg)}</p>` : '');
    for (const [f, n, v, focus] of keep) { const i = box.querySelector(`form#${f} input[name="${n}"]`); if (i) { if (n !== 'name' || v) i.value = v; if (focus) i.focus(); } }
    const btn = $('#devSetupBtn'); if (btn) btn.hidden = !ble && !inApp;
  }
  const say = (m) => { msg = m; renderSetup(); };

  async function scan() {
    if (ble.web) {
      try { say(T('Chrome பட்டியலில் சாதனத்தைத் தேர்ந்தெடுங்கள்…', "Pick the device in Chrome's list…")); const id = await ble.requestLEScan({ services: [SVC] }); await connect(id); }
      catch (e) { say(e && e.name === 'NotFoundError' ? T('சாதனம் தேர்ந்தெடுக்கப்படவில்லை. அதை ஆஃப்/ஆன் செய்து மீண்டும் முயலுங்கள்.', 'No device picked. Turn it off and on, then try again.') : String((e && e.message) || e)); }
      return;
    }
    try {
      await ble.initialize({ androidNeverForLocation: true });
      found = new Map(); say(T('தேடுகிறது…', 'Scanning…'));
      if (scanL) await scanL.remove();
      scanL = await ble.addListener('onScanResult', (r) => { const d = r.device || {}; found.set(d.deviceId, { deviceId: d.deviceId, name: r.localName || d.name, rssi: r.rssi }); renderSetup(); });
      await ble.requestLEScan({ services: [SVC] });
      setTimeout(async () => { try { await ble.stopLEScan(); } catch (e) { /* ignore */ } say(found.size ? '' : T('சாதனம் கிடைக்கவில்லை. அதை ஆஃப்/ஆன் செய்து மீண்டும் தேடுங்கள்.', 'No device found. Turn it off and on, then scan again.')); }, 8000);
    } catch (e) { say(String((e && e.message) || e)); }
  }
  async function connect(id) {
    try {
      try { await ble.stopLEScan(); } catch (e) { /* ignore */ }
      say(T('இணைக்கிறது…', 'Connecting…'));
      if (discL) await discL.remove();
      discL = await ble.addListener(`disconnected|${id}`, () => { conn = null; st = null; wifiFound = []; say(T('சாதனம் துண்டிக்கப்பட்டது.', 'Device disconnected.')); });
      await ble.connect({ deviceId: id, timeout: 10000 });
      conn = { id, name: (found.get(id) || {}).name || id };
      if (notifL) await notifL.remove();
      notifL = await ble.addListener(`notification|${id}|${SVC}|${STATUS}`, (ev) => onMsg(fromHex(ev && ev.value)));
      await ble.startNotifications({ deviceId: id, service: SVC, characteristic: STATUS });
      try { const r = await ble.read({ deviceId: id, service: SVC, characteristic: STATUS }); onMsg(fromHex(r && r.value)); } catch (e) { /* status comes by notification too */ }
      say(T('இணைந்தது.', 'Connected.'));
    } catch (e) { conn = null; say(String((e && e.message) || e)); }
  }
  function onMsg(text) {
    let m; try { m = JSON.parse(text); } catch (e) { return; }
    if (m.t === 'status') { st = m; renderSetup(); }
    else if (m.t === 'scan_item') { if (m.ssid && !wifiFound.some((n) => n.ssid === m.ssid)) wifiFound.push(m); renderSetup(); }
    else if (m.t === 'scan_done') { wifiFound.sort((a, b) => b.rssi - a.rssi); say(T(`${m.count} Wi-Fi கிடைத்தது.`, `Found ${m.count} Wi-Fi networks.`)); }
    else if (m.t === 'ack') { say(`${m.ok ? '✓' : '✗'} ${m.cmd}: ${m.msg || ''}`); if (m.ok) send({ cmd: 'status' }, true); }
  }
  async function send(obj, quiet) {
    if (!conn) return;
    try {
      await ble.write({ deviceId: conn.id, service: SVC, characteristic: CMD, value: toHex(JSON.stringify(obj)) });
      if (!quiet) say(T('அனுப்பியது…', 'Sent…'));
    } catch (e) { say(String((e && e.message) || e)); }
  }
  async function disconnect() {
    if (!conn) return;
    const id = conn.id; conn = null; st = null; wifiFound = [];
    try { await ble.disconnect({ deviceId: id }); } catch (e) { /* ignore */ }
    say('');
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'devSetupBtn') { const box = $('#devSetup'); box.hidden = !box.hidden; renderSetup(); return; }
    if (!ble) return;
    if (t.id === 'devScan') scan();
    else if (t.dataset.conn) connect(t.dataset.conn);
    else if (t.id === 'devDisc') disconnect();
    else if (t.id === 'devWifiScan') { wifiFound = []; send({ cmd: 'scan' }); }
    else if (t.dataset.pickwifi) { const f = $('#devWifi'); if (f) { f.ssid.value = t.dataset.pickwifi; f.pass.focus(); } }
    else if (t.dataset.rmwifi) send({ cmd: 'remove_wifi', ssid: t.dataset.rmwifi });
    else if (t.id === 'devReboot') send({ cmd: 'reboot' });
    else if (t.id === 'devUseServer') {
      if (!deviceKey) { say(T('சர்வரில் DEVICE_KEY அமைக்கப்படவில்லை.', 'DEVICE_KEY is not set on the server.')); return; }
      send({ cmd: 'set_server', url: location.origin + uploadPath, key: deviceKey });
    }
  });
  document.addEventListener('submit', (e) => {
    if (e.target.id === 'devWifi') { e.preventDefault(); send({ cmd: 'add_wifi', ssid: e.target.ssid.value.trim(), pass: e.target.pass.value }); e.target.pass.value = ''; }
    else if (e.target.id === 'devName') { e.preventDefault(); send({ cmd: 'set_name', name: e.target.name.value.trim() }); }
  });
  // Leaving Settings or the app: let go of the device so it goes back to uploading audio.
  document.addEventListener('visibilitychange', () => { if (document.hidden) disconnect(); });
  document.addEventListener('kanakku:page', (e) => { if (e.detail !== 'settings') disconnect(); if (e.detail === 'shop' || e.detail === 'settings') refresh(); });

  /* ---------- start ---------- */
  function init() {
    renderSetup(); refresh();
    listTimer = setInterval(() => { if (!document.hidden) refresh(); }, 10000);
    new MutationObserver(() => { renderList(); renderSource(); renderSetup(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
