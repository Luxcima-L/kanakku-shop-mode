// Upstash Redis over its REST API (no extra package). The keys come only from environment variables
// that Vercel adds when the database is connected (KV_REST_API_URL, KV_REST_API_TOKEN). Never in code.
const env = (k) => ((globalThis.Netlify?.env?.get(k) ?? process.env[k]) || "").trim();
const url = () => env("KV_REST_API_URL") || env("UPSTASH_REDIS_REST_URL") || env("STORAGE_REST_API_URL");
const token = () => env("KV_REST_API_TOKEN") || env("UPSTASH_REDIS_REST_TOKEN") || env("STORAGE_REST_API_TOKEN");
export const kvOn = () => Boolean(url() && token());

// Runs one Redis command, e.g. kv("SET", "k", "v", "NX"). Throws when the database can't be reached.
export async function kv(...cmd) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 5000);
  try {
    const r = await fetch(url(), { method: "POST", headers: { authorization: `Bearer ${token()}`, "content-type": "application/json" }, body: JSON.stringify(cmd.map(String)), signal: ctrl.signal });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d || d.error) throw new Error("kv");
    return d.result;
  } finally { clearTimeout(t); }
}
// Counts one use inside a time window; true while under the limit.
export async function kvUnder(key, limit, seconds) {
  const n = Number(await kv("INCR", key));
  if (n === 1) await kv("EXPIRE", key, seconds);
  return n <= limit;
}
