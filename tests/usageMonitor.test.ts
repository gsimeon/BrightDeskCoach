import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { AuthenticatedRequest } from '../server/auth';
import { TutorProviderBundle } from '../server/providers/types';
import { createTutorRouter } from '../server/routes/tutorRoutes';
import {
  checkAndRecordDailyUsage,
  flushUsageStoreNowForTest,
  getDailyUsageSnapshot,
  resetUsageBucketsForTest,
} from '../server/usageMonitor';

function createStubProviders(): TutorProviderBundle {
  return {
    isConfigured: () => true,
    text: {
      async generateStructuredTurn({ topic, stepNumber }) {
        return {
          coachReply: `Practicing ${topic}!`,
          feedbackTone: 'encourage',
          feedbackLabel: 'Keep going',
          earnedStar: true,
          masteryCheck: {
            assessed: false,
            objectiveMet: false,
            status: 'not_assessed',
            score: 0,
            evidenceNote: 'Practice turn',
          },
          lessonSummaryHint: topic,
          stageCard: {
            title: topic,
            promptDisplay: 'Sample prompt',
            visualHint: 'Sample hint',
            choices: ['A', 'B'],
            stepLabel: `Step ${stepNumber}`,
          },
        };
      },
      async *streamTurnText() {
        yield '<reply>Hello!</reply><card>{}</card>';
      },
      async summarizeSession({ topic }) {
        return { highlightSummary: topic, nextStepTip: 'Continue', starsAwarded: 3 };
      },
    },
    transcription: { async transcribeAudio() { return 'Hello'; } },
    speech: {
      async *streamSpeechPcm() { yield 'AAAA'; },
      async synthesizeSpeechWav() { return 'BBBB'; },
    },
    live: {
      async connectLiveSession() {
        return { sendAudioFrame() {}, sendText() {}, close() {} };
      },
    },
  };
}

test('usageMonitor enforces configurable daily cap and isolates buckets by parent UID', () => {
  resetUsageBucketsForTest();
  const uidA = 'parent-quota-a';
  const uidB = 'parent-quota-b';

  for (let i = 0; i < 10; i++) {
    const res = checkAndRecordDailyUsage(uidA, 'text_turn', 10);
    assert.equal(res.allowed, true);
  }

  const blocked = checkAndRecordDailyUsage(uidA, 'text_turn', 10);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.snapshot.requestsUsed, 10);

  const otherParent = checkAndRecordDailyUsage(uidB, 'speech_stream', 10);
  assert.equal(otherParent.allowed, true);
  assert.equal(getDailyUsageSnapshot(uidB).speechStreams, 1);
  resetUsageBucketsForTest();
});

test('tutorRoutes GET /usage and POST /turn return 429 when DAILY_TUTOR_QUOTA_PER_PARENT is exhausted', async () => {
  resetUsageBucketsForTest();
  const prevLimit = process.env.DAILY_TUTOR_QUOTA_PER_PARENT;
  process.env.DAILY_TUTOR_QUOTA_PER_PARENT = '10';

  const app = express();
  app.use(express.json());
  app.use(
    '/api/tutor',
    createTutorRouter({
      providers: createStubProviders(),
      verifyFamilyAccess: async () => ({ allowed: true }),
      authMiddleware: (req, _res, next) => {
        (req as AuthenticatedRequest).authUser = {
          uid: 'quota-route-uid',
          email: 'parent@example.com',
          idToken: 'quota-test-token',
        };
        next();
      },
    })
  );

  const server = await new Promise<import('http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    for (let i = 0; i < 10; i++) {
      const okRes = await fetch(`${baseUrl}/api/tutor/turn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          child: { id: 'irene', name: 'Irene', age: 5 },
          subject: 'Phonics',
          topic: 'Short Vowels',
        }),
      });
      assert.equal(okRes.status, 200);
    }

    const blockedRes = await fetch(`${baseUrl}/api/tutor/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        child: { id: 'irene', name: 'Irene', age: 5 },
        subject: 'Phonics',
        topic: 'Short Vowels',
      }),
    });
    assert.equal(blockedRes.status, 429);

    const usageRes = await fetch(`${baseUrl}/api/tutor/usage`);
    assert.equal(usageRes.status, 200);
    const usageJson = (await usageRes.json()) as { requestsUsed: number; dailyLimit: number };
    assert.equal(usageJson.requestsUsed, 10);
    assert.equal(usageJson.dailyLimit, 10);
  } finally {
    if (prevLimit === undefined) delete process.env.DAILY_TUTOR_QUOTA_PER_PARENT;
    else process.env.DAILY_TUTOR_QUOTA_PER_PARENT = prevLimit;
    resetUsageBucketsForTest();
    server.closeAllConnections();
    server.close();
  }
});

test('usageMonitor persists and reloads daily usage counts when USAGE_STORE_PATH is configured', () => {
  const prevStore = process.env.USAGE_STORE_PATH;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-usage-'));
  const storePath = path.join(tmpDir, 'usage-store.json');
  process.env.USAGE_STORE_PATH = storePath;

  try {
    resetUsageBucketsForTest();
    checkAndRecordDailyUsage('parent-persist', 'text_turn', 50);
    checkAndRecordDailyUsage('parent-persist', 'transcription', 50);
    flushUsageStoreNowForTest();

    assert.equal(fs.existsSync(storePath), true);

    // Clear in-memory cache to simulate process restart
    resetUsageBucketsForTest();
    const reloaded = getDailyUsageSnapshot('parent-persist');
    assert.equal(reloaded.requestsUsed, 2);
    assert.equal(reloaded.textTurns, 1);
    assert.equal(reloaded.transcriptions, 1);
  } finally {
    if (prevStore === undefined) delete process.env.USAGE_STORE_PATH;
    else process.env.USAGE_STORE_PATH = prevStore;
    resetUsageBucketsForTest();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
