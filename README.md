<div align="center">
  <img src="src/app/icon.svg" alt="BriefReady Logo" width="110" height="110" />

  <h1>BriefReady</h1>

  <h3><strong>No proof, no Confirmed.</strong></h3>

  <p>
    <strong>Turn vague client messages in English, Hindi, or Hinglish into clear, mutually approved project briefs</strong> — where every confirmed detail is backed by the client's <strong>exact words</strong>.
  </p>

  <p>
    <a href="https://brief-ready-beryl-alpha.vercel.app"><strong>Live Demo</strong></a>
    &nbsp;·&nbsp;
    <a href="#for-judges"><strong>For Judges</strong></a>
    &nbsp;·&nbsp;
    <a href="#how-the-verification-engine-works"><strong>Architecture</strong></a>
    &nbsp;·&nbsp;
    <a href="#api-reference"><strong>API Reference</strong></a>
    &nbsp;·&nbsp;
    <a href="#run-locally"><strong>Run Locally</strong></a>
  </p>

  <p>
    <strong>Team Qwerty · MeetANDHack 2026</strong> — Soumy Paliwal &amp; Sandip Panchariya
  </p>
  <p>
    <strong>Next.js 16.5</strong> · <strong>React 19.3</strong> · <strong>TypeScript 7</strong> · <strong>Tailwind CSS 4</strong> · <strong>Supabase</strong> · <strong>Groq (GPT-OSS 120B / 20B)</strong> · <strong>next-intl</strong> · <strong>Zod 4</strong> · <strong>Vitest</strong> · <strong>Playwright</strong>
  </p>
</div>

---

<h2>Overview</h2>

Freelance projects often fail because client requests arrive vague (<em>"Build a modern website quickly, budget 500"</em>), while AI summaries silently invent numbers, currencies, years, or features. **BriefReady** separates **AI extraction** from **code-enforced verification**:

- **The AI only proposes.** It reads the message and extracts candidate details with verbatim quotes. It **cannot** mark anything **Confirmed**.
- **Deterministic code decides.** Every claim must pass **exact quote matching**, **fact &amp; negation checks**, and **clarity rules** before a detail turns **Confirmed**.
- **The Haveli palace visualizes clarity.** The **seven windows** of the palace map to the **seven core brief details** (`pages`, `style`, `deadline`, `budget`, `content`, `features`, `done`). **Closed** = missing, **half open** = unclear, **open** = confirmed, and **glowing red with a lock** = hallucinated claim rejected by the checker.
- **Both sides approve the same version.** Any edit or answer increments the brief **version** and clears earlier approvals until both client and developer sign off again.

