# BharatForge AI — Autonomous Web Development Agency Platform

An autonomous, full-stack **AI Web Development Agency** powered by the **Google Gemini Interactions API** (`@google/genai` >= 3.12.0), a **React + Vite + Tailwind CSS** dark-mode Command Center, and a **Node.js + Express + SQLite** backend with built-in free-tier rate-limit throttling and retry backoff.

> **Model Note:** Per current Gemini API guidance, this project uses **`gemini-helium`** via `client.interactions.create(...)` in place of the deprecated `gemini-2.5-flash` model, delivering fast, token-efficient execution on the free tier with structured JSON outputs and stateful `previous_interaction_id` conversations.

---

## 1. Hierarchical Multi-Agent Architecture

```text
                       ┌─────────────────────────┐
                       │       CEO Agent         │  (Campaign Strategist)
                       │  Target Area, KPIs, INR │
                       └────────────┬────────────┘
                                    │
                                    ▼
                       ┌─────────────────────────┐
                       │      Manager Agent      │  (Operations & QA Gate)
                       │ Delegation, Hinglish QA │
                       │  & Generated Code QA    │
                       └─────┬──────┬───────┬────┘
                             │      │       │
            ┌────────────────┘      │       └────────────────┐
            ▼                       ▼                        ▼
┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────────┐
│     Scout Agent     │  │    Closer Agent     │  │  Web Builder Agent  │
│ Google Places / Mock│  │  2-Way Hinglish Chat│  │ Spec JSON Extractor │
│ Filters Out Websites│  │  & Req Gathering    │  │ + HTML/Tailwind/JS  │
└─────────────────────┘  └─────────────────────┘  └─────────────────────┘
```

- **CEO Agent (`backend/src/agents/ceoAgent.js`):** Sets campaign mission, INR pricing anchor, cultural Hinglish tone guidelines, KPIs, and delegates target categories to the Manager.
- **Manager Agent (`backend/src/agents/managerAgent.js`):** Delegates discovery tasks to Scout, validates **every outgoing Closer message** to guarantee warm, natural, non-spammy Indian Hinglish (rewriting robotic drafts automatically), and reviews generated website code before delivery.
- **Scout Agent (`backend/src/agents/scoutAgent.js` & `placesService.js`):** Scans local businesses via **Google Places API** when `GOOGLE_PLACES_API_KEY` is configured. When omitted, automatically runs a free **OpenStreetMap Nominatim + Overpass API & DuckDuckGo public search** discovery pipeline for any Indian city/neighborhood (falling back to localized mock data only if offline or zero public results match), filtering out businesses that already own an official domain.
- **Closer Agent (`backend/src/agents/closerAgent.js`):** Drafts personalized Indian Hinglish opening pitches (and can automatically embed a **Pitch-First Teaser Preview URL** using `PUBLIC_BASE_URL`), conducts stateful multi-turn WhatsApp-style conversations (`previous_interaction_id`), and handles pricing/objection questions and live Netlify URL delivery.
- **Requirement Extractor & Web Builder Agent (`backend/src/agents/builderAgent.js` & `deployService.js`):** Supports both instant **Pitch-First Teaser Previews** (`POST /api/websites/teaser/:leadId`) and full chat-compiled builds (`POST /api/websites/generate/:leadId`), generates responsive `index.html` (Tailwind CSS), `styles.css`, `app.js`, and `spec.json`, passes Manager Code QA, exports `.zip`, and supports **1-Click Live Deployment** to Netlify Drop (`POST /api/websites/:id/deploy`).

---

## 2. Project Structure

