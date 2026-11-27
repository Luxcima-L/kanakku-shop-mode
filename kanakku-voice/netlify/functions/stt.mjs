// POST /api/stt  — audio (max ~28 s) -> Tamil / Tanglish text.
// Engine: Google Gemini when GEMINI_API_KEY is set (STT_PROVIDER=auto, the default),
// with Sarvam Saaras as the automatic backup. STT_PROVIDER=sarvam forces Sarvam only.
import { guard, sarvam, gemini, geminiKey, envStr, fail, ok } from "../lib/guard.mjs";

const GEMINI_PROMPT = [
  "Transcribe this audio exactly as spoken. The speaker is a small seller in Tamil Nadu talking about sales, costs and profit.",
  "They mix Tamil and English (Tanglish). Write Tamil words in Tamil script and English words in English letters, exactly as said.",
  "Do not translate. Do not summarise. Do not answer questions. Do not add anything that was not said.",
  "Write every amount and quantity as digits (for example 150, 2, 10000). Keep product names as spoken.",
  "Output only the transcript text, nothing else. If there is no speech, output nothing.",
].join(" ");

async function geminiTranscribe(bytes, mime) {
  const models = [...new Set([envStr("GEMINI_MODEL", "gemini-3.8-flash"), "gemini-3.5-flash"])];
  const body = {
    contents: [{ role: "user", parts: [{ text: GEMINI_PROMPT }, { inline_data: { mime_type: mime, data: Buffer.from(bytes).toString("base64") } }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 1024 },
  };
  for (const model of models) {
    const r = await gemini(model, body);
    const parts = r.data?.candidates?.[0]?.content?.parts;
    if (r.status === 200 && Array.isArray(parts)) {
      const text = parts.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join("").trim();
      return { text, model };
    }
    if (r.status === 504) break; // too slow: go straight to the backup
  }
  return null;
}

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
  const bytes = await file.arrayBuffer();
  const audio = new Blob([bytes], { type: isMp4 ? "audio/mp4" : "audio/webm" });

  // 1) Gemini first, if its key is set and not switched off.
  if (geminiKey() && envStr("STT_PROVIDER", "auto") !== "sarvam") {
    const g = await geminiTranscribe(bytes, isMp4 ? "audio/m4a" : "audio/webm");
    if (g && g.text) return ok({ text: g.text.replace(/[<>]/g, "").slice(0, 600), by: g.model });
  }

  // 2) Sarvam (main engine without a Gemini key, otherwise the backup).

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
  return ok({ text: r.data.transcript.slice(0, 600), by: "saaras:v4" });
};

export const config = {
  path: "/api/stt",
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
