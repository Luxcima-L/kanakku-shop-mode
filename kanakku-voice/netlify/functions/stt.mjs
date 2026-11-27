// POST /api/stt  — audio (max ~25 s) -> Tamil / Tanglish text, using Sarvam Saaras.
import { guard, sarvam, fail, ok } from "../lib/guard.mjs";

const MAX_BYTES = 1_500_000; // about 30 seconds of compressed audio
const KEYTERMS = ["diary", "sticker book", "journal", "bookmark", "courier", "packing", "Meesho", "return", "profit", "cost"];

export default async (req) => {
  const refused = await guard(req, "stt", 200);
  if (refused) return refused;

  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_BYTES + 10_000) return fail(413, "Recording too long. Keep it under 30 seconds.");

  let file;
  try {
    const form = await req.formData();
    file = form.get("file");
  } catch {
    return fail(400, "Bad request");
  }
  if (!file || typeof file === "string" || !file.size) return fail(400, "No audio");
  if (file.size > MAX_BYTES) return fail(413, "Recording too long. Keep it under 30 seconds.");
  if (file.type && !/^audio\/|^video\/webm|^video\/mp4/.test(file.type)) return fail(415, "Unsupported audio");

  // Clean the format label (e.g. "audio/webm;codecs=opus" -> "audio/webm") before sending.
  const baseType = (file.type || "audio/webm").split(";")[0].trim().toLowerCase();
  const isMp4 = baseType.includes("mp4") || baseType.includes("m4a");
  const audio = new Blob([await file.arrayBuffer()], { type: isMp4 ? "audio/mp4" : "audio/webm" });

  const send = async ({ mode, lang, keyterms }) => {
    const fd = new FormData();
    fd.append("file", audio, isMp4 ? "audio.m4a" : "audio.webm");
    fd.append("model", "saaras:v4");
    fd.append("mode", mode);
    if (keyterms) fd.append("keyterms", JSON.stringify(KEYTERMS));
    if (lang) fd.append("language_code", lang);
    return sarvam("/speech-to-text", { method: "POST", body: fd });
  };

  // Try the best settings first, then simpler ones if Sarvam refuses.
  const attempts = [
    { mode: "codemix", lang: "ta-IN", keyterms: true },
    { mode: "codemix", lang: "ta-IN", keyterms: false },
    { mode: "transcribe", lang: "unknown", keyterms: false },
  ];
  let r = null;
  for (const a of attempts) {
    r = await send(a);
    if (r.status === 200 && r.data && typeof r.data.transcript === "string") break;
    if (r.status === 401 || r.status === 403 || r.status === 429) break; // no point retrying
  }
  if (!r || r.status !== 200 || !r.data || typeof r.data.transcript !== "string") {
    // Safe diagnostics: Sarvam's status and error code only (never the key).
    const code = typeof r?.data?.error?.code === "string" ? r.data.error.code.slice(0, 60) : "";
    const msg = typeof r?.data?.error?.message === "string" ? r.data.error.message.replace(/[<>]/g, "").slice(0, 160) : "";
    return new Response(JSON.stringify({ error: "Could not hear clearly. Please try again.", sarvam_status: r?.status ?? 0, sarvam_code: code, sarvam_message: msg }), {
      status: 502, headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }
  if (!r.data.transcript.trim()) return fail(422, "I could not hear any words. Please speak a little louder.");
  return ok({ text: r.data.transcript.slice(0, 600) });
};

export const config = {
  path: "/api/stt",
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
