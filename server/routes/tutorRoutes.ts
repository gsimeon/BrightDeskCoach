import express, { RequestHandler } from 'express';
import {
  AuthenticatedRequest,
  checkRateLimit,
  FamilyAccessVerifier,
  requireAuthenticatedParent,
  verifyFamilyAndChildAccess,
} from '../auth';
import type { ChildProfile } from '../../src/types';
import { isTransientUnavailableError } from '../providers/geminiProvider';
import { TutorProviderBundle } from '../providers/types';
import { parseStreamCardBlock } from '../schemas';
import {
  AssessmentValidationError,
  evaluateCuratedAssessment,
  finalizeSessionAssessment,
  signMasteryTurnReceipt,
} from '../services/assessmentService';
import { checkAndRecordDailyUsage, getDailyUsageSnapshot } from '../usageMonitor';
import { evaluateReadAlongPassage } from '../services/readAlongService';
import {
  MAX_TEXT_INPUT_LENGTH,
  MAX_TTS_TEXT_LENGTH,
  sanitizePlainText,
  validateAndSanitizeChild,
  validateAudioPayload,
  validateCoachingLanguage,
  validateCoachPersona,
  validateCurriculumFramework,
  validateCurriculumUnitContext,
  validateHistory,
  validateImagePayload,
  validateReadingSpeed,
  validateVoiceIntonation,
} from '../validation';
import { resolveCoachPersona, resolveVoiceIntonation } from '../../src/data/coachPersonas';

function extractRequestedChildId(body: Record<string, unknown>): string {
  if (typeof body.childId === 'string' && body.childId.trim()) {
    return sanitizePlainText(body.childId, 128);
  }
  if (body.child && typeof body.child === 'object') {
    const rawId = (body.child as Record<string, unknown>).id;
    if (typeof rawId === 'string' && rawId.trim()) {
      return sanitizePlainText(rawId, 128);
    }
  }
  return '';
}

function resolveAuthoritativeChild(
  accessChild: ChildProfile | undefined,
  body: Record<string, unknown>,
  uid: string
): ChildProfile | null {
  if (accessChild) {
    const rawSpeechMode =
      body.speechMode ??
      (body.child && typeof body.child === 'object'
        ? (body.child as Record<string, unknown>).speechMode
        : undefined);
    const speechMode =
      rawSpeechMode === 'live_conversation' || rawSpeechMode === 'patient_turn'
        ? rawSpeechMode
        : accessChild.speechMode;
    return {
      ...accessChild,
      speechMode,
    };
  }
  return validateAndSanitizeChild(body.child, uid);
}

function sendSseEvent(res: express.Response, event: string, payload: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
}

