import express, { RequestHandler } from 'express';
import {
  AuthenticatedRequest,
  checkRateLimit,
  FamilyAccessVerifier,
  requireAuthenticatedParent,
  verifyFamilyAndChildAccess,
} from '../auth';
import { TutorProviderBundle } from '../providers/types';
import { parseStreamCardBlock } from '../schemas';
import { checkAndRecordDailyUsage, getDailyUsageSnapshot } from '../usageMonitor';
import {
  MAX_TEXT_INPUT_LENGTH,
  MAX_TTS_TEXT_LENGTH,
  sanitizePlainText,
  validateAndSanitizeChild,
  validateAudioPayload,
  validateCoachingLanguage,
  validateCurriculumUnitContext,
  validateHistory,
  validateReadingSpeed,
} from '../validation';

function sendSseEvent(res: express.Response, event: string, payload: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
}

function findEarlyPhraseSplit(buffer: string, isFirstClause: boolean): number {
  if (isFirstClause) {
    const punctMatch = /[.!?,;:—]\s/.exec(buffer);
    if (punctMatch && punctMatch.index >= 10) {
      return punctMatch.index + 1;
    }
    if (buffer.length >= 28) {
      const spaceIdx = buffer.indexOf(' ', 22);
      if (spaceIdx !== -1) {
        return spaceIdx;
      }
    }
    return -1;
  }

  const sentenceMatch = /[.!?]\s/.exec(buffer);
  if (sentenceMatch && sentenceMatch.index >= 12) {
    return sentenceMatch.index + 1;
  }
  if (buffer.length >= 75) {
    const spaceIdx = buffer.lastIndexOf(' ', 75);
    if (spaceIdx >= 30) {
      return spaceIdx;
    }
  }
  return -1;
}

export interface CreateTutorRouterOptions {
  providers: TutorProviderBundle;
  authMiddleware?: RequestHandler;
  verifyFamilyAccess?: FamilyAccessVerifier;
}

