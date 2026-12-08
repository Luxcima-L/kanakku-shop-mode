// POST /api/signup  {phone, pin, code}  -> creates the owner's own account (mobile number + 4-digit PIN) and logs them in.
// Needs the Redis database (Vercel Storage). When SIGNUP_CODE is set, only people with that shop invite code can sign up.
// Limits: 5 sign-ups per visitor per hour. The PIN is stored only as a salted hash.
import { timingSafeEqual, createHash } from "node:crypto";
import { fail, ok, cleanStr, makeSession, sessionCookie, clientIp, sameSite, SESSION_DAYS } from "../lib/guard.mjs";
import { accountsOn, phoneOk, pinOk, createAccount } from "../lib/accounts.mjs";
import { kvUnder } from "../lib/kv.mjs";

const env = (k) => ((globalThis.Netlify?.env?.get(k) ?? process.env[k]) || "").trim();
const same = (a, b) => timingSafeEqual(createHash("sha256").update(String(a)).digest(), createHash("sha256").update(String(b)).digest());
const WEAK = new Set(["0000", "1111", "2222", "3333", "4444", "5555", "6666", "7777", "8888", "9999", "1234", "4321", "1122", "1212"]);

export default async (req) => {
  if (req.method !== "POST") return fail(405, "Method not allowed");
  if (!sameSite(req)) return fail(403, "Forbidden");
  if (!accountsOn()) return fail(503, "Sign-up is not set up yet.");
  let body;
  try { body = await req.json(); } catch { return fail(400, "Bad request"); }
  const phone = cleanStr(body?.phone, 20).replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  const pin = typeof body?.pin === "string" ? body.pin : "";
  const code = cleanStr(body?.code, 60);
  if (!phoneOk(phone)) return fail(400, "Enter a valid 10-digit mobile number.");
  if (!pinOk(pin)) return fail(400, "The PIN must be 4 digits.");
  if (WEAK.has(pin)) return fail(400, "That PIN is too easy to guess. Choose another.");
  try {
    if (!(await kvUnder(`lim:signup:${clientIp(req).replace(/[^a-zA-Z0-9.:]/g, "_")}:${Math.floor(Date.now() / 36e5)}`, 5, 3600))) return fail(429, "Too many sign-ups. Please try again later.");
  } catch { return fail(503, "Please try again"); }
  const need = env("SIGNUP_CODE");
  const norm = (v) => String(v).normalize("NFKC").toUpperCase().replace(/[\s\-\u2010-\u2015\u2212_.·]/g, "");   // ignore capitals, spaces, dashes and dots that phone keyboards add
  if (need && !same(norm(code), norm(need))) { await new Promise((r) => setTimeout(r, 400)); return fail(403, "Wrong shop invite code."); }
  let r;
  try { r = await createAccount(phone, pin); } catch { return fail(503, "Please try again"); }
  if (r === "taken") return fail(409, "This number already has an account. Sign in instead.");
  const res = ok({ ok: true, user: phone });
  res.headers.append("set-cookie", sessionCookie(req, makeSession(phone, true), SESSION_DAYS * 86400));
  return res;
};

export const config = {
  path: "/api/signup",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
