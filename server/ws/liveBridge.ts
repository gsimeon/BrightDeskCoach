import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  acquireLiveSlot,
  AuthenticatedParent,
  checkRateLimit,
  FamilyAccessVerifier,
  releaseLiveSlot,
  verifyFamilyAndChildAccess,
  verifyFirebaseIdToken,
} from '../auth';
import { LiveVoiceSessionHandle, TutorProviderBundle } from '../providers/types';
import { isTransientUnavailableError } from '../providers/geminiProvider';
import { checkAndRecordDailyUsage } from '../usageMonitor';
import {
  MAX_TEXT_INPUT_LENGTH,
  MAX_WS_AUDIO_FRAME_LENGTH,
  sanitizePlainText,
  validateAndSanitizeChild,
  validateCoachingLanguage,
  validateCoachPersona,
  validateCurriculumUnitContext,
  validateVoiceIntonation,
} from '../validation';
import { resolveCoachPersona, resolveVoiceIntonation } from '../../src/data/coachPersonas';

export interface AttachLiveBridgeOptions {
  providers: TutorProviderBundle;
  verifyToken?: (idToken: string) => Promise<AuthenticatedParent>;
  verifyFamilyAccess?: FamilyAccessVerifier;
}

export function attachLiveVoiceWebSocket(
  server: http.Server,
  {
    providers,
    verifyToken = verifyFirebaseIdToken,
    verifyFamilyAccess = verifyFamilyAndChildAccess,
  }: AttachLiveBridgeOptions
): WebSocketServer {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 128 * 1024,
  });

  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url ?? '').split('?')[0];
    if (pathname !== '/ws/live') {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: LiveVoiceSessionHandle | null = null;
    let authenticatedParent: AuthenticatedParent | null = null;
    let slotAcquired = false;
    let isClosing = false;

    const closeAll = () => {
      if (isClosing) return;
      isClosing = true;
      clearTimeout(authTimer);
      if (slotAcquired && authenticatedParent) {
        releaseLiveSlot(authenticatedParent.uid);
        slotAcquired = false;
      }
      liveSession?.close();
      liveSession = null;
    };

    const authTimer = setTimeout(() => {
      if (!authenticatedParent && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            message: 'Authentication timed out. Please sign in and retry.',
          })
        );
        clientWs.close(4401, 'Authentication timeout');
      }
    }, 8000);

    clientWs.on('message', async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString()) as {
          type: 'init' | 'audio' | 'text';
          idToken?: string;
          child?: unknown;
          subject?: unknown;
          topic?: unknown;
          coachingLanguage?: unknown;
          coachPersona?: unknown;
          voiceIntonation?: unknown;
          curriculumUnit?: unknown;
          isMasteryCheck?: unknown;
          data?: unknown;
          text?: unknown;
        };

        if (msg.type === 'init') {
          if (authenticatedParent) return;

          if (!providers.isConfigured()) {
            clientWs.send(
              JSON.stringify({
                type: 'error',
                message: 'GEMINI_API_KEY is not configured in the server environment.',
              })
            );
            return;
          }

          if (typeof msg.idToken !== 'string' || !msg.idToken.trim()) {
            clientWs.send(
              JSON.stringify({
                type: 'error',
                message: 'Parent authentication is required for Live Voice.',
              })
            );
            clientWs.close(4401, 'Missing token');
            return;
          }

          let verified: AuthenticatedParent;
          try {
            verified = await verifyToken(msg.idToken);
          } catch (authErr) {
            clientWs.send(
              JSON.stringify({
                type: 'error',
                message:
                  authErr instanceof Error
                    ? authErr.message
                    : 'Authentication check failed.',
              })
            );
            clientWs.close(4401, 'Invalid token');
            return;
          }

          const rawChildObj =
            msg.child && typeof msg.child === 'object'
              ? (msg.child as Record<string, unknown>)
              : null;
          const requestedChildId =
            typeof (msg as { childId?: unknown }).childId === 'string' &&
            (msg as { childId?: string }).childId!.trim()
              ? (msg as { childId?: string }).childId!.trim()
              : typeof rawChildObj?.id === 'string'
                ? rawChildObj.id.trim()
                : '';

          const cleanSubject = sanitizePlainText(msg.subject, 60);
          const cleanTopic = sanitizePlainText(msg.topic, 120);
          const cleanLang = validateCoachingLanguage(msg.coachingLanguage);
          const cleanUnit = validateCurriculumUnitContext(msg.curriculumUnit);
          const isMasteryCheck = Boolean(msg.isMasteryCheck);

          if (!requestedChildId || !cleanSubject || !cleanTopic) {
            clientWs.send(
              JSON.stringify({ type: 'error', message: 'Missing or invalid session metadata.' })
            );
            clientWs.close(4400, 'Invalid metadata');
            return;
          }

          const access = await verifyFamilyAccess({
            uid: verified.uid,
            idToken: verified.idToken ?? msg.idToken,
            childId: requestedChildId,
          });
          if (!access.allowed) {
            clientWs.send(
              JSON.stringify({
                type: 'error',
                message:
                  access.reason ?? 'Parental consent and learner verification required.',
              })
            );
            clientWs.close(
              access.statusCode === 404 ? 4404 : access.statusCode === 400 ? 4400 : 4403,
              'Family access denied'
            );
            return;
          }

          const fallbackChild = validateAndSanitizeChild(msg.child, verified.uid);
          const resolvedChild = access.child
            ? {
                ...access.child,
                speechMode: 'live_conversation' as const,
              }
            : fallbackChild;

          if (!resolvedChild) {
            clientWs.send(
              JSON.stringify({ type: 'error', message: 'Missing or invalid learner profile.' })
            );
            clientWs.close(4400, 'Invalid learner');
            return;
          }

          const dailyQuota = checkAndRecordDailyUsage(verified.uid, 'live_session');
          if (!dailyQuota.allowed) {
            clientWs.send(
              JSON.stringify({
                type: 'error',
                message: `Daily family AI coaching limit (${dailyQuota.snapshot.dailyLimit} requests) reached. Please resume tomorrow.`,
              })
            );
            clientWs.close(4429, 'Daily quota reached');
            return;
          }

          if (!acquireLiveSlot(verified.uid, 3)) {
            clientWs.send(
              JSON.stringify({
                type: 'error',
                message: 'Too many active live voice sessions on this account.',
              })
            );
            clientWs.close(4429, 'Too many sessions');
            return;
          }

          clearTimeout(authTimer);
          authenticatedParent = verified;
          slotAcquired = true;

          const resolvedPersonaId = validateCoachPersona(
            msg.coachPersona ?? resolvedChild.coachPersona
          );
          const resolvedIntonationId = validateVoiceIntonation(
            msg.voiceIntonation ?? resolvedChild.voiceIntonation,
            resolveVoiceIntonation(undefined, resolveCoachPersona(resolvedPersonaId)).id
          );

          liveSession = await providers.live.connectLiveSession({
            child: resolvedChild,
            subject: cleanSubject,
            topic: cleanTopic,
            coachingLanguage: cleanLang,
            coachPersona: resolvedPersonaId,
            voiceIntonation: resolvedIntonationId,
            curriculumUnit: cleanUnit,
            isMasteryCheck,
            callbacks: {
              onInputTranscript: (text) => {
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({ type: 'inputTranscript', text }));
                }
              },
              onOutputTranscript: (text) => {
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({ type: 'outputTranscript', text }));
                }
              },
              onAudioChunk: (data) => {
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({ type: 'audio', data }));
                }
              },
              onStageCardUpdate: (stageCard) => {
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({ type: 'stageCard', stageCard }));
                }
              },
              onInterrupted: () => {
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({ type: 'interrupted' }));
                }
              },
              onTurnComplete: () => {
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({ type: 'turnComplete' }));
                }
              },
              onError: (message) => {
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({ type: 'error', message }));
                }
              },
              onClose: () => {
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({ type: 'closed' }));
                }
              },
            },
          });

          clientWs.send(JSON.stringify({ type: 'ready' }));
          return;
        }

        if (!authenticatedParent || !liveSession) return;

        const wsRate = checkRateLimit(`ws:${authenticatedParent.uid}`, 900, 60_000);
        if (!wsRate.allowed) return;

        if (
          msg.type === 'audio' &&
          typeof msg.data === 'string' &&
          msg.data.length > 0 &&
          msg.data.length <= MAX_WS_AUDIO_FRAME_LENGTH
        ) {
          liveSession.sendAudioFrame(msg.data);
        } else if (msg.type === 'text' && typeof msg.text === 'string') {
          const cleanText = sanitizePlainText(msg.text, MAX_TEXT_INPUT_LENGTH);
          if (cleanText) {
            liveSession.sendText(cleanText);
          }
        }
      } catch (error) {
        const raw = error instanceof Error ? error.message : 'Voice stream error.';
        const friendlyMessage = isTransientUnavailableError(error)
          ? 'Live voice is busy right now due to high demand — please switch to Guided Talk or try again shortly.'
          : /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(raw)
          ? 'Live voice is taking a short breather due to usage limits. Try Guided Talk or try again shortly.'
          : raw;
        console.error('WebSocket handler error:', raw);
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              type: 'error',
              message: friendlyMessage,
            })
          );
        }
      }
    });

    clientWs.on('close', closeAll);
    clientWs.on('error', closeAll);
  });

  return wss;
}