export function createTutorRouter({
  providers,
  authMiddleware = requireAuthenticatedParent,
  verifyFamilyAccess = verifyFamilyAndChildAccess,
}: CreateTutorRouterOptions): express.Router {
  const router = express.Router();

  const ensureConfigured = (res: express.Response): boolean => {
    if (!providers.isConfigured()) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in the server environment.',
      });
      return false;
    }
    return true;
  };

  router.get('/usage', authMiddleware, (req, res) => {
    const uid = (req as AuthenticatedRequest).authUser!.uid;
    res.json(getDailyUsageSnapshot(uid));
  });

  router.post('/respond-stream', authMiddleware, async (req, res) => {
    if (!ensureConfigured(res)) return;

    const authUser = (req as AuthenticatedRequest).authUser!;
    const uid = authUser.uid;
    const rate = checkRateLimit(`turn:${uid}`, 30, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ error: 'Too many coaching requests. Please pause for a moment.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const child = validateAndSanitizeChild(body.child, uid);
    const subject = sanitizePlainText(body.subject, 60);
    const topic = sanitizePlainText(body.topic, 120);
    const coachingLanguage = validateCoachingLanguage(body.coachingLanguage);
    const curriculumUnit = validateCurriculumUnitContext(body.curriculumUnit);
    const isMasteryCheck = Boolean(body.isMasteryCheck);
    const history = validateHistory(body.history);
    const studentInput = sanitizePlainText(body.studentInput, MAX_TEXT_INPUT_LENGTH);
    const stepNumber = Math.max(1, Math.min(100, Math.round(Number(body.stepNumber) || 1)));

    if (!child || !subject || !topic) {
      res.status(400).json({ error: 'Missing or invalid learner profile, subject, or topic.' });
      return;
    }

    let validatedAudio: { audioBase64: string; mimeType: string } | null = null;
    if (body.audioBase64 !== undefined && !studentInput) {
      const audioCheck = validateAudioPayload(body.audioBase64, body.mimeType);
      if (!audioCheck.ok) {
        res.status(400).json({ error: audioCheck.error });
        return;
      }
      validatedAudio = {
        audioBase64: audioCheck.audioBase64,
        mimeType: audioCheck.mimeType,
      };
    }

    const access = await verifyFamilyAccess({
      uid,
      idToken: authUser.idToken,
      childId: child.id,
    });
    if (!access.allowed) {
      res.status(access.statusCode ?? 403).json({
        error: access.reason ?? 'Parental consent and learner verification required.',
      });
      return;
    }

    const dailyQuota = checkAndRecordDailyUsage(uid, 'text_turn');
    if (!dailyQuota.allowed) {
      res.status(429).json({
        error: `Daily family AI coaching limit (${dailyQuota.snapshot.dailyLimit} requests) reached. Please resume tomorrow.`,
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    let clientDisconnected = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
      }
    });

    try {
      let resolvedInput = studentInput;

      if (validatedAudio && !resolvedInput) {
        resolvedInput = await providers.transcription.transcribeAudio({
          audioBase64: validatedAudio.audioBase64,
          mimeType: validatedAudio.mimeType,
          childName: child.name,
          subject,
          topic,
          coachingLanguage,
        });
        if (clientDisconnected) return;

        if (!resolvedInput) {
          sendSseEvent(res, 'error', {
            error: 'No spoken words were detected. Take your time and try again.',
          });
          res.end();
          return;
        }

        sendSseEvent(res, 'transcript', { text: resolvedInput });
      }

      const ttsJobQueue: Array<AsyncIterable<string>> = [];
      let ttsQueueClosed = false;
      const ttsSignal: { notify: (() => void) | null } = { notify: null };
      let clausesDispatched = 0;

      const enqueueTtsPhrase = (phrase: string) => {
        const clean = phrase.trim();
        if (!clean || clientDisconnected) return;
        clausesDispatched += 1;
        ttsJobQueue.push(
          providers.speech.streamSpeechPcm({
            text: clean,
            readingSpeed: child.readingSpeed,
          })
        );
        ttsSignal.notify?.();
      };

      const ttsConsumerPromise = (async () => {
        let index = 0;
        while (!clientDisconnected) {
          if (index >= ttsJobQueue.length) {
            if (ttsQueueClosed) break;
            await new Promise<void>((resolve) => {
              ttsSignal.notify = resolve;
            });
            ttsSignal.notify = null;
            continue;
          }

          const streamIter = ttsJobQueue[index++];
          try {
            for await (const data of streamIter) {
              if (clientDisconnected) break;
              if (data) sendSseEvent(res, 'audio', { data });
            }
          } catch (ttsErr) {
            console.error('Pipelined TTS chunk error:', ttsErr);
            if (!clientDisconnected) {
              sendSseEvent(res, 'ttsWarning', {
                message: 'Voice read-aloud paused briefly, but Coach Sunny’s message is ready.',
              });
            }
          }
        }
      })();

      const llmStream = providers.text.streamTurnText({
        child,
        subject,
        topic,
        coachingLanguage,
        curriculumUnit,
        isMasteryCheck,
        history,
        studentInput: resolvedInput || undefined,
        stepNumber,
      });

      let fullOutput = '';
      let replyStartIndex = -1;
      let replyScanCursor = 0;
      let replyClosed = false;
      let ttsPendingBuffer = '';
      let emittedReplyText = '';

      for await (const delta of llmStream) {
        if (clientDisconnected) break;
        if (!delta) continue;
        fullOutput += delta;

        if (!replyClosed) {
          if (replyStartIndex === -1) {
            const openIdx = fullOutput.indexOf('<reply>');
            if (openIdx !== -1) {
              replyStartIndex = openIdx + '<reply>'.length;
              replyScanCursor = replyStartIndex;
            } else if (fullOutput.length > 16 && !fullOutput.trimStart().startsWith('<')) {
              replyStartIndex = 0;
              replyScanCursor = 0;
            }
          }

          if (replyStartIndex !== -1) {
            const closeIdx = fullOutput.indexOf('</reply>', replyStartIndex);
            const cardIdx = fullOutput.indexOf('<card>', replyStartIndex);
            const endIdx =
              closeIdx !== -1 ? closeIdx : cardIdx !== -1 ? cardIdx : -1;

            if (endIdx !== -1) {
              const tail = fullOutput.slice(replyScanCursor, endIdx);
              replyScanCursor = endIdx;
              replyClosed = true;

              if (tail) {
                emittedReplyText += tail;
                sendSseEvent(res, 'replyDelta', { delta: tail });
                ttsPendingBuffer += tail;
              }
              if (ttsPendingBuffer.trim()) {
                enqueueTtsPhrase(ttsPendingBuffer);
                ttsPendingBuffer = '';
              }
            } else {
              let safeEnd = fullOutput.length;
              const lastLt = fullOutput.lastIndexOf('<');
              if (lastLt >= replyScanCursor && fullOutput.length - lastLt <= 9) {
                safeEnd = lastLt;
              }
              if (safeEnd > replyScanCursor) {
                const newText = fullOutput.slice(replyScanCursor, safeEnd);
                replyScanCursor = safeEnd;
                emittedReplyText += newText;
                sendSseEvent(res, 'replyDelta', { delta: newText });
                ttsPendingBuffer += newText;

                let splitAt = findEarlyPhraseSplit(ttsPendingBuffer, clausesDispatched === 0);
                while (splitAt > 0) {
                  const phrase = ttsPendingBuffer.slice(0, splitAt);
                  ttsPendingBuffer = ttsPendingBuffer.slice(splitAt);
                  enqueueTtsPhrase(phrase);
                  splitAt = findEarlyPhraseSplit(ttsPendingBuffer, clausesDispatched === 0);
                }
              }
            }
          }
        }
      }

      if (!replyClosed && ttsPendingBuffer.trim()) {
        enqueueTtsPhrase(ttsPendingBuffer);
        ttsPendingBuffer = '';
      }

      ttsQueueClosed = true;
      ttsSignal.notify?.();

      if (!clientDisconnected) {
        const turnResult = parseStreamCardBlock(fullOutput, emittedReplyText, {
          topic,
          stepNumber,
          hadStudentInput: Boolean(resolvedInput),
          isMasteryCheck,
        });
        sendSseEvent(res, 'turn', turnResult);
      }

      await ttsConsumerPromise;

      if (!clientDisconnected) {
        sendSseEvent(res, 'done', {});
        res.end();
      }
    } catch (error) {
      console.error('Respond-stream error:', error);
      if (!clientDisconnected) {
        sendSseEvent(res, 'error', {
          error: error instanceof Error ? error.message : 'Unable to reach Coach Sunny.',
        });
        res.end();
      }
    }
  });

  router.post('/speak-stream', authMiddleware, async (req, res) => {
    if (!ensureConfigured(res)) return;
    const authUser = (req as AuthenticatedRequest).authUser!;
    const uid = authUser.uid;
    const rate = checkRateLimit(`tts:${uid}`, 45, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ error: 'Too many read-aloud requests. Please wait a moment.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const text = sanitizePlainText(body.text, MAX_TTS_TEXT_LENGTH);
    const readingSpeed = validateReadingSpeed(body.readingSpeed);
    const optionalChildId =
      typeof body.childId === 'string' && body.childId.trim()
        ? body.childId.trim()
        : undefined;

    if (!text) {
      res.status(400).json({ error: 'Missing text for speech synthesis.' });
      return;
    }

    const access = await verifyFamilyAccess({
      uid,
      idToken: authUser.idToken,
      childId: optionalChildId,
    });
    if (!access.allowed) {
      res.status(access.statusCode ?? 403).json({
        error: access.reason ?? 'Parental consent verification required.',
      });
      return;
    }

    const dailyQuota = checkAndRecordDailyUsage(uid, 'speech_stream');
    if (!dailyQuota.allowed) {
      res.status(429).json({
        error: `Daily family read-aloud limit (${dailyQuota.snapshot.dailyLimit} requests) reached.`,
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    let clientDisconnected = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
      }
    });

    try {
      for await (const data of providers.speech.streamSpeechPcm({ text, readingSpeed })) {
        if (clientDisconnected) break;
        if (data) sendSseEvent(res, 'audio', { data });
      }

      if (!clientDisconnected) {
        sendSseEvent(res, 'done', {});
        res.end();
      }
    } catch (error) {
      console.error('Speak-stream error:', error);
      if (!clientDisconnected) {
        sendSseEvent(res, 'error', {
          error: error instanceof Error ? error.message : 'Failed to stream speech.',
        });
        res.end();
      }
    }
  });

  router.post('/transcribe', authMiddleware, async (req, res) => {
    if (!ensureConfigured(res)) return;
    const authUser = (req as AuthenticatedRequest).authUser!;
    const uid = authUser.uid;
    const rate = checkRateLimit(`transcribe:${uid}`, 30, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ error: 'Rate limit exceeded. Please wait briefly.' });
      return;
    }

    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const audioCheck = validateAudioPayload(body.audioBase64, body.mimeType);
      if (!audioCheck.ok) {
        res.status(400).json({ error: audioCheck.error });
        return;
      }
      const optionalChildId =
        typeof body.childId === 'string' && body.childId.trim()
          ? body.childId.trim()
          : undefined;
      const access = await verifyFamilyAccess({
        uid,
        idToken: authUser.idToken,
        childId: optionalChildId,
      });
      if (!access.allowed) {
        res.status(access.statusCode ?? 403).json({
          error: access.reason ?? 'Parental consent verification required.',
        });
        return;
      }

      const dailyQuota = checkAndRecordDailyUsage(uid, 'transcription');
      if (!dailyQuota.allowed) {
        res.status(429).json({
          error: `Daily family transcription limit (${dailyQuota.snapshot.dailyLimit} requests) reached.`,
        });
        return;
      }

      const childName = sanitizePlainText(body.childName, 50) || 'the child';
      const text = await providers.transcription.transcribeAudio({
        audioBase64: audioCheck.audioBase64,
        mimeType: audioCheck.mimeType,
        childName,
      });
      res.json({ text });
    } catch (error) {
      console.error('Transcription error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to transcribe audio.',
      });
    }
  });

  router.post('/turn', authMiddleware, async (req, res) => {
    if (!ensureConfigured(res)) return;
    const authUser = (req as AuthenticatedRequest).authUser!;
    const uid = authUser.uid;
    const rate = checkRateLimit(`turn:${uid}`, 30, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ error: 'Rate limit exceeded. Please wait briefly.' });
      return;
    }

    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const child = validateAndSanitizeChild(body.child, uid);
      const subject = sanitizePlainText(body.subject, 60);
      const topic = sanitizePlainText(body.topic, 120);
      const coachingLanguage = validateCoachingLanguage(body.coachingLanguage);
      const curriculumUnit = validateCurriculumUnitContext(body.curriculumUnit);
      const isMasteryCheck = Boolean(body.isMasteryCheck);
      const history = validateHistory(body.history);
      const studentInput = sanitizePlainText(body.studentInput, MAX_TEXT_INPUT_LENGTH);
      const stepNumber = Math.max(1, Math.min(100, Math.round(Number(body.stepNumber) || 1)));

      if (!child || !subject || !topic) {
        res.status(400).json({ error: 'Missing or invalid child, subject, or topic.' });
        return;
      }

      const access = await verifyFamilyAccess({
        uid,
        idToken: authUser.idToken,
        childId: child.id,
      });
      if (!access.allowed) {
        res.status(access.statusCode ?? 403).json({
          error: access.reason ?? 'Parental consent and learner verification required.',
        });
        return;
      }

      const dailyQuota = checkAndRecordDailyUsage(uid, 'text_turn');
      if (!dailyQuota.allowed) {
        res.status(429).json({
          error: `Daily family AI coaching limit (${dailyQuota.snapshot.dailyLimit} requests) reached.`,
        });
        return;
      }

      const parsed = await providers.text.generateStructuredTurn({
        child,
        subject,
        topic,
        coachingLanguage,
        curriculumUnit,
        isMasteryCheck,
        history,
        studentInput: studentInput || undefined,
        stepNumber,
      });
      res.json(parsed);
    } catch (error) {
      console.error('Tutor turn error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to generate tutor turn.',
      });
    }
  });

  router.post('/speak', authMiddleware, async (req, res) => {
    if (!ensureConfigured(res)) return;
    const authUser = (req as AuthenticatedRequest).authUser!;
    const uid = authUser.uid;
    const rate = checkRateLimit(`tts:${uid}`, 45, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ error: 'Rate limit exceeded. Please wait briefly.' });
      return;
    }

    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const text = sanitizePlainText(body.text, MAX_TTS_TEXT_LENGTH);
      const readingSpeed = validateReadingSpeed(body.readingSpeed);
      const optionalChildId =
        typeof body.childId === 'string' && body.childId.trim()
          ? body.childId.trim()
          : undefined;

      if (!text) {
        res.status(400).json({ error: 'Missing text for speech synthesis.' });
        return;
      }

      const access = await verifyFamilyAccess({
        uid,
        idToken: authUser.idToken,
        childId: optionalChildId,
      });
      if (!access.allowed) {
        res.status(access.statusCode ?? 403).json({
          error: access.reason ?? 'Parental consent verification required.',
        });
        return;
      }

      const dailyQuota = checkAndRecordDailyUsage(uid, 'speech_stream');
      if (!dailyQuota.allowed) {
        res.status(429).json({
          error: `Daily family read-aloud limit (${dailyQuota.snapshot.dailyLimit} requests) reached.`,
        });
        return;
      }

      const audioBase64 = await providers.speech.synthesizeSpeechWav({ text, readingSpeed });
      res.json({ audioBase64, mimeType: 'audio/wav' });
    } catch (error) {
      console.error('TTS error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to synthesize speech.',
      });
    }
  });

  router.post('/summarize', authMiddleware, async (req, res) => {
    if (!ensureConfigured(res)) return;
    const authUser = (req as AuthenticatedRequest).authUser!;
    const uid = authUser.uid;
    const rate = checkRateLimit(`summarize:${uid}`, 20, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ error: 'Rate limit exceeded. Please wait briefly.' });
      return;
    }

    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const child = validateAndSanitizeChild(body.child, uid);
      const subject = sanitizePlainText(body.subject, 60);
      const topic = sanitizePlainText(body.topic, 120);
      const transcript = validateHistory(body.transcript);

      if (!child || !subject || !topic) {
        res.status(400).json({ error: 'Missing or invalid child, subject, or topic.' });
        return;
      }

      const access = await verifyFamilyAccess({
        uid,
        idToken: authUser.idToken,
        childId: child.id,
      });
      if (!access.allowed) {
        res.status(access.statusCode ?? 403).json({
          error: access.reason ?? 'Parental consent and learner verification required.',
        });
        return;
      }

      const summary = await providers.text.summarizeSession({
        child,
        subject,
        topic,
        transcript,
      });
      res.json(summary);
    } catch (error) {
      console.error('Summarize error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to summarize session.',
      });
    }
  });

  return router;
}
