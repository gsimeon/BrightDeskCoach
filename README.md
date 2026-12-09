# BrightDesk Coach

Voice-first family learning studio built with **React 19 + Vite + TypeScript + Express + Firebase + Google GenAI**.

## Intentional Architecture Stack

BrightDesk Coach intentionally standardizes on a unified TypeScript architecture:

- **Frontend**: React 19, Vite, Tailwind CSS, Recharts, and `vite-plugin-pwa` (installable offline shell + cached static assets).
- **Backend**: Modular Express server (`server.ts`, `server/routes/tutorRoutes.ts`, `server/ws/liveBridge.ts`) with strict Firebase ID token authentication (`server/auth.ts`), schema validation (`server/schemas.ts`, `server/validation.ts`), per-parent daily AI quota protection (`server/usageMonitor.ts`), and provider abstraction (`server/providers/types.ts`, `server/providers/geminiProvider.ts`).
- **Database & Auth**: Google Sign-In via Firebase Auth and parent-isolated Firestore collections (`families/{uid}`, `children`, `sessions`) protected by verified `firestore.rules`.

## Security & Child Privacy Controls

- **Server-Side Auth & Rate/Quota Limits**: Every `/api/tutor/*` endpoint and `/ws/live` WebSocket session verifies the parent's Firebase ID token before calling Gemini, enforces per-minute rate limits, caps daily per-parent AI calls (`DAILY_TUTOR_QUOTA_PER_PARENT`), and sanitizes audio/text payloads.
- **Educational Accommodations Only**: Learner profiles store non-diagnostic learning accommodations (pacing, visual support, quiet breaks) rather than medical or clinical notes.
- **Parent Corner Verification**: Access to Parent Corner requires Google account re-authentication or an optional salted PBKDF2 Parent Quick PIN with brute-force lockout.
- **Consent, Export & Deletion**: Explicit parental AI coaching consent is required before a child starts coaching (`ParentalConsentCard.tsx`), and parents can export all family records as JSON, reset a child's session history, or permanently delete a learner profile and its session logs in `ParentCorner.tsx`.

## Curriculum Engine & Three-Tier Progress Model

- **Structured Catalog (`src/data/curriculumCatalog.ts`, v2026.2)**: Covers Adaptive Growth, Nursery (configurable school-level labels), Primary 1–6, JSS 1–3, SSS 1–3, French, and Spanish with `term`, `subtopics`, `prerequisites`, `objectives`, `lessonContent`, `assessmentQuestions`, and `nerdcReference`.
- **Three-Tier Progress Separation**:
  1. **Participation**: Sessions completed and effort stars earned (`computeThreeTierProgress`).
  2. **Understanding**: Units reaching `proficient` or higher in verified Mastery Checks.
  3. **Mastery**: Units consistently `mastered` across verified checks — conversational chat alone never inflates mastery.

## Local Development, Testing & Deployment

```bash
# Install dependencies
npm install

# Run full automated test suite
npm test

# Lint TypeScript and Firestore security rules
npm run lint
npx eslint firestore.rules

# Start dev server on port 3000
npm run dev

# Build production bundle (including PWA service worker)
npm run build
```

Configure environment variables following `.env.example` and ensure `firebase-applet-config.json` points to your target Firebase project before running `npm start`.