function parseTtsRateLimitDelayMs(err: unknown): number | null {
  const status = (err as { status?: number })?.status;
  const message = err instanceof Error ? err.message : String(err ?? '');
  const isRateLimit =
    status === 429 ||
    /\b429\b|RESOURCE_EXHAUSTED|quota exceeded|rate[- ]limit/i.test(message);
  if (!isRateLimit) return null;

  const retryMatch =
    /retry in (\d+(?:\.\d+)?)s/i.exec(message) ??
    /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i.exec(message);
  if (retryMatch) {
    const seconds = Number(retryMatch[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(60_000, Math.max(5_000, Math.ceil(seconds * 1000)));
    }
  }
  return 25_000;
}

function resolveUpstreamErrorResponse(
  err: unknown,
  fallbackMessage: string
): { statusCode: number; userMessage: string; isTransient: boolean } {
  if (parseTtsRateLimitDelayMs(err) !== null) {
    return {
      statusCode: 429,
      userMessage: 'Your BrightDesk teacher needs a short breather — please wait a few seconds and try again.',
      isTransient: true,
    };
  }
  if (isTransientUnavailableError(err)) {
    return {
      statusCode: 503,
      userMessage: 'Your BrightDesk teacher is busy right now due to high demand — please try again in a few seconds.',
      isTransient: true,
    };
  }
  return {
    statusCode: 500,
    userMessage: err instanceof Error ? err.message : fallbackMessage,
    isTransient: false,
  };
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
  let ttsCooldownUntilMs = 0;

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
    const childId = extractRequestedChildId(body);
    const subject = sanitizePlainText(body.subject, 60);
    const topic = sanitizePlainText(body.topic, 120);
    const coachingLanguage = validateCoachingLanguage(body.coachingLanguage);
    const curriculumFramework = validateCurriculumFramework(body.curriculumFramework);
    const curriculumUnit = validateCurriculumUnitContext(
      body.curriculumUnit ?? (typeof body.unitId === 'string' ? { id: body.unitId } : null)
    );
    const isMasteryCheck = Boolean(body.isMasteryCheck);
    const history = validateHistory(body.history);
    const studentInput = sanitizePlainText(body.studentInput, MAX_TEXT_INPUT_LENGTH);
    const stepNumber = Math.max(1, Math.min(100, Math.round(Number(body.stepNumber) || 1)));

    if (!childId || !subject || !topic) {
      res.status(400).json({ error: 'Missing or invalid learner identifier, subject, or topic.' });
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
      childId,
    });
    if (!access.allowed) {
      res.status(access.statusCode ?? 403).json({
        error: access.reason ?? 'Parental consent and learner verification required.',
      });
      return;
    }

    const child = resolveAuthoritativeChild(access.child, body, uid);
    if (!child) {
      res.status(400).json({ error: 'Missing or invalid learner profile.' });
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
      let ttsDispatched = false;
      let ttsWarningEmitted = false;

      const emitTtsFallbackWarning = (code: 'RATE_LIMIT' | 'TTS_UNAVAILABLE', message: string) => {
        if (clientDisconnected || ttsWarningEmitted) return;
        ttsWarningEmitted = true;
        sendSseEvent(res, 'ttsWarning', {
          code,
          fallbackToBrowserVoice: true,
          message,
        });
      };

      const coachPersona = validateCoachPersona(body.coachPersona ?? child.coachPersona);
      const voiceIntonation = validateVoiceIntonation(
        body.voiceIntonation ?? child.voiceIntonation,
        resolveVoiceIntonation(undefined, resolveCoachPersona(coachPersona)).id
      );

      const dispatchSingleTts = (replyText: string) => {
        const clean = replyText.trim().slice(0, MAX_TTS_TEXT_LENGTH);
        if (!clean || ttsDispatched || clientDisconnected) return;
        ttsDispatched = true;

        if (Date.now() < ttsCooldownUntilMs) {
          emitTtsFallbackWarning(
            'RATE_LIMIT',
            'Using device voice while cloud voice catches its breath.'
          );
          return;
        }

        ttsJobQueue.push(
          providers.speech.streamSpeechPcm({
            text: clean,
            readingSpeed: child.readingSpeed,
            coachPersona,
            voiceIntonation,
            coachingLanguage,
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
            const rateDelayMs = parseTtsRateLimitDelayMs(ttsErr);
            if (rateDelayMs !== null) {
              ttsCooldownUntilMs = Math.max(ttsCooldownUntilMs, Date.now() + rateDelayMs);
              console.warn('TTS rate limit reached; using device voice fallback.');
              emitTtsFallbackWarning(
                'RATE_LIMIT',
                'Using device voice while cloud voice catches its breath.'
              );
            } else {
              console.warn(
                'TTS stream unavailable; using device voice fallback:',
                ttsErr instanceof Error ? ttsErr.message : String(ttsErr)
              );
              emitTtsFallbackWarning(
                'TTS_UNAVAILABLE',
                'Using device voice for read-aloud right now.'
              );
            }
          }
        }
      })();

      const llmStream = providers.text.streamTurnText({
        child,
        subject,
        topic,
        coachingLanguage,
        curriculumFramework,
        coachPersona,
        voiceIntonation,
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
              }
              dispatchSingleTts(emittedReplyText);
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
              }
            }
          }
        }
      }

      if (!clientDisconnected) {
        const turnResult = parseStreamCardBlock(fullOutput, emittedReplyText, {
          topic,
          stepNumber,
          hadStudentInput: Boolean(resolvedInput),
          isMasteryCheck,
        });
        if (turnResult.masteryCheck?.assessed) {
          turnResult.masteryCheck = signMasteryTurnReceipt({
            uid,
            childId: child.id,
            unitId: curriculumUnit?.id,
            masteryCheck: turnResult.masteryCheck,
          });
        }
        sendSseEvent(res, 'turn', turnResult);
        dispatchSingleTts(emittedReplyText.trim() || turnResult.coachReply);
      }

      ttsQueueClosed = true;
      ttsSignal.notify?.();

      await ttsConsumerPromise;

      if (!clientDisconnected) {
        sendSseEvent(res, 'done', {});
        res.end();
      }
    } catch (error) {
      const mapped = resolveUpstreamErrorResponse(error, 'Unable to reach your BrightDesk teacher.');
      if (mapped.isTransient) {
        console.warn('Respond-stream transient upstream notice:', mapped.statusCode);
      } else {
        console.error('Respond-stream error:', error);
      }
      if (!clientDisconnected) {
        sendSseEvent(res, 'error', {
          error: mapped.userMessage,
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
    const coachingLanguage = validateCoachingLanguage(body.coachingLanguage);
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

    let sentAudioChunk = false;
    try {
      if (Date.now() < ttsCooldownUntilMs) {
        if (!clientDisconnected) {
          sendSseEvent(res, 'ttsWarning', {
            code: 'RATE_LIMIT',
            fallbackToBrowserVoice: true,
            message: 'Using device voice while cloud voice catches its breath.',
          });
          sendSseEvent(res, 'done', {});
          res.end();
        }
        return;
      }

      const coachPersona = validateCoachPersona(body.coachPersona ?? access.child?.coachPersona);
      const voiceIntonation = validateVoiceIntonation(
        body.voiceIntonation ?? access.child?.voiceIntonation,
        resolveVoiceIntonation(undefined, resolveCoachPersona(coachPersona)).id
      );

      for await (const data of providers.speech.streamSpeechPcm({
        text,
        readingSpeed,
        coachPersona,
        voiceIntonation,
        coachingLanguage,
      })) {
        if (clientDisconnected) break;
        if (data) {
          sentAudioChunk = true;
          sendSseEvent(res, 'audio', { data });
        }
      }

      if (!clientDisconnected) {
        sendSseEvent(res, 'done', {});
        res.end();
      }
    } catch (error) {
      const rateDelayMs = parseTtsRateLimitDelayMs(error);
      if (rateDelayMs !== null) {
        ttsCooldownUntilMs = Math.max(ttsCooldownUntilMs, Date.now() + rateDelayMs);
        console.warn('Speak-stream rate limit reached; using device voice fallback.');
      } else {
        console.warn(
          'Speak-stream unavailable:',
          error instanceof Error ? error.message : String(error)
        );
      }
      if (!clientDisconnected) {
        if (!sentAudioChunk) {
          sendSseEvent(res, 'ttsWarning', {
            code: rateDelayMs !== null ? 'RATE_LIMIT' : 'TTS_UNAVAILABLE',
            fallbackToBrowserVoice: true,
            message:
              rateDelayMs !== null
                ? 'Using device voice while cloud voice catches its breath.'
                : 'Using device voice for read-aloud right now.',
          });
          sendSseEvent(res, 'done', {});
        } else {
          sendSseEvent(res, 'error', {
            error: error instanceof Error ? error.message : 'Failed to stream speech.',
          });
        }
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

      const childName =
        access.child?.name || sanitizePlainText(body.childName, 50) || 'the child';
      const subject = sanitizePlainText(body.subject, 60) || undefined;
      const topic = sanitizePlainText(body.topic, 120) || undefined;
      const coachingLanguage = validateCoachingLanguage(body.coachingLanguage);
      const text = await providers.transcription.transcribeAudio({
        audioBase64: audioCheck.audioBase64,
        mimeType: audioCheck.mimeType,
        childName,
        ...(subject ? { subject } : {}),
        ...(topic ? { topic } : {}),
        coachingLanguage,
      });
      res.json({ text });
    } catch (error) {
      const mapped = resolveUpstreamErrorResponse(error, 'Failed to transcribe audio.');
      if (mapped.isTransient) {
        console.warn('Transcription transient upstream notice:', mapped.statusCode);
      } else {
        console.error('Transcription error:', error);
      }
      res.status(mapped.statusCode).json({ error: mapped.userMessage });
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
      const childId = extractRequestedChildId(body);
      const subject = sanitizePlainText(body.subject, 60);
      const topic = sanitizePlainText(body.topic, 120);
      const coachingLanguage = validateCoachingLanguage(body.coachingLanguage);
      const curriculumFramework = validateCurriculumFramework(body.curriculumFramework);
      const curriculumUnit = validateCurriculumUnitContext(
        body.curriculumUnit ?? (typeof body.unitId === 'string' ? { id: body.unitId } : null)
      );
      const isMasteryCheck = Boolean(body.isMasteryCheck);
      const history = validateHistory(body.history);
      const studentInput = sanitizePlainText(body.studentInput, MAX_TEXT_INPUT_LENGTH);
      const stepNumber = Math.max(1, Math.min(100, Math.round(Number(body.stepNumber) || 1)));

      if (!childId || !subject || !topic) {
        res.status(400).json({ error: 'Missing or invalid learner identifier, subject, or topic.' });
        return;
      }

      const access = await verifyFamilyAccess({
        uid,
        idToken: authUser.idToken,
        childId,
      });
      if (!access.allowed) {
        res.status(access.statusCode ?? 403).json({
          error: access.reason ?? 'Parental consent and learner verification required.',
        });
        return;
      }

      const child = resolveAuthoritativeChild(access.child, body, uid);
      if (!child) {
        res.status(400).json({ error: 'Missing or invalid learner profile.' });
        return;
      }

      const dailyQuota = checkAndRecordDailyUsage(uid, 'text_turn');
      if (!dailyQuota.allowed) {
        res.status(429).json({
          error: `Daily family AI coaching limit (${dailyQuota.snapshot.dailyLimit} requests) reached.`,
        });
        return;
      }

      const coachPersona = validateCoachPersona(body.coachPersona ?? child.coachPersona);
      const voiceIntonation = validateVoiceIntonation(
        body.voiceIntonation ?? child.voiceIntonation,
        resolveVoiceIntonation(undefined, resolveCoachPersona(coachPersona)).id
      );

      const parsed = await providers.text.generateStructuredTurn({
        child,
        subject,
        topic,
        coachingLanguage,
        curriculumFramework,
        coachPersona,
        voiceIntonation,
        curriculumUnit,
        isMasteryCheck,
        history,
        studentInput: studentInput || undefined,
        stepNumber,
      });
      if (parsed.masteryCheck?.assessed) {
        parsed.masteryCheck = signMasteryTurnReceipt({
          uid,
          childId: child.id,
          unitId: curriculumUnit?.id,
          masteryCheck: parsed.masteryCheck,
        });
      }
      res.json(parsed);
    } catch (error) {
      const mapped = resolveUpstreamErrorResponse(error, 'Failed to generate tutor turn.');
      if (mapped.isTransient) {
        console.warn('Tutor turn transient upstream notice:', mapped.statusCode);
      } else {
        console.error('Tutor turn error:', error);
      }
      res.status(mapped.statusCode).json({ error: mapped.userMessage });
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

      const coachPersona = validateCoachPersona(body.coachPersona ?? access.child?.coachPersona);
      const voiceIntonation = validateVoiceIntonation(
        body.voiceIntonation ?? access.child?.voiceIntonation,
        resolveVoiceIntonation(undefined, resolveCoachPersona(coachPersona)).id
      );
      const coachingLanguage = validateCoachingLanguage(body.coachingLanguage);
      const audioBase64 = await providers.speech.synthesizeSpeechWav({
        text,
        readingSpeed,
        coachPersona,
        voiceIntonation,
        coachingLanguage,
      });
      res.json({ audioBase64, mimeType: 'audio/wav' });
    } catch (error) {
      const rateDelayMs = parseTtsRateLimitDelayMs(error);
      if (rateDelayMs !== null) {
        ttsCooldownUntilMs = Math.max(ttsCooldownUntilMs, Date.now() + rateDelayMs);
        console.warn('TTS rate limit reached on /speak.');
        res.status(429).json({
          error: 'Cloud voice is catching its breath. Please try again in a few seconds.',
        });
        return;
      }
      const mapped = resolveUpstreamErrorResponse(error, 'Failed to synthesize speech.');
      if (mapped.isTransient) {
        console.warn('TTS transient upstream notice:', mapped.statusCode);
      } else {
        console.error('TTS error:', error);
      }
      res.status(mapped.statusCode).json({ error: mapped.userMessage });
    }
  });

  router.post('/assess', authMiddleware, async (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const uid = authUser.uid;
    const rate = checkRateLimit(`assess:${uid}`, 30, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ error: 'Too many assessment submissions. Please pause briefly.' });
      return;
    }

    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const childId = extractRequestedChildId(body);
      const unitId = sanitizePlainText(body.unitId, 64);
      const questionId = sanitizePlainText(body.questionId, 80);
      const submittedAnswer = sanitizePlainText(body.submittedAnswer, 300);

      if (!childId || !unitId || !questionId || !submittedAnswer) {
        res.status(400).json({
          error: 'Learner identifier, curriculum unit, question, and submitted answer are required.',
        });
        return;
      }

      const access = await verifyFamilyAccess({
        uid,
        idToken: authUser.idToken,
        childId,
      });
      if (!access.allowed) {
        res.status(access.statusCode ?? 403).json({
          error: access.reason ?? 'Parental consent and learner verification required.',
        });
        return;
      }

      const resolvedChildId = access.child?.id ?? childId;
      const result = evaluateCuratedAssessment({
        uid,
        childId: resolvedChildId,
        unitId,
        questionId,
        submittedAnswer,
      });
      res.json(result);
    } catch (error) {
      if (error instanceof AssessmentValidationError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      console.error('Assessment error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to grade assessment.',
      });
    }
  });

  router.post('/sessions/complete', authMiddleware, async (req, res) => {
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
      const childId = extractRequestedChildId(body);
      const subject = sanitizePlainText(body.subject, 60);
      const topic = sanitizePlainText(body.topic, 120);
      const unitId = sanitizePlainText(body.unitId, 64) || undefined;
      const transcript = validateHistory(body.transcript);

      if (!childId || !subject || !topic) {
        res.status(400).json({ error: 'Missing or invalid learner identifier, subject, or topic.' });
        return;
      }

      const access = await verifyFamilyAccess({
        uid,
        idToken: authUser.idToken,
        childId,
      });
      if (!access.allowed) {
        res.status(access.statusCode ?? 403).json({
          error: access.reason ?? 'Parental consent and learner verification required.',
        });
        return;
      }

      const child = resolveAuthoritativeChild(access.child, body, uid);
      if (!child) {
        res.status(400).json({ error: 'Missing or invalid learner profile.' });
        return;
      }

      const mastery = finalizeSessionAssessment({
        uid,
        childId: child.id,
        unitId,
        subject,
        topic,
        receiptTokens: body.receiptTokens,
      });

      const coachPersona = validateCoachPersona(body.coachPersona ?? child.coachPersona);
      const teacherName = resolveCoachPersona(coachPersona).displayName;

      let highlightSummary = `${child.name} practiced ${topic} with ${teacherName}.`;
      let nextStepTip = `Continue exploring ${subject} next session.`;
      let starsAwarded = Math.max(1, Math.min(50, Math.round(Number(body.effortStars) || 1)));

      if (providers.isConfigured()) {
        try {
          const summary = await providers.text.summarizeSession({
            child,
            subject,
            topic,
            coachPersona,
            transcript,
          });
          highlightSummary = summary.highlightSummary || highlightSummary;
          nextStepTip = summary.nextStepTip || nextStepTip;
          starsAwarded = Math.max(starsAwarded, summary.starsAwarded || 1);
        } catch (sumErr) {
          console.error('Session completion summary fallback used:', sumErr);
        }
      }

      res.json({
        highlightSummary,
        nextStepTip,
        starsAwarded,
        mastery,
      });
    } catch (error) {
      if (error instanceof AssessmentValidationError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      console.error('Session completion error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to finalize session.',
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
      const childId = extractRequestedChildId(body);
      const subject = sanitizePlainText(body.subject, 60);
      const topic = sanitizePlainText(body.topic, 120);
      const transcript = validateHistory(body.transcript);

      if (!childId || !subject || !topic) {
        res.status(400).json({ error: 'Missing or invalid learner identifier, subject, or topic.' });
        return;
      }

      const access = await verifyFamilyAccess({
        uid,
        idToken: authUser.idToken,
        childId,
      });
      if (!access.allowed) {
        res.status(access.statusCode ?? 403).json({
          error: access.reason ?? 'Parental consent and learner verification required.',
        });
        return;
      }

      const child = resolveAuthoritativeChild(access.child, body, uid);
      if (!child) {
        res.status(400).json({ error: 'Missing or invalid learner profile.' });
        return;
      }

      const coachPersona = validateCoachPersona(body.coachPersona ?? child.coachPersona);
      const summary = await providers.text.summarizeSession({
        child,
        subject,
        topic,
        coachPersona,
        transcript,
      });
      res.json(summary);
    } catch (error) {
      const mapped = resolveUpstreamErrorResponse(error, 'Failed to summarize session.');
      if (mapped.isTransient) {
        console.warn('Summarize transient upstream notice:', mapped.statusCode);
      } else {
        console.error('Summarize error:', error);
      }
      res.status(mapped.statusCode).json({ error: mapped.userMessage });
    }
  });

  router.post('/homework-scan', authMiddleware, async (req, res) => {
    if (!ensureConfigured(res)) return;
    const authUser = (req as AuthenticatedRequest).authUser!;
    const uid = authUser.uid;
    const rate = checkRateLimit(`scan:${uid}`, 15, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ error: 'Too many homework scans right now. Please wait a moment.' });
      return;
    }

    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const childId = extractRequestedChildId(body);
      const imageCheck = validateImagePayload(body.imageBase64, body.mimeType);
      if (!childId) {
        res.status(400).json({ error: 'Missing learner identifier.' });
        return;
      }
      if (!imageCheck.ok) {
        res.status(400).json({ error: imageCheck.error });
        return;
      }

      const access = await verifyFamilyAccess({
        uid,
        idToken: authUser.idToken,
        childId,
      });
      if (!access.allowed) {
        res.status(access.statusCode ?? 403).json({
          error: access.reason ?? 'Parental consent and learner verification required.',
        });
        return;
      }

      const child = resolveAuthoritativeChild(access.child, body, uid);
      if (!child) {
        res.status(400).json({ error: 'Missing or invalid learner profile.' });
        return;
      }

      if (!providers.vision) {
        res.status(503).json({ error: 'Homework vision scanning is unavailable right now.' });
        return;
      }

      const dailyQuota = checkAndRecordDailyUsage(uid, 'text_turn');
      if (!dailyQuota.allowed) {
        res.status(429).json({
          error: `Daily family AI coaching limit (${dailyQuota.snapshot.dailyLimit} requests) reached.`,
        });
        return;
      }

      const subjectHint = sanitizePlainText(body.subject, 60) || undefined;
      const questionNote = sanitizePlainText(body.questionNote, 240) || undefined;
      const coachingLanguage = validateCoachingLanguage(body.coachingLanguage);
      const curriculumFramework = validateCurriculumFramework(body.curriculumFramework);
      const coachPersona = validateCoachPersona(body.coachPersona ?? child.coachPersona);
      const voiceIntonation = validateVoiceIntonation(
        body.voiceIntonation ?? child.voiceIntonation,
        resolveVoiceIntonation(undefined, resolveCoachPersona(coachPersona)).id
      );

      const scanResult = await providers.vision.analyzeHomeworkImage({
        child,
        imageBase64: imageCheck.imageBase64,
        mimeType: imageCheck.mimeType,
        subjectHint,
        questionNote,
        coachingLanguage,
        curriculumFramework,
        coachPersona,
        voiceIntonation,
      });
      res.json(scanResult);
    } catch (error) {
      const mapped = resolveUpstreamErrorResponse(error, 'Failed to analyze homework image.');
      if (mapped.isTransient) {
        console.warn('Homework scan transient upstream notice:', mapped.statusCode);
      } else {
        console.error('Homework scan error:', error);
      }
      res.status(mapped.statusCode).json({ error: mapped.userMessage });
    }
  });

  router.post('/read-along', authMiddleware, async (req, res) => {
    const authUser = (req as AuthenticatedRequest).authUser!;
    const uid = authUser.uid;
    const rate = checkRateLimit(`readalong:${uid}`, 25, 60_000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ error: 'Too many read-along checks. Please wait briefly.' });
      return;
    }

    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const childId = extractRequestedChildId(body);
      const targetText = sanitizePlainText(body.targetText, 1000);
      const spokenText = sanitizePlainText(body.spokenText, 1000);
      const coachingLanguage = validateCoachingLanguage(body.coachingLanguage);
      const rawDuration = Number(body.durationSec);
      const durationSec = Number.isFinite(rawDuration)
        ? Math.max(1, Math.min(300, rawDuration))
        : 15;

      if (!childId || !targetText) {
        res.status(400).json({ error: 'Learner identifier and reading passage are required.' });
        return;
      }

      let validatedAudio: { audioBase64: string; mimeType: string } | null = null;
      if (!spokenText && body.audioBase64 !== undefined) {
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

      if (!spokenText && !validatedAudio) {
        res.status(400).json({ error: 'Please record yourself reading or type what was read.' });
        return;
      }

      const access = await verifyFamilyAccess({
        uid,
        idToken: authUser.idToken,
        childId,
      });
      if (!access.allowed) {
        res.status(access.statusCode ?? 403).json({
          error: access.reason ?? 'Parental consent and learner verification required.',
        });
        return;
      }

      const child = resolveAuthoritativeChild(access.child, body, uid);
      if (!child) {
        res.status(400).json({ error: 'Missing or invalid learner profile.' });
        return;
      }

      let resolvedTranscript = spokenText;
      if (!resolvedTranscript && validatedAudio) {
        if (!ensureConfigured(res)) return;
        const dailyQuota = checkAndRecordDailyUsage(uid, 'transcription');
        if (!dailyQuota.allowed) {
          res.status(429).json({
            error: `Daily family transcription limit (${dailyQuota.snapshot.dailyLimit} requests) reached.`,
          });
          return;
        }
        resolvedTranscript = await providers.transcription.transcribeAudio({
          audioBase64: validatedAudio.audioBase64,
          mimeType: validatedAudio.mimeType,
          childName: child.name,
          subject: 'Reading Fluency',
          topic: 'Read Along Practice',
          coachingLanguage,
        });
      }

      const evaluation = evaluateReadAlongPassage({
        childName: child.name,
        targetText,
        spokenTranscript: resolvedTranscript || '',
        durationSec,
        coachingLanguage,
      });
      res.json(evaluation);
    } catch (error) {
      const mapped = resolveUpstreamErrorResponse(error, 'Failed to evaluate reading passage.');
      if (mapped.isTransient) {
        console.warn('Read-along transient upstream notice:', mapped.statusCode);
      } else {
        console.error('Read-along error:', error);
      }
      res.status(mapped.statusCode).json({ error: mapped.userMessage });
    }
  });

  return router;
}
