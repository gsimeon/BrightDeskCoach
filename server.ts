import express from 'express';
import http from 'http';
import path from 'path';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import {
  FunctionDeclaration,
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
} from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { buildCoachSystemInstruction } from './server/tutorPrompts';
import {
  ChildProfile,
  CoachingLanguage,
  ReadingSpeed,
  TutorTurnMessage,
  TutorTurnResponse,
} from './src/types';

dotenv.config();

const PORT = 3000;
const FAST_TUTOR_MODEL = 'gemini-3.1-flash-lite';

function createAiClients() {
  const apiKey = process.env.GEMINI_API_KEY;
  const headers = { 'User-Agent': 'aistudio-build' };

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers },
  });

  const ttsAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers },
  });

  const liveAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers },
  });

  return { ai, ttsAi, liveAi };
}

const { ai, ttsAi, liveAi } = createAiClients();

const updateStageCardTool: FunctionDeclaration = {
  name: 'update_stage_card',
  description:
    'Updates the visual chalkboard card on the student screen with the current question, helpful visual hint, and optional quick-tap answer choices.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: {
        type: Type.STRING,
        description: 'Short friendly card heading (2 to 5 words).',
      },
      promptDisplay: {
        type: Type.STRING,
        description: 'Clear focal question, math equation, or word shown big on screen.',
      },
      visualHint: {
        type: Type.STRING,
        description: 'Short encouraging clue or visual tip for the student.',
      },
      choices: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: '2 to 4 concise answer choices the student can also tap.',
      },
      stepLabel: {
        type: Type.STRING,
        description: 'Short progress label such as Step 1 or Practice Check.',
      },
    },
    required: ['title', 'promptDisplay', 'visualHint', 'choices', 'stepLabel'],
  },
};

const tutorResponseSchema = {
  type: Type.OBJECT,
  properties: {
    coachReply: {
      type: Type.STRING,
      description:
        'Natural spoken reply from Coach Sunny (1 to 3 short sentences, under 45 words) acknowledging the student and asking one clear question. No markdown.',
    },
    feedbackTone: {
      type: Type.STRING,
      description: 'One of: celebrate, encourage, guide, explain',
    },
    feedbackLabel: {
      type: Type.STRING,
      description: 'Short plain label like Great thinking! or Let us try together',
    },
    earnedStar: {
      type: Type.BOOLEAN,
      description: 'True if the student answered thoughtfully or gave good effort.',
    },
    lessonSummaryHint: {
      type: Type.STRING,
      description: 'One short sentence summarizing what the child practiced.',
    },
    stageCard: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        promptDisplay: { type: Type.STRING },
        visualHint: { type: Type.STRING },
        choices: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        stepLabel: { type: Type.STRING },
      },
      required: ['title', 'promptDisplay', 'visualHint', 'choices', 'stepLabel'],
    },
  },
  required: [
    'coachReply',
    'feedbackTone',
    'feedbackLabel',
    'earnedStar',
    'lessonSummaryHint',
    'stageCard',
  ],
};

function getSpeechStyle(readingSpeed?: ReadingSpeed): string {
  if (readingSpeed === 'gentle') {
    return 'Warm, extra-patient, unhurried, reassuring elementary teacher speaking slowly and clearly';
  }
  if (readingSpeed === 'brisk') {
    return 'Warm, bright, enthusiastic modern study coach speaking clearly';
  }
  return 'Warm, friendly, encouraging classroom coach speaking clearly at a steady pace';
}

function sendSseEvent(res: express.Response, event: string, payload: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
}

function ensureApiKeyConfigured(res: express.Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured in the server environment.',
    });
    return false;
  }
  return true;
}