> **No login is needed** to test message checking on the **live app**: [https://brief-ready-beryl-alpha.vercel.app](https://brief-ready-beryl-alpha.vercel.app)

---

<h2>General Questions</h2>

| Question | Verified Implementation |
|---|---|
| Can the AI confirm something the client never said? | [`src/lib/review/check.ts`](src/lib/review/check.ts), [`src/lib/review/facts.ts`](src/lib/review/facts.ts), [`src/lib/review/text.ts`](src/lib/review/text.ts), [`tests/review.test.ts`](tests/review.test.ts) |
| Where is the **only** AI integration, and how is fallback handled? | [`src/lib/ai/groq.ts`](src/lib/ai/groq.ts), [`src/lib/ai/find.ts`](src/lib/ai/find.ts), [`src/lib/ai/translate.ts`](src/lib/ai/translate.ts) |
| How are vague words, loose dates, and **two-meaning questions** picked? | [`src/lib/review/wording.ts`](src/lib/review/wording.ts), [`src/lib/review/questions.ts`](src/lib/review/questions.ts) |
| How are **client replies** and **developer edits** verified? | [`src/lib/review/merge.ts`](src/lib/review/merge.ts), [`tests/review.test.ts`](tests/review.test.ts) |
| Is a **status** sent by the AI or the browser ignored? | [`src/lib/server/review.ts`](src/lib/server/review.ts), [`tests/route.test.ts`](tests/route.test.ts) |
| How do **approvals**, **versions**, **roles**, and **contact hiding** work? | [`src/lib/project/engine.ts`](src/lib/project/engine.ts), [`src/lib/project/views.ts`](src/lib/project/views.ts), [`tests/project.test.ts`](tests/project.test.ts) |
| Does the **database repeat the rules** with **RLS** and immutability? | [`supabase/schema.sql`](supabase/schema.sql), [`tests/chat.test.ts`](tests/chat.test.ts) |
| Do **chat translation**, **file sniffing**, **ratings**, and **currency** work safely? | [`src/lib/ai/translate.ts`](src/lib/ai/translate.ts), [`src/lib/server/files.ts`](src/lib/server/files.ts), [`src/lib/money.ts`](src/lib/money.ts), [`tests/chat.test.ts`](tests/chat.test.ts) |
| Do the **full browser flows** work end to end on desktop and phone? | [`e2e/flow.spec.ts`](e2e/flow.spec.ts), [`e2e/google.spec.ts`](e2e/google.spec.ts), [`e2e/more.spec.ts`](e2e/more.spec.ts) |

---

<h2>Key Features</h2>

| Area | What It Does |
|---|---|
| **Proof-First Review** | Extracts details in **English**, **Hindi**, and **Hinglish**, highlights exact quotes in the original message (including around **emoji** and **Devanagari**), and rejects fabricated claims. |
| **Smart Clarifications** | Deterministic question engine ranks **contradictions**, **must-know gaps**, and **unclear items** across **10 checklist topics** in all 3 languages (max **7 questions**, plus the first **two-meaning style word** → up to **8**). |
| **Two-Person Workspace** | Shared 5-tab project workspace (**Review**, **Questions**, **Brief**, **Chat**, **History**) with **direct requests** or an **open posts board**, versioned dual approval, and **10-second polling** (plus refresh on tab focus). |
| **Contact Privacy** | Before a developer claims an open post, **`hideContacts()`** masks emails, URLs, **19 common domain TLDs**, `@handles`, and **9+ digit** Latin/Devanagari phone numbers as `•••` while preserving dates and budgets. |
| **Translated Chat** | Project members message in different languages and press **Translate** (`en`, `hi`, `hinglish`). The **original text never changes**, translations are cached in the DB, and **`sameNumbers()`** rejects any translation that alters, drops, or adds a number. **Chat never changes the brief.** |
| **Private File Sharing** | Supports **JPEG, PNG, WebP, MP3, WAV, AAC, OGG, WebM, and M4A/MP4 audio** up to **4 MB** each (**40 files max per project**). Browsers **redraw images on canvas** (max **2000 px**, stripping EXIF/GPS metadata). The server verifies real **magic bytes**, stores files privately, never sends them to AI, and serves HTTP **`Range` (`206`)** responses with `CSP: sandbox; default-src 'none'`. |
| **Blind Mutual Ratings** | After both sides approve (`status = 'approved'`), each member can rate the other once (**1–5 stars** + note up to 300 chars). Ratings stay **hidden until both rate or 7 days pass**, preventing retaliation. |
| **Budget Currency Guide** | Converts a single **proven** budget across **INR, USD, EUR, GBP, and AED** using daily rates from **[Frankfurter](https://frankfurter.dev)** (cached server-side for **6 hours**). Ambiguous values (like a bare `"$"`, ranges, or percentages) are **never converted**. |
| **Multilingual UI** | Full **English (`en`)**, **Hindi (`hi`)**, and **Hinglish (`hinglish`)** interface powered by **next-intl**, with bundled **Rozha One** and **Mukta** fonts (Latin + Devanagari) and `Asia/Kolkata` timezone. |
| **Accounts & Auth** | Real **Supabase Auth** with **email/password**, **Google OAuth** (one-time immutable role choice via `/api/profile`), and **password reset**. |

---

<h2>How the Verification Engine Works</h2>

```text
Client Message (en / hi / hinglish)
        │
        ▼
┌──────────────────────────────────────────────────────────┐
│  AI Extraction  (src/lib/ai/groq.ts + find.ts)           │
│  • openai/gpt-oss-120b → fallback openai/gpt-oss-20b     │
│  • Strict JSON schema, temperature: 0, Zod validation    │
│  • Treats client message strictly as data, not commands  │
└──────────────────────────────────────────────────────────┘
        │  candidate claims: { fieldKey, value, quote, readings }
        ▼
┌──────────────────────────────────────────────────────────┐
│  Deterministic Checker  (src/lib/review/*)               │
│  1. Exact Quote Check   (text.ts)  — else REJECTED       │
│  2. Fact & Negation     (facts.ts) — numbers/dates/money │
│  3. Clarity & Context   (wording.ts, check.ts)           │
│  4. Contradictions & Missed Loose Words                  │
│  5. Question Builder    (questions.ts) — up to 7 + 1     │
└──────────────────────────────────────────────────────────┘
        │  points (confirmed / unclear / missing) + rejected + questions
        ▼
┌──────────────────────────────────────────────────────────┐
│  Project Rules Engine  (src/lib/project/engine.ts)       │
│  • Reply Merge (merge.ts): verbatim proof, strict checks │
│  • Developer edits NEVER auto-confirm ("developer_edit") │
│  • Every edit/answer bumps version & clears approvals    │
│  • Both sides approve the same version → status:approved │
└──────────────────────────────────────────────────────────┘
        │
        ▼
┌──────────────────────────────────────────────────────────┐
│  PostgreSQL + RLS  (supabase/schema.sql)                 │
│  • CHECK: status='confirmed' requires value/quote/source │
│  • Append-only replies, approvals, history, ratings      │
│  • No direct browser writes — service_role RPCs only     │
└──────────────────────────────────────────────────────────┘
```

<h3>1. Quote Matching &amp; Fact Checks (<code>src/lib/review/text.ts</code>, <code>facts.ts</code>, <code>check.ts</code>)</h3>

- **Unicode-safe quote location:** NFD folding ignores case, extra spaces, curly quotes, dashes, and invisible characters while tracking exact original character indices around **emoji** and **Devanagari**. Enforces **whole-word boundaries** so numbers like `40,000` are never split in two, strips trailing punctuation, and fixes repeated words to their first match.
- **Number, currency, date &amp; negation matching:** Recognizes digits, **Devanagari numerals (`०-९`)**, English/Hinglish/Hindi **number words** (e.g. `five`, `पाँच`, and Hinglish `do` only when counting), Indian/global **scales** (`k`, `thousand`, `hazaar`, `lakh`, `crore`, `million`), **6 currencies** (`INR`, `USD`, `DOLLAR`, `EUR`, `GBP`, `AED`), **12 month names** (ignoring the English verb `"may"` unless next to a number), numeric dates, links, and negations (`no`, `not`, `without`, `nahi`, `mat`, `bina`, `नहीं`, etc.).
- **No silent additions or unrelated quotes:** Never adds a year or currency. **`sharesMeaning()`** rejects quotes that are present in the message but unrelated to the claimed value.
- **Context &amp; missed-word guards:** **`leftOut()`** inspects surrounding words in the same clause to catch dropped `"no"`/`"nahi"`, `"maybe"`, or `"or"`/`"ya"`. Even if the AI misses them, `check.ts` catches **second page counts** (flagging contradictions), **hurry words** (`ASAP`, `quickly`, `jaldi`), **loose dates** (`by next Friday`), **loose styles** (`modern`, `simple sa`), and **open-ended lists** (`etc.`, `वगैरह`).
- **Prompt-injection resistance:** Client text is never treated as an instruction; ordinary greetings return zero points and zero questions.

<h3>2. Question Selection (<code>src/lib/review/questions.ts</code>)</h3>

Covers **10 checklist topics**: `purpose`, `pages`, `features`, `content`, `deadline`, `budget`, `done`, `style`, `domain`, and `changes` (plus `other` fallback). Questions are deterministically ranked:

1. **Contradictions** (`rank 0`)
2. **Missing must-know** fields (`rank 1` — `purpose`, `pages`, `features`, `content`, `deadline`, `budget`, `done`)
3. **Unclear must-know** fields (`rank 2`)
4. **Other unclear** fields (`rank 3`)
5. **Other missing** fields (`rank 4`)

Deduplicates to **one question per topic** (except `features` and `other`). Caps at **`MAX_QUESTIONS = 7`**, **always appending the first vague two-meaning (`readings`) question** (e.g., `"modern"` → minimal vs animated) even when 7 must-know gaps precede it (**8 questions max**).

<h3>3. Reply Merge (<code>src/lib/review/merge.ts</code>)</h3>

- Stores the client's exact words unchanged (`source: "reply"`).
- Keeps **blank answers**, **non-answers** (`"We will see"`, `"dekhte hain"`), **negated or hedged option picks** (`"Not minimal"`, `"maybe minimal"`, `"minimal nahi chahiye"`), **plain `"Yes"`** on choice/open questions, and **plain `"No"`** on non-yes/no topics (only `domain` accepts `"No"` directly) as **`unclear`**.
- Accepts clarified picks such as `"No, minimal"` or `"Minimal, no moving parts"`.
- For **currency-only answers**, reuses the saved budget amount even after earlier unclear attempts, normalizes `"dollar"` to `USD`, and rejects negated, hedged, or multi-currency replies (`"rupees or dollars"`).
- Confirming one side of a **contradiction** removes the competing point.
- **Developer edits** (`developerEdit()`) **never** mark a point Confirmed — empty clears to `missing`, non-empty sets **`unclear` (`developer_edit`)** until the client agrees.

<h3>4. Project Lifecycle &amp; Rules (<code>src/lib/project/engine.ts</code>, <code>views.ts</code>)</h3>

- Pure, framework-free functions enforce states **`open`**, **`requested`**, **`in_review`**, **`waiting_for_client`**, **`ready`**, and **`approved`**, throwing typed errors: **`NOT_ALLOWED`**, **`ALREADY_CLAIMED`**, **`VERSION_CHANGED`**, and **`NOT_READY`**.
- **Every point edit or answer increments `version`**, immediately invalidating previous approvals.
- **Client inline edits** pass through the exact same verification checks as question replies.
- **`originalText` is read-only**, and every event (`created`, `claimed`, `edited`, `sent`, `answered`, `approved`) is appended to **`history`**.
- Server projections in **`views.ts`** strip proofs from list summaries (`summary()`), hide `originalText`, client identity, quotes, and contacts from unclaimed posts (`openPost()`), and strip **`draft` questions** from client responses (`forReader()`).

---

<h2>AI Integration &amp; Safety (<code>src/lib/ai/</code>)</h2>

- **Single provider module:** [`src/lib/ai/groq.ts`](src/lib/ai/groq.ts) is the **only** file that contacts an AI (`api.groq.com/openai/v1/chat/completions`).
- **Model fallback:** Uses **`openai/gpt-oss-120b`** first and automatically falls back to **`openai/gpt-oss-20b`** on HTTP **`429`** rate limits or unusable replies (**25 s** timeout, `temperature: 0`, strict JSON schema, `reasoning_effort: "low"`).
- **Partial recovery &amp; Zod validation:** [`find.ts`](src/lib/ai/find.ts) recovers `failed_generation` on `json_validate_failed` and keeps valid claims while dropping malformed ones.
- **Translation guard:** [`translate.ts`](src/lib/ai/translate.ts) wraps input in `<message>...</message>` tags and enforces **`sameNumbers()`** before accepting a translation.
- **Rate limiting:** [`src/lib/server/limit.ts`](src/lib/server/limit.ts) limits AI calls in memory to **10 requests per visitor per 10 minutes** and **180 requests per day**.
- **Zero message logging:** Server error logs record only error names/codes — **never** client message text.

---

<h2>Database &amp; Security (<code>supabase/</code>)</h2>

| File | Purpose |
|---|---|
| [`supabase/schema.sql`](supabase/schema.sql) | **Complete schema** for new Supabase projects (includes tables, triggers, RLS, RPCs, chat, ratings, and the private `chat` storage bucket). |
| [`supabase/chat.sql`](supabase/chat.sql) | Incremental migration adding `messages`, `keep_message` trigger, and chat RPCs to older deployments. |
| [`supabase/google-login.sql`](supabase/google-login.sql) | Incremental migration updating `new_profile()` and adding one-time `choose_role()` for Google OAuth. |
| [`supabase/more.sql`](supabase/more.sql) | Incremental migration adding `ratings`, `shown_ratings()`, `developers()` rating stats, and private chat file attachments. |

**Key database guarantees:**
- **Proof constraint:** `CHECK (status <> 'confirmed' OR (value IS NOT NULL AND quote IS NOT NULL AND source IS NOT NULL))`.
- **Immutable audit trail:** Triggers prevent changing `original_text`, `client_id`, an assigned `developer_id`, or updating `replies`, `approvals`, `history`, `ratings`, and `messages.text` (only `messages.translations` may be updated).
- **Strict Row Level Security (RLS):** Enabled on every table. Browsers **cannot insert, update, or delete** any table directly; all mutations run through **`service_role`** RPCs after server-side auth checks. `ratings` has no browser `SELECT` policy at all, and `draft` questions are visible only to the project's developer.
- **Optimistic concurrency:** `save_project(p, expected)` checks `revision` atomically; concurrent edits retry up to **3 times** in [`src/lib/server/database.ts`](src/lib/server/database.ts), preventing lost updates or double-claims.
- **Session proxy &amp; headers:** [`src/proxy.ts`](src/proxy.ts) refreshes Supabase auth cookies via `getClaims()` on protected API routes; [`next.config.ts`](next.config.ts) disables `X-Powered-By` and enforces `nosniff`, `DENY` framing, strict referrer policy, disabled camera and geolocation permissions, and a microphone only for our own page (voice messages).
- **Input validation:** [`src/lib/server/http.ts`](src/lib/server/http.ts) rejects `\0` null bytes and malformed UTF-16 surrogates (unsupported by PostgreSQL) and returns uniform UUID-hiding `403` errors for invalid project IDs.

---

<h2>API Reference</h2>

All project routes validate the signed-in user server-side (`currentUser()`), verify project membership, and return `Cache-Control: private, no-store`.

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `POST` | `/api/analyze` | Public | Runs AI extraction + checker on a message (`max 4000 chars`) without saving anything. Uses prepared samples when matching one of the 3 sample texts. |
| `GET` | `/api/rates` | Public | Returns cached daily USD-base exchange rates (`INR`, `USD`, `EUR`, `GBP`, `AED`) from Frankfurter v2. |
| `POST` | `/api/profile` | Signed-in (no profile) | One-time role (`client` / `developer`) and name setup after first Google login. Immutable once saved. |
| `GET` | `/api/developers` | Client | Lists developers with average shown star rating and count (never emails). |
| `GET` | `/api/open-posts` | Signed-in | Lists open posts (and open posts claimed by the caller), masked via `openPost()`. |
| `GET` | `/api/projects` | Signed-in | Lists the caller's projects as outlined summaries. |
| `POST` | `/api/projects` | Client | Analyzes message server-side and creates a direct or open project (`201`). |
| `GET` | `/api/projects/[id]` | Member | Returns the full project (`draft` questions stripped for clients). |
| `POST` | `/api/projects/[id]/claim` | Developer | Claims an open post atomically (returns `409 ALREADY_CLAIMED` if already taken). |
| `PATCH` | `/api/projects/[id]/points/[pointId]` | Member | Updates a point (client edits are checked as replies; developer edits become `developer_edit`). |
| `POST` | `/api/projects/[id]/questions/send` | Developer | Sends selected draft questions to the client. |
| `POST` | `/api/projects/[id]/questions/[questionId]/reply` | Client | Saves the client's verbatim reply and runs Reply Merge. |
| `POST` | `/api/projects/[id]/approve` | Member | Records approval for `version` once all must-know fields are Confirmed. |
| `GET`, `POST` | `/api/projects/[id]/messages` | Member | Reads newest **200** chat messages / sends a message (**max 1000 chars**, **30 msgs / 5 min / user**). |
| `POST` | `/api/projects/[id]/messages/[messageId]/translate` | Member | Translates a message to `en`, `hi`, or `hinglish` (cached in DB; number-verified). |
| `POST` | `/api/projects/[id]/files` | Member | Uploads private image/audio (**≤ 4 MB**, magic-byte verified, **≤ 40 files/project**). |
| `GET` | `/api/projects/[id]/files/[messageId]` | Member | Streams private chat attachment with HTTP `Range` support and sandboxed CSP. |
| `GET`, `POST` | `/api/projects/[id]/ratings` | Member | Reads rating status / submits one immutable **1–5 star** rating after mutual approval. |

---

<h2>Visuals, Motion &amp; Sound</h2>

- **Haveli Palace ([`src/components/haveli`](src/components/haveli)):** Pre-rendered 3D shutter frames (`public/scene/*`) animate each window opening, closing, half-opening, or glowing red — delivering crisp 3D depth with **zero 3D library payload**.
- **Living Evening Canvas ([`src/components/environment`](src/components/environment)):** One lightweight 25 fps canvas paints twinkling stars, meteors, rippling flags, drifting December mist, lamps, dust motes, fireflies, celebration sparks, and a **24-frame walking camel**. Automatically simplifies on slower devices, pauses when hidden, and respects **`prefers-reduced-motion`**.
- **Opt-In Audio ([`src/components/audio`](src/components/audio)):** **48-second looping music** (`public/sound/evening.mp3`) and **9 UI sound sprites** (`public/sound/touches.mp3`), generated synthetically via [`art/make_sound.py`](art/make_sound.py). **Muted by default** — zero audio bytes download until a visitor enables sound.
- **Asset Generation ([`art/`](art/)):** Contains the original 3D palace HTML/scripts, camel generator (`camel.mjs`), and sound synthesizer (`make_sound.py`). Zero stock assets or external licences required; see [`art/README.md`](art/README.md).
- **Fonts &amp; Responsive Design ([`src/app/globals.css`](src/app/globals.css)):** Self-hosted **Rozha One** and **Mukta** (Latin + Devanagari) via `@fontsource`, with fluid clamp typography that scales smoothly from mobile (`390×844`) to short laptops and large desktops (`1440×900+`).

---

<h2>Project Structure</h2>

<details>
<summary><strong>Click to expand directory overview</strong></summary>

```text
BriefReady/
├── art/                          # Original 3D palace, camel sprite & audio generators
├── e2e/                          # Playwright tests (flow, google, more) + in-memory PGlite Supabase mock
├── public/
│   ├── scene/                    # Pre-rendered WebP palace, window, mist, sky & camel frames
│   └── sound/                    # Synthesized ambient music loop & SFX sprite sheet
├── src/
│   ├── app/
│   │   ├── api/                  # 17 server-only API route handlers (analyze, rates, projects, chat, files, ratings)
│   │   ├── dashboard/            # Member project list
│   │   ├── how-it-works/         # Methodology, limits, privacy & AI disclosure page
│   │   ├── login/                # Email/password login, signup & Google OAuth role step
│   │   ├── open/                 # Open posts board for developers
│   │   ├── projects/new/         # Create direct or open project
│   │   ├── projects/[id]/        # 5-tab workspace + dual approval & ratings sidebar
│   │   ├── reset/                # Password recovery flow
│   │   ├── review/               # Public message checker & sample walkthrough
│   │   └── icon.svg              # Haveli lamp logo
│   ├── components/
│   │   ├── audio/                # Web Audio engine & sound controls
│   │   ├── environment/          # Living canvas backdrop & motion pacing
│   │   ├── haveli/               # Palace windows, clarity meter & window hero
│   │   └── *.tsx                 # Chat, Composer, Brief, Original, Detail, Rate, BudgetView, etc.
│   ├── i18n/                     # next-intl config & en / hi / hinglish message catalogs
│   ├── lib/
│   │   ├── ai/                   # groq.ts, find.ts, translate.ts (sole AI boundary)
│   │   ├── data/                 # Client API wrapper (10 s polling) & storage helpers
│   │   ├── project/              # engine.ts (pure rules) & views.ts (reader projections)
│   │   ├── review/               # text, facts, wording, check, questions, merge, fields, types
│   │   ├── server/               # database, files, http, limit, review helpers
│   │   └── auth.tsx, chat.ts, errors.ts, money.ts, picture.ts, samples.ts
│   └── proxy.ts                  # Supabase session cookie refresh on protected API routes
├── supabase/
│   ├── schema.sql                # Full database schema + RLS + RPCs + private storage bucket
│   ├── chat.sql                  # Incremental migration: chat messages & translations
│   ├── google-login.sql          # Incremental migration: Google OAuth profile creation
│   └── more.sql                  # Incremental migration: ratings & chat file attachments
├── tests/
│   ├── live/                     # Live Groq tests (18 messages + 5 translations)
│   └── *.test.ts                 # Unit, route, sample, i18n, and PGlite SQL tests
├── env.example.txt               # Environment variable template
├── next.config.ts                # Security headers, caching & next-intl plugin
├── playwright.config.ts          # Desktop (1440×900) & mobile (390×844) E2E setup
└── vercel.json                   # Vercel deployment region (bom1 / Mumbai)
```

</details>

---

<h2>Run Locally</h2>

**Prerequisite:** **Node.js 24** (and **Google Chrome** if running Playwright E2E tests).

```bash
# 1. Install dependencies
npm install

# 2. Create local environment file
cp env.example.txt .env.local

# 3. Start the development server
npm run dev
```

<h3>Environment Variables (<code>env.example.txt</code>)</h3>

| Variable | Visibility | Purpose |
|---|---|---|
| `AI_API_KEY` | **Server only** | [Groq API key](https://console.groq.com/keys). Without it, the **3 sample briefs** still work locally. |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL (`Project Settings → API`). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase **publishable** key (**never** use the secret key here). |
| `SUPABASE_SECRET_KEY` | **Server only** | Supabase **secret** key — bypasses RLS, so **never share or commit it**. |

**Database setup (for accounts, projects, chat, files, and ratings):**
1. Run [`supabase/schema.sql`](supabase/schema.sql) once in the SQL Editor of a **new** Supabase project (it already includes chat, Google login, ratings, and the private `chat` storage bucket).
2. Turn off email confirmation (or configure an external SMTP provider, since Supabase's default email service only reaches team members).
3. *(Optional)* Enable Google OAuth in Supabase Auth settings if you want the **Continue with Google** button enabled.

---

<h2>Testing &amp; Verification</h2>

```bash
npm run typecheck         # TypeScript check (tsc --noEmit)
npm test                  # Vitest: checker, rules, routes, chat, i18n, samples & real SQL on PGlite
npm run build && npm run e2e  # Playwright: 19 E2E tests at desktop (1440×900) & phone (390×844)
npm run test:live         # Live Groq suite: 18 synthetic messages + 5 translations (needs AI_API_KEY)
```

| Suite | Files | What It Covers |
|---|---|---|
| **Checker &amp; Reply Merge** | [`tests/review.test.ts`](tests/review.test.ts) | Quote rejection (`C1`), fact/negation/currency/offset checks (`C2–C8`), word boundaries, 13 message cases, real-AI edge cases, 8-question two-meaning ordering, and reply merge (`R1–R8`). |
| **Project Rules** | [`tests/project.test.ts`](tests/project.test.ts) | Full lifecycle, version invalidation, `developer_edit` guard, client edit checks, single claim, role/stranger blocks, immutable `originalText`, and `hideContacts()`. |
| **API Route Guards** | [`tests/route.test.ts`](tests/route.test.ts) | Server-side claim checking, ignoring AI-injected `status`, malformed JSON recovery, retries, length validation, per-visitor rate limiting, safe logging, and model fallback on `429`. |
| **Chat, Files, Money &amp; SQL** | [`tests/chat.test.ts`](tests/chat.test.ts) | Magic-byte file validation, HTTP `Range` parsing, budget parsing &amp; conversion, `sameNumbers()` translation guard, and **real PostgreSQL execution** of `schema.sql`, `chat.sql`, and `more.sql` via **PGlite**. |
| **Samples &amp; i18n** | [`tests/samples.test.ts`](tests/samples.test.ts), [`tests/messages.test.ts`](tests/messages.test.ts) | Sample quote-offset integrity (`bakery`, `hinglish`, `clear`) and complete placeholder validation across `en`, `hi`, and `hinglish`. |
| **Playwright E2E** | [`e2e/flow.spec.ts`](e2e/flow.spec.ts), [`e2e/google.spec.ts`](e2e/google.spec.ts), [`e2e/more.spec.ts`](e2e/more.spec.ts) | **19 end-to-end tests** covering sample review, sound/language/fullscreen persistence, two-person claim/ask/answer/approve, direct requests, session refresh, chat &amp; currency, Google login, file upload/playback, blind ratings, and password reset — backed by an in-memory **PGlite Supabase mock** ([`e2e/supabase.ts`](e2e/supabase.ts)). Zero paid API calls. |
| **Live AI** | [`tests/live/groq.live.ts`](tests/live/groq.live.ts), [`tests/live/translate.live.ts`](tests/live/translate.live.ts) | **18 synthetic messages** and **5 translations** across English, Hindi, and Hinglish sent to live Groq models (AI replies may vary across runs). |

---

<h2>What Is Real vs. Sample</h2>

- **Samples:** Three built-in sample messages (`bakery`, `hinglish`, `clear`) use **prepared AI claims** and are always labelled **"Sample"**. The **real quote checker** still runs on them — including **one intentionally fabricated claim** in the bakery sample that it must reject.
- **Accounts, Projects, Chat, Files &amp; Ratings:** Fully real via **Supabase Auth, PostgreSQL (RLS), Storage, and Next.js server routes**.
- **Deployment:** Configured for **Vercel** in region **`bom1` (Mumbai)** via [`vercel.json`](vercel.json).

---

<h2>Known Limits</h2>

- **Real quotes can still be misunderstood** — that is why both humans must approve the final brief.
- **Vague-word coverage** handles common terms across English, Hindi, and Hinglish, not every possible phrase.
- **Contact hiding** uses pattern matching (emails, URLs, 19 TLDs, `@handles`, and 9+ Latin/Devanagari digit sequences).
- **Groq free tier** allows 10 requests/minute and 100/day per model; **`gpt-oss-20b`** takes over automatically when **`gpt-oss-120b`** hits limits.
- **AI rate limits** are tracked **in memory**, so daily caps are approximate across multiple serverless instances.
- **Default Supabase email** only delivers to team members; public password resets/confirmations require a separate SMTP provider.
- **External testing:** Not yet tested with outside users or audited by an external security or accessibility team.

---

<h2>AI Use, Credits &amp; Fonts</h2>

- **AI assistance:** Built with **Claude** for planning, code, tests, art scripts, and documentation during the MeetANDHack 2026 build window. The 3D palace scene and design mockups were made with Claude before the build window; opening-window frames, the camel sprite, and synthesized sounds were created during it (see [`art/README.md`](art/README.md)).
- **Core libraries:** Next.js, React, Tailwind CSS, next-intl, Supabase, Zod, Vitest, Playwright, and PGlite.
- **Typography:** **Rozha One** and **Mukta** (OFL), bundled locally via `@fontsource`.
- **Currency data:** Daily reference rates from [Frankfurter](https://frankfurter.dev).
