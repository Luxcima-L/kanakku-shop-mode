// POST /api/understand — spoken text -> structured entry (sale / expense / return / product price).
// The AI only extracts numbers and names. Profit is calculated in the app, never by the AI.
import { guard, sarvam, gemini, useGemini, envStr, fail, ok, clampNum, cleanStr } from "../lib/guard.mjs";

export const SYSTEM = `You read one spoken bookkeeping sentence from a small seller in Tamil Nadu.
It may be in any language (Tamil, English, Hindi, Telugu, Malayalam, Kannada and others) or a mix like Tanglish, in any script, with filler words (vandhu, so, apram, naan).
Return ONLY a JSON object with these keys:
{"type":"sale"|"expense"|"return"|"product_price"|"summary"|"unknown",
 "period":"today"|"yesterday"|"week"|"month"|null,   // only for "summary"
 "focus":"profit"|"loss"|null,   // only for "summary": "which product made profit / loss?"
 "product":"English singular Title Case name, e.g. Diary, Sticker book, or null",
 "product_ta":"the product name in Tamil script, e.g. டைரி, or null",
 "qty":number|null,
 "price_each":number|null,   // SELLING price for one piece (vithen, sold, sale, vikkura vilai, விற்றேன், சேல்)
 "cost_each":number|null,    // COST/BUYING price for one piece (vaangina, cost, original cost, வாங்கின, காஸ்ட்)
 "cost_total":number|null,   // only if the speaker gives the TOTAL buying cost for all pieces ("bought 5 laptops for 520000")
 "total":number|null,        // only if the speaker gives a total amount instead of a per-piece price
 "courier":number|null, "packing":number|null,
 "return_charge":number|null,
 "expense_amount":number|null, "expense_label":"short English label or null"}
Rules:
- Convert every number word to digits: "one fifty" = 150, "நூத்தி அம்பது" = 150, "ஃபிஃப்டி" = 50, "rendu" = 2, "moonu" = 3.
- "ovvonnum", "each", "per piece", "ஒவ்வொன்னும்", "ஒவ்வொரு" mean the amount is per piece.
- If the speaker repeats the same quantity twice, it is still one quantity.
- An amount for a whole lot is a TOTAL: "bought 5 laptops for 520000" = cost_total 520000 (not cost_each). "sold them to 5 persons for 6 lakh" = qty 5, total 600000 (not price_each). Use price_each / cost_each only when the speaker says each / per piece / ஒவ்வொன்னும், or the amount is clearly for one piece.
- Filler like "ஒரு 2 bag" or "oru 2 bag" means qty 2 (ignore the "oru"). Repeating the product ("2 bag ... 2 bag-um") is still one sale.
- "ரெண்டும் / bag-உமே / rendum / ellam / serthu / both / total / மொத்தம்" with an amount means the amount is for ALL pieces together: put it in "total", not "price_each". Example: "2 bag-உமே 10,000-க்கு sale பண்ணேன்" = qty 2, total 10000, price_each null.
- Buying stock (e.g. "50 diary vaanginen, 5 rupees each") with no selling is type "expense" with expense_amount = qty x cost and expense_label like "Diary stock".
- "return", "ரிட்டர்ன்", "திரும்ப வந்துச்சு" = type "return".
- The seller may describe it from the CUSTOMER side: "2 person vandhu specs வாங்கிட்டு போனாங்க" / "customer vaangitu ponanga" / "N பேர் வாங்கினாங்க" means customers bought from the seller = type "sale" (NOT an expense). "N person / N பேர் / N customers" is the quantity (one piece each) unless pieces are said. "கண்ணாடி shop / medical shop / kadai / கடை" is the seller's shop, never the product: the product is the thing sold (e.g. "medicine", "specs"). Ignore "ஒரு" before "shop".
- "நான் வாங்கினதோட rate / vaangina rate / buying rate / cost ... ₹50" anywhere in the sentence (even after filler like "vandhu paathenna") is cost_each.
- If the speaker says they SOLD something (sale pannen, sale பண்ணேன், vithen, வித்தேன், விற்றேன், sold, kuduthen), the type is ALWAYS "sale", even if they also mention the original/buying cost. Put the buying cost in cost_each and the selling price in price_each. "oru dress" / "ஒரு dress" means qty 1.
- "product_price" is ONLY for setting prices when nothing was sold (e.g. "diary vaangina vilai 60, vikkura vilai 150").
- A QUESTION about profit with no new sale (e.g. "இன்னைக்கு லாபம் எவ்வளவு?", "indha vaaram evlo sambathichen?", "this month profit?") is type "summary" with period "today", "yesterday", "week" or "month" (default "today"). If they ask WHICH product made profit, focus "profit"; WHICH made a loss, focus "loss"; otherwise null. All other fields null.
- The product is the thing that was SOLD: the word next to the quantity and the sale verb ("2 கண்ணாடி sale பண்ணேன்" -> product கண்ணாடி / Spectacles). A product name mentioned only in passing (e.g. "sticker book" said once with no quantity or sale) is NOT the product.
- Use the known products list ONLY to match the spelling of the product that was sold; never pick a known product just because its name appears.
- Amount words are NEVER the product: lakh / லட்சம், thousand / ஆயிரம், crore / கோடி, rupees / ரூபாய், cash / பணம் are money. "ஒரு லட்சத்துக்கு sale பண்ணேன்" = total 100000 (product is whatever was sold; if not said, "Items").
- NEVER output a product the speaker did not say. If they sold many different things ("super market-ல நிறைய things வாங்குனாங்க", "items", "saaman"), product is "Items", product_ta "பொருட்கள்", and qty is the number of customers/bills if they give a per-customer amount. Never invent numbers that were not said; use null.`;

