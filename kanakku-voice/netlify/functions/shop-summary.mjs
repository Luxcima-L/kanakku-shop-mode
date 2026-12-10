// POST /api/shop-summary — Shop Mode (TEST): everything Gemini found while Shop Mode was on -> one summary for the owner.
// Written in the language people spoke in the shop (plus English). Gemini also gives the final list of items for the owner to review.
import { guard, fail, ok, cleanStr } from "../lib/guard.mjs";
import { askGeminiJson, cleanItems, cleanTalk } from "./shop-listen.mjs";

const SUMMARY = `You are Kanakku (கணக்கு), a friendly profit assistant for small shops in India.
Shop Mode was ON and you listened to the shop. You get the owner's known products (with buying cost and selling price when known)
and, for each ~30-second piece where something was said (in time order, possibly over a whole day): the time, a short part of what was heard, and the business items found.

LANGUAGE: "spoken_language" is the language the owner and customers MOST spoke (by amount of talk), as a 2-3 letter code (en, hi, ta, te, kn, ml, bn, mr, gu, pa, ur, or any other).
If "measured_language" is given, the app counted the words spoken: use that language. Only if the words are clearly a different language written in the same script (for example Marathi, not Hindi), use that one instead.
A few words in another language do not change the main language.
Write the summary, every note, every unclear point and every topic summary in THAT language, the natural everyday way people speak it, in its own script.
Also give an English version of each, for owners who prefer English.

Write the owner a clear summary of this Shop Mode session:
- Every sale in order: time, item, quantity, amount. Count a sale only once even if it was mentioned in two pieces.
- Total sales amount. Profit for the sales whose buying cost is known (from the items or the known products); say which sales have no known cost.
- Purchases, expenses, payments, credit (who owes how much), returns.
- Other useful business notes (stock running low, orders, reminders).
- Anything unclear that the owner should check.
- ALL the other talk too: group it by topic (customer, family, personal, phone_call, background, other) and write one or two plain sentences for each topic that came up.
- "items": the FINAL list of business events for the owner to save, each event ONCE. Merge repeats across pieces. For credit, give one entry per person with the amount STILL owed at the end, after any payment that was made (a payment is its own item). Copy the words it came from. confidence "low" when unsure.
Calculate every total yourself, carefully, and show the numbers you added.
Use ONLY the pieces given. Never add a sale, price or talk that is not in them, and never use the product list to fill gaps: the list is only a dictionary.

Return ONLY one JSON object:
{"spoken_language": "<code>",
 "summary": "4 to 7 short sentences in the spoken language, like telling the owner what happened",
 "summary_en": "the same in simple English",
 "sales": [{"time": "HH:MM", "item": "...", "qty": number|null, "amount": number|null, "profit": number|null}],
 "totals": {"sales_amount": number, "profit_known": number|null, "sales_without_cost": number, "expenses": number, "purchases": number, "payments_received": number, "credit_owed": number},
 "credit": [{"person": "...", "amount": number|null, "detail": "..."}],
 "items": [{"time": "HH:MM", "kind": "sale|expense|purchase|payment|credit|return|note", "product": "..."|null, "person": "..."|null, "qty": number|null, "amount": number|null, "detail": "short explanation in the spoken language", "words": "the exact words it came from", "confidence": "high|low"}],
 "talk_groups": [{"topic": "customer|family|personal|phone_call|background|other", "text": "1-2 sentences in the spoken language", "en": "the same in English"}],
 "notes": [{"text": "... in the spoken language", "en": "..."}], "unclear": [{"text": "...", "en": "..."}], "working": "how you added the totals, briefly"}`;

const sp = (v) => (v && typeof v === "object" ? { sp: cleanStr(String(v.text || v.ta || v.en || ""), 300), en: cleanStr(String(v.en || v.text || v.ta || ""), 300) } : { sp: cleanStr(String(v || ""), 300), en: cleanStr(String(v || ""), 300) });
const bi = (v) => (v && typeof v === "object" ? { ta: cleanStr(String(v.ta || v.en || ""), 240), en: cleanStr(String(v.en || v.ta || ""), 240) } : { ta: cleanStr(String(v || ""), 240), en: cleanStr(String(v || ""), 240) });
const num = (v) => (typeof v === "number" && Number.isFinite(v) && v >= -1e9 && v <= 1e9 ? v : null);

import storyHandler from "./shop-story.mjs";

export default async (req) => {
  // The report story shares this endpoint (Vercel's free plan allows 12 server functions).
  const peek = await req.clone().json().catch(() => null);
  if (peek && peek.mode === "story") return storyHandler(req);
  const refused = await guard(req, "shopsum", 150);
  if (refused) return refused;
  let body;
  try { body = await req.json(); } catch { return fail(400, "Bad request"); }
  const pieces = (Array.isArray(body?.pieces) ? body.pieces : []).slice(-2000).map((p) => ({   // up to a whole day of business moments
    time: cleanStr(p?.time, 8), heard: cleanStr(p?.heard, 400), items: cleanItems(p?.items), talk: cleanTalk(p?.talk).slice(0, 12),
  })).filter((p) => p.heard || p.items.length || p.talk.length);
  const products = (Array.isArray(body?.products) ? body.products : []).slice(0, 60).map((p) => ({
    name: cleanStr(p?.name, 40), cost: num(p?.cost), price: num(p?.price), mrp: num(p?.mrp),
  })).filter((p) => p.name);
  if (!pieces.length) return ok({ empty: true });
  const measured = /^[a-z]{2,3}$/.test(String(body?.lang || "")) ? String(body.lang) : null;   // counted on the phone from the words heard

  const g = await askGeminiJson(SUMMARY, [{ text: JSON.stringify({ measured_language: measured, known_products: products, pieces }) }], 8000, 55000);
  if (!g) return fail(502, "Gemini could not write the summary. Please try again.");
  const x = g.x || {}, t = x.totals || {};
  const arr = (a, f, k = 60) => (Array.isArray(a) ? a.slice(0, k).map(f) : []);
  return ok({
    by: g.model,
    spoken_language: cleanStr(String(x.spoken_language || ""), 8).toLowerCase(),
    summary: cleanStr(String(x.summary || x.summary_ta || ""), 2000),
    summary_en: cleanStr(String(x.summary_en || ""), 2000),
    items: arr(x.items, (i) => ({ ...cleanItems([i])[0], time: cleanStr(i?.time, 8), amount: num(i?.amount) }), 200),
    sales: arr(x.sales, (s) => ({ time: cleanStr(s?.time, 8), item: cleanStr(s?.item, 60), qty: num(s?.qty), amount: num(s?.amount), profit: num(s?.profit) }), 200),
    totals: {
      sales_amount: num(t.sales_amount), profit_known: num(t.profit_known), sales_without_cost: num(t.sales_without_cost),
      expenses: num(t.expenses), purchases: num(t.purchases), payments_received: num(t.payments_received), credit_owed: num(t.credit_owed),
    },
    credit: arr(x.credit, (c) => ({ person: cleanStr(c?.person, 40), amount: num(c?.amount), detail: cleanStr(c?.detail, 160) }), 40),
    talk_groups: arr(x.talk_groups, (g) => ({ topic: cleanStr(g?.topic, 20), sp: cleanStr(g?.text || g?.ta || g?.summary, 400), en: cleanStr(g?.en || g?.text || g?.summary, 400) }), 10),
    notes: arr(x.notes, sp, 30),
    unclear: arr(x.unclear, sp, 30),
    working: cleanStr(String(x.working || ""), 1500),
  });
};

export const config = {
  path: "/api/shop-summary",
  rateLimit: { windowLimit: 6, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
