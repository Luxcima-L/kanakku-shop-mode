// Kanakku mic devices (the counter "Main" board and the pendants). See hardware/PROTOCOL.md.
//
//   POST /api/device/audio   from a DEVICE: one 15 s piece of raw 16 kHz 16-bit mono PCM, checked with X-Device-Key.
//                            Always saves the device's status (name, battery, signal). The audio is kept only while
//                            a phone has Shop Mode on for that device, and only until the phone picks it up (max 10 min).
//   POST /api/device/list    from the APP: every device with online / battery / signal.
//   POST /api/device/remove  from the APP: {device}. Removes an OFFLINE device from the list (an online one would
//                            come back at its next check-in, so it is refused).
//   POST /api/device/shop    from the APP: {mode:"start"|"next"|"stop", device}. "next" joins the waiting pieces into
//                            ~30 s, runs them through the same Gemini listener as phone Shop Mode, deletes the audio,
//                            and returns pieces shaped like /api/shop-listen's answer.
//
// Storage: Upstash Redis when it is connected (Vercel), otherwise memory (Docker / local test).
import { timingSafeEqual, createHash } from "node:crypto";
import { fail, ok, cleanStr, envStr, sameSite, loginOn, sessionUser, voiceReady, underDailyCap } from "../lib/guard.mjs";
import { kv, kvOn } from "../lib/kv.mjs";
import { SHOP_LISTEN, askGeminiJson, cleanItems, cleanTalk, backedByHeard } from "./shop-listen.mjs";

const RATE = 16000;
const PIECE_BYTES = RATE * 2 * 15;          // one device upload
const MAX_BYTES = PIECE_BYTES + 64_000;
const ONLINE_MS = 40_000;
const SHOP_TTL = 4 * 3600;                  // a device Shop Mode session ends by itself after 4 h without the phone
const QUEUE_TTL = 600;                      // waiting audio is deleted after 10 min even if no phone picks it up
const QUEUE_MAX = 8;                        // ~2 min of audio at most
const VOICE_RMS = 900;                      // same level that lights the device's green LED bright

// ---------- storage: Redis or memory ----------
const mem = { info: new Map(), shop: new Map(), q: new Map() };
const now = () => Date.now();
const store = {
  async setInfo(id, info) {
    if (!kvOn()) { mem.info.set(id, info); return; }
    await kv("SET", `dev:info:${id}`, JSON.stringify(info), "EX", 7 * 86400);
    await kv("SADD", "dev:ids", id);
  },
  async allInfo() {
    if (!kvOn()) return [...mem.info.values()];
    const ids = (await kv("SMEMBERS", "dev:ids")) || [];
    if (!ids.length) return [];
    const raw = (await kv("MGET", ...ids.map((i) => `dev:info:${i}`))) || [];
    return raw.map((r) => { try { return JSON.parse(r); } catch { return null; } }).filter(Boolean);
  },
  async shopOn(id) {
    if (!kvOn()) return (mem.shop.get(id) || 0) > now();
    return Boolean(await kv("EXISTS", `dev:shop:${id}`));
  },
  async setShop(id, on) {
    if (!kvOn()) { if (on) mem.shop.set(id, now() + SHOP_TTL * 1000); else mem.shop.delete(id); mem.q.delete(id); return; }
    if (on) await kv("SET", `dev:shop:${id}`, "1", "EX", SHOP_TTL); else await kv("DEL", `dev:shop:${id}`);
    await kv("DEL", `dev:q:${id}`);
  },
  async touch(id) {   // the phone is still polling: keep the session alive
    if (!kvOn()) { if (mem.shop.has(id)) mem.shop.set(id, now() + SHOP_TTL * 1000); return; }
    await kv("EXPIRE", `dev:shop:${id}`, SHOP_TTL);
  },
  async push(id, piece) {
    if (!kvOn()) { const q = mem.q.get(id) || []; q.push(piece); mem.q.set(id, q.slice(-QUEUE_MAX)); return; }
    await kv("RPUSH", `dev:q:${id}`, JSON.stringify(piece));
    await kv("LTRIM", `dev:q:${id}`, -QUEUE_MAX, -1);
    await kv("EXPIRE", `dev:q:${id}`, QUEUE_TTL);
  },
  async take(id, n) {
    if (!kvOn()) { const q = mem.q.get(id) || []; const out = q.splice(0, n); return { got: out, left: q.length }; }
    const len = Number(await kv("LLEN", `dev:q:${id}`)) || 0;
    if (!len) return { got: [], left: 0 };
    const raw = (await kv("LPOP", `dev:q:${id}`, Math.min(n, len))) || [];
    const got = (Array.isArray(raw) ? raw : [raw]).map((r) => { try { return JSON.parse(r); } catch { return null; } }).filter(Boolean);
    return { got, left: Math.max(0, len - got.length) };
  },
  async remove(id) {
    if (!kvOn()) { mem.info.delete(id); mem.shop.delete(id); mem.q.delete(id); return; }
    await kv("DEL", `dev:info:${id}`, `dev:shop:${id}`, `dev:q:${id}`);
    await kv("SREM", "dev:ids", id);
  },
  async info(id) {
    if (!kvOn()) return mem.info.get(id) || null;
    try { return JSON.parse(await kv("GET", `dev:info:${id}`)); } catch { return null; }
  },
  async waiting(id) {
    if (!kvOn()) return (mem.q.get(id) || []).length;
    return Number(await kv("LLEN", `dev:q:${id}`)) || 0;
  },
};

