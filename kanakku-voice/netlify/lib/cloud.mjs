// Supabase (Postgres) over its HTTPS REST API, server side only. The service key comes from the
// environment variables Vercel adds when the database is connected. It never reaches the phone.
const env = (k) => ((globalThis.Netlify?.env?.get(k) ?? process.env[k]) || "").trim();
const base = () => (env("SUPABASE_URL") || env("NEXT_PUBLIC_SUPABASE_URL")).replace(/\/+$/, "");
const key = () => env("SUPABASE_SERVICE_ROLE_KEY") || env("SUPABASE_SECRET_KEY");
export const cloudOn = () => Boolean(base() && key());
export const TABLE = "kanakku_items";

export async function rest(path, { method = "GET", body, prefer } = {}) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const r = await fetch(`${base()}/rest/v1/${path}`, {
      method, signal: ctrl.signal,
      headers: { apikey: key(), authorization: `Bearer ${key()}`, "content-type": "application/json", ...(prefer ? { prefer } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const txt = await r.text();
    if (!r.ok) throw new Error(`cloud ${r.status}`);
    return txt ? JSON.parse(txt) : null;
  } finally { clearTimeout(t); }
}
