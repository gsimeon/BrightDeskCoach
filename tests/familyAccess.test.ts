import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFirebaseConfig, verifyFamilyAndChildAccess } from '../server/auth';

test('loadFirebaseConfig falls back to firebase-applet-config.json and honors env overrides', () => {
  const prevProj = process.env.FIREBASE_PROJECT_ID;
  const prevDb = process.env.FIREBASE_DATABASE_ID;

  try {
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_DATABASE_ID;
    const fileConfig = loadFirebaseConfig();
    assert.ok(fileConfig.projectId.length > 0);
    assert.ok(fileConfig.databaseId.length > 0);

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
  }
});

test('verifyFamilyAndChildAccess verifies consentAccepted and child ownership via Firestore REST', async () => {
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

test('verifyFamilyAndChildAccess fails closed on missing consent, mismatched owner, bad id, or upstream errors', async () => {
  const noConsentFetch = (async (input: string | URL) => {
    const url = String(input);
    if (url.endsWith('/families/parent-1/children/child-other')) {
      return new Response(
        JSON.stringify({ fields: { ownerId: { stringValue: 'other-parent' } } }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({
        fields: {
          ownerId: { stringValue: 'parent-1' },
          consentAccepted: { booleanValue: false },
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
