# Locaitra setup guide

Setting up Locaitra locally on a fresh machine. Tested on Windows, macOS, and Linux.

## 1. Prerequisites

Install these first:

- **Node.js 20+** — https://nodejs.org (LTS is fine; latest works too)
- **MongoDB** — pick one:
  - **Easiest: MongoDB Atlas free tier** — no install. Sign up at https://www.mongodb.com/cloud/atlas, create a free M0 cluster, copy the connection string.
  - **Local install:** MongoDB Community Server from https://www.mongodb.com/try/download/community. Default port is 27017.
  - **Docker:** `docker run -d -p 27017:27017 --name mongo mongo:7`
- **Git** — https://git-scm.com (Windows: get Git for Windows; it bundles the credential manager)

## 2. Clone the repo

```bash
git clone https://github.com/meetnama/locaitra.git
cd locaitra
```

## 3. Install dependencies

```bash
npm install
cd client && npm install && cd ..
```

Takes 1–2 minutes on a fast connection.

## 4. Configure secrets (3 files)

The repo doesn't ship credentials — create these three small config files.

### 4a. `.env` at repo root

Copy `.env.example` to `.env` and edit. The minimum to boot:

```
MOTHER_COMPANY_ID=000000000000000000000001
NODE_ENV=development
WEB_URL=http://localhost:5173/
SESSION_SECRET=any-random-string-at-least-32-chars-long
LLM_PROVIDER=gemini
```

`MOTHER_COMPANY_ID` is the ObjectId of the "platform owner" company. Any 24-character hex string works for testing.

Optional — leave blank if you don't have keys:
- `OPENAI_API_KEY` / `GEMINI_API_KEY` — only needed for AI translation. Without them, login + projects + segments + TM still work; AI translate requests return errors.
- `SMARTCAT_USERNAME` / `SMARTCAT_PASSWORD` — only needed for Smartcat XLIFF round-tripping.
- `EMAIL` / `PASSWORD` — Gmail SMTP for outbound mail. Without them, the dev mailer logs messages to the console (which is fine for testing — the verify/reset link prints there).

### 4b. `client/.env`

Copy `client/.env.example` to `client/.env`:

```
VITE_LOCHERE_ID=000000000000000000000001
VITE_GCP_BUCKET=
VITE_PROJECTS_FOLDER=projects
```

`VITE_LOCHERE_ID` must match `MOTHER_COMPANY_ID` from the backend `.env`.

### 4c. `config/keys_dev.js`

Copy `config/keys_dev.example.js` to `config/keys_dev.js` and update with your MongoDB connection string:

```js
module.exports = {
    mongoURI: "mongodb://127.0.0.1:27017/locaitra",  // local Mongo
    // OR for Atlas:
    // mongoURI: "mongodb+srv://USER:PASS@cluster.mongodb.net/locaitra",
    secretOrKey: "any-random-string-for-jwt-signing"
};
```

## 5. Start

```bash
npm run dev
```

You'll see two log streams (`[0]` backend, `[1]` Vite frontend). When Vite prints `Local: http://localhost:5173/`, open that URL.

## 6. Create your first account

The app has no seed data. On first run:

1. Open http://localhost:5173/
2. Click **Sign up**
3. Fill in the form, submit
4. The verification email is logged to the backend terminal (look for the URL in the `[0]` stream) since SMTP isn't configured
5. Click that link, then sign in

## 7. Health check

In another browser tab:

- http://localhost:5005/healthz — should return `{"status":"ok"}`
- http://localhost:5005/readyz — confirms Mongo connection is up

If `/readyz` says Mongo is down, your connection string in `config/keys_dev.js` is wrong or MongoDB isn't running.

## Common issues

| Symptom | Cause | Fix |
|---|---|---|
| Login page loads but submit hangs | Backend not running | Check port 5005, restart `npm run dev` |
| `MongooseError: connect ECONNREFUSED` | MongoDB not running | Start MongoDB or fix `keys_dev.js` connection string |
| Port 5005/5173 already in use | Stale process | `npx kill-port 5005 5173` |
| `MODULE_NOT_FOUND ./keys_dev` | Missing `config/keys_dev.js` | See step 4c |
| `Cannot find module 'X'` from `client/` | Forgot `cd client && npm install` | Run it |
| Backend boots but `/readyz` is `not_ready` | Mongo connection still establishing | Wait 5s, retry |

## What works without external API keys

Plenty for testing:
- Sign up, login, password reset (verify email goes to backend console)
- Create projects, upload source files (XLIFF, MXLIFF, DOCX, TXT)
- Browse segments, edit translations
- TM exact + fuzzy match
- Reviewer workflow (Created → InTranslation → InReview → Approved → Delivered)
- Active sessions, 2FA enrollment, API key management, GDPR export

Doesn't work without keys: AI auto-translate (needs `GEMINI_API_KEY` or `OPENAI_API_KEY`).

## Optional add-ons

- **Redis** (`REDIS_URL=redis://127.0.0.1:6379` in `.env`) — switches rate limiter and background jobs to Redis-backed durable implementations. Without it, both run in-process — fine for single-machine testing.
- **Sentry** (`SENTRY_DSN=...`) — error reporting. Off by default.
- **Google SSO** — needs Google Cloud OAuth credentials. See the SSO section in `.env.example`.

## Tests

```bash
npm test           # 142 unit tests, no infra needed, <2s
npm run test:server  # 26 integration tests, needs running backend + Mongo
npm run test:all     # everything
npm run loadtest     # 200 reqs / 20 concurrent against running backend
```
