// Kanakku (கணக்கு) — standalone server for Docker and local runs.
// © 2026 Luxcima L. All rights reserved.
//
// On Netlify the same API code runs as Netlify Functions. This file lets anyone start
// the whole app with one command (`docker compose up`) without Netlify:
//   • serves the website from ./public with the same security headers as Netlify
//   • runs /api/status, /api/stt, /api/understand, /api/reply and /api/tts using the SAME handlers
//   • starts and shows the main screen even when GEMINI_API_KEY is not set
//     (voice then shows a "key not set" message; typing works with the on-device parser)

import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, normalize, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";

import stt, { config as sttCfg } from "./netlify/functions/stt.mjs";
import understand, { config as aiCfg } from "./netlify/functions/understand.mjs";
import tts, { config as ttsCfg } from "./netlify/functions/tts.mjs";
import status from "./netlify/functions/status.mjs";
import { voiceReady, provider } from "./netlify/lib/guard.mjs";
import reply, { config as replyCfg } from "./netlify/functions/reply.mjs";
import login from "./netlify/functions/login.mjs";
import signup from "./netlify/functions/signup.mjs";
import sync from "./netlify/functions/sync.mjs";
import shopStory from "./netlify/functions/shop-story.mjs";
import liveToken, { config as liveCfg } from "./netlify/functions/live-token.mjs";
import shopListen, { config as shopCfg } from "./netlify/functions/shop-listen.mjs";
import shopSummary, { config as shopSumCfg } from "./netlify/functions/shop-summary.mjs";
import device from "./netlify/functions/device.mjs";

const ROOT = fileURLToPath(new URL("./public/", import.meta.url));
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || "0.0.0.0";
const MAX_BODY = 2_000_000; // bytes; the STT handler itself allows 1.5 MB of audio

// API routes, with the same per-visitor limits as the Netlify config.
const ROUTES = {
  "/api/status": { handler: status, limit: 60 },
  "/api/stt": { handler: stt, limit: sttCfg.rateLimit.windowLimit },
  "/api/understand": { handler: understand, limit: aiCfg.rateLimit.windowLimit },
  "/api/tts": { handler: tts, limit: ttsCfg.rateLimit.windowLimit },
  "/api/reply": { handler: reply, limit: replyCfg.rateLimit.windowLimit },
  "/api/login": { handler: login, limit: 20 },
  "/api/signup": { handler: signup, limit: 10 },
  "/api/sync": { handler: sync, limit: 60 },
  "/api/shop-story": { handler: shopStory, limit: 20 },
  "/api/logout": { handler: login, limit: 20 },
  "/api/live-token": { handler: liveToken, limit: liveCfg.rateLimit.windowLimit },
  "/api/shop-listen": { handler: shopListen, limit: shopCfg.rateLimit.windowLimit },
  "/api/shop-summary": { handler: shopSummary, limit: shopSumCfg.rateLimit.windowLimit },
  "/api/device/audio": { handler: device, limit: 30 },
  "/api/device/list": { handler: device, limit: 60 },
  "/api/device/shop": { handler: device, limit: 60 },
  "/api/device/remove": { handler: device, limit: 30 },
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// ---------- security headers (read from public/_headers so Netlify and Docker match) ----------
async function loadHeaders() {
  const rules = [];
  let cur = null;
  try {
    const text = await readFile(join(ROOT, "_headers"), "utf8");
    for (const raw of text.split("\n")) {
      const line = raw.replace(/\r$/, "");
      if (!line.trim() || line.trim().startsWith("#")) continue;
      if (!/^\s/.test(line)) { cur = { pattern: line.trim(), headers: [] }; rules.push(cur); continue; }
      const i = line.indexOf(":");
      if (cur && i > 0) cur.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    }
  } catch { /* no _headers file: fall back to the minimum below */ }
  return rules;
}
const HEADER_RULES = await loadHeaders();

function matches(pattern, path) {
  if (pattern.endsWith("*")) return path.startsWith(pattern.slice(0, -1));
  return pattern === path;
}

// Plain http (e.g. http://localhost) must not force https, or the page would not load.
function securityHeaders(path, isHttps) {
  const out = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
  };
  for (const r of HEADER_RULES) if (matches(r.pattern, path)) for (const [k, v] of r.headers) out[k] = v;
  if (!isHttps) {
    delete out["Strict-Transport-Security"];
    if (out["Content-Security-Policy"]) {
      out["Content-Security-Policy"] = out["Content-Security-Policy"]
        .split(";").map((s) => s.trim()).filter((s) => s && s !== "upgrade-insecure-requests").join("; ");
    }
  }
  return out;
}

