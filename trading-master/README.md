# Trading Master

Visual preview of the Money Masteries student desk. Crypto and futures students enroll, answer a short intake, and get a rules-based setup path. David assigns each student to his bot or his manual book.

This build is front-end only. Enrollment, payments, affiliate links, and P&L all run on fictional sample data stored in the browser.

## Run

```bash
npm install
npm test
npm run dev
```

Open http://127.0.0.1:5173/trading-master/.

On moneymasteries.com this app is built with base `/trading-master/` and served by the site nginx. The header “Money Masteries” link returns to the rest of the site. Voice uses the public funnel-speak endpoint when `VITE_MM_SPEAK_URL` is set at build time. askAI stays unwired: it needs a signed-in member token, which must not be baked into this static build.

## Routes

- `/` landing
- `/guide` spoken initiation, with typed and card answers as the fallback
- `/checkout` preview enrollment, no card entry
- `/onboarding` opens the guide
- `/recommendation` routed stack and affiliate disclosure
- `/checklist` setup steps
- `/dashboard` desk, program bill, AI usage, sample P&L
- `/admin` books, program months, usage margin, link placeholders
- `/terms` risk and not-financial-advice language

`/dashboard?sample=maya` opens a fictional student without enrolling.

## Later seams

- Stripe Checkout for the $17 enrollment, the monthly program bill (the higher of $17 and 30% of copy-feed profit), and extra prepays
- AI usage metered through Money Masteries `askAI`, billed at cost times the admin markup
- David's real affiliate and invite links, edited in admin and stored on the server
- Read-only exchange adapters for Bitget, Kraken, and Coinbase, with Tradovate as a stub
- Live voice: set `VITE_MM_SPEAK_URL` to the Money Masteries `/funnel-speak` endpoint. Optional `VITE_MM_VOICE_ID`. Optional `VITE_MM_ASK_AI_URL` plus `VITE_MM_ID_TOKEN` for `askAI`. With those unset, the guide uses browser speech and the rules in `buildPlan()`.
- Hero Earth: set `VITE_EARTH_SPLINE_URL` to a `.splinecode` URL and rebuild. That loads the scene with the earth, clouds, and halo object ids. With it unset, the hero uses the built-in globe.

## Admin preview

`/trading-master/admin` shows cost and billing figures that members must not see, so the public build leaves it out. Use `npm run dev`, or build with `VITE_TM_ADMIN=1` for a private deploy.