const TYPES = ["sale", "expense", "return", "product_price", "summary", "unknown"];
const PERIODS = ["today", "yesterday", "week", "month"];

export default async (req) => {
  const refused = await guard(req, "ai", 400);
  if (refused) return refused;

  let body;
  try { body = await req.json(); } catch { return fail(400, "Bad request"); }
  const text = cleanStr(body?.text, 1500);
  if (!text) return fail(400, "No text");
  const known = Array.isArray(body?.products)
    ? body.products.slice(0, 30).map((p) => cleanStr(p?.name, 40)).filter(Boolean)
    : [];

  const user = `Known products: ${known.join(", ") || "none"}\nSentence: ${text}`;
  let content = null, by = "";
  if (useGemini()) {
    const models = [...new Set([envStr("GEMINI_MODEL", "gemini-3.8-flash"), "gemini-3.5-flash"])];
    for (const model of models) {
      const g = await gemini(model, {
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 600, responseMimeType: "application/json" },
      }, 12000);
      const parts = g.data?.candidates?.[0]?.content?.parts;
      if (g.status === 200 && Array.isArray(parts)) {
        content = parts.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join("");
        by = model;
        break;
      }
      if (g.status === 504) break;
    }
  } else {
  const r = await sarvam("/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-105b",
      temperature: 0,
      max_tokens: 400,
      reasoning_effort: null,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: user },
      ],
    }),
  });
  if (r.status === 200 && typeof r.data?.choices?.[0]?.message?.content === "string") {
    content = r.data.choices[0].message.content;
    by = "sarvam-105b";
  }
  }

  if (typeof content !== "string" || !content) return fail(502, "AI not available");
  let x;
  try { x = JSON.parse(content.replace(/^```(json)?|```$/g, "").trim()); } catch { return fail(502, "AI not available"); }

  return ok({ by, ...normalize(x) });
};

// Whitelist and clamp everything the AI returns.
export function normalize(x) {
  return {
    type: TYPES.includes(x.type) ? x.type : "unknown",
    period: PERIODS.includes(x.period) ? x.period : null,
    focus: ["profit", "loss"].includes(x.focus) ? x.focus : null,
    product: cleanStr(x.product, 40) || null,
    product_ta: cleanStr(x.product_ta, 40) || null,
    qty: clampNum(x.qty, 0, 100000),
    price_each: clampNum(x.price_each),
    cost_each: clampNum(x.cost_each),
    cost_total: clampNum(x.cost_total),
    total: clampNum(x.total),
    courier: clampNum(x.courier),
    packing: clampNum(x.packing),
    return_charge: clampNum(x.return_charge),
    expense_amount: clampNum(x.expense_amount),
    expense_label: cleanStr(x.expense_label, 40) || null,
  };
}

export const config = {
  path: "/api/understand",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
