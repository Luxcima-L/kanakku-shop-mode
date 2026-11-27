# Kanakku (கணக்கு): speak a sale, hear your real profit

**Build for Bharat · Theme: Livelihoods and small business**

Small online and home sellers in Tamil Nadu sell every day on Meesho, Instagram and WhatsApp, but most never find out their *real* profit after buying cost, courier, packing and returns. Keeping a notebook or an Excel sheet is slow, needs accounting knowledge, and usually gets dropped.

With Kanakku, the seller just **speaks** in Tamil, Tanglish or English:

> "மூணு diary 150 ரூபாய்க்கு வித்தேன், courier 60"

Kanakku understands the sentence, works out the real profit, and **replies in a natural Tamil voice**. If it doesn't know the buying cost yet, it asks once ("ஒரு Diary வாங்கின விலை எவ்வளவு?") and remembers it for next time.

© 2026 Luxcima L. All rights reserved.

---

## Run it with one command

You need [Docker](https://docs.docker.com/get-docker/).

```bash
git clone https://github.com/Luxcima-L/kanakku-voice.git
cd kanakku-voice
docker compose up --build
```

Open **http://localhost:8080**

### No key needed to start
The app starts and shows its main screen **without any secret keys**. Without a key:
- the page shows **"🔑 Voice key not set (GEMINI_API_KEY)"**
- **typing still works**: type a sale (e.g. `3 diary 150 rupees ku vithen, courier 60`) and the on-device parser works out the profit

### Turn on voice (optional)
1. Get a free key at <https://dashboard.sarvam.ai>
2. `cp kanakku-voice/.env.example .env`, then put your key after `GEMINI_API_KEY=`
3. `docker compose up --build` again

### Without Docker
```bash
cd kanakku-voice && npm install
GEMINI_API_KEY=your_key npm start      # key is optional
```

---

## How it works

```
🎙️ voice ─► /api/stt ─► /api/understand ─► profit maths ─► /api/reply ─► /api/tts ─► 🔊 voice
            (Gemini:      (Gemini: pulls out    (done in the     (Gemini: natural  (Gemini
             Tamil+English  product, qty, price,  app, never by    words, app's      voice)
             speech)        cost, courier)        the AI)          numbers only)
```

1. The browser records up to 55 seconds of speech, in pieces of 28 seconds; the texts are joined.
2. **`/api/stt`**: Google *Gemini* turns Tamil and English mixed speech into text.
3. **`/api/understand`**: Gemini returns only structured fields (type, product, qty, price, cost, courier, packing, return). Every field is whitelisted and range-checked. If the AI is unavailable, an **on-device parser** takes over.
4. **The app calculates the profit itself**: revenue − cost × qty − courier − packing − commission. The AI never does the maths, so the numbers are always exact.
5. **`/api/reply`**: Gemini words a short, natural spoken answer from the app's own numbers. Any reply with a number the app didn't calculate is rejected and a fixed sentence is used instead.
6. **`/api/tts`**: Gemini speaks the answer in Tamil or English. If it's unavailable, the browser's own voice is used.

Sarvam AI is still supported (`AI_PROVIDER=sarvam`) but switched off by default.
6. Sales stay **only on the seller's phone** (browser storage). No account, no server database.

Replies in **Tamil** when you speak Tamil or Tanglish, and in **English** when you speak plain English.

Without a voice key (e.g. `docker compose up`), the home screen shows **tap-to-try examples** so you can see sales, the cost question and the today/week/month summary without speaking.

Handles: sales, expenses (e.g. buying stock), returns (with return courier), product cost/price memory, follow-up answers ("50" after "what did it cost?"), and corrections (✎ Fix text).

---

## Project files

| Path | What it is |
|---|---|
| `kanakku-voice/public/` | The website (HTML, CSS, `app.js`, self-hosted Tamil fonts, security headers) |
| `kanakku-voice/src-app.js` | Readable source of `public/app.js` (parser, Tamil numbers, profit maths, UI) |
| `kanakku-voice/netlify/functions/` | API handlers: `stt`, `understand`, `tts`, `status` |
| `kanakku-voice/netlify/lib/guard.mjs` | Shared security checks (origin, method, daily caps, timeouts) |
| `kanakku-voice/server.mjs` | Standalone Node server for Docker/local runs. Uses the same handlers |
| `kanakku-voice/Dockerfile` + top-level `docker-compose.yml` | One-command start |
| `.github/workflows/docker-check.yml` | CI: proves `docker compose up` works with no keys |

The live version is hosted on Netlify (same code, Netlify Functions).

---

## Security

- **Also runs on Vercel**: `kanakku-voice/api/*.mjs` are thin adapters to the same handlers, and `vercel.json` carries the same security headers. Set the project's Root Directory to `kanakku-voice`.
- **Optional login.** Set `APP_USERS="name:password,name2:password2"` to show a login screen. Accounts live only in that environment variable. Sessions are signed, HttpOnly, SameSite=Strict cookies (7 days); wrong passwords are limited to 8 tries per 15 minutes; every voice API refuses requests without a valid session. Leave it empty (the Docker default) and the app opens straight to the main screen.
- **No secrets in this repository.** Keys are read only from the `GEMINI_API_KEY` (and optional `SARVAM_API_KEY`) environment variables (`.env` is git-ignored).
- API accepts **POST only, from this website only** (origin check). Other sites get `403`.
- **Rate limits** per visitor and **daily caps** (STT 200, AI 400, TTS 120 per day; change with `DAILY_CAP_*`) so nobody can drain the credits.
- Size limits: audio ≤ 1.5 MB / 30 s per piece, text ≤ 1500 chars, voice text ≤ 300 chars (Tamil/Latin only).
- Errors from the AI service are never passed to the browser raw.
- Strict Content-Security-Policy, no third-party scripts, fonts or trackers, no embedding (`frame-ancestors 'none'`).
- Docker container runs as a non-root user with a read-only filesystem.

## Built with
Google Gemini (speech-to-text, understanding, replies, TTS) · Node.js · plain HTML/CSS/JS · Netlify · Docker. The typing box also works with Wispr Flow dictation.
