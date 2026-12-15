# BrightDesk Coach — Security Specification (Phase 0)

## 1. Data Invariants
1. **Family Ownership**: Every `/families/{familyId}` document belongs strictly to `request.auth.uid == familyId` with `request.auth.token.email_verified == true`. No user can read, list, or mutate another family's PII (`email`, `displayName`) or child records.
2. **Child Profile Integrity**: A `ChildProfile` under `/families/{familyId}/children/{childId}` cannot exist without a valid parent `/families/{familyId}` document, must match `ownerId == request.auth.uid`, and must strictly satisfy field types, bounded array lengths (`favoriteSubjects.size() <= 8`, `assignedTopics.size() <= 5`, `earnedBadges.size() <= 20`), numeric bounds (`streakDays <= 3650`, `streakFreezeRemaining <= 5`, `recentFluencyWcpm <= 400`), and string length limits.
3. **Immutable Audit Trail**: `ownerId` and `createdAt` are immutable across updates; `createdAt` and `updatedAt` must equal `request.time`.
4. **Session Immutability**: `CoachingSession` records require an existing parent family AND an existing referenced `childId` under that family, and cannot be tampered with once written (`allow update: if false`).
5. **Action-Partitioned Updates**: Child profile updates are partitioned into explicit actions (`ParentTuningUpdate`, `SessionProgressUpdate`, `AssignedTopicsUpdate`, `FluencyProgressUpdate`) validated via `affectedKeys().hasOnly(...)` inside `isValidChildProfile(incoming())`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read on `/families/{uid}` -> `PERMISSION_DENIED`
2. Authenticated user A reading `/families/{uidB}` -> `PERMISSION_DENIED`
3. Spoofed unverified email (`email_verified: false`) writing `/families/{uid}` -> `PERMISSION_DENIED`
4. Listing `/families` collection globally -> `PERMISSION_DENIED`
5. Shadow field injection (`isAdmin: true`) when creating a `ChildProfile` -> `PERMISSION_DENIED`
6. Forged `ownerId` (setting `ownerId: "other_uid"`) inside own family subcollection -> `PERMISSION_DENIED`
7. Client-forged `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`
8. Oversized ID poisoning (`childId` > 128 chars or containing `$`/`.`) -> `PERMISSION_DENIED`
9. Oversized string poisoning (`parentGuidanceNote` > 500 chars) -> `PERMISSION_DENIED`
10. Unbounded array poisoning (`favoriteSubjects` with 25 items or non-string index 0) -> `PERMISSION_DENIED`
11. Orphaned `CoachingSession` referencing a nonexistent `childId` -> `PERMISSION_DENIED`
12. Mutating immutable `ownerId` or `createdAt` during a `ChildProfile` update -> `PERMISSION_DENIED`
