// POST /api/login  {username, password}  -> sets a signed, HttpOnly session cookie (7 days).
// POST /api/logout                        -> clears it.
// Accounts come only from the APP_USERS environment variable. Wrong passwords are slowed down:
// at most 8 tries per visitor every 15 minutes.
import { fail, ok, cleanStr, loginOn, checkLogin, makeSession, sessionCookie, clientIp, sameSite, underDailyCap, SESSION_DAYS } from "../lib/guard.mjs";
import { accountsOn, phoneOk, pinOk, checkAccount } from "../lib/accounts.mjs";
import { kvUnder } from "../lib/kv.mjs";

export default async (req) => {
  if (req.method !== "POST") return fail(405, "Method not allowed");
  if (!sameSite(req)) return fail(403, "Forbidden");
  const path = new URL(req.url).pathname;

  if (path.endsWith("/logout")) {
    const r = ok({ ok: true });
    r.headers.append("set-cookie", sessionCookie(req, "", 0));
    return r;
  }
  if (!loginOn()) return ok({ ok: true, user: null });   // no accounts set: nothing to log in to

  const win = Math.floor(Date.now() / (15 * 60 * 1000));
  try {
    if (!(await underDailyCap(`login-${clientIp(req).replace(/[^a-zA-Z0-9.]/g, "_")}-${win}`, 8))) return fail(429, "Too many tries. Please wait 15 minutes.");
  } catch { return fail(503, "Please try again"); }

  let body;
  try { body = await req.json(); } catch { return fail(400, "Bad request"); }
  const name = cleanStr(body?.username, 40);
  const pass = typeof body?.password === "string" ? body.password.slice(0, 100) : "";
  let user = name && pass ? checkLogin(name, pass) : null, phoneAcct = false;
  if (!user && accountsOn() && phoneOk(name) && pinOk(pass)) {   // an owner's own phone + PIN account
    try {
      if (!(await kvUnder(`lim:ph:${name}:${win}`, 6, 900))) return fail(429, "Too many tries for this number. Please wait 15 minutes.");
      if (await checkAccount(name, pass)) { user = name; phoneAcct = true; }
    } catch { return fail(503, "Please try again"); }
  }
  if (!user) {
    await new Promise((r) => setTimeout(r, 400));   // slow down guessing
    return fail(401, phoneOk(name) ? "Wrong mobile number or PIN." : "Wrong username or password.");
  }
  const r = ok({ ok: true, user });
  r.headers.append("set-cookie", sessionCookie(req, makeSession(user, phoneAcct), SESSION_DAYS * 86400));
  return r;
};

export const config = {
  path: ["/api/login", "/api/logout"],
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
