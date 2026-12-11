import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import { WebSocket } from 'ws';
import { TutorProviderBundle } from '../server/providers/types';
import { checkAndRecordDailyUsage, resetUsageBucketsForTest } from '../server/usageMonitor';
import { attachLiveVoiceWebSocket } from '../server/ws/liveBridge';

function createMockWsProviders(
  onConnect?: (childOwnerId: string, childName: string) => void,
  onText?: (text: string) => void
): TutorProviderBundle {
  return {
    isConfigured: () => true,
    text: {
      async generateStructuredTurn() {
        throw new Error('Unused in WS test');
      },
      async *streamTurnText() {
        yield '';
      },
      async summarizeSession() {
        return { highlightSummary: '', nextStepTip: '', starsAwarded: 1 };
      },
    },
    transcription: {
      async transcribeAudio() {
        return '';
      },
    },
    speech: {
      async *streamSpeechPcm() {
        yield '';
      },
      async synthesizeSpeechWav() {
        return '';
      },
    },
    live: {
      async connectLiveSession({ child }) {
        onConnect?.(child.ownerId, child.name);
        return {
          sendAudioFrame() {},
          sendText(text: string) {
            onText?.(text);
          },
          close() {},
        };
      },
    },
  };
}

async function startWsServer(options: {
  providers: TutorProviderBundle;
  verifyToken: (idToken: string) => Promise<{ uid: string; email: string; idToken?: string }>;
  verifyFamilyAccess?: (params: {
    uid: string;
    idToken?: string;
    childId?: string;
  }) => Promise<{ allowed: boolean; statusCode?: 400 | 403 | 404 | 503; reason?: string }>;
}) {
  const server = http.createServer((_req, res) => {
    res.statusCode = 404;
    res.end();
  });
  const wss = attachLiveVoiceWebSocket(server, {
    providers: options.providers,
    verifyToken: options.verifyToken,
    verifyFamilyAccess: options.verifyFamilyAccess ?? (async () => ({ allowed: true })),
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as { port: number };
  return {
    server,
    wss,
    wsUrl: `ws://127.0.0.1:${addr.port}/ws/live`,
    async shutdown() {
      for (const client of wss.clients) {
        client.terminate();
      }
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

function waitForCloseAndMessages(ws: WebSocket): Promise<{
  code: number;
  messages: Array<Record<string, unknown>>;
}> {
  return new Promise((resolve, reject) => {
    const messages: Array<Record<string, unknown>> = [];
    const timer = setTimeout(() => reject(new Error('Timed out waiting for WS close')), 3000);
    ws.on('message', (raw) => {
      messages.push(JSON.parse(raw.toString()) as Record<string, unknown>);
    });
    ws.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, messages });
    });
    ws.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

test('WebSocket /ws/live rejects init without idToken (4401)', async () => {
  resetUsageBucketsForTest();
  let connected = false;
  const ctx = await startWsServer({
    providers: createMockWsProviders(() => {
      connected = true;
    }),
    verifyToken: async () => ({ uid: 'parent-1', email: 'parent@example.com' }),
  });

  try {
    const ws = new WebSocket(ctx.wsUrl);
    const closedPromise = waitForCloseAndMessages(ws);
    await new Promise<void>((resolve) => ws.once('open', () => resolve()));

    ws.send(
      JSON.stringify({
        type: 'init',
        subject: 'Mathematics',
        topic: 'Fractions',
      })
    );

    const { code, messages } = await closedPromise;
    assert.equal(code, 4401);
    assert.equal(connected, false);
    assert.ok(messages.some((m) => m.type === 'error'));
  } finally {
    await ctx.shutdown();
  }
});

test('WebSocket /ws/live rejects invalid or expired idToken (4401)', async () => {
  resetUsageBucketsForTest();
  let connected = false;
  const ctx = await startWsServer({
    providers: createMockWsProviders(() => {
      connected = true;
    }),
    verifyToken: async () => {
      throw new Error('Firebase ID token has expired.');
    },
  });

  try {
    const ws = new WebSocket(ctx.wsUrl);
    const closedPromise = waitForCloseAndMessages(ws);
    await new Promise<void>((resolve) => ws.once('open', () => resolve()));

    ws.send(
      JSON.stringify({
        type: 'init',
        idToken: 'bad-token-123',
        subject: 'English',
        topic: 'Phonics',
      })
    );

    const { code, messages } = await closedPromise;
    assert.equal(code, 4401);
    assert.equal(connected, false);
    assert.equal(messages[0]?.type, 'error');
    assert.match(String(messages[0]?.message), /expired/i);
  } finally {
    await ctx.shutdown();
  }
});

test('WebSocket /ws/live enforces verified ownerId and allows authenticated tutoring turns', async () => {
  resetUsageBucketsForTest();
  let capturedOwnerId = '';
  let capturedChildName = '';
  let capturedText = '';

  const ctx = await startWsServer({
    providers: createMockWsProviders(
      (ownerId, childName) => {
        capturedOwnerId = ownerId;
        capturedChildName = childName;
      },
      (text) => {
        capturedText = text;
      }
    ),
    verifyToken: async (token) => {
      assert.equal(token, 'valid-parent-token');
      return { uid: 'verified-parent-uid', email: 'parent@example.com' };
    },
  });

  try {
    const ws = new WebSocket(ctx.wsUrl);
    const incomingMessages: Array<Record<string, unknown>> = [];
    const readyPromise = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out waiting for ready')), 3000);
      ws.on('message', (raw) => {
        const parsed = JSON.parse(raw.toString()) as Record<string, unknown>;
        incomingMessages.push(parsed);
        if (parsed.type === 'ready') {
          clearTimeout(timer);
          resolve();
        }
      });
      ws.on('error', reject);
    });

    await new Promise<void>((resolve) => ws.once('open', () => resolve()));

    ws.send(
      JSON.stringify({
        type: 'init',
        idToken: 'valid-parent-token',
        child: {
          id: 'learner-1',
          ownerId: 'spoofed-other-family-uid',
          name: 'Ada',
          age: 8,
          primaryLevel: 'Primary 3',
          gradeLevel: 'Grade 3',
          learningTrack: 'Core Literacy',
          speechMode: 'live_conversation',
          pauseToleranceMs: 2500,
          readingSpeed: 'steady',
          visualSupportLevel: 'balanced',
          favoriteSubjects: ['Mathematics'],
        },
        subject: 'Mathematics',
        topic: 'Whole Numbers & Place Value',
      })
    );

    await readyPromise;
    assert.equal(capturedOwnerId, 'verified-parent-uid');
    assert.equal(capturedChildName, 'Ada');
    assert.equal(incomingMessages[0]?.type, 'ready');

    ws.send(JSON.stringify({ type: 'text', text: 'Ten ones make one ten.' }));
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(capturedText, 'Ten ones make one ten.');

    const closed = new Promise<void>((resolve) => ws.once('close', () => resolve()));
    ws.close();
    await closed;
  } finally {
    await ctx.shutdown();
  }
});

test('WebSocket /ws/live enforces daily parent quota (4429)', async () => {
  resetUsageBucketsForTest();
  const prevLimit = process.env.DAILY_TUTOR_QUOTA_PER_PARENT;
  process.env.DAILY_TUTOR_QUOTA_PER_PARENT = '10';

  for (let i = 0; i < 10; i += 1) {
    checkAndRecordDailyUsage('ws-quota-parent', 'live_session');
  }

  const ctx = await startWsServer({
    providers: createMockWsProviders(),
    verifyToken: async () => ({ uid: 'ws-quota-parent', email: 'quota@example.com' }),
  });

  try {
    const ws = new WebSocket(ctx.wsUrl);
    const closedPromise = waitForCloseAndMessages(ws);
    await new Promise<void>((resolve) => ws.once('open', () => resolve()));
    ws.send(
      JSON.stringify({
        type: 'init',
        idToken: 'tok-1',
        child: { id: 'c1', name: 'Ada', age: 8 },
        subject: 'English',
        topic: 'Phonics',
      })
    );

    const { code, messages } = await closedPromise;
    assert.equal(code, 4429);
    assert.equal(messages[0]?.type, 'error');
    assert.match(String(messages[0]?.message), /limit/i);
  } finally {
    if (prevLimit === undefined) {
      delete process.env.DAILY_TUTOR_QUOTA_PER_PARENT;
    } else {
      process.env.DAILY_TUTOR_QUOTA_PER_PARENT = prevLimit;
    }
    resetUsageBucketsForTest();
    await ctx.shutdown();
  }
});

test('WebSocket /ws/live rejects unconsented families (4403) and missing children (4404)', async () => {
  resetUsageBucketsForTest();
  let connected = false;
  const ctx = await startWsServer({
    providers: createMockWsProviders(() => {
      connected = true;
    }),
    verifyToken: async () => ({
      uid: 'ws-parent-1',
      email: 'parent@example.com',
      idToken: 'valid-tok',
    }),
    verifyFamilyAccess: async ({ childId }) => {
      if (childId === 'missing-child') {
        return {
          allowed: false,
          statusCode: 404,
          reason: 'Learner profile not found in your family account.',
        };
      }
      return {
        allowed: false,
        statusCode: 403,
        reason: 'Parental AI consent must be accepted before coaching can begin.',
      };
    },
  });

  try {
    const wsConsent = new WebSocket(ctx.wsUrl);
    const consentClosed = waitForCloseAndMessages(wsConsent);
    await new Promise<void>((resolve) => wsConsent.once('open', () => resolve()));
    wsConsent.send(
      JSON.stringify({
        type: 'init',
        idToken: 'valid-tok',
        child: { id: 'child-1', name: 'Ada', age: 8 },
        subject: 'English',
        topic: 'Phonics',
      })
    );
    const res1 = await consentClosed;
    assert.equal(res1.code, 4403);
    assert.match(String(res1.messages[0]?.message), /consent/i);

    const wsChild = new WebSocket(ctx.wsUrl);
    const childClosed = waitForCloseAndMessages(wsChild);
    await new Promise<void>((resolve) => wsChild.once('open', () => resolve()));
    wsChild.send(
      JSON.stringify({
        type: 'init',
        idToken: 'valid-tok',
        child: { id: 'missing-child', name: 'Ada', age: 8 },
        subject: 'English',
        topic: 'Phonics',
      })
    );
    const res2 = await childClosed;
    assert.equal(res2.code, 4404);
    assert.equal(connected, false);
  } finally {
    await ctx.shutdown();
  }
});

test('WebSocket /ws/live accepts childId-only init and uses authoritative Firestore learner profile', async () => {
  resetUsageBucketsForTest();
  let capturedOwnerId = '';
  let capturedChildName = '';

  const ctx = await startWsServer({
    providers: createMockWsProviders((ownerId, childName) => {
      capturedOwnerId = ownerId;
      capturedChildName = childName;
    }),
    verifyToken: async () => ({
      uid: 'ws-auth-parent',
      email: 'parent@example.com',
      idToken: 'valid-tok',
    }),
    verifyFamilyAccess: async ({ childId }) => {
      assert.equal(childId, 'learner-db-id');
      return {
        allowed: true,
        child: {
          id: 'learner-db-id',
          ownerId: 'ws-auth-parent',
          name: 'Firestore Learner',
          age: 10,
          primaryLevel: 'Primary 5',
          gradeLevel: 'Grade 5',
          learningTrack: 'Core Growth',
          speechMode: 'patient_turn',
          pauseToleranceMs: 3000,
          readingSpeed: 'steady',
          visualSupportLevel: 'balanced',
          avatarKey: 'paracleta',
          favoriteSubjects: ['Mathematics'],
          parentGuidanceNote: '',
          lastTopicSummary: '',
          starsEarned: 0,
          sessionsCompleted: 0,
          sortOrder: 0,
        },
      } as unknown as {
        allowed: boolean;
        statusCode?: 400 | 403 | 404 | 503;
        reason?: string;
      };
    },
  });

  try {
    const ws = new WebSocket(ctx.wsUrl);
    const readyPromise = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out waiting for ready')), 3000);
      ws.on('message', (raw) => {
        const parsed = JSON.parse(raw.toString()) as Record<string, unknown>;
        if (parsed.type === 'ready') {
          clearTimeout(timer);
          resolve();
        }
      });
      ws.on('error', reject);
    });

    await new Promise<void>((resolve) => ws.once('open', () => resolve()));
    ws.send(
      JSON.stringify({
        type: 'init',
        idToken: 'valid-tok',
        childId: 'learner-db-id',
        child: {
          id: 'learner-db-id',
          ownerId: 'spoofed-parent',
          name: 'Spoofed Name',
        },
        subject: 'Mathematics',
        topic: 'Fractions',
      })
    );

    await readyPromise;
    assert.equal(capturedOwnerId, 'ws-auth-parent');
    assert.equal(capturedChildName, 'Firestore Learner');

    const closed = new Promise<void>((resolve) => ws.once('close', () => resolve()));
    ws.close();
    await closed;
  } finally {
    await ctx.shutdown();
  }
});
