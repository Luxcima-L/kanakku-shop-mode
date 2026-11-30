# Kanakku (கணக்கு): just speak, know your real profit

**Scaler × Wispr Flow Hackathon 2026 · Theme: Livelihoods and small business**

Small business owners in Tamil Nadu (online sellers, home businesses and small shops) see their sales every day, but buying cost, courier, packing and returns quietly eat the profit. Notebooks and spreadsheets are slow and need maths most owners never learned.

With Kanakku, the owner simply **talks**, like a phone call, in **Tamil, English or Hindi**:

> "இன்னைக்கு 3 saree வித்தேன், ஒன்னு 800, வாங்கினது 550"
> *(Sold 3 sarees today, 800 each, bought at 550)*

Kanakku shows the receipt (**gross profit ₹750**), says it back in a natural voice, asks **"இது சரியா?" (Is this right?)** and saves only after the owner says **சரி**. Later the owner asks "இந்த வாரம் லாபம் எவ்வளவு?" (What's my profit this week?) or "எந்த product-ல நஷ்டம்?" (Which product made a loss?) and hears the answer.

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
- the page shows **"Voice is off. API key not set."** (and the Tamil version)
- **tap-to-try examples and typing still work**: the on-device parser works out the profit, and the today / week / month summary works

### Turn on voice (optional)
1. Get a Gemini API key at <https://aistudio.google.com/apikey>
2. `cp kanakku-voice/.env.example .env`, then put your key after `GEMINI_API_KEY=`
3. `docker compose up --build` again

### Without Docker
```bash
cd kanakku-voice && npm install
GEMINI_API_KEY=your_key npm start      # key is optional
```

---

## How it works

### Main flow: live conversation (Gemini Live)
Tap the big mic once and talk; tap again to end. Kanakku replies instantly and the owner can interrupt it.

```
🎙️ mic ─► Gemini Live (WebSocket) ─► tool call ─► Kanakku's own code ─► receipt on screen
          hears Tamil / English /      record_entry   does ALL the maths,    + spoken reply
          Hindi, talks back            get_profit…    saves only after "சரி"
```

1. **`/api/live-token`** gives the browser a **single-use, short-lived token** (60 s to start, 10 minutes maximum). The real API key never leaves the server.
2. The browser streams the microphone (16 kHz) to **Gemini Live** and plays its voice (24 kHz). Owners can tell a sale like a story, with pauses; Kanakku waits for a longer silence and combines everything said since the last saved entry.
3. The AI may only call five actions: `record_entry`, `confirm_save`, `discard_pending`, `undo_last_saved`, `get_profit`. It passes **only the numbers the owner said**.
4. **Kanakku's own code calculates the profit**: selling price × qty − buying cost × qty − courier − packing − commission (returns subtract the lost profit and return courier). The AI never does the maths.
5. A sale is **saved only after the owner confirms** (சரி / yes / हाँ).
6. Languages: **Tamil (main), English and Hindi**. Unclear speech is treated as Tamil; other languages get a friendly "more languages coming soon".

### Backup flow: record and send
If the live connection is unavailable (blocked network, daily limit, Google busy), the app says so and switches to **Record and send** by itself (or the owner picks it with the switch under the mic):

```
🎙️ voice ─► /api/stt ─► profit maths ─► /api/reply ─► 🔊 voice
            (Gemini 3.8 Flash:   (in the app,     (Gemini words + Flash-Lite TTS voice,
             hears + understands)  never the AI)    app's numbers only)
```

### What Kanakku calculates today
Profit per sale, and profit by **product, day, week and month**, with a warning for products in loss ("check its price or courier"). Expenses the owner says (like rent or electricity) are subtracted too. It explains terms like net profit and margin, but **does not yet add repeating monthly expenses automatically or calculate tax**.

Sales stay **only on the owner's phone** (browser storage). No account, no server database.

Handles: sales, expenses, returns (with return courier), product cost/price memory, lot totals vs per-piece prices, follow-up answers ("50" after "what did it cost?"), and corrections.

### Next step (roadmap, not built yet)
A **Kanakku add-on for Google Sheets and Excel** (ask your sheet by voice), then integrations with billing and accounting apps where they allow it, so owners keep their tool and simply ask by voice.

---

## Project files

| Path | What it is |
|---|---|
| `kanakku-voice/public/` | The website (HTML, CSS, `app.js`, `live.js`, self-hosted Tamil fonts, security headers) |
| `kanakku-voice/public/live.js` | Live conversation: mic streaming, playback, interruption, the five actions |
| `kanakku-voice/src-app.js` | Readable source of `public/app.js` (parser, Tamil numbers, profit maths, UI) |
| `kanakku-voice/netlify/functions/` | API handlers: `live-token`, `stt`, `understand`, `reply`, `tts`, `status`, `login` |
| `kanakku-voice/netlify/lib/guard.mjs` | Shared security checks (origin, method, login, daily caps, timeouts) |
| `kanakku-voice/api/` | Vercel adapters to the same handlers |
| `kanakku-voice/server.mjs` | Standalone Node server for Docker/local runs. Uses the same handlers |
| `kanakku-voice/Dockerfile` + top-level `docker-compose.yml` | One-command start |
| `.github/workflows/docker-check.yml` | CI: proves `docker compose up` works with no keys |

The live version is hosted on Vercel (same code).

---

## Security

- **No secrets in this repository.** Keys are read only from the `GEMINI_API_KEY` (and optional `SARVAM_API_KEY`) environment variables (`.env` is git-ignored).
- **Live conversation never exposes the key.** The browser gets a single-use ephemeral token from `/api/live-token` (60 s to start a session, 10 minutes maximum), only after the same checks as every other endpoint.
- **The AI cannot change the numbers or save on its own.** It can only call five actions; Kanakku's code does the maths, and saving needs the owner's "yes".
- API accepts **POST only, from this website only** (origin check). Other sites get `403`.
- **Optional login.** Set `APP_USERS="name:password,name2:password2"` to show a login screen. Sessions are signed, HttpOnly, SameSite=Strict cookies (7 days); wrong passwords are limited to 8 tries per 15 minutes; every voice API refuses requests without a valid session. Leave it empty (the Docker default) and the app opens straight to the main screen.
- **Rate limits** per visitor and **daily caps** (live conversations 40, STT 400, AI 400, TTS 500 per day; change with `DAILY_CAP_*`) so nobody can drain the credits.
- Size limits on audio and text; errors from the AI service are never passed to the browser raw.
- Strict Content-Security-Policy: no third-party scripts, fonts or trackers, no embedding; the only outside connection allowed is Gemini Live (`wss://generativelanguage.googleapis.com`).
- Docker container runs as a non-root user with a read-only filesystem.
- **Also runs on Vercel**: `kanakku-voice/api/*.mjs` are thin adapters to the same handlers, and `vercel.json` carries the same security headers. Set the project's Root Directory to `kanakku-voice`.

## Built with
Google Gemini (Gemini Live for real-time conversation; Gemini 3.8 Flash and Flash-Lite TTS for the record-and-send backup) · Node.js · plain HTML/CSS/JS · Vercel · Docker. The typing box also works with Wispr Flow dictation.
