import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFirebaseConfig, verifyFamilyAndChildAccess } from '../server/auth';
import {
  CONSENT_PURPOSE,
  CURRENT_CONSENT_VERSION,
  evaluateFamilyConsentDocument,
} from '../server/services/consentService';
import { parseAuthoritativeChildProfile } from '../server/services/learnerAccessService';

test('loadFirebaseConfig aligns with firebase-applet-config.json and honors matched env overrides', () => {
  const prevProj = process.env.FIREBASE_PROJECT_ID;
  const prevDb = process.env.FIREBASE_DATABASE_ID;
  const prevViteProj = process.env.VITE_FIREBASE_PROJECT_ID;

  try {
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_DATABASE_ID;
    delete process.env.VITE_FIREBASE_PROJECT_ID;
    const fileConfig = loadFirebaseConfig();
    assert.ok(fileConfig.projectId.length > 0);
    assert.ok(fileConfig.databaseId.length > 0);

    // A stale backend-only FIREBASE_PROJECT_ID override must not break client ID token verification
    process.env.FIREBASE_PROJECT_ID = 'stale-other-project';
    process.env.FIREBASE_DATABASE_ID = '(default)';
    const guardedConfig = loadFirebaseConfig();
    assert.equal(guardedConfig.projectId, fileConfig.projectId);
    assert.equal(guardedConfig.databaseId, fileConfig.databaseId);

    // When both frontend and backend target the same custom project, env overrides apply
    process.env.VITE_FIREBASE_PROJECT_ID = 'custom-dev-project';
    process.env.FIREBASE_PROJECT_ID = 'custom-dev-project';
    process.env.FIREBASE_DATABASE_ID = 'custom-dev-db';
    const envConfig = loadFirebaseConfig();
    assert.equal(envConfig.projectId, 'custom-dev-project');
    assert.equal(envConfig.databaseId, 'custom-dev-db');
  } finally {
    if (prevProj === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = prevProj;
    if (prevDb === undefined) delete process.env.FIREBASE_DATABASE_ID;
    else process.env.FIREBASE_DATABASE_ID = prevDb;
    if (prevViteProj === undefined) delete process.env.VITE_FIREBASE_PROJECT_ID;
    else process.env.VITE_FIREBASE_PROJECT_ID = prevViteProj;
  }
});

test('evaluateFamilyConsentDocument enforces consent lifecycle, withdrawal, and legacy compatibility', () => {
  const legacyAccepted = evaluateFamilyConsentDocument('parent-1', {
    fields: {
      ownerId: { stringValue: 'parent-1' },
      consentAccepted: { booleanValue: true },
    },
  });
  assert.equal(legacyAccepted.allowed, true);
  assert.equal(legacyAccepted.consent?.status, 'accepted');
  assert.equal(legacyAccepted.consent?.version, CURRENT_CONSENT_VERSION);
  assert.equal(legacyAccepted.consent?.purpose, CONSENT_PURPOSE);

  const versionedAccepted = evaluateFamilyConsentDocument('parent-1', {
    fields: {
      ownerId: { stringValue: 'parent-1' },
      consentAccepted: { booleanValue: true },
      consentStatus: { stringValue: 'accepted' },
      consentVersion: { stringValue: '2026-12-v1' },
      consentPurpose: { stringValue: 'ai_voice_and_tutoring' },
      consentAcceptedAt: { stringValue: '2026-12-09T00:00:00.000Z' },
    },
  });
  assert.equal(versionedAccepted.allowed, true);
  assert.equal(versionedAccepted.consent?.acceptedAt, '2026-12-09T00:00:00.000Z');

  const withdrawn = evaluateFamilyConsentDocument('parent-1', {
    fields: {
      ownerId: { stringValue: 'parent-1' },
      consentAccepted: { booleanValue: false },
      consentStatus: { stringValue: 'withdrawn' },
    },
  });
  assert.equal(withdrawn.allowed, false);
  assert.equal(withdrawn.statusCode, 403);
  assert.match(String(withdrawn.reason), /withdrawn/i);

  const invalidStatus = evaluateFamilyConsentDocument('parent-1', {
    fields: {
      ownerId: { stringValue: 'parent-1' },
      consentAccepted: { booleanValue: true },
      consentStatus: { stringValue: 'pending' },
    },
  });
  assert.equal(invalidStatus.allowed, false);
  assert.equal(invalidStatus.statusCode, 403);

  const wrongOwner = evaluateFamilyConsentDocument('parent-1', {
    fields: {
      ownerId: { stringValue: 'other-parent' },
      consentAccepted: { booleanValue: true },
    },
  });
  assert.equal(wrongOwner.allowed, false);
  assert.equal(wrongOwner.statusCode, 403);
});

test('parseAuthoritativeChildProfile parses Firestore learner fields and rejects mismatched owner', () => {
  const parsed = parseAuthoritativeChildProfile('child-1', 'parent-1', {
    fields: {
      ownerId: { stringValue: 'parent-1' },
      name: { stringValue: 'Ada' },
      age: { integerValue: '9' },
      primaryLevel: { stringValue: 'Primary 4' },
      gradeLevel: { stringValue: 'Grade 4' },
      learningTrack: { stringValue: 'STEM Focus' },
      speechMode: { stringValue: 'live_conversation' },
      readingSpeed: { stringValue: 'gentle' },
      visualSupportLevel: { stringValue: 'high_visual' },
      parentGuidanceNote: { stringValue: 'Use visual steps.' },
      favoriteSubjects: {
        arrayValue: {
          values: [{ stringValue: 'Mathematics' }, { stringValue: 'Basic Science' }],
        },
      },
    },
  });
  assert.ok(parsed);
  assert.equal(parsed.id, 'child-1');
  assert.equal(parsed.ownerId, 'parent-1');
  assert.equal(parsed.name, 'Ada');
  assert.equal(parsed.age, 9);
  assert.equal(parsed.speechMode, 'live_conversation');
  assert.equal(parsed.parentGuidanceNote, 'Use visual steps.');
  assert.deepEqual(parsed.favoriteSubjects, ['Mathematics', 'Basic Science']);

  const wrongOwner = parseAuthoritativeChildProfile('child-1', 'parent-1', {
    fields: {
      ownerId: { stringValue: 'parent-2' },
      name: { stringValue: 'Ada' },
    },
  });
  assert.equal(wrongOwner, null);
});

test('verifyFamilyAndChildAccess verifies consentAccepted, child ownership, and returns authoritative child via Firestore REST', async () => {
  const seenUrls: string[] = [];
  const seenAuthHeaders: string[] = [];

  const mockFetch = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    seenUrls.push(url);
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization ?? '';
    seenAuthHeaders.push(auth);

    if (url.endsWith('/families/parent-ok/children/child-ok')) {
      return new Response(
        JSON.stringify({
          fields: {
            ownerId: { stringValue: 'parent-ok' },
            name: { stringValue: 'Ada' },
            age: { integerValue: '8' },
            primaryLevel: { stringValue: 'Primary 3' },
            gradeLevel: { stringValue: 'Grade 3' },
          },
        }),
        { status: 200 }
      );
    }

    if (url.endsWith('/families/parent-ok')) {
      return new Response(
        JSON.stringify({
          fields: {
            ownerId: { stringValue: 'parent-ok' },
            consentAccepted: { booleanValue: true },
            consentStatus: { stringValue: 'accepted' },
          },
        }),
        { status: 200 }
      );
    }

    return new Response(JSON.stringify({ error: { code: 404 } }), { status: 404 });
  }) as unknown as typeof fetch;

  const ok = await verifyFamilyAndChildAccess(
    { uid: 'parent-ok', idToken: 'tok-123', childId: 'child-ok' },
    {
      fetchImpl: mockFetch,
      config: { projectId: 'proj-1', databaseId: 'db-1' },
    }
  );
  assert.equal(ok.allowed, true);
  assert.equal(ok.child?.name, 'Ada');
  assert.equal(ok.child?.ownerId, 'parent-ok');
  assert.equal(seenUrls.length, 2);
  assert.ok(
    seenUrls[0].includes('/projects/proj-1/databases/db-1/documents/families/parent-ok')
  );
  assert.ok(seenAuthHeaders.every((h) => h === 'Bearer tok-123'));

  const missingChild = await verifyFamilyAndChildAccess(
    { uid: 'parent-ok', idToken: 'tok-123', childId: 'child-unknown' },
    {
      fetchImpl: mockFetch,
      config: { projectId: 'proj-1', databaseId: 'db-1' },
    }
  );
  assert.equal(missingChild.allowed, false);
  assert.equal(missingChild.statusCode, 404);
});

