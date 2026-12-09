# BrightDesk Coach — File-by-File Remediation Specification

This specification documents the engineering remediation applied across the BrightDesk Coach repository (`React 19 + Vite + Express + TypeScript + Firebase + Google GenAI`) to resolve authentication, child privacy, curriculum rigor, provider decoupling, offline PWA support, and delivery gaps.

---

## 1. Backend Security, AI Abstraction & Quota Protection

### `server/auth.ts`
- **Responsibility**: Firebase Admin initialization (`firebase-applet-config.json`), Bearer ID token verification, sliding-window per-UID rate limiting, and concurrent live WebSocket slot tracking.
- **Disposition**: Added.
- **Changes**: Implemented `verifyFirebaseIdToken`, `requireAuthenticatedParent`, `checkRateLimit`, `acquireLiveSlot`, and `releaseLiveSlot`.
- **Dependencies**: `firebase-admin`, `firebase-applet-config.json`.
- **Acceptance Criteria & Tests**: Unauthenticated requests to protected routes return `401` (`tests/routes.test.ts`).

### `server/usageMonitor.ts`
- **Responsibility**: Daily per-parent AI request quota tracking and cost protection across text turns, speech synthesis streams, audio transcription, and live sessions.
- **Disposition**: Added.
- **Changes**: Added `checkAndRecordDailyUsage`, `getDailyUsageSnapshot`, and `resetUsageBucketsForTest` bounded by `DAILY_TUTOR_QUOTA_PER_PARENT` (default `400`).
- **Dependencies**: Consumed by `server/routes/tutorRoutes.ts` and `server/ws/liveBridge.ts`.
- **Acceptance Criteria & Tests**: Exceeding daily quota returns `429` HTTP / `4429` WS close (`tests/usageMonitor.test.ts`).

### `server/validation.ts` & `server/schemas.ts`
- **Responsibility**: Strict sanitization of incoming learner payloads, audio size/MIME allowlists, text length caps, curriculum unit sanitization, and Zod/runtime output validation of tutor responses (`parseTutorTurnJson`, `parseStreamCardBlock`).
- **Disposition**: Added.
- **Changes**: Bounded text inputs, validated `audio/*` MIME prefixes and byte lengths, and added safe fallback StageCards when LLM output is malformed.
- **Dependencies**: Used by `server/routes/tutorRoutes.ts`, `server/ws/liveBridge.ts`, and `server/providers/geminiProvider.ts`.
- **Acceptance Criteria & Tests**: `tests/validation.test.ts` asserts payload bounds, sanitization, and fallback parsing.

### `server/providers/types.ts` & `server/providers/geminiProvider.ts`
- **Responsibility**: Provider-independent AI interfaces (`TextTutorProvider`, `TranscriptionProvider`, `SpeechProvider`, `LiveVoiceProvider`) and the Google Gemini adapter.
- **Disposition**: Added (replacing coupled SDK logic in `server.ts`).
- **Changes**: Extracted all `@google/genai` calls, timeouts, PCM WAV encoding, and Live WebSocket handling behind clean TypeScript interfaces.
- **Dependencies**: `@google/genai`, `server/validation.ts`, `server/schemas.ts`.
- **Acceptance Criteria & Tests**: Route tests inject a mock `TutorProviderBundle` without hitting live Gemini APIs (`tests/routes.test.ts`).

### `server/routes/tutorRoutes.ts`, `server/ws/liveBridge.ts` & `server.ts`
- **Responsibility**: Express router (`/api/tutor/*`), Live Voice WebSocket bridge (`/ws/live`), and HTTP server bootstrap with Vite middleware/static serving.
- **Disposition**: Refactored (`server.ts` slimmed; routes & WS extracted).
- **Changes**: Enforced Firebase auth, rate limits, daily quotas, input validation, SSE phrase-level TTS streaming (`res.on('close')` guarded by `!res.writableEnded`), and `/api/tutor/usage`.
- **Dependencies**: `server/auth.ts`, `server/usageMonitor.ts`, `server/providers/*`.
- **Acceptance Criteria & Tests**: Authenticated SSE `/respond-stream`, `/turn`, `/summarize`, `GET /usage`, and `/ws/live` WebSocket auth (`4401` on missing/invalid tokens, verified `ownerId` enforcement, `4429` daily quota) verified in `tests/routes.test.ts`, `tests/usageMonitor.test.ts`, and `tests/wsAuth.test.ts`.

---

## 2. Curriculum Engine, Child Privacy & Parent Controls

### `src/types.ts` & `src/data/curriculum.ts`
- **Responsibility**: Domain types (`ChildProfile`, `CurriculumUnit`, `ThreeTierProgressSummary`, `CoachingSession`), generic demo seeds (`DEMO_CHILDREN_SEED`), avatar presets, and dynamic band subject derivation (`getSubjectSuggestionsForChild`).
- **Disposition**: Refactored.
- **Changes**: Removed all named/personal starter profiles and medical history references, replacing them with generic `DEMO_CHILDREN_SEED` examples and non-medical educational accommodations (pacing, visual choices, quiet breaks); added `getSubjectSuggestionsForChild(child)` to derive subjects and topics from `CURRICULUM_CATALOG` for any parent-created learner; added `term`, `subtopics`, `prerequisites`, `lessonContent`, `assessmentQuestions`, `nerdcReference`, and 3-tier progress summary types.
- **Dependencies**: Shared across `src/` and `server/`.
- **Acceptance Criteria & Tests**: TypeScript `npm run lint` passes and `tests/curriculum.test.ts` asserts generic demo seeds and dynamic JSS/SSS/Primary/Nursery subject lookup.