async function generateStructuredTutorTurn(params: {
  child: ChildProfile;
  subject: string;
  topic: string;
  history?: TutorTurnMessage[];
  studentInput?: string;
  stepNumber?: number;
  coachingLanguage?: CoachingLanguage;
}): Promise<TutorTurnResponse> {
  const { child, subject, topic, history, studentInput, stepNumber, coachingLanguage } = params;
  const systemInstruction = buildCoachSystemInstruction(
    child,
    subject,
    topic,
    false,
    coachingLanguage ?? 'english'
  );
  const recentHistory = (history ?? [])
    .slice(-6)
    .map((m) => `${m.speaker === 'coach' ? 'Coach Sunny' : child.name}: ${m.text}`)
    .join('\n');

  const prompt = studentInput
    ? `Conversation:\n${recentHistory || '(Starting session)'}\n\n${child.name} responded: "${studentInput}"\n\nStep ${stepNumber ?? 1}. Warmly acknowledge ${child.name}'s answer, reinforce the idea in 1-2 short sentences, ask one clear next question, and update stageCard.`
    : `Start a fresh lesson with ${child.name} on "${topic}" (${subject}). Greet ${child.name} warmly by name in 1-2 short sentences, share one tiny starter idea, ask one simple first question, and populate stageCard.`;

  const response = await ai.models.generateContent({
    model: FAST_TUTOR_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      responseMimeType: 'application/json',
      responseSchema: tutorResponseSchema,
    },
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw) as TutorTurnResponse;
}