// ---------- audio helpers ----------
// Seconds (in 0.2 s steps) where someone was speaking at least as loud as the device's "voice" level.
function voicedSteps(pcm) {
  const step = RATE / 5, n = Math.floor(pcm.length / 2 / step);
  let voiced = 0;
  for (let s = 0; s < n; s++) {
    let sq = 0;
    for (let i = 0; i < step; i++) { const v = pcm.readInt16LE((s * step + i) * 2); sq += v * v; }
    if (Math.sqrt(sq / step) > VOICE_RMS) voiced++;
  }
  return voiced;
}
function wav(pcm) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
const sha = (x) => createHash("sha256").update(String(x)).digest();
const keyOk = (given) => {
  const want = envStr("DEVICE_KEY", "");
  return Boolean(want) && timingSafeEqual(sha(given || ""), sha(want));
};
const cleanId = (x) => String(x || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 24);
const num = (x, lo, hi, d) => { if (x == null || x === "") return d; const v = Number(x); return Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v) : d; };

// ---------- device upload ----------
async function upload(req) {
  if (req.method !== "POST") return fail(405, "Method not allowed");
  if (!envStr("DEVICE_KEY", "")) return fail(503, "DEVICE_KEY is not set on the server.");
  const h = req.headers;
  if (!keyOk(h.get("x-device-key"))) return fail(401, "bad device key");
  const id = cleanId(h.get("x-device-id"));
  if (!id) return fail(400, "X-Device-Id missing");
  const len = Number(h.get("content-length") || 0);
  if (len > MAX_BYTES) return fail(413, "Piece too long.");
  const pcm = Buffer.from(await req.arrayBuffer());
  if (pcm.length > MAX_BYTES || pcm.length % 2) return fail(400, "Bad audio");
  const seq = num(h.get("x-chunk-seq"), 0, 1e9, 0);
  const info = {
    id, name: cleanStr(h.get("x-device-name") || "", 20) || id, board: cleanStr(h.get("x-board") || "", 20),
    fw: cleanStr(h.get("x-fw") || "", 12), battery_pct: num(h.get("x-battery-pct"), -1, 100, -1),
    rssi: num(h.get("x-rssi"), -127, 0, 0), dropped_bytes: num(h.get("x-dropped-bytes"), 0, 1e9, 0),
    last_seq: seq, last_seen: now(),
  };
  let listen = false;
  try {
    await store.setInfo(id, info);
    listen = await store.shopOn(id);
    if (pcm.length && listen) {
      await store.push(id, { t: now() - Math.round((pcm.length / 2 / RATE) * 1000), seq, voiced: voicedSteps(pcm), b64: pcm.toString("base64") });
    }
  } catch { return fail(503, "Storage unavailable"); }
  // X-Listen tells the device whether to send audio: 0 = nobody picked it in Shop Mode, so it only checks in
  // (empty uploads) and saves the server and the Wi-Fi; 1 = stream audio.
  const res = ok({ ok: true, seq, listen });
  res.headers.set("X-Listen", listen ? "1" : "0");
  return res;
}