### `src/data/curriculumCatalog.ts`
- **Responsibility**: Versioned curriculum catalog (`v2026.2`) spanning Adaptive Growth, Nursery (school-level labels), Primary 1–6, JSS 1–3, SSS 1–3, French, and Spanish, plus 3-tier progress and recommendation helpers.
- **Disposition**: Added.
- **Changes**: Added full units with `term`, `subtopics`, `prerequisites`, `lessonContent`, `assessmentQuestions`, and `nerdcReference`; implemented `computeChildMasteryProgress`, `computeThreeTierProgress` (separating Participation, Understanding, and Mastery), and `getRecommendedNextUnits`.
- **Dependencies**: `src/types.ts`.
- **Acceptance Criteria & Tests**: `tests/curriculum.test.ts` verifies band coverage, non-inflation of mastery from practice-only chats, and 3-tier metrics.

### `src/components/ParentalConsentCard.tsx`, `src/components/SignInLanding.tsx` & `src/lib/firebase.ts`
- **Responsibility**: Explicit parental AI consent gate, production parent-owned onboarding, Firestore persistence, JSON family export, per-child history deletion, Google re-authentication, and salted PBKDF2 Parent Quick PIN hashing (`hashParentPin`, `verifyParentPin`).
- **Disposition**: Refactored / Added (`ParentalConsentCard.tsx`).
- **Changes**: Removed silent starter-profile auto-seeding from `ensureFamilyAndStarterChildren`; added `createChildProfile(uid, input)` matching `firestore.rules` schema validation and explicit opt-in `seedDemoChildrenForFamily(uid)`; updated `SignInLanding.tsx` to showcase generic Nursery–SSS tracks instead of named sibling profiles; added transient-audio consent disclosures and PBKDF2 PIN + Google re-auth.
- **Dependencies**: `firebase/auth`, `firebase/firestore`, `firestore.rules`.
- **Acceptance Criteria & Tests**: `firestore.rules` linted with `npx eslint firestore.rules` and deployed via Firebase.

### `src/components/FamilyLauncher.tsx`, `src/components/CoachingStudio.tsx`, `src/components/ParentCorner.tsx`, `src/components/ChildProgressChart.tsx`
- **Responsibility**: Multi-child studio dashboard with learner onboarding, voice/text coaching desk, parent controls, and Recharts analytics.
- **Disposition**: Refactored.
- **Changes**:
  - `FamilyLauncher.tsx`: Added empty-state **"Add Your First Learner"** onboarding form, **"+ Add Learner"** drawer, optional **"Load Sample Demo Profiles (Optional)"** action, `Next recommended` unit, and 3-tier summary (`Participation · Understanding · Mastery`) per child card.
  - `CoachingStudio.tsx`: Uses `getSubjectSuggestionsForChild(child)`, displays unit `term`, `subtopics`, `nerdcReference`, curated `Load Curated Check Question` trigger, zero-penalty `Skip / Take a Breath`, and `aria-live="polite"` accessibility announcements.
  - `ParentCorner.tsx`: Replaced arithmetic unlock with Google re-auth + PBKDF2 PIN + lockout; handles zero-learner empty state cleanly; added 3-tier progress cards, curriculum mastery list, JSON export, session history reset, and permanent learner profile deletion (`deleteChildProfile`).
  - `ChildProgressChart.tsx`: Uses `getSubjectSuggestionsForChild(child)` and separates `Practice %` from `Verified Mastery %` in Recharts timelines and per-subject bar charts.
- **Dependencies**: `src/data/curriculumCatalog.ts`, `recharts`, `lucide-react`.
- **Acceptance Criteria & Tests**: `npm run build` and `npm run lint` succeed cleanly.

---

## 3. PWA Offline Support, Delivery & Automated Testing

### `vite.config.ts`, `index.html`, `public/*`, `src/hooks/usePWAInstall.ts`, `src/hooks/useOnlineStatus.ts`, `src/components/PWAInstallButton.tsx`, `src/components/OfflineBanner.tsx`
- **Responsibility**: Installable PWA manifest, service worker precaching (`maximumFileSizeToCacheInBytes: 6 * 1024 * 1024`), custom SVG/PNG icons, install CTA, and offline banner.
- **Disposition**: Added / Updated.
- **Changes**: Configured `vite-plugin-pwa` with runtime network-first caching for APIs and static asset precaching (`dist/sw.js`, `dist/manifest.webmanifest`).
- **Dependencies**: `vite-plugin-pwa`.
- **Acceptance Criteria & Tests**: `npm run build` outputs valid service worker and web manifest.

### `.env.example`, `README.md`, `.github/workflows/ci.yml`, `tests/*.test.ts`
- **Responsibility**: Environment hygiene, engineering documentation, CI pipeline, and automated verification (`node --import tsx --test tests/*.test.ts`).
- **Disposition**: Added / Updated.
- **Changes**: Added CI workflow (`lint`, `test`, `eslint firestore.rules`, `build`), documented `DAILY_TUTOR_QUOTA_PER_PARENT`, and expanded test suites (`badges.test.ts`, `curriculum.test.ts`, `schemas.test.ts`, `validation.test.ts`, `routes.test.ts`, `usageMonitor.test.ts`, `wsAuth.test.ts`).
- **Acceptance Criteria & Tests**: `npm test` passes all unit and route integration tests with exit code `0`.
