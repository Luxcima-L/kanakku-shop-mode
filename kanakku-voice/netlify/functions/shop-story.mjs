// POST /api/shop-story  {lang, facts}  -> {text}
// Writes the Shop Mode report as 2-3 friendly spoken sentences in the language the shop was speaking
// (any language: Telugu, Malayalam, Kannada, Bengali...). The numbers are already worked out on the phone;
// Gemini only puts them into words and must not change them. Small daily cap.
import { guard, gemini, envStr, fail, ok, cleanStr } from "../lib/guard.mjs";

const SYSTEM = `You are Kanakku, a friendly profit assistant for small shops in India.
Write the owner's business report as 2 or 3 short spoken sentences, in the language with the given code, in its own script, the natural everyday way people in that language talk.
Use ONLY the facts given. Keep every number exactly as given (write rupees as ₹ with digits). Do not add advice, greetings or anything else.
If no_sales is true and wider_period is given, say there are no sales yet in this period, then give the wider period's sales (and profit if known).
If no_sales is true and there is no wider_period, say nothing is recorded yet and that they can tap to talk or turn on Shop Mode.
Return only the sentences.`;

export default async (req) => {
  const stop = await guard(req, "story", 300);
  if (stop) return stop;
  let body;
  try { body = await req.json(); } catch { return fail(400, "Bad request"); }
  const lang = cleanStr(body?.lang, 8).toLowerCase();
  if (!/^[a-z]{2,3}$/.test(lang)) return fail(400, "Bad language");
  const f = body?.facts && typeof body.facts === "object" ? body.facts : {};
  const n = (v) => (Number.isFinite(+v) ? Math.round(+v) : null);
  const facts = {
    period: cleanStr(f.period, 20), sales_rupees: n(f.sales), profit_rupees: n(f.profit), profit_known: !!f.profitKnown,
    top_item: cleanStr(f.top, 40), owed_top_person: cleanStr(f.owedName, 40), owed_top_rupees: n(f.owedAmt), owed_total_rupees: n(f.owedTotal),
    people_owing: n(f.owedCount), no_sales: !!f.empty,
    wider_period: f.wider && typeof f.wider === "object" ? { period: cleanStr(f.wider.period, 20), sales_rupees: n(f.wider.sales), profit_rupees: n(f.wider.profit), profit_known: !!f.wider.profitKnown } : null,
  };
  const models = [...new Set([envStr("GEMINI_MODEL", "gemini-3.8-flash"), "gemini-3.5-flash"])];
  const req2 = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: "user", parts: [{ text: `Language code: ${lang}\nFacts: ${JSON.stringify(facts)}` }] }],
    generationConfig: { temperature: 0.4, maxOutputTokens: 400 },
  };
  for (const model of models) {
    const r = await gemini(model, req2, 9000);
    const parts = r.data?.candidates?.[0]?.content?.parts;
    if (r.status === 200 && Array.isArray(parts)) {
      const text = cleanStr(parts.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join(" "), 600);
      if (text) return ok({ text, lang });
    }
    if (r.status === 504) break;
  }
  return fail(502, "Could not write the report right now.");
};

export const config = { path: "/api/shop-story", rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] } };
