# BriefReady

**Live: https://brief-ready-beryl-alpha.vercel.app**  

BriefReady turns a vague client message into a clear project brief. **No proof, no Confirmed:** a detail counts as confirmed only when the client's own words prove it.

Team Qwerty, MeetANDHack 2026: Soumy Paliwal and Sandip Panchariya.

## For judges

| Question | Where to look |
|---|---|
| Can the AI confirm something the client never said? | [`src/lib/review/check.ts`](src/lib/review/check.ts), [`tests/review.test.ts`](tests/review.test.ts) |
| How are questions chosen and ordered? | [`src/lib/review/questions.ts`](src/lib/review/questions.ts), [`tests/review.test.ts`](tests/review.test.ts) |
| How are client replies and developer edits checked? | [`src/lib/review/merge.ts`](src/lib/review/merge.ts), [`tests/review.test.ts`](tests/review.test.ts) |
| How do approvals, versions, roles, and contact hiding work? | [`src/lib/project/engine.ts`](src/lib/project/engine.ts), [`tests/project.test.ts`](tests/project.test.ts) |
| Is a status sent by the AI or the browser ignored? | [`tests/route.test.ts`](tests/route.test.ts) |
| Does the database repeat the rules? | [`supabase/schema.sql`](supabase/schema.sql) |
| Do the two-person, login, file, and rating flows work end to end? | [`e2e/flow.spec.ts`](e2e/flow.spec.ts), [`e2e/google.spec.ts`](e2e/google.spec.ts), [`e2e/more.spec.ts`](e2e/more.spec.ts) |


## How it works

1. Paste a client's message in English, Hindi or Hinglish.
2. An AI (GPT-OSS 120B on Groq) lists the details and copies the client's exact words for each one.
3. Our own code checks every claim. The AI cannot mark anything Confirmed.
   - **Are the words there?** If the quote is not in the message, the claim is rejected. Matching ignores case and extra spaces, keeps exact character offsets around emoji and Devanagari, avoids cutting words or numbers in two, strips trailing full stops from quotes, and always highlights the first match for repeated words.
   - **Do the facts match?** Numbers (including words like "five" and "पाँच"), dates, currencies and negations must match the message — even if the quote leaves out "no"/"nahi" or an unsure word sits outside the quote. Unrelated quotes prove nothing, and no year or currency is ever added.
   - **Is it clear?** "Modern", "ASAP", "quickly", "simple sa", "etc.", relative dates, missing currencies, and "maybe" become questions — including hurry or loose date/style words the AI misses. Contradictions (even when the AI saw only one number) stay unclear until resolved. Prompt-injection text in a message is ignored, and ordinary greetings produce no points or questions.
4. The client answers, windows open on the palace, and both sides approve the same version.

### Questions, reply checks and project rules

- **Question selection ([`src/lib/review/questions.ts`](src/lib/review/questions.ts)):** our code picks and orders questions in English (`en`), Hindi (`hi`) and Hinglish (`hinglish`) across 10 checklist topics (`purpose`, `pages`, `features`, `content`, `deadline`, `budget`, `done`, `style`, `domain`, `changes`): contradictions first, then missing must-know details, unclear must-know details, other unclear details, and finally other missing details (keeping one question per topic except `features` and `other`). It asks at most 7 questions — except the first vague word with two meanings (such as "modern") is always asked too, even after 7 must-know gaps (8 questions total).
- **Reply merge ([`src/lib/review/merge.ts`](src/lib/review/merge.ts)):** every answer stores the client's exact words unchanged as the quote (`source: "reply"`). Blank replies, non-answers ("We will see"), negated or hedged choices ("Not minimal", "maybe minimal", "minimal nahi chahiye"), plain "Yes" on multi-option or open questions, and plain "No" on anything except `domain` stay unclear. Clarified picks ("No, minimal", "Minimal, no moving parts") still confirm. Currency-only replies reuse the saved budget amount even after an earlier unclear reply, normalize "dollar" to `USD`, and reject negated, hedged or multi-currency answers. Picking a side of a contradiction removes the competing point. A developer's edit never marks a detail Confirmed (`developer_edit` stays unclear until the client confirms it).
- **Project rules ([`src/lib/project/engine.ts`](src/lib/project/engine.ts)):** pure functions with no database or browser code enforce every state (`open`, `requested`, `in_review`, `waiting_for_client`, `ready`, `approved`) and error (`NOT_ALLOWED`, `ALREADY_CLAIMED`, `VERSION_CHANGED`, `NOT_READY`). Every point edit or answer raises `version`, which clears earlier approvals; both sides must approve the same version once every must-know detail is Confirmed. A client's inline edit goes through the same reply checks as an answer. `originalText` is read-only and every action (`created`, `claimed`, `edited`, `sent`, `answered`, `approved`) is recorded in `history`.
- **Contact hiding ([`src/lib/project/engine.ts`](src/lib/project/engine.ts)):** for open posts before a developer claims them, `hideContacts` masks emails, `http(s)://`/`www.` URLs, bare domains (19 common TLDs such as `.com`, `.in`, `.shop`), `@handles`, and phone numbers with 9 or more Latin or Devanagari digits as `•••`, while keeping dates (like `15.03.2027`) and budgets (like `40,000` or `1,00,000`).

The seven windows of the Haveli are the seven details of the brief. Closed means nobody said it, half open means it is unclear, open means it is proven. A window glows red when the AI claimed something the client never said.

