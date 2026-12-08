// Shared security checks for every Kanakku server function.
// The Sarvam key lives only in the SARVAM_API_KEY environment variable
// (Netlify site settings, or the .env file used by docker compose). Never in code.
import { getStore } from "@netlify/blobs";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { kvOn, kvUnder } from "./kv.mjs";

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export const fail = (status, message) => json(status, { error: message });
export const ok = (body) => json(200, body);

export function apiKey() {
  const k = (globalThis.Netlify?.env?.get("SARVAM_API_KEY") ?? process.env.SARVAM_API_KEY) || "";
  return k.trim();
}

// Optional second speech engine: Google Gemini. Its key lives only in GEMINI_API_KEY.
export function geminiKey() {
  const k = (globalThis.Netlify?.env?.get("GEMINI_API_KEY") ?? process.env.GEMINI_API_KEY) || "";
  return k.trim();
}
export const envStr = (name, dflt) => {
  const v = globalThis.Netlify?.env?.get(name) ?? process.env[name];
  return typeof v === "string" && v.trim() ? v.trim() : dflt;
};

const envNum = (name, dflt) => {
  const v = Number(globalThis.Netlify?.env?.get(name) ?? process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : dflt;
};

// Only our own website may call these endpoints.
function sameOrigin(req) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    const o = new URL(origin), self = new URL(req.url);
    if (o.host === self.host) return true;
    const extra = (globalThis.Netlify?.env?.get("ALLOWED_ORIGINS") ?? process.env.ALLOWED_ORIGINS ?? "")
      .split(",").map((s) => s.trim()).filter(Boolean);
    return extra.includes(o.origin);
  } catch {
    return false;
  }
}

const onNetlify = () => Boolean(globalThis.Netlify);

// Daily spending cap per kind of call (stt, ai, tts). Stops anyone draining the credits.
// On Netlify the count is kept in Netlify Blobs; in Docker / local runs it is kept in memory.
const memoryUsage = new Map();
export async function underDailyCap(kind, limit) {
  const day = new Date().toISOString().slice(0, 10);
  const key = `${day}-${kind}`;
  if (kvOn()) return kvUnder(`cap:${key}`, limit, 2 * 86400);   // Redis connected: one strict count shared by every server copy
  if (!onNetlify()) {
    for (const k of memoryUsage.keys()) if (!k.startsWith(day)) memoryUsage.delete(k);
    const used = memoryUsage.get(key) || 0;
    if (used >= limit) return false;
    memoryUsage.set(key, used + 1);
    return true;
  }
  const store = getStore({ name: "kanakku-usage", consistency: "strong" });
  const used = (await store.get(key, { type: "json" })) || 0;
  if (used >= limit) return false;
  await store.setJSON(key, used + 1);
  return true;
}

// Which AI engine runs every voice step. Default: Gemini when GEMINI_API_KEY is set, otherwise Sarvam.
// AI_PROVIDER=sarvam switches back to Sarvam (kept in the code, switched off by default).
export const provider = () => {
  const p = envStr("AI_PROVIDER", "").toLowerCase();
  if (p === "sarvam" || p === "gemini") return p;
  return geminiKey() ? "gemini" : "sarvam";
};
export const useGemini = () => provider() === "gemini";

// True when the chosen engine's key is configured. Used by /api/status so the page can show
// a friendly "key not set" message instead of failing.
export const voiceReady = () => Boolean(useGemini() ? geminiKey() : apiKey());

// ---------- login (optional) ----------
// Accounts come ONLY from the APP_USERS environment variable, e.g.  APP_USERS="seller1:pass1,judge:pass2"
// (never stored in the code). When APP_USERS is empty (default for Docker), there is no login screen.
export function users() {
  const raw = envStr("APP_USERS", "");
  return raw.split(",").map((p) => p.trim()).filter(Boolean).map((p) => {
    const i = p.indexOf(":");
    return i > 0 ? { name: p.slice(0, i).trim(), pass: p.slice(i + 1) } : null;
  }).filter((u) => u && u.name && u.pass);
}
export const loginOn = () => users().length > 0 || kvOn();   // owners' own accounts (Redis) also turn the login on
const sha = (x) => createHash("sha256").update(String(x)).digest();
const sessionSecret = () => sha(envStr("SESSION_SECRET", "") || ("kanakku|" + envStr("APP_USERS", "") + "|" + geminiKey() + "|" + apiKey()));
const b64 = (x) => Buffer.from(x).toString("base64url");
const sign = (payload) => createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
export const SESSION_DAYS = 7;