// ---------- simple per-visitor rate limit (requests per minute, per IP and route) ----------
const hits = new Map();
function allowed(ip, route, limit) {
  const now = Date.now();
  const key = `${ip}|${route}`;
  const recent = (hits.get(key) || []).filter((t) => now - t < 60_000);
  if (recent.length >= limit) { hits.set(key, recent); return false; }
  recent.push(now);
  hits.set(key, recent);
  return true;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) if (!v.some((t) => now - t < 60_000)) hits.delete(k);
}, 60_000).unref();

// ---------- helpers ----------
function send(res, code, body, headers = {}) {
  res.writeHead(code, headers);
  res.end(body);
}
const jsonError = (res, code, message, headers) =>
  send(res, code, JSON.stringify({ error: message }), {
    ...headers, "content-type": "application/json", "cache-control": "no-store",
  });

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error("too large"), { code: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

// Turns a Node request into a standard web Request, so the Netlify handlers run unchanged.
async function toWebRequest(req, isHttps) {
  const proto = isHttps ? "https" : "http";
  const url = new URL(req.url, `${proto}://${req.headers.host || `localhost:${PORT}`}`);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v)) v.forEach((x) => headers.append(k, x));
    else if (v !== undefined) headers.set(k, v);
  }
  const hasBody = !["GET", "HEAD"].includes(req.method);
  return new Request(url, { method: req.method, headers, body: hasBody ? await readBody(req) : undefined });
}

async function serveApi(req, res, path, route, isHttps, ip) {
  const sec = securityHeaders(path, isHttps);
  if (!allowed(ip, path, route.limit)) return jsonError(res, 429, "Too many requests. Please wait a minute.", sec);
  let webReq;
  try {
    webReq = await toWebRequest(req, isHttps);
  } catch (e) {
    return jsonError(res, e.code === 413 ? 413 : 400, e.code === 413 ? "Request too large" : "Bad request", sec);
  }
  try {
    const out = await route.handler(webReq);
    const headers = { ...sec };
    out.headers.forEach((v, k) => { headers[k] = v; });
    send(res, out.status, Buffer.from(await out.arrayBuffer()), headers);
  } catch {
    jsonError(res, 500, "Server error", sec); // never leak internal details
  }
}

async function serveStatic(req, res, path, isHttps) {
  if (!["GET", "HEAD"].includes(req.method)) return send(res, 405, "Method not allowed", { "content-type": "text/plain" });
  let rel = decodeURIComponent(path);
  if (rel.endsWith("/")) rel += "index.html";
  // Block hidden files (like _headers) and anything outside ./public.
  if (rel.split("/").some((part) => part.startsWith(".") || part.startsWith("_"))) return notFound(res, path, isHttps);
  const file = normalize(join(ROOT, rel));
  if (!file.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) return notFound(res, path, isHttps);
  try {
    const st = await stat(file);
    if (!st.isFile()) return notFound(res, path, isHttps);
    const body = await readFile(file);
    const type = MIME[extname(file).toLowerCase()] || "application/octet-stream";
    const cache = type.startsWith("font/") ? "public, max-age=31536000, immutable" : "no-cache";
    send(res, 200, req.method === "HEAD" ? undefined : body, {
      ...securityHeaders(path, isHttps), "content-type": type, "cache-control": cache,
    });
  } catch {
    notFound(res, path, isHttps);
  }
}
const notFound = (res, path, isHttps) =>
  send(res, 404, "Not found", { ...securityHeaders(path, isHttps), "content-type": "text/plain; charset=utf-8" });

// ---------- server ----------
const server = http.createServer(async (req, res) => {
  const isHttps = req.headers["x-forwarded-proto"] === "https";
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "?").split(",")[0].trim();
  let path;
  try { path = new URL(req.url, "http://x").pathname; } catch { return send(res, 400, "Bad request"); }

  if (path === "/healthz") return send(res, 200, "ok", { "content-type": "text/plain", "cache-control": "no-store" });
  const route = ROUTES[path];
  if (route) return serveApi(req, res, path, route, isHttps, ip);
  if (path.startsWith("/api/")) return jsonError(res, 404, "Not found", securityHeaders(path, isHttps));
  return serveStatic(req, res, path, isHttps);
});

server.requestTimeout = 60_000;
server.headersTimeout = 15_000;
server.listen(PORT, HOST, () => {
  const voice = voiceReady();
  console.log(`Kanakku is running → http://localhost:${PORT}`);
  console.log(voice
    ? `Voice: ON (${provider() === "gemini" ? "Google Gemini" : "Sarvam AI"})`
    : "Voice: OFF — GEMINI_API_KEY is not set. The app still opens; typing works. Add the key to .env to turn voice on.");
});

for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => server.close(() => process.exit(0)));