The checker is in [`src/lib/review`](src/lib/review). The only file that talks to an AI is [`src/lib/ai/groq.ts`](src/lib/ai/groq.ts).

## Chat, files, ratings and currency

- **Chat with translation:** the client and the developer of a project can write in different languages. Press Translate to read a message in English, Hindi or Hinglish. The original always stays on screen. Our code rejects a translation that loses, changes or adds a number. Chat never changes the brief.
- **Pictures and sound:** up to 4 MB each, in the chat. Our server finds the real type from the first bytes. Files are private and never go to an AI. The browser redraws each picture first, which also removes its hidden location data.
- **Ratings:** when both have approved and the work is finished, each side can rate the other once. Both ratings stay hidden until both have rated, or for seven days.
- **Currency view:** a proven budget can be seen in rupees, US dollars, euros, pounds or dirhams, at the daily rate from [Frankfurter](https://frankfurter.dev). It is only a guide. Nothing is converted when the currency is unclear, such as a plain "$".

## Run it

You need Node 24.

```bash
npm install
```

```bash
cp env.example.txt .env.local
```

Add your [Groq key](https://console.groq.com/keys) to `.env.local` as `AI_API_KEY`. Without a key, the three samples still work. Accounts and projects also need a Supabase project: run [`supabase/schema.sql`](supabase/schema.sql) once in its SQL editor, turn off email confirmation, and fill in the values from [`env.example.txt`](env.example.txt):

- `AI_API_KEY` — server only, Groq API key.
- `NEXT_PUBLIC_SUPABASE_URL` — public Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — public Supabase publishable key (never put the secret key here).
- `SUPABASE_SECRET_KEY` — server only, Supabase secret key (it bypasses every access rule, so never share or commit it).

```bash
npm run dev
```

## Tests

```bash
npm test
npm run build && npm run e2e
npm run test:live
```


| Command | What it runs | Result |
|---|---|---|
| `npm test` | Checker, project rules, routes, chat and the real SQL | **84 of 84 passed** |
| `npm run build && npm run e2e` | 19 browser tests across `e2e/flow.spec.ts`, `e2e/google.spec.ts` and `e2e/more.spec.ts` at computer and phone sizes | **36 passed, 2 skipped** |
| `npm run test:live` | 18 synthetic messages and 5 translations in English, Hindi and Hinglish sent to Groq | **23 of 23 passed** |

The two skipped browser runs check one screen size only. Browser tests need Google Chrome, use a local test database running our real SQL, and never call a paid service.

`npm run test:live` requires `AI_API_KEY`. On the recorded run, median reply time was 0.7 s (one message waited 9.0 s due to a brief free-plan limit), using `gpt-oss-120b` for 7 messages and the backup `gpt-oss-20b` for 11. AI replies can vary, so a later run can differ.

## What is real and what is a demo

- **Samples:** the AI's reply was prepared earlier and is always labelled "Sample". The checker runs on it for real, including one false claim that it must reject.
- **Accounts:** real login through Supabase with email and password, or with Google, in [`src/lib/auth.tsx`](src/lib/auth.tsx). "Forgot password" sends a link by email. Supabase's own email service only reaches members of our team, so other addresses need a separate email service. Without the Supabase values in `.env.local`, login says that accounts are not ready. The browser tests use a stand-in for Supabase, which runs our real SQL on a small PostgreSQL.
- **Projects and open posts:** saved in the database through the routes in [`src/app/api`](src/app/api), so a client and a developer can work on different computers. The server runs the AI, the checker and every rule in [`src/lib/project/engine.ts`](src/lib/project/engine.ts). It never accepts a status from the browser. Pages look for changes every ten seconds.

## The look

- [`src/components/haveli`](src/components/haveli): the palace, its windows and the clarity meter. The pictures of the windows opening are real 3D frames, so the site does not load a 3D library.
- [`src/components/environment`](src/components/environment): flags, stars, lamps and the walking camel, on one small canvas. It stops when the tab is hidden and stays still if the visitor asked for less motion.
- [`src/components/audio`](src/components/audio): music and short sounds. They are off at first, and nothing is downloaded until someone turns them on.

## Known limits

- A real quote can still be misunderstood. That is why people approve the brief.
- The checker knows common vague words in three languages, not every one.
- Contact hiding uses pattern matching for emails, URLs, 19 common domain TLDs, `@handles` and 9+ Latin or Devanagari digit phone numbers.
- The free Groq plan allows 10 requests a minute and 100 a day for each model. When the main model is full, GPT-OSS 20B takes over.
- Request limits are kept in memory, so they are approximate when several servers run.
- Not yet tested with outside users (the first step of our roadmap) or reviewed in an outside security or accessibility audit.

## AI use and earlier work

- We used Claude for planning, code, tests and documents. The product code was written during the build window, from 31 December 2026, 10:00 AM IST through 2 January 2027, 08:12 AM IST. Because finished versions were uploaded through the GitHub website, GitHub shows "Add files via upload"; all local commits and timestamps are recorded in [`docs/BUILD_LOG.md`](docs/BUILD_LOG.md).
- The palace pictures come from our own 3D scene. The scene and the design mockups were made with Claude before the window. The opening windows, the camel and all sounds were made with Claude during it. See [`art/README.md`](art/README.md).
- Libraries: Next.js, React, Tailwind CSS, next-intl, Supabase, Zod, Vitest and Playwright. Fonts: Rozha One and Mukta (OFL).