test('verifyFamilyAndChildAccess fails closed on withdrawn/missing consent, mismatched owner, bad id, or upstream errors', async () => {
  const noConsentFetch = (async (input: string | URL) => {
    const url = String(input);
    if (url.endsWith('/families/parent-1/children/child-other')) {
      return new Response(
        JSON.stringify({
          fields: { ownerId: { stringValue: 'other-parent' }, name: { stringValue: 'Other' } },
        }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({
        fields: {
          ownerId: { stringValue: 'parent-1' },
          consentAccepted: { booleanValue: false },
          consentStatus: { stringValue: 'withdrawn' },
        },
      }),
      { status: 200 }
    );
  }) as unknown as typeof fetch;

  const noConsent = await verifyFamilyAndChildAccess(
    { uid: 'parent-1', idToken: 'tok-1' },
    { fetchImpl: noConsentFetch, config: { projectId: 'p', databaseId: 'd' } }
  );
  assert.equal(noConsent.allowed, false);
  assert.equal(noConsent.statusCode, 403);
  assert.match(String(noConsent.reason), /withdrawn/i);

  const badId = await verifyFamilyAndChildAccess(
    { uid: 'parent-1', idToken: 'tok-1', childId: '../etc/passwd' },
    { fetchImpl: noConsentFetch, config: { projectId: 'p', databaseId: 'd' } }
  );
  assert.equal(badId.allowed, false);
  assert.equal(badId.statusCode, 400);

  const missingToken = await verifyFamilyAndChildAccess(
    { uid: 'parent-1', idToken: '', childId: 'child-1' },
    { fetchImpl: noConsentFetch, config: { projectId: 'p', databaseId: 'd' } }
  );
  assert.equal(missingToken.allowed, false);
  assert.equal(missingToken.statusCode, 403);

  const upstreamError = await verifyFamilyAndChildAccess(
    { uid: 'parent-1', idToken: 'tok-1' },
    {
      fetchImpl: (async () => new Response('Server error', { status: 500 })) as unknown as typeof fetch,
      config: { projectId: 'p', databaseId: 'd' },
    }
  );
  assert.equal(upstreamError.allowed, false);
  assert.equal(upstreamError.statusCode, 503);
});
