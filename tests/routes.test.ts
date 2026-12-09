import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import express from 'express';
import { AuthenticatedRequest } from '../server/auth';
import { TutorProviderBundle } from '../server/providers/types';
import { createTutorRouter } from '../server/routes/tutorRoutes';

function createMockProviders(): TutorProviderBundle {
  return {
    isConfigured: () => true,
    text: {
      async generateStructuredTurn({ topic, stepNumber, isMasteryCheck }) {
        return {
          coachReply: `Great thinking on ${topic}!`,
          feedbackTone: 'celebrate',
          feedbackLabel: 'Well reasoned!',
          earnedStar: true,
          masteryCheck: {
            assessed: isMasteryCheck,
            objectiveMet: isMasteryCheck,
            status: isMasteryCheck ? 'proficient' : 'not_assessed',
            score: isMasteryCheck ? 85 : 0,
            evidenceNote: isMasteryCheck ? 'Solved check cleanly.' : 'Guided practice turn.',
          },
          lessonSummaryHint: `Practiced ${topic}`,
          stageCard: {
            title: topic,
            promptDisplay: '2x + 3 = 11. Find x.',
            visualHint: 'Subtract 3 first.',
            choices: ['4', '3', '5'],
            stepLabel: `Step ${stepNumber}`,
          },
        };
      },
      async *streamTurnText() {
        yield '<reply>Bonjour Irene! ';
        yield 'Can you say Merci?</reply>';
        yield '<card>{"feedbackTone":"encourage","feedbackLabel":"Nice try","earnedStar":true,"masteryCheck":{"assessed":false,"objectiveMet":false,"status":"not_assessed","score":0,"evidenceNote":"Practice"},"lessonSummaryHint":"Practiced French","stageCard":{"title":"French","promptDisplay":"Say Merci","visualHint":"Thank you","choices":["Merci","Hola"]}}</card>';
      },
      async summarizeSession({ child, topic }) {
        return {
          highlightSummary: `${child.name} practiced ${topic} confidently.`,
          nextStepTip: 'Try a mastery check next.',
          starsAwarded: 4,
        };
      },
    },
    transcription: {
      async transcribeAudio() {
        return 'Merci';
      },
    },
    speech: {
      async *streamSpeechPcm() {
        yield 'AAAA';
      },
      async synthesizeSpeechWav() {
        return 'BBBB';
      },
    },
    live: {
      async connectLiveSession() {
        return {
          sendAudioFrame() {},
          sendText() {},
          close() {},
        };
      },
    },
  };
}

async function startTestServer(app: express.Express) {
  return new Promise<{ server: http.Server; baseUrl: string }>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

test('Unauthenticated requests to /api/tutor/turn return 401', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/tutor', createTutorRouter({ providers: createMockProviders() }));

  const { server, baseUrl } = await startTestServer(app);
  try {
    const res = await fetch(`${baseUrl}/api/tutor/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 401);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test('Authenticated tutor /turn, /respond-stream, and /summarize validate inputs and return structured responses', async () => {
  const app = express();
  app.use(express.json());
  app.use(
    '/api/tutor',
    createTutorRouter({
      providers: createMockProviders(),
      authMiddleware: (req, _res, next) => {
        (req as AuthenticatedRequest).authUser = {
          uid: 'parent-test-uid',
          email: 'parent@example.com',
        };
        next();
      },
    })
  );

  const { server, baseUrl } = await startTestServer(app);
  try {
    const badRes = await fetch(`${baseUrl}/api/tutor/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject: 'Math' }),
    });
    assert.equal(badRes.status, 400);

    const turnRes = await fetch(`${baseUrl}/api/tutor/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        child: {
          id: 'epiphany',
          name: 'Epiphany',
          age: 9,
          primaryLevel: 'Primary 4',
          gradeLevel: 'Grade 4',
          learningTrack: 'Readiness',
          speechMode: 'live_conversation',
          pauseToleranceMs: 2200,
          readingSpeed: 'steady',
          visualSupportLevel: 'study_desk',
          favoriteSubjects: ['Math'],
        },
        subject: 'Algebra & Linear Equations',
        topic: 'Solving One-Step & Two-Step Equations',
        isMasteryCheck: true,
        studentInput: 'x is 4',
        stepNumber: 2,
      }),
    });
    assert.equal(turnRes.status, 200);
    const turnBody = (await turnRes.json()) as {
      masteryCheck: { assessed: boolean; objectiveMet: boolean; score: number };
      stageCard: { choices: string[] };
    };
    assert.equal(turnBody.masteryCheck.assessed, true);
    assert.equal(turnBody.masteryCheck.objectiveMet, true);
    assert.equal(turnBody.masteryCheck.score, 85);

    const streamRes = await fetch(`${baseUrl}/api/tutor/respond-stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        child: {
          id: 'irene',
          name: 'Irene',
          age: 5,
          primaryLevel: 'Primary 1',
          gradeLevel: 'Grade 1',
          learningTrack: 'Phonics',
          speechMode: 'patient_turn',
          pauseToleranceMs: 3000,
          readingSpeed: 'gentle',
          visualSupportLevel: 'high_visual',
          favoriteSubjects: ['French Language'],
        },
        subject: 'French Language',
        topic: 'Bonjour & Everyday French Greetings',
        coachingLanguage: 'french',
        studentInput: 'Bonjour',
      }),
    });
    assert.equal(streamRes.status, 200);
    const sseText = await streamRes.text();
    assert.ok(sseText.includes('event: replyDelta'));
    assert.ok(sseText.includes('event: audio'));
    assert.ok(sseText.includes('event: turn'));
    assert.ok(sseText.includes('event: done'));

    const sumRes = await fetch(`${baseUrl}/api/tutor/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        child: { id: 'irene', name: 'Irene', age: 5 },
        subject: 'French Language',
        topic: 'Greetings',
        transcript: [],
      }),
    });
    assert.equal(sumRes.status, 200);
    const sumBody = (await sumRes.json()) as { starsAwarded: number };
    assert.equal(sumBody.starsAwarded, 4);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
