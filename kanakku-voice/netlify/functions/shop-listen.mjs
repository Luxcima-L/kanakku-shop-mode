// POST /api/shop-listen — Shop Mode (TEST): one ~30-second piece of shop audio -> what Gemini heard and understood.
// Gemini does the whole job here: writes down what was said and finds the sales, prices, payments and notes.
// The audio is used only for this one request and is not stored anywhere.
import { guard, gemini, envStr, fail, ok, cleanStr } from "../lib/guard.mjs";

export const SHOP_LISTEN = `You are the "Shop Mode" listener of Kanakku (கணக்கு), a voice profit assistant for small shops in Tamil Nadu.
The phone sits on the shop counter and records all day in pieces of about 30 seconds. You get ONE piece.
People in it: the owner, maybe staff, and customers. They may speak any language (Tamil, English, Hindi, Telugu, Malayalam, Kannada and others) and mixes like Tanglish. There may be background noise, traffic, TV or music.

Your job for this piece:
1. Write down everything that was said ("heard"): each word in the normal script of its language (Tamil in Tamil script, Hindi in Devanagari, English in English letters, and so on), every amount and quantity as digits. Start each new speaker's words with a label. Use a role ("Owner:", "Customer:", "Staff:") ONLY when the words themselves make it clear (for example someone asking a price or buying is a customer, someone giving the price or the bill is the owner). If it is not clear, or this is not shop talk (family, friends, TV), use "Speaker 1:", "Speaker 2:" and so on, the same number for the same voice. Never guess a role. Do not translate.
   Write ONLY words you really hear. If a word or part is not clear, write [unclear] there. Never guess or make up words to fill a gap. If you hear only noise, TV or music without clear words, say so in one short line like "[TV in background]".
1b. Split everything said into short lines and label each one ("talk"): business (sales, prices, stock, money), customer (customer chatting, not money), family, personal, phone_call, background (TV, radio, street), other.
2. Find every money or business event that was said ("items"):
   - sale: what was sold, how many, price for one piece or total. During bargaining ("800? 700 kudunga… sari 750") keep ONLY the final agreed price.
     Keep the three numbers apart: "qty" = how many were sold, "price_each" = selling price for ONE piece, "cost_each" = what ONE piece was bought for
     (said as "bought at/for", "vaangunadhu", "vaangina vilai", "kharidi", "खरीदा", "cost", "adakka vilai"). "total" only when a total was said or is qty × price_each.
     Example: "500 sarees sold, 300 each, bought for 250" → qty 500, price_each 300, total 150000, cost_each 250. Never put a price in "qty".
   - purchase: stock bought from a supplier, with quantity and cost.
   - expense: money spent (rent, electricity, tea, transport, salary…).
   - price: a price told for an item without a sale.
   - payment: money received or paid (cash, GPay, UPI).
   - credit: someone owes money or takes things on credit (udhaar / kadan), with the person's name if said.
   - return: something given back.
   - note: other business information (stock running low, an order to deliver, a reminder, a customer request).
3. For each item give your confidence: "high" when the words were clear, "low" when you are guessing.
4. Use the owner's known products and prices (given below) ONLY as a dictionary to understand words you clearly hear, like "rendu laddu" (two laddu). The list is NOT what happened: never create a sale, price or talk line just because a product is on the list.
5. The piece may start in the middle of a conversation. You may get what was heard in the PREVIOUS piece: use it only to understand this piece (who is speaking, which product or person a number belongs to). Report only items said in THIS piece, but complete them with the earlier context (for example, the final agreed price of a sale that started earlier).
6. Keep numbers with the thing they belong to: a bargaining price is not a credit, and a credit needs a person or a clear "owes". If unsure, confidence is "low".
7. Do not invent anything that was not said. If there was no clear speech, "heard" is "" and "items" is [].
8. Silence, very quiet audio, hiss, or a muted/cut microphone (for example during a phone or WhatsApp call) is NOT a conversation. Then "heard" is "", "talk" is [] and "items" is []. Never write a believable shop conversation to fill silence: an empty answer is always better than a made-up one.
9. Every item must come from words in "heard": its "words" field must be copied from "heard". If you cannot point to the exact words, do not report the item.

Return ONLY one JSON object:
{"heard": "...", "language": "ta|en|hi|mixed|none",
 "talk": [{"topic": "business|customer|family|personal|phone_call|background|other", "who": "Owner|Customer|Staff (only when clear from the words) or Speaker 1|Speaker 2|… (otherwise)", "text": "..."}],
 "items": [{"kind": "sale|purchase|expense|price|payment|credit|return|note", "product": "...", "qty": number|null,
            "price_each": number|null, "total": number|null, "cost_each": number|null, "person": "..."|null,
            "words": "the exact words this came from", "detail": "short plain-English explanation", "confidence": "high|low"}]}`;

const MAX_BYTES = 2_000_000;   // ~30 s of compressed speech is far smaller

