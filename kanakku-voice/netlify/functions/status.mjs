// GET /api/status — tells the page whether voice is switched on.
// Returns only true/false. It never reveals the key or any part of it.
import { voiceReady, provider, ok, fail, loginOn, sessionUser } from "../lib/guard.mjs";

export default async (req) => {
  if (req.method !== "GET") return fail(405, "Method not allowed");
  return ok({ voice: voiceReady(), engine: voiceReady() ? provider() : null, login: loginOn(), user: sessionUser(req), app: "kanakku", version: "0.6.0" });
};

export const config = { path: "/api/status" };