// ---------- app side ----------
async function app(req, action) {
  if (req.method !== "POST") return fail(405, "Method not allowed");
  if (!sameSite(req)) return fail(403, "Forbidden");
  if (loginOn() && !sessionUser(req)) return fail(401, "Please log in.");
  let body = {};
  try { body = await req.json(); } catch { /* list needs no body */ }

  if (action === "list") {
    const list = (await store.allInfo().catch(() => [])).map((d) => ({ ...d, online: now() - d.last_seen < ONLINE_MS }));
    list.sort((a, b) => b.last_seen - a.last_seen);
    // The device key goes only to a logged-in owner, so the app can point a device at this server over Bluetooth.
    // On a protected Vercel preview, devices need the "Protection Bypass for Automation" secret in their URL.
    const bypass = envStr("VERCEL_AUTOMATION_BYPASS_SECRET", "");
    return ok({ devices: list, devkey: envStr("DEVICE_KEY", ""), uploadPath: "/api/device/audio" + (bypass ? `?x-vercel-protection-bypass=${encodeURIComponent(bypass)}` : "") });
  }
  if (action === "remove") {
    const rid = cleanId(body?.device);
    if (!rid) return fail(400, "Choose a device.");
    try {
      const d = await store.info(rid);
      if (d && now() - d.last_seen < ONLINE_MS) return fail(409, "This device is online. Switch it off first, then remove it.");
      if (await store.shopOn(rid)) return fail(409, "Shop Mode is using this device. Turn Shop Mode off first.");
      await store.remove(rid);
      return ok({ ok: true });
    } catch { return fail(503, "Storage unavailable"); }
  }
  if (action !== "shop") return fail(404, "Not found");
  const id = cleanId(body?.device);
  if (!id) return fail(400, "Choose a device.");
  const mode = String(body?.mode || "");
  try {
    if (mode === "start") { await store.setShop(id, true); return ok({ ok: true }); }
    if (mode === "stop") { await store.setShop(id, false); return ok({ ok: true }); }
    if (mode !== "next") return fail(400, "Bad mode");
    if (!(await store.shopOn(id))) return ok({ pieces: [], running: false });
    await store.touch(id);
    const flush = Boolean(body?.flush);
    if ((await store.waiting(id)) < (flush ? 1 : 2)) return ok({ pieces: [], running: true });
    const { got, left } = await store.take(id, 2);
    if (!got.length) return ok({ pieces: [], running: true });
    const t = got[0].t;
    const piece = { t };
    const voiced = got.reduce((a, g) => a + (g.voiced || 0), 0);
    if (voiced < 5) return ok({ pieces: [{ ...piece, note: "quiet" }], running: true, left });   // under 1 s of voice: Gemini is not asked
    if (!voiceReady()) return ok({ pieces: [{ ...piece, error: "Voice key not set" }], running: true, left });
    if (!(await underDailyCap("shop", Number(envStr("DAILY_CAP_SHOP", "1500")) || 1500))) return fail(429, "Daily limit reached. Please try again tomorrow.");
    const pcm = Buffer.concat(got.map((g) => Buffer.from(g.b64, "base64")));
    let products = [];
    try {
      products = (Array.isArray(body?.products) ? body.products : []).slice(0, 60).map((p) => ({
        name: cleanStr(p?.name, 40), cost: Number(p?.cost) || null, price: Number(p?.price) || null, mrp: Number(p?.mrp) || null,
      })).filter((p) => p.name);
    } catch { products = []; }
    const previous = cleanStr(String(body?.previous || ""), 1200);
    const known = products.length
      ? products.map((p) => `${p.name}${p.price ? ` sells ${p.price}` : ""}${p.cost ? ` costs ${p.cost}` : ""}${p.mrp ? ` MRP ${p.mrp}` : ""}`).join("; ")
      : "none yet";
    const g = await askGeminiJson(SHOP_LISTEN, [
      { text: `Owner's known products: ${known}` },
      { text: previous ? `Heard in the PREVIOUS piece (context only): ${previous}` : "This is the first piece." },
      { inline_data: { mime_type: "audio/wav", data: wav(pcm).toString("base64") } },
    ], 2500);
    if (!g) return ok({ pieces: [{ ...piece, error: "Gemini could not listen to this piece." }], running: true, left });
    const heard = cleanStr(String(g.x?.heard || ""), 4000);
    const language = cleanStr(String(g.x?.language || ""), 10);
    const nothing = !heard || language === "none";
    return ok({
      pieces: [{ ...piece, heard, items: nothing ? [] : backedByHeard(cleanItems(g.x?.items), heard), talk: nothing ? [] : cleanTalk(g.x?.talk) }],
      running: true, left, by: g.model,
    });
  } catch {
    return fail(503, "Storage unavailable");
  }
}

// /api/device/<action>  (on Vercel it arrives through a rewrite as /api/shop-listen?device=<action>)
export function deviceAction(req) {
  const u = new URL(req.url);
  const m = /\/api\/device\/([a-z]+)\/?$/.exec(u.pathname);
  return (m && m[1]) || u.searchParams.get("device") || "";
}
export default async (req) => {
  const action = deviceAction(req);
  if (action === "audio") return upload(req);
  return app(req, action);
};

export const config = { path: "/api/device/*" };