export async function askGeminiJson(system, parts, maxTokens, ms = 25000) {
  const models = [...new Set([envStr("GEMINI_MODEL", "gemini-3.8-flash"), "gemini-3.5-flash"])];
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts }],
    generationConfig: { temperature: 0, maxOutputTokens: maxTokens, responseMimeType: "application/json" },
  };
  for (const model of models) {
    const r = await gemini(model, body, ms);
    const out = r.data?.candidates?.[0]?.content?.parts;
    if (r.status === 200 && Array.isArray(out)) {
      try {
        const txt = out.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join("").replace(/^```(json)?|```$/g, "").trim();
        return { x: JSON.parse(txt), model };
      } catch { /* try the next model */ }
    }
    if (r.status === 504) break;
  }
  return null;
}

const TOPICS = ["business", "customer", "family", "personal", "phone_call", "background", "other"];
export function cleanTalk(list) {
  return (Array.isArray(list) ? list : []).slice(0, 40).map((t) => ({
    topic: TOPICS.includes(t?.topic) ? t.topic : "other", who: cleanStr(t?.who, 20) || "Unknown", text: cleanStr(t?.text, 300),
  })).filter((t) => t.text);
}
const KINDS = ["sale", "purchase", "expense", "price", "payment", "credit", "return", "note"];
const n = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e8 ? v : null);
export function cleanItems(list) {
  return (Array.isArray(list) ? list : []).slice(0, 40).map((it) => ({
    kind: KINDS.includes(it?.kind) ? it.kind : "note",
    product: cleanStr(it?.product, 60) || null,
    qty: n(it?.qty), price_each: n(it?.price_each), total: n(it?.total), cost_each: n(it?.cost_each),
    person: cleanStr(it?.person, 40) || null,
    words: cleanStr(it?.words, 300), detail: cleanStr(it?.detail, 200),
    confidence: it?.confidence === "low" ? "low" : "high",
  }));
}

// Last lock on the server: a sale only counts if the words it came from are really in what Gemini wrote down.
const norm = (t) => String(t || "").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
export function backedByHeard(items, heard) {
  const h = norm(heard);
  if (h.split(" ").filter(Boolean).length < 2) return [];   // almost nothing was heard: no items at all
  return items.filter((it) => {
    const w = norm(it.words).split(" ").filter(Boolean);
    if (!w.length) return false;
    const found = w.filter((x) => h.includes(x)).length;
    return found / w.length >= 0.7;   // most of the item's words must be in the transcript
  });
}

export default async (req) => {
  const refused = await guard(req, "shop", 1500);
  if (refused) return refused;
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_BYTES + 20_000) return fail(413, "Piece too long.");
  let file, products = [], previous = "";
  try {
    const form = await req.formData();
    file = form.get("file");
    previous = cleanStr(String(form.get("previous") || ""), 1200);
    try {
      products = JSON.parse(String(form.get("products") || "[]")).slice(0, 60).map((p) => ({
        name: cleanStr(p?.name, 40), cost: n(p?.cost), price: n(p?.price), mrp: n(p?.mrp),
      })).filter((p) => p.name);
    } catch { /* no products */ }
  } catch {
    return fail(400, "Bad request");
  }
  if (!file || typeof file === "string" || !file.size) return fail(400, "No audio");
  if (file.size > MAX_BYTES) return fail(413, "Piece too long.");
  if (file.type && !/^audio\/|^video\/webm|^video\/mp4/.test(file.type)) return fail(415, "Unsupported audio");
  const base = (file.type || "audio/webm").split(";")[0].trim().toLowerCase();
  const mime = base.includes("mp4") || base.includes("m4a") ? "audio/m4a" : base.includes("ogg") ? "audio/ogg" : base.includes("wav") ? "audio/wav" : "audio/webm";   // wav: phone pieces recorded with live captions on
  const bytes = Buffer.from(await file.arrayBuffer());

  const known = products.length
    ? products.map((p) => `${p.name}${p.price ? ` sells ${p.price}` : ""}${p.cost ? ` costs ${p.cost}` : ""}${p.mrp ? ` MRP ${p.mrp}` : ""}`).join("; ")
    : "none yet";
  const g = await askGeminiJson(SHOP_LISTEN, [
    { text: `Owner's known products: ${known}` },
    { text: previous ? `Heard in the PREVIOUS piece (context only): ${previous}` : "This is the first piece." },
    { inline_data: { mime_type: mime, data: bytes.toString("base64") } },
  ], 2500);
  if (!g) return fail(502, "Gemini could not listen to this piece. It will try the next one.");
  const heard = cleanStr(String(g.x?.heard || ""), 4000);
  const language = cleanStr(String(g.x?.language || ""), 10);
  const nothing = !heard || language === "none";
  return ok({
    by: g.model,
    heard,
    language,
    items: nothing ? [] : backedByHeard(cleanItems(g.x?.items), heard),
    talk: nothing ? [] : cleanTalk(g.x?.talk),
  });
};

export const config = {
  path: "/api/shop-listen",
  rateLimit: { windowLimit: 12, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
