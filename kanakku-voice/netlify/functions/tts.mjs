// POST /api/tts — short Tamil reply text -> natural Tamil voice (Sarvam Bulbul), returned as base64 MP3.
import { guard, sarvam, fail, ok, cleanStr } from "../lib/guard.mjs";

const env = (k, d) => (globalThis.Netlify?.env?.get(k) ?? process.env[k]) || d;

export default async (req) => {
  const refused = await guard(req, "tts", 120);
  if (refused) return refused;

  let body;
  try { body = await req.json(); } catch { return fail(400, "Bad request"); }
  const text = cleanStr(body?.text, 300);
  if (!text) return fail(400, "No text");
  // Only Tamil script, Latin letters, digits and simple punctuation are allowed.
  if (!/^[஀-௿‌‍a-zA-Z0-9\s.,?!:₹%\-']+$/.test(text)) return fail(400, "Unsupported text");

  // Reply language: Tamil (default) or Indian English when the seller spoke in English.
  const en = body?.lang === "en";
  const r = await sarvam("/text-to-speech", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text,
      target_language_code: en ? "en-IN" : "ta-IN",
      model: env("TTS_MODEL", "bulbul:v4-flash"),
      speaker: en ? env("TTS_SPEAKER_EN", "simran_en_customer") : env("TTS_SPEAKER", "gokul_ta_narration"),
      pace: Math.min(2, Math.max(0.5, Number(env("TTS_PACE", "1.3")) || 1.3)),   // 1.3 = a bit faster than normal (user choice)
      output_audio_codec: "mp3",
      speech_sample_rate: 24000,
    }),
  });
  let audio = r.data?.audios?.[0];
  if (r.status !== 200 || typeof audio !== "string") {
    const r2 = await sarvam("/text-to-speech", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, target_language_code: en ? "en-IN" : "ta-IN", model: "bulbul:v3", speaker: en ? "shubh" : "ishita", output_audio_codec: "mp3" }),
    });
    if (r2.status === 200 && typeof r2.data?.audios?.[0] === "string") { r.status = 200; audio = r2.data.audios[0]; }
  }
  if (r.status !== 200 || typeof audio !== "string") return fail(502, "Voice not available");
  return ok({ audio, mime: "audio/mpeg" });
};

export const config = {
  path: "/api/tts",
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