```text
AI Company/
├── README.md
├── .gitignore
├── backend/
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── index.js
│       ├── config/env.js
│       ├── db/
│       │   ├── database.js          # Swappable repository interface (SQLite <-> Supabase)
│       │   └── sqliteStore.js       # Node 24 native node:sqlite storage
│       ├── gemini/
│       │   ├── client.js            # @google/genai Interactions API wrapper
│       │   └── rateLimiter.js       # Sliding-window RPM queue + 429 backoff retries
│       ├── agents/
│       │   ├── orchestrator.js      # Real-time SSE agent state & telemetry bus
│       │   ├── ceoAgent.js
│       │   ├── managerAgent.js
│       │   ├── scoutAgent.js
│       │   ├── closerAgent.js
│       │   └── builderAgent.js
│       ├── services/
│       │   ├── placesService.js     # Google Places API + regional demo scraper fallback
│       │   ├── whatsappService.js   # Meta WhatsApp Cloud API integration & parser
│       │   └── demoFallback.js      # Offline evaluation mode when GEMINI_API_KEY is unset
│       └── routes/
│           ├── agencyRoutes.js
│           ├── leadRoutes.js
│           ├── chatRoutes.js
│           ├── websiteRoutes.js
│           ├── webhookRoutes.js     # GET/POST /api/webhook/whatsapp
│           └── settingsRoutes.js    # Safe .env persistence
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── App.jsx
        ├── index.css
        ├── api/client.js
        └── components/
            ├── Header.jsx
            ├── OrgChartTab.jsx
            ├── LeadFinderTab.jsx
            ├── ChatInboxTab.jsx
            ├── WebsiteStudioTab.jsx
            └── SettingsModal.jsx
```

---

## 3. Prerequisites

- **Node.js `>= 22.0.0`** (uses built-in `node:sqlite` — verified on Node v24.19.0, no C++ build tools required)
- **npm `>= 10`**

---

## 4. Local Setup & Running Commands

### Step 1: Install All Dependencies (Root, Backend & Frontend)

From the project root (`AI Company/`):

```bash
npm run install:all
```

Or install individually:

```bash
npm install
cd backend && npm install
cd ../frontend && npm install
```

*(Optional)* Copy `backend/.env.example` to `backend/.env` if you want to edit keys manually before starting (you can also configure all keys from the UI **Settings** modal).

### Step 2: One-Command Launch (Backend + Frontend + Browser)

From the project root (`AI Company/`):

```bash
npm start
```

This runs both `backend` (`http://localhost:4000`) and `frontend` (`http://localhost:5173`) concurrently and opens the dashboard automatically.

---

## 5. Configuration & Rate-Limit Protection

Click **Settings** in the dashboard header to configure (saved safely to `backend/.env` and hot-reloaded):

- **`GEMINI_API_KEY`**: Enables live `gemini-helium` multi-agent execution. *(When left blank, the platform runs in transparent Demo Fallback mode so you can explore the full workflow before adding a key.)*
- **`GOOGLE_PLACES_API_KEY`** *(Optional)*: Enables live Google Places API scraping. When omitted, Scout automatically queries **OpenStreetMap Nominatim + Overpass API & DuckDuckGo public listings** before falling back to localized mock data offline.
- **`PUBLIC_BASE_URL`** *(Default: `http://localhost:4000`)*: Public base URL (e.g., an `ngrok`, Render, or Vercel URL) attached to Pitch-First teaser preview links in Closer outreach messages.
- **`NETLIFY_AUTH_TOKEN`** *(Optional)*: Netlify Personal Access Token used by **Deploy Live** in Website Studio to publish generated sites directly to `https://*.netlify.app` via the Netlify Drop ZIP API.
- **`WHATSAPP_TOKEN`**, **`WHATSAPP_PHONE_NUMBER_ID`**, **`WHATSAPP_VERIFY_TOKEN`** *(Optional)*: Enables Meta WhatsApp Cloud API inbound/outbound messaging.
- **`GEMINI_MAX_RPM`** *(Default: `10`)*: Serializes all multi-agent Gemini requests through a paced queue with sliding-window RPM throttling and automatic exponential backoff retries on HTTP `429` / `503`.

---

## 6. Meta WhatsApp Cloud API Webhook

- **Verification (`GET`)**: `/api/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=ai-agency-verify&hub.challenge=12345`
- **Inbound Message (`POST`)**: `/api/webhook/whatsapp` — accepts standard Meta Cloud API webhook payloads as well as simplified test JSON (`{ "from": "+919829011223", "name": "Chai & Kahani", "text": "Haan demo link bhejo!" }`).

---

## 7. Production Build Check

```bash
cd frontend
npm run build
```
