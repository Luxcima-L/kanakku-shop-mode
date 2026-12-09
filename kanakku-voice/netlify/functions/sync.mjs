// POST /api/sync  {since, changes:[{kind, id, data, deleted, updated_at}]}
// Saves the owner's changes to the cloud (newest change wins) and returns everything changed since "since",
// so the same account shows the same data on every phone. The owner always comes from the login cookie,
// never from the request, so nobody can read or write another owner's data.
import { fail, ok, sameSite, loginOn, sessionUser, underDailyCap } from "../lib/guard.mjs";
import { cloudOn, rest, TABLE } from "../lib/cloud.mjs";

const KINDS = new Set(["entry", "product", "record", "session", "talk"]);
const MAX_ITEM = 400_000;   // bytes of one item (a long Shop Mode session is sent in slim form by the phone)
const enc = encodeURIComponent;

export default async (req) => {
  if (req.method !== "POST") return fail(405, "Method not allowed");
  if (!sameSite(req)) return fail(403, "Forbidden");
  if (!cloudOn()) return fail(503, "Cloud sync is not set up.");
  const owner = loginOn() ? sessionUser(req) : null;
  if (!owner) return fail(401, "Please log in.");
  try { if (!(await underDailyCap(`sync-${owner}`, 3000))) return fail(429, "Too many syncs today."); } catch { /* counting is best-effort */ }
  let body;
  try { body = await req.json(); } catch { return fail(400, "Bad request"); }
  const since = Math.max(0, Number(body?.since) || 0);
  const now = Date.now();
  const changes = (Array.isArray(body?.changes) ? body.changes : []).slice(0, 300).filter((c) =>
    c && KINDS.has(c.kind) && typeof c.id === "string" && c.id.length > 0 && c.id.length <= 80 && Number.isFinite(+c.updated_at)
    && (c.deleted || (c.data && typeof c.data === "object" && JSON.stringify(c.data).length <= MAX_ITEM)));

  try {
    if (changes.length) {
      // Newest change wins: skip anything older than what the cloud already has.
      const have = new Map();
      for (const kind of [...new Set(changes.map((c) => c.kind))]) {
        const ids = changes.filter((c) => c.kind === kind).map((c) => `"${c.id.replace(/"/g, "")}"`).join(",");
        const rows = await rest(`${TABLE}?select=id,updated_at&owner=eq.${enc(owner)}&kind=eq.${kind}&id=in.(${enc(ids)})`);
        for (const r of rows || []) have.set(kind + ":" + r.id, Number(r.updated_at));
      }
      const rows = changes.filter((c) => !(have.get(c.kind + ":" + c.id) > +c.updated_at)).map((c) => ({
        owner, kind: c.kind, id: c.id, data: c.deleted ? null : c.data, deleted: !!c.deleted, updated_at: Math.round(+c.updated_at), server_ts: now,
      }));
      if (rows.length) await rest(`${TABLE}?on_conflict=owner,kind,id`, { method: "POST", body: rows, prefer: "resolution=merge-duplicates,return=minimal" });
    }
    // Everything changed since the phone last synced (a few seconds of overlap; the phone ignores repeats).
    const from = since ? since - 5000 : 0;
    const out = await rest(`${TABLE}?select=kind,id,data,deleted,updated_at,server_ts&owner=eq.${enc(owner)}&server_ts=gt.${from}&order=server_ts.asc&limit=5000`);
    const last = (out || []).reduce((m, r) => Math.max(m, Number(r.server_ts)), since);
    return ok({ owner, now: Math.max(last, now), items: (out || []).map((r) => ({ kind: r.kind, id: r.id, data: r.data, deleted: r.deleted, updated_at: Number(r.updated_at) })) });
  } catch {
    return fail(503, "Cloud is busy. Your data is safe on this phone and will sync later.");
  }
};

export const config = { path: "/api/sync", rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] } };
