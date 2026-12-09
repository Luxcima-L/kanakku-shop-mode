// GET /api/status — tells the page whether voice is switched on.
// Returns only true/false. It never reveals the key or any part of it.
import { voiceReady, provider, ok, fail, loginOn, sessionUser } from "../lib/guard.mjs";
import { accountsOn } from "../lib/accounts.mjs";
import { cloudOn } from "../lib/cloud.mjs";

export default async (req) => {
  if (req.method !== "GET") return fail(405, "Method not allowed");
  return ok({ voice: voiceReady(), engine: voiceReady() ? provider() : null, login: loginOn(), user: sessionUser(req), signup: accountsOn(), cloud: cloudOn(), signupCode: Boolean(((globalThis.Netlify?.env?.get("SIGNUP_CODE") ?? process.env.SIGNUP_CODE) || "").trim()), app: "kanakku", version: "0.6.0" });
};

export const config = { path: "/api/status" };
