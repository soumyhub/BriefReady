# BriefReady

BriefReady turns a vague client message into a clear project brief. **No proof, no Confirmed:** a detail counts as confirmed only when the client's own words prove it.

Team Qwerty, MeetANDHack 2026: Soumy Paliwal and Sandip Panchariya.

## How it works

1. Paste a client's message in English, Hindi or Hinglish.
2. An AI (GPT-OSS 120B on Groq) lists the details and copies the client's exact words for each one.
3. Our own code checks every claim. The AI cannot mark anything Confirmed.
   - **Are the words there?** If the quote is not in the message, the claim is rejected.
   - **Do the facts match?** Numbers, dates, currencies and "no" must be in the quote.
   - **Is it clear?** "Modern", "ASAP" and "maybe" become questions.
4. The client answers, windows open on the palace, and both sides approve the same version.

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
cp .env.example .env.local
```

Add your [Groq key](https://console.groq.com/keys) to `.env.local` as `AI_API_KEY`. Without a key, the three samples still work. Accounts and projects also need a Supabase project: run [`supabase/schema.sql`](supabase/schema.sql) once in its SQL editor, turn off email confirmation, and add the three Supabase values listed in `.env.example`.

```bash
npm run dev
```

## Tests

```bash
npm test
```

```bash
npm run build && npm run e2e
```

```bash
npm run test:live
```

The last one sends 18 real messages and 5 translations in English, Hindi and Hinglish to Groq, so it needs a key. All 18 messages passed on 31 December 2026, and all 5 translations on 2 January 2027. AI replies can vary, so a later run can differ.

The browser tests need Google Chrome. They cover computer and phone sizes, and never call a paid service.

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
- The free Groq plan allows 10 requests a minute and 100 a day for each model. When the main model is full, GPT-OSS 20B takes over.
- Request limits are kept in memory, so they are approximate when several servers run.

## AI use and earlier work

- We used Claude for planning, code, tests and documents. The product code was written during the build window, from 31 December 2026, 10:00 AM IST.
- The palace pictures come from our own 3D scene. The scene and the design mockups were made with Claude before the window. The opening windows, the camel and all sounds were made with Claude during it. See [`art/README.md`](art/README.md).
- Libraries: Next.js, React, Tailwind CSS, next-intl, Supabase, Zod, Vitest and Playwright. Fonts: Rozha One and Mukta (OFL).