function findEarlyPhraseSplit(buffer: string, isFirstClause: boolean): number {
  if (isFirstClause) {
    // Trigger TTS after the first ~4 to 7 words or first punctuation break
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

  // Subsequent phrases: split on sentence boundary or ~70-char word boundary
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'brightdesk-coach' });
  });

  // Single-round-trip low-latency SSE pipeline:
  // optional audio transcription -> streaming LLM reply + early-clause pipelined TTS -> stageCard
  app.post('/api/tutor/respond-stream', async (req, res) => {
    if (!ensureApiKeyConfigured(res)) return;

    const {
      child,
      subject,
      topic,
      history,
      studentInput,
      audioBase64,
      mimeType,
      stepNumber,
      coachingLanguage,
    } = req.body as {
      child?: ChildProfile;
      subject?: string;
      topic?: string;
      history?: TutorTurnMessage[];
      studentInput?: string;
      audioBase64?: string;
      mimeType?: string;
      stepNumber?: number;
      coachingLanguage?: CoachingLanguage;
    };

    if (!child || !subject || !topic) {
      res.status(400).json({ error: 'Missing child, subject, or topic.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    let clientDisconnected = false;
    req.on('close', () => {
      clientDisconnected = true;
    });

    try {
      let resolvedInput = (studentInput ?? '').trim();

      if (audioBase64 && mimeType && !resolvedInput) {
        const transResp = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              { inlineData: { mimeType, data: audioBase64 } },
              {
                text: `Transcribe accurately what ${child.name || 'the child'} says. The lesson is "${topic}" (${subject}, language: ${coachingLanguage || 'english'}), so they may speak English, French, or Spanish words. Their speech may be slow, gentle, or include pauses. Return only the spoken words.`,
              },
            ],
          },
        });

        resolvedInput = (transResp.text ?? '').trim();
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

      const systemInstruction = buildCoachSystemInstruction(
        child,
        subject,
        topic,
        false,
        coachingLanguage ?? 'english'
      );
      const recentHistory = (history ?? [])
        .slice(-6)
        .map((m) => `${m.speaker === 'coach' ? 'Coach Sunny' : child.name}: ${m.text}`)
        .join('\n');

      const prompt = resolvedInput
        ? `Conversation:\n${recentHistory || '(Starting session)'}\n\n${child.name} responded: "${resolvedInput}"\n\nStep ${stepNumber ?? 1}. Warmly acknowledge ${child.name}'s answer, reinforce the idea in 1-2 short sentences, and ask one clear next question.`
        : `Start a fresh lesson with ${child.name} on "${topic}" (${subject}). Greet ${child.name} warmly by name in 1-2 short sentences, share one tiny starter idea, and ask one simple first question.`;

      const streamingInstruction = `${systemInstruction}

OUTPUT FORMAT (STRICT):
Output two XML-style blocks in this exact order and nothing else:
<reply>Coach Sunny's warm spoken response (1 to 3 short sentences, under 45 words, plain spoken text with no markdown or asterisks).</reply>
<card>{"feedbackTone":"celebrate|encourage|guide|explain","feedbackLabel":"Short 2-4 word label","earnedStar":true,"lessonSummaryHint":"One short sentence summary","stageCard":{"title":"Short card title","promptDisplay":"Focal question or phrase","visualHint":"Helpful visual clue","choices":["Choice 1","Choice 2","Choice 3"],"stepLabel":"Step ${stepNumber ?? 1}"}}</card>`;

      // Ordered pipelined TTS queue so audio starts on the very first phrase
      // while the LLM is still generating the rest of the reply and <card> JSON.
      const speechStyle = getSpeechStyle(child.readingSpeed);
      const ttsJobQueue: Array<ReturnType<typeof ttsAi.models.generateContentStream>> = [];
      let ttsQueueClosed = false;
      const ttsSignal: { notify: (() => void) | null } = { notify: null };
      let clausesDispatched = 0;

      const enqueueTtsPhrase = (phrase: string) => {
        const clean = phrase.trim();
        if (!clean || clientDisconnected) return;
        clausesDispatched += 1;
        const streamPromise = ttsAi.models.generateContentStream({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: clean,
                  speechMetadata: { style: speechStyle },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Puck' },
              },
            },
          },
        });
        ttsJobQueue.push(streamPromise);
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

          const streamPromise = ttsJobQueue[index++];
          try {
            const audioStream = await streamPromise;
            for await (const chunk of audioStream) {
              if (clientDisconnected) break;
              const data = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
              if (data) {
                sendSseEvent(res, 'audio', { data });
              }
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

      const llmStream = await ai.models.generateContentStream({
        model: FAST_TUTOR_MODEL,
        contents: prompt,
        config: {
          systemInstruction: streamingInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      });

      let fullOutput = '';
      let replyStartIndex = -1;
      let replyScanCursor = 0;
      let replyClosed = false;
      let ttsPendingBuffer = '';
      let emittedReplyText = '';

      for await (const chunk of llmStream) {
        if (clientDisconnected) break;
        const delta = chunk.text ?? '';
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
              // Hold back trailing characters if a closing tag may have started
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
        const cardMatch = /<card>\s*([\s\S]*?)\s*<\/card>/i.exec(fullOutput);
        let parsedCard: Partial<TutorTurnResponse> = {};
        if (cardMatch?.[1]) {
          try {
            parsedCard = JSON.parse(cardMatch[1]) as Partial<TutorTurnResponse>;
          } catch {
            parsedCard = {};
          }
        }

        const cleanReply =
          emittedReplyText.trim() ||
          fullOutput.replace(/<[^>]+>/g, '').trim() ||
          `Great effort, ${child.name}! Let's try the next question together.`;

        const turnResult: TutorTurnResponse = {
          coachReply: cleanReply,
          feedbackTone: parsedCard.feedbackTone ?? 'encourage',
          feedbackLabel: parsedCard.feedbackLabel ?? 'Great effort!',
          earnedStar: Boolean(parsedCard.earnedStar ?? Boolean(resolvedInput)),
          lessonSummaryHint:
            parsedCard.lessonSummaryHint ?? `${child.name} practiced ${topic}.`,
          stageCard: parsedCard.stageCard ?? {
            title: topic,
            promptDisplay: cleanReply,
            visualHint: `Practicing ${topic} with Coach Sunny`,
            choices: [],
            stepLabel: `Step ${stepNumber ?? 1}`,
          },
        };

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

  // Streaming PCM TTS endpoint for instant "Read Aloud Again"
  app.post('/api/tutor/speak-stream', async (req, res) => {
    if (!ensureApiKeyConfigured(res)) return;
    const { text, readingSpeed } = req.body as {
      text?: string;
      readingSpeed?: ReadingSpeed;
    };

    if (!text || !text.trim()) {
      res.status(400).json({ error: 'Missing text for speech synthesis.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    let clientDisconnected = false;
    req.on('close', () => {
      clientDisconnected = true;
    });

    try {
      const audioStream = await ttsAi.models.generateContentStream({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: text.trim().slice(0, 1200),
                speechMetadata: { style: getSpeechStyle(readingSpeed) },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Puck' },
            },
          },
        },
      });

      for await (const chunk of audioStream) {
        if (clientDisconnected) break;
        const data = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (data) {
          sendSseEvent(res, 'audio', { data });
        }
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

  // Legacy unary endpoints kept for direct API compatibility
  app.post('/api/tutor/transcribe', async (req, res) => {
    if (!ensureApiKeyConfigured(res)) return;
    try {
      const { audioBase64, mimeType, childName } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        childName?: string;
      };

      if (!audioBase64 || !mimeType) {
        res.status(400).json({ error: 'Missing audioBase64 or mimeType.' });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            { inlineData: { mimeType, data: audioBase64 } },
            {
              text: `Transcribe accurately what ${childName || 'the child'} says in English. Their speech may be slow, gentle, or include thoughtful pauses. Return only the spoken words cleanly without commentary.`,
            },
          ],
        },
      });

      res.json({ text: (response.text ?? '').trim() });
    } catch (error) {
      console.error('Transcription error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to transcribe audio.',
      });
    }
  });

  app.post('/api/tutor/turn', async (req, res) => {
    if (!ensureApiKeyConfigured(res)) return;
    try {
      const { child, subject, topic, history, studentInput, stepNumber } = req.body as {
        child?: ChildProfile;
        subject?: string;
        topic?: string;
        history?: TutorTurnMessage[];
        studentInput?: string;
        stepNumber?: number;
      };

      if (!child || !subject || !topic) {
        res.status(400).json({ error: 'Missing child, subject, or topic.' });
        return;
      }

      const parsed = await generateStructuredTutorTurn({
        child,
        subject,
        topic,
        history,
        studentInput,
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

  app.post('/api/tutor/speak', async (req, res) => {
    if (!ensureApiKeyConfigured(res)) return;
    try {
      const { text, readingSpeed } = req.body as {
        text?: string;
        readingSpeed?: ReadingSpeed;
      };

      if (!text || !text.trim()) {
        res.status(400).json({ error: 'Missing text for speech synthesis.' });
        return;
      }

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: text.trim().slice(0, 1200),
                speechMetadata: { style: getSpeechStyle(readingSpeed) },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Puck' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'No audio returned from speech model.' });
        return;
      }

      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (error) {
      console.error('TTS error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to synthesize speech.',
      });
    }
  });

  // Summarize completed session for Parent Corner & Cloud Sync
  app.post('/api/tutor/summarize', async (req, res) => {
    if (!ensureApiKeyConfigured(res)) return;
    try {
      const { child, subject, topic, transcript } = req.body as {
        child?: ChildProfile;
        subject?: string;
        topic?: string;
        transcript?: TutorTurnMessage[];
      };

      if (!child || !subject || !topic) {
        res.status(400).json({ error: 'Missing child, subject, or topic.' });
        return;
      }

      const lines = (transcript ?? [])
        .map((m) => `${m.speaker === 'coach' ? 'Coach Sunny' : child.name}: ${m.text}`)
        .join('\n');

      const response = await ai.models.generateContent({
        model: FAST_TUTOR_MODEL,
        contents: `Summarize this coaching session for ${child.name} (${child.primaryLevel} / ${child.gradeLevel}) on "${topic}" (${subject}).\n\nTranscript:\n${lines || '(Brief introductory session)'}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              highlightSummary: {
                type: Type.STRING,
                description:
                  'Warm 1-2 sentence summary for the parent highlighting what the child practiced and enjoyed (max 400 chars).',
              },
              nextStepTip: {
                type: Type.STRING,
                description: 'Short 1-sentence recommendation for the next session (max 220 chars).',
              },
              starsAwarded: {
                type: Type.INTEGER,
                description: 'Number of encouragement stars earned (between 1 and 5).',
              },
            },
            required: ['highlightSummary', 'nextStepTip', 'starsAwarded'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Summarize error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to summarize session.',
      });
    }
  });

  const server = http.createServer(app);

  // Real-Time Gemini Live Voice WebSocket Bridge
  const wss = new WebSocketServer({ server, path: '/ws/live' });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosing = false;

    const closeAll = () => {
      if (isClosing) return;
      isClosing = true;
      try {
        liveSession?.close();
      } catch {
        // ignore close errors
      }
      liveSession = null;
    };

    clientWs.on('message', async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString()) as {
          type: 'init' | 'audio' | 'text';
          child?: ChildProfile;
          subject?: string;
          topic?: string;
          coachingLanguage?: CoachingLanguage;
          data?: string;
          text?: string;
        };

        if (msg.type === 'init') {
          if (!process.env.GEMINI_API_KEY) {
            clientWs.send(
              JSON.stringify({
                type: 'error',
                message: 'GEMINI_API_KEY is not configured in the server environment.',
              })
            );
            return;
          }

          if (!msg.child || !msg.subject || !msg.topic) {
            clientWs.send(JSON.stringify({ type: 'error', message: 'Missing session metadata.' }));
            return;
          }

          const systemInstruction = buildCoachSystemInstruction(
            msg.child,
            msg.subject,
            msg.topic,
            true,
            msg.coachingLanguage ?? 'english'
          );

          liveSession = await liveAi.live.connect({
            model: 'gemini-4-live',
            config: {
              responseModalities: [Modality.AUDIO],
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Puck' },
                },
              },
              tools: [{ functionDeclarations: [updateStageCardTool] }],
              systemInstruction,
            },
            callbacks: {
              onmessage: (message: LiveServerMessage) => {
                if (clientWs.readyState !== WebSocket.OPEN) return;

                const content = message.serverContent;
                if (content?.inputTranscription?.text) {
                  clientWs.send(
                    JSON.stringify({
                      type: 'inputTranscript',
                      text: content.inputTranscription.text,
                    })
                  );
                }
                if (content?.outputTranscription?.text) {
                  clientWs.send(
                    JSON.stringify({
                      type: 'outputTranscript',
                      text: content.outputTranscription.text,
                    })
                  );
                }

                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    clientWs.send(
                      JSON.stringify({
                        type: 'audio',
                        data: part.inlineData.data,
                      })
                    );
                  }
                }

                for (const call of message.toolCall?.functionCalls ?? []) {
                  if (call.name === 'update_stage_card' && call.args) {
                    clientWs.send(
                      JSON.stringify({
                        type: 'stageCard',
                        stageCard: call.args,
                      })
                    );
                  }
                  liveSession?.sendToolResponse({
                    functionResponses: [
                      {
                        id: call.id,
                        name: call.name,
                        response: { result: 'Stage card updated on student screen.' },
                      },
                    ],
                  });
                }

                if (content?.interrupted) {
                  clientWs.send(JSON.stringify({ type: 'interrupted' }));
                }
                if (content?.turnComplete) {
                  clientWs.send(JSON.stringify({ type: 'turnComplete' }));
                }
              },
              onerror: (err: unknown) => {
                console.error('Gemini Live error:', err);
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(
                    JSON.stringify({
                      type: 'error',
                      message: 'Live voice connection encountered an issue.',
                    })
                  );
                }
              },
              onclose: () => {
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({ type: 'closed' }));
                }
              },
            },
          });

          clientWs.send(JSON.stringify({ type: 'ready' }));

          liveSession.sendRealtimeInput({
            text: `Greet ${msg.child.name} warmly by name, introduce "${msg.topic}" in 1-2 short friendly sentences, update_stage_card with our first question, and invite ${msg.child.name} to answer.`,
          });
          return;
        }

        if (!liveSession) return;

        if (msg.type === 'audio' && msg.data) {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } else if (msg.type === 'text' && msg.text) {
          liveSession.sendRealtimeInput({
            text: msg.text,
          });
        }
      } catch (error) {
        console.error('WebSocket handler error:', error);
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              type: 'error',
              message: error instanceof Error ? error.message : 'Voice stream error.',
            })
          );
        }
      }
    });

    clientWs.on('close', closeAll);
    clientWs.on('error', closeAll);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BrightDesk Coach running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
