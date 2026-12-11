# BrightDesk Coach — Architecture Decision Record (ADR)

**Status:** Approved Baseline (Active Implementation)  
**Stack:** React 19 + Vite + TypeScript + Express + Firebase (Auth & Firestore) + Google GenAI

---

## 1. Decision: Retain React/Vite + Express + Firebase

BrightDesk Coach retains the working **React 19 + Vite + TypeScript** frontend, **Express + TypeScript** backend, and **Firebase Authentication + Cloud Firestore** persistence layer instead of migrating to FastAPI and PostgreSQL at this stage.

### Rationale
- Working UI journeys (`FamilyLauncher`, `CoachingStudio`, `ParentCorner`, `ChildProgressChart`, `ParentalConsentCard`) and voice pipelines (SSE phrase-level TTS, patient-turn transcription, and `/ws/live` WebSocket audio bridge) are already operational.
- Avoiding a backend/database rewrite eliminates migration risk while keeping security, curriculum, and assessment hardening incremental.

---

## 2. Seven-Phase Implementation Baseline

| Phase | Focus | Current Workspace Status |
| :--- | :--- | :--- |
| **1** | Strengthen existing Express backend, configuration, and security | Modular `server/` routes, WS bridge, Firebase ID-token auth, server-side parental consent & child ownership verification (`verifyFamilyAndChildAccess`), optional `FIREBASE_PROJECT_ID`/`FIREBASE_DATABASE_ID` overrides, rate/quota limits, authoritative catalog lookup, and schema normalization implemented (`tests/routes.test.ts`, `tests/familyAccess.test.ts`, `tests/wsAuth.test.ts`, `tests/usageMonitor.test.ts`, `tests/validation.test.ts`, `tests/schemas.test.ts`). |
| **2** | Dedicated Firebase development project and environment separation | **Transition safeguard active:** keep existing `firebase-applet-config.json` intact until the dedicated Firebase dev project passes auth verification and parent/learner migration steps are defined. |
| **3** | Family, learner, and consent data integrity | Verified parent ownership in `firestore.rules`, explicit `ParentalConsentCard` enforced on both client & server, non-medical educational accommodations, parent-created learner onboarding, JSON export, cursor-paginated history reset, and full paginated `deleteChildProfile` (`tests/pagination.test.ts`). |
| **4** | Complete curriculum engine for Nursery–SSS3 | Versioned `CURRICULUM_CATALOG` (`v2026.2`) covering Adaptive, Nursery (school-level labels), Primary 1–6, JSS 1–3, SSS 1–3, French, and Spanish with `term`, `subtopics`, `prerequisites`, `lessonContent`, `assessmentQuestions`, and `nerdcReference`. |
| **5** | Tutoring, voice, and assessment improvements | Voice-optional inputs (speech, text, tappable cards), curated Mastery Checks, calm `Skip / Take a Breath` breaks, `aria-live="polite"` status, and strict separation of participation stars from `masteryCheck`. |
| **6** | Progress tracking, reporting, and parent dashboard | `ParentCorner` protected by Google re-auth + salted PBKDF2 Quick PIN; 3-tier summary (`Participation · Understanding · Mastery`), Recharts progress timelines, and unit recommendations. |
| **7** | Testing, deployment, and production readiness | Automated test suite (`npm test`), TypeScript check (`npm run lint`), Firestore rules lint (`npx eslint firestore.rules`), PWA build (`npm run build`), `README.md`, and `.github/workflows/ci.yml` (`bun.lock`). |

---

## 3. Firebase Environment Transition Safeguard (Phase 2)

Do **not** overwrite `firebase-applet-config.json` until all three checks are completed:
1. Google Sign-In (`signInWithPopup`) and server `verifyIdToken` (`server/auth.ts`) are tested end-to-end against the new dedicated Firebase project.
2. Existing parent `families/{uid}`, `children`, and `sessions` documents have a tested export/reconciliation plan so no live family accounts are stranded.
3. Separate development and production Firebase configurations are documented in `.env.example` without committing service-account secrets.

---

## 4. Express API & WebSocket Contracts

All `/api/tutor/*` routes and `/ws/live` require a verified parent Firebase ID token (`Authorization: Bearer <idToken>` for HTTP; `{ type: "init", idToken }` for WebSocket):

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Liveness health check (unauthenticated, no secrets exposed) |
| `/api/tutor/usage` | `GET` | Returns daily per-parent request counts against `DAILY_TUTOR_QUOTA_PER_PARENT` |
| `/api/tutor/respond-stream` | `POST` | Authenticated SSE turn stream (`transcript`, `replyDelta`, `audio`, `turn`, `done`) |
| `/api/tutor/speak-stream` | `POST` | Authenticated SSE phrase-level TTS PCM audio stream |
| `/api/tutor/transcribe` | `POST` | Authenticated audio transcription with MIME/size validation |
| `/api/tutor/turn` | `POST` | Authenticated structured JSON tutoring turn + signed `masteryCheck` receipt |
| `/api/tutor/assess` | `POST` | Server-side curated question grading returning signed `receiptToken` |
| `/api/tutor/sessions/complete` | `POST` | Verifies session receipts, computes mastery, signs `masteryAttestation`, and summarizes |
| `/api/tutor/speak` | `POST` | Authenticated WAV TTS synthesis |
| `/api/tutor/summarize` | `POST` | Authenticated session summary generation |
| `/ws/live` | `WS` | Authenticated bidirectional Live Voice session (`4401` unauth, `4403`/`4404` consent/learner, `4429` quota/slots) |
