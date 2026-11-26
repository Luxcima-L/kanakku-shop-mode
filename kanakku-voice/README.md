# Kanakku (கணக்கு) — voice core

Speak a sale in Tamil / Tanglish → see and hear the real profit.
© 2026 Luxcima L. All rights reserved.

## How it works
1. The browser records your voice (max 25 s).
2. `/api/stt` → Sarvam Saaras v4 turns it into text (Tamil + English mixed).
3. `/api/understand` → Sarvam AI pulls out product, quantity, prices, courier. (Backup: on-device parser.)
4. The app calculates profit itself (the AI never does the maths).
5. `/api/tts` → Sarvam Bulbul speaks the result in Tamil.

## Security (see claude/kanakku-security.md in the Career project)
- The Sarvam key is ONLY in Netlify → Site configuration → Environment variables → `SARVAM_API_KEY`. Never in code, never in chat.
- Endpoints accept POST only, from this website only (origin check).
- Per-visitor rate limits + daily caps (stt 200, ai 400, tts 120 per day; change with `DAILY_CAP_STT`, `DAILY_CAP_AI`, `DAILY_CAP_TTS`).
- Audio max 1.5 MB / 25 s, text max 600 chars, TTS text max 300 chars and Tamil/Latin only.
- Strict Content Security Policy, no third-party scripts or fonts, no embedding.
- Sales data stays in the visitor's browser only.

## Files
- `public/` — the website (only this folder is public)
- `netlify/functions/` — the private server code
- `src-app.js` — readable source of `public/app.js` (minified copy is served)