// Checks a username and password in constant time. Returns the account name or null.
export function checkLogin(name, pass) {
  let found = null;
  for (const u of users()) {
    const okName = timingSafeEqual(sha(String(name).toLowerCase()), sha(u.name.toLowerCase()));
    const okPass = timingSafeEqual(sha(pass), sha(u.pass));
    if (okName && okPass) found = u.name;
  }
  return found;
}
export function makeSession(name, phoneAccount = false) {
  const payload = b64(JSON.stringify({ u: name, e: Date.now() + SESSION_DAYS * 864e5, ...(phoneAccount ? { p: 1 } : {}) }));
  return `${payload}.${sign(payload)}`;
}
export function sessionUser(req) {
  const m = /(?:^|;\s*)kk_s=([A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+)/.exec(req.headers.get("cookie") || "");
  if (!m) return null;
  const [payload, sig] = m[1].split(".");
  const good = sign(payload);
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const x = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (!x || typeof x.u !== "string" || !(x.e > Date.now())) return null;
    if (x.p === 1 && /^[6-9]\d{9}$/.test(x.u)) return x.u;   // an owner's own phone account (signed by the server, can't be forged)
    return users().some((u) => u.name === x.u) ? x.u : null;   // removed accounts stop working at once
  } catch { return null; }
}
export function sessionCookie(req, value, maxAge) {
  const https = new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
  return `kk_s=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${https ? "; Secure" : ""}`;
}
export function clientIp(req) {
  return (req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "?").split(",")[0].trim().slice(0, 64);
}
export const sameSite = (req) => sameOrigin(req);

// Runs every check. Returns a Response if the request must be refused, otherwise null.
export async function guard(req, kind, defaultCap) {
  if (req.method !== "POST") return fail(405, "Method not allowed");
  if (!sameOrigin(req)) return fail(403, "Forbidden");
  if (loginOn() && !sessionUser(req)) return fail(401, "Please log in.");
  if (!voiceReady()) return fail(503, "Voice key not set (GEMINI_API_KEY). Typing still works.");
  const cap = envNum(`DAILY_CAP_${kind.toUpperCase()}`, defaultCap);
  try {
    if (!(await underDailyCap(kind, cap))) return fail(429, "Daily limit reached. Please try again tomorrow.");
  } catch {
    return fail(503, "Usage check unavailable");
  }
  return null;
}

// Calls Sarvam with a time limit. Never forwards Sarvam's raw error text to the browser.
export async function sarvam(path, init) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch(`https://api.sarvam.ai${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { ...(init.headers || {}), "api-subscription-key": apiKey() },
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch {}
    return { status: res.status, data };
  } catch {
    return { status: 504, data: null };
  } finally {
    clearTimeout(t);
  }
}

// Calls Google Gemini generateContent with a time limit. The key goes in a header, never the URL.
// Speed: asks for the least thinking the model accepts ("minimal", else "low", else its default),
// remembers which setting worked, and skips a model for 10 minutes after it says "limit reached".
const thinkOk = new Map();      // model -> "minimal" | "low" | "none"
const resting = new Map();      // model -> time it may be tried again
export async function gemini(model, body, ms = 15000) {
  if (!/^[a-z0-9.\-]{3,60}$/.test(model)) return { status: 400, data: null };
  if ((resting.get(model) || 0) > Date.now()) return { status: 429, data: null };
  const levels = /tts/.test(model) || body.generationConfig?.thinkingConfig ? ["none"]
    : thinkOk.has(model) ? [thinkOk.get(model)] : ["minimal", "low", "none"];
  let r = { status: 400, data: null };
  for (const lv of levels) {
    const b = lv === "none" ? body : { ...body, generationConfig: { ...(body.generationConfig || {}), thinkingConfig: { thinkingLevel: lv } } };
    r = await geminiCall(model, b, ms);
    if (r.status !== 400) { if (r.status === 200) thinkOk.set(model, lv); break; }
  }
  if (r.status === 429 || r.status === 404 || r.status === 403) resting.set(model, Date.now() + 10 * 60 * 1000);
  return r;
}
async function geminiCall(model, body, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", "x-goog-api-key": geminiKey() },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch {}
    return { status: res.status, data };
  } catch {
    return { status: 504, data: null };
  } finally {
    clearTimeout(t);
  }
}

export const clampNum = (x, min = 0, max = 1e7) => {
  if (x === null || x === undefined || x === "") return null;
  const n = Number(x);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};
export const cleanStr = (x, n = 60) =>
  typeof x === "string" ? x.replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, n) : "";
