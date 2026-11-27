// POST /api/reply — turns the app's own calculated numbers into a short, natural spoken reply
// that answers exactly what the seller asked. The AI only chooses the WORDS.
// Every number is calculated in the app; any reply that contains a number the app did not
// give is rejected, and the app falls back to its own fixed sentence.
import { guard, sarvam, gemini, useGemini, envStr, fail, ok, cleanStr, underDailyCap } from "../lib/guard.mjs";
import { geminiVoice } from "./tts.mjs";

const SYSTEM = `You are Kanakku (கணக்கு), a warm, sharp profit helper for small home sellers in Tamil Nadu.
You speak OUT LOUD, like a helpful friend who is good at accounts. The seller talks to you by voice.
You get: the seller's words, the language to reply in, the kind of moment, and FACTS (JSON) calculated by the app.

How to reply:
- Answer exactly what the seller asked, first. Then at most one useful extra point (a loss warning, the best product, or one practical tip).
- 1 to 3 short spoken sentences, under 45 words. No lists, no bullet points, no emojis, no markdown.
- lang "ta": everyday spoken Tamil as people in Tamil Nadu talk (e.g. "இன்னைக்கு", "லாபம் வந்திருக்கு", "பாருங்க"), Tamil script; product names may stay as said. Never formal written Tamil.
- lang "en": simple friendly Indian English.
- Vary your wording naturally; do not start every reply the same way.
- NUMBERS: use ONLY numbers that appear in FACTS, written as digits. Never add, subtract, average or invent any number. If a number you need is not in FACTS, say it in words without a number or ask for it.
- Money: positive "net"/"profit" is profit, negative is loss; say the amount without the minus sign and say "loss"/"நஷ்டம்" instead.
- kind "sale": an entry the seller just spoke (FACTS.type is sale, return, expense, product_price or need_price). Confirm what was understood (quantity, product, profit or loss) and end by asking if it is right ("இது சரியா?" / "Is that right?") so the seller can say "சரி" to save it. If type is sale and cost_known is false, instead ask how much ONE piece cost them to buy. If type is need_price, ask the selling price of one piece. If net is negative, give the loss_reason in your own words.
- kind "summary": answer about the period in FACTS. If focus is "profit" or "loss", name those products.
- kind "ask": a free question about their business. Answer only from FACTS (today, week, month). If FACTS cannot answer it, say so kindly and tell them what you can tell them.
- If there are no sales saved, kindly ask them to tell you a sale.
- Never give investment, loan or tax advice. Never mention JSON, FACTS, AI or the app.
Return ONLY the reply sentence(s) as plain spoken text, with no quotes, brackets or code (unless the request explicitly asks for a JSON object with "say" and "show").`;

const KINDS = ["sale", "summary", "ask"];

// Collect every number the app gave us, so the reply can be checked against them.
function factNumbers(x, out = new Set(), depth = 0) {
  if (depth > 6 || x === null || x === undefined) return out;
  if (typeof x === "number" && Number.isFinite(x)) {
    const a = Math.abs(x);
    out.add(String(Math.round(a)));
    out.add(String(Math.round(a * 100) / 100));
  } else if (Array.isArray(x)) {
    out.add(String(x.length));
    x.slice(0, 40).forEach((v) => factNumbers(v, out, depth + 1));
  } else if (typeof x === "object") {
    Object.values(x).slice(0, 60).forEach((v) => factNumbers(v, out, depth + 1));
  }
  return out;
}

// Keep the facts small and plain: numbers, short strings, booleans, small arrays/objects.
function cleanFacts(x, depth = 0) {
  if (depth > 4) return null;
  if (typeof x === "number") return Number.isFinite(x) ? Math.round(x * 100) / 100 : null;
  if (typeof x === "boolean") return x;
  if (typeof x === "string") return cleanStr(x, 60);
  if (Array.isArray(x)) return x.slice(0, 12).map((v) => cleanFacts(v, depth + 1));
  if (x && typeof x === "object") {
    const o = {};
    for (const [k, v] of Object.entries(x).slice(0, 30)) {
      if (/^[a-z_]{1,24}$/i.test(k)) o[k] = cleanFacts(v, depth + 1);
    }
    return o;
  }
  return null;
}

