// Shop owners' own accounts: mobile number + 4-digit PIN, kept in Redis.
// The PIN is never stored: only a salted scrypt hash. Sessions use the same signed cookie as other logins.
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { kv, kvOn } from "./kv.mjs";

const hash = (pin, salt) => new Promise((res, rej) => scrypt(String(pin), salt, 32, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k))));
export const phoneOk = (p) => /^[6-9]\d{9}$/.test(p);   // Indian mobile number, 10 digits
export const pinOk = (p) => /^\d{4}$/.test(p);
export const accountsOn = () => kvOn();
const key = (phone) => `acct:${phone}`;

// Creates the account only if the number is free. Returns "ok" or "taken".
export async function createAccount(phone, pin) {
  const salt = randomBytes(16);
  const h = await hash(pin, salt);
  const rec = JSON.stringify({ s: salt.toString("base64"), h: h.toString("base64"), at: Date.now() });
  const r = await kv("SET", key(phone), rec, "NX");
  return r === "OK" ? "ok" : "taken";
}
// True when the number has an account and the PIN matches (checked in constant time).
export async function checkAccount(phone, pin) {
  const raw = await kv("GET", key(phone));
  if (!raw) { await hash(pin, randomBytes(16)); return false; }   // same time either way
  try {
    const rec = JSON.parse(raw), h = await hash(pin, Buffer.from(rec.s, "base64")), want = Buffer.from(rec.h, "base64");
    return h.length === want.length && timingSafeEqual(h, want);
  } catch { return false; }
}
