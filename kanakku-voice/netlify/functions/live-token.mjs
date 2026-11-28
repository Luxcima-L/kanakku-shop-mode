// POST /api/live-token — starts one "Live mode (beta)" conversation.
// The real GEMINI_API_KEY never leaves the server. Instead we ask Google for a short-lived,
// single-use ephemeral token (Google's recommended way for browsers to use the Live API):
//   • uses: 1            → it can open exactly one live session
//   • 60 seconds         → to start that session
//   • 10 minutes         → hard end of the session
// The same guard as every other endpoint runs first: same-site only, login when APP_USERS is set,
// and a daily cap (DAILY_CAP_LIVE, default 40 sessions a day).
import { guard, geminiKey, useGemini, envStr, ok, fail } from "../lib/guard.mjs";

const TOKEN_URL = "https://generativelanguage.googleapis.com/v1beta/auth_tokens";
const SAFE_MODEL = /^[a-z0-9][a-z0-9.\-]{1,80}$/;
const SAFE_TOKEN = /^auth_tokens\/[A-Za-z0-9_\-.]{8,400}$/;

export default async (req) => {
  const refused = await guard(req, "live", 40);
  if (refused) return refused;
  if (!useGemini() || !geminiKey()) return fail(503, "Live mode needs GEMINI_API_KEY.");

  const model = envStr("LIVE_MODEL", "gemini-3.8-live");
  if (!SAFE_MODEL.test(model)) return fail(500, "LIVE_MODEL is not a valid model name.");

  const now = Date.now();
  const body = {
    uses: 1,
    newSessionExpireTime: new Date(now + 60_000).toISOString(),
    expireTime: new Date(now + 10 * 60_000).toISOString(),
  };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10_000);
  let r;
  try {
    r = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "x-goog-api-key": geminiKey(), "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch {
    return fail(502, "Could not reach Google for a live session. Please try again.");
  } finally {
    clearTimeout(timer);
  }
  if (!r.ok) return fail(502, `Google refused the live session (${r.status}).`);

  let d = null;
  try { d = await r.json(); } catch { /* handled below */ }
  const token = d && typeof d.name === "string" && SAFE_TOKEN.test(d.name) ? d.name : null;
  if (!token) return fail(502, "Google sent no live token.");

  return ok({ token, model, maxSeconds: 300 });
};

export const config = {
  path: "/api/live-token",
  rateLimit: { windowLimit: 6, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