export function numbersOk(reply, allowed) {
  const found = reply.match(/\d[\d,]*(?:\.\d+)?/g) || [];
  return found.every((n) => {
    const v = n.replace(/,/g, "");
    return allowed.has(v) || allowed.has(String(Number(v))) || Number(v) <= 10;
  });
}

const clean = (t) =>
  String(t || "")
    .replace(/[*_#`>\u0000-\u001f<]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 400);

async function askGemini(user, json) {
  const models = [...new Set([envStr("GEMINI_MODEL", "gemini-3.8-flash"), "gemini-3.5-flash"])];
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: { temperature: 0.7, maxOutputTokens: 1024, ...(json ? { responseMimeType: "application/json" } : {}) },
  };
  for (const model of models) {
    const r = await gemini(model, body, 9000);
    const parts = r.data?.candidates?.[0]?.content?.parts;
    const finish = r.data?.candidates?.[0]?.finishReason;
    if (r.status === 200 && Array.isArray(parts) && finish !== "MAX_TOKENS") {
      return { text: parts.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join(""), by: model };
    }
    if (r.status === 504) break;
  }
  return null;
}

async function askSarvam(user) {
  const r = await sarvam("/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-105b",
      temperature: 0.6,
      max_tokens: 300,
      reasoning_effort: null,
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
    }),
  });
  const c = r.data?.choices?.[0]?.message?.content;
  return r.status === 200 && typeof c === "string" ? { text: c, by: "sarvam-105b" } : null;
}

export default async (req) => {
  const refused = await guard(req, "reply", 400);
  if (refused) return refused;

  let body;
  try { body = await req.json(); } catch { return fail(400, "Bad request"); }
  const question = cleanStr(body?.question, 600);
  const lang = body?.lang === "en" ? "en" : "ta";
  const kind = KINDS.includes(body?.kind) ? body.kind : null;
  if (!kind) return fail(400, "Bad request");
  const facts = cleanFacts(body?.facts) || {};
  const factsText = JSON.stringify(facts);
  if (factsText.length > 4000) return fail(413, "Too much data");

  const screen = body?.screen === "en" ? "en" : body?.screen === "ta" ? "ta" : lang;
  const both = screen !== lang;
  const user = `lang: ${lang}\nkind: ${kind}\nSeller said: ${question || "(nothing)"}\nFACTS: ${factsText}` +
    (both ? `\n\nAlso give the SAME reply in ${screen === "en" ? "simple English" : "everyday spoken Tamil (Tamil script)"} for the screen. ` +
      `Return ONLY JSON: {"say": "<reply in lang ${lang}>", "show": "<same reply in ${screen}>"}` : "");
  const allowed = factNumbers(facts);
  (question.match(/\d[\d,]*/g) || []).forEach((n) => allowed.add(n.replace(/,/g, "")));

  const engines = useGemini() ? [askGemini] : [askSarvam];
  for (const run of engines) {
    const r = await run(user, both);
    let raw = r?.text, show = "";
    if (both && raw) {
      try {
        const j = JSON.parse(String(raw).replace(/^```(json)?|```$/g, "").trim());
        raw = j.say; show = clean(j.show);
        if (show && (!numbersOk(show, allowed) || /[{}\[\]]|"\s*:/.test(show))) show = "";
      } catch { raw = ""; }
    }
    const text = clean(raw);
    const looksLikeData = /[{}\[\]]|"\s*:|:\s*"|\b(product|qty|price|facts|json)\b\s*[:"]/i.test(raw || "");
    if (text && text.length >= 4 && !looksLikeData && numbersOk(text, allowed)) {
      // Speed: make the voice in the same request (saves a whole round trip from the phone).
      let voice = {};
      if (body?.voice === true && useGemini()) {
        try {
          if (await underDailyCap("tts", Number(envStr("DAILY_CAP_TTS", "500")) || 500)) {
            const spoken = text.replace(/[“”"]/g, "").replace(/[—–…]/g, ", ");
            const g = await geminiVoice(spoken, lang === "en");
            if (g) voice = { audio: g.audio, mime: g.mime, tts_by: g.by };
          }
        } catch { /* the phone will ask for the voice separately */ }
      }
      return ok({ text, ...(show ? { show } : {}), by: r.by, ...voice });
    }
  }
  return fail(422, "No safe reply");
};

export const config = {
  path: "/api/reply",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
