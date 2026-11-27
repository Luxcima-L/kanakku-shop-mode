// POST /api/tts — short reply text -> natural spoken voice, returned as base64 audio.
// Engine: Google Gemini TTS (default when GEMINI_API_KEY is set). AI_PROVIDER=sarvam uses Sarvam Bulbul.
import { guard, sarvam, gemini, useGemini, envStr, fail, ok, cleanStr } from "../lib/guard.mjs";

const env = (k, d) => (globalThis.Netlify?.env?.get(k) ?? process.env[k]) || d;

// Gemini returns raw 16-bit PCM; wrap it in a WAV header so every browser can play it.
function pcmToWav(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

async function geminiVoice(text, en) {
  const style = en
    ? "Say this in friendly Indian English, warm and lively, at a slightly quick, natural pace"
    : "Say this in natural spoken Tamil, like a warm friend from Tamil Nadu, lively and at a slightly quick, natural pace";
  const models = [...new Set([envStr("GEMINI_TTS_MODEL", "gemini-3.8-flash-tts"), "gemini-3.8-flash-lite-tts"])];
  for (const model of models) {
    const r = await gemini(model, {
      contents: [{ role: "user", parts: [{ text: `${style}: ${text}` }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: envStr("GEMINI_VOICE", "Puck") } } },
      },
    }, 20000);
    const part = (r.data?.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData?.data || p.inline_data?.data);
    const inl = part?.inlineData || part?.inline_data;
    if (r.status === 200 && inl?.data) {
      const mime = String(inl.mimeType || inl.mime_type || "").toLowerCase();
      if (mime.includes("wav")) return { audio: inl.data, mime: "audio/wav", by: model };
      if (mime.includes("mpeg") || mime.includes("mp3")) return { audio: inl.data, mime: "audio/mpeg", by: model };
      const rate = Number((mime.match(/rate=(\d+)/) || [])[1]) || 24000;
      return { audio: pcmToWav(Buffer.from(inl.data, "base64"), rate).toString("base64"), mime: "audio/wav", by: model };
    }
    if (r.status === 504) break;
  }
  return null;
}

export default async (req) => {
  const refused = await guard(req, "tts", 120);
  if (refused) return refused;

  let body;
  try { body = await req.json(); } catch { return fail(400, "Bad request"); }
  // Only Tamil script, Latin letters, digits and simple punctuation are spoken; anything else becomes a space.
  const text = cleanStr(body?.text, 400).replace(/[“”"]/g, "").replace(/[—–…]/g, ", ").replace(/[^஀-௿‌‍a-zA-Z0-9\s.,?!:₹%\-'()]/g, " ").replace(/\s+/g, " ").trim();
  if (!/[஀-௿a-zA-Z0-9]/.test(text)) return fail(400, "No text");

  // Reply language: Tamil (default) or Indian English when the seller spoke in English.
  const en = body?.lang === "en";

  if (useGemini()) {
    const g = await geminiVoice(text, en);
    if (!g) return fail(502, "Voice not available");
    return ok(g);
  }

  const r = await sarvam("/text-to-speech", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text,
      target_language_code: en ? "en-IN" : "ta-IN",
      model: env("TTS_MODEL", "bulbul:v4-flash"),
      speaker: en ? env("TTS_SPEAKER_EN", "simran_en_customer") : env("TTS_SPEAKER", "gokul_ta_narration"),
      pace: Math.min(2, Math.max(0.5, Number(env("TTS_PACE", "1.3")) || 1.3)),
      output_audio_codec: "mp3",
      speech_sample_rate: 24000,
    }),
  });
  const audio = r.data?.audios?.[0];
  if (r.status !== 200 || typeof audio !== "string") return fail(502, "Voice not available");
  return ok({ audio, mime: "audio/mpeg", by: "bulbul" });
};

export const config = {
  path: "/api/tts",
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
