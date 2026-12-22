import {
  FunctionDeclaration,
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
} from '@google/genai';
import {
  buildSpeechStyleDirection,
  resolveCoachPersona,
  resolveVoiceIntonation,
} from '../../src/data/coachPersonas';
import { CoachPersonaId, VoiceIntonation } from '../../src/types';
import { withTimeout } from '../auth';
import {
  parseHomeworkScanJson,
  parseSessionSummaryResponse,
  parseTutorTurnJson,
  validateStageCard,
} from '../schemas';
import { buildCoachSystemInstruction } from '../tutorPrompts';
import { sanitizePlainText, MAX_TEXT_INPUT_LENGTH } from '../validation';
import { TutorProviderBundle, TutorTurnRequestParams } from './types';

const FAST_TUTOR_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_TUTOR_MODEL = 'gemini-4-hydrogen';
const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const LIVE_MODEL = 'gemini-4-live';
const GEMINI_REQUEST_TIMEOUT_MS = 25_000;

export function isTransientUnavailableError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 503 || status === 502 || status === 504) return true;
  const message = err instanceof Error ? err.message : String(err ?? '');
  return /\b503\b|UNAVAILABLE|high demand|overloaded|try again later/i.test(message);
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTextModelFallback<T>(
  runner: (model: string, thinkingLevel: ThinkingLevel) => Promise<T>
): Promise<T> {
  const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; delayMs: number }> = [
    { model: FAST_TUTOR_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 0 },
    { model: FAST_TUTOR_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 450 },
    { model: FALLBACK_TUTOR_MODEL, thinkingLevel: ThinkingLevel.LOW, delayMs: 200 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await waitMs(attempt.delayMs);
    }
    try {
      return await runner(attempt.model, attempt.thinkingLevel);
    } catch (err) {
      lastError = err;
      if (!isTransientUnavailableError(err)) {
        throw err;
      }
      console.warn(`Transient 503 on ${attempt.model}; trying fallback.`);
    }
  }
  throw lastError;
}

let cachedClients: {
  apiKey: string | undefined;
  ai: GoogleGenAI;
  betaAi: GoogleGenAI;
} | null = null;

function getGeminiClients() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!cachedClients || cachedClients.apiKey !== apiKey) {
    const headers = { 'User-Agent': 'aistudio-build' };
    cachedClients = {
      apiKey,
      ai: new GoogleGenAI({ apiKey, httpOptions: { headers } }),
      betaAi: new GoogleGenAI({ apiKey, apiVersion: 'v1beta', httpOptions: { headers } }),
    };
  }
  return cachedClients;
}

function resolvePersonaForVoice(coachPersona?: CoachPersonaId, voiceIntonation?: VoiceIntonation) {
  const persona = resolveCoachPersona(coachPersona);
  const intonation = resolveVoiceIntonation(voiceIntonation, persona);
  return { persona, intonation };
}

const updateStageCardTool: FunctionDeclaration = {
  name: 'update_stage_card',
  description:
    'Updates the visual chalkboard card on the student screen with the current question, helpful visual hint, and optional quick-tap answer choices.',
  parameters: {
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
};

const tutorResponseSchema = {
  type: Type.OBJECT,
  properties: {
    coachReply: { type: Type.STRING },
    feedbackTone: { type: Type.STRING },
    feedbackLabel: { type: Type.STRING },
    earnedStar: { type: Type.BOOLEAN },
    masteryCheck: {
      type: Type.OBJECT,
      properties: {
        assessed: { type: Type.BOOLEAN },
        objectiveMet: { type: Type.BOOLEAN },
        status: { type: Type.STRING },
        score: { type: Type.INTEGER },
        evidenceNote: { type: Type.STRING },
      },
      required: ['assessed', 'objectiveMet', 'status', 'score', 'evidenceNote'],
    },
    lessonSummaryHint: { type: Type.STRING },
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
    'masteryCheck',
    'lessonSummaryHint',
    'stageCard',
  ],
};

function buildTurnPrompt(params: TutorTurnRequestParams): string {
  const { child, subject, topic, history, studentInput, stepNumber, isMasteryCheck, coachPersona } = params;
  const teacherName = resolveCoachPersona(coachPersona ?? child.coachPersona).displayName;
  const recentHistory = history
    .slice(-6)
    .map((m) => `${m.speaker === 'coach' ? teacherName : child.name}: ${m.text}`)
    .join('\n');

  if (studentInput) {
    return `Conversation:\n${recentHistory || '(Starting session)'}\n\n${child.name} responded: "${studentInput}"\n\nStep ${stepNumber}. ${
      isMasteryCheck
        ? `Evaluate ${child.name}'s answer accurately against the curriculum objective in masteryCheck (assessed=true, objectiveMet, score 0-100, status), give warm constructive feedback, and ask the next check question.`
        : `Warmly acknowledge ${child.name}'s spoken/typed response (earnedStar celebrates effort), teach or build on the concept in 1-2 encouraging sentences with a concrete example, invite ${child.name} to respond aloud or try the next small step, keep masteryCheck.assessed=false, and update stageCard.`
    }`;
  }

  return `Start a fresh ${isMasteryCheck ? 'Mastery Check' : 'Guided Tutoring lesson'} with ${child.name} on "${topic}" (${subject}). Greet ${child.name} warmly by name, ${
    isMasteryCheck
      ? 'set a gentle first check question aligned with the learning objective (assessed=false until the student responds),'
      : 'TEACH the first core idea simply using a relatable everyday example (do NOT quiz or test yet), and invite them to repeat a sound/word aloud or try a playful warm-up using their voice (set masteryCheck.assessed=false),'
  } and populate stageCard.`;
}

export function createGeminiProviderBundle(): TutorProviderBundle {
  return {
    isConfigured: () => Boolean(process.env.GEMINI_API_KEY),

    text: {
      async generateStructuredTurn(params) {
        const { ai } = getGeminiClients();
        const systemInstruction = buildCoachSystemInstruction({
          child: params.child,
          subject: params.subject,
          topic: params.topic,
          isLiveVoice: false,
          coachingLanguage: params.coachingLanguage,
          curriculumFramework: params.curriculumFramework,
          coachPersona: params.coachPersona,
          voiceIntonation: params.voiceIntonation,
          curriculumUnit: params.curriculumUnit,
          isMasteryCheck: params.isMasteryCheck,
        });

        const response = await withTextModelFallback((model, thinkingLevel) =>
          withTimeout(
            ai.models.generateContent({
              model,
              contents: buildTurnPrompt(params),
              config: {
                systemInstruction,
                thinkingConfig: { thinkingLevel },
                responseMimeType: 'application/json',
                responseSchema: tutorResponseSchema,
              },
            }),
            GEMINI_REQUEST_TIMEOUT_MS,
            'Coach response'
          )
        );

        return parseTutorTurnJson(response.text ?? '{}', {
          topic: params.topic,
          stepNumber: params.stepNumber,
          hadStudentInput: Boolean(params.studentInput),
          isMasteryCheck: params.isMasteryCheck,
        });
      },

      async *streamTurnText(params) {
        const { ai } = getGeminiClients();
        const baseInstruction = buildCoachSystemInstruction({
          child: params.child,
          subject: params.subject,
          topic: params.topic,
          isLiveVoice: false,
          coachingLanguage: params.coachingLanguage,
          curriculumFramework: params.curriculumFramework,
          coachPersona: params.coachPersona,
          voiceIntonation: params.voiceIntonation,
          curriculumUnit: params.curriculumUnit,
          isMasteryCheck: params.isMasteryCheck,
        });
        const teacherName = resolveCoachPersona(params.coachPersona ?? params.child.coachPersona).displayName;

        const streamingInstruction = `${baseInstruction}

OUTPUT FORMAT (STRICT):
Output two XML-style blocks in this exact order and nothing else:
<reply>${teacherName}'s warm spoken response (1 to 3 short sentences, under 45 words, plain spoken text with no markdown or asterisks).</reply>
<card>{"feedbackTone":"celebrate|encourage|guide|explain","feedbackLabel":"Short 2-4 word label","earnedStar":true,"masteryCheck":{"assessed":${params.isMasteryCheck && Boolean(params.studentInput) ? 'true' : 'false'},"objectiveMet":false,"status":"${params.isMasteryCheck && Boolean(params.studentInput) ? 'developing' : 'not_assessed'}","score":0,"evidenceNote":"Brief objective evaluation note"},"lessonSummaryHint":"One short sentence summary","stageCard":{"title":"Short card title","promptDisplay":"Focal question or phrase","visualHint":"Helpful visual clue","choices":["Choice 1","Choice 2","Choice 3"],"stepLabel":"Step ${params.stepNumber}"}}</card>`;

        const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; delayMs: number }> = [
          { model: FAST_TUTOR_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 0 },
          { model: FAST_TUTOR_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 450 },
          { model: FALLBACK_TUTOR_MODEL, thinkingLevel: ThinkingLevel.LOW, delayMs: 200 },
        ];

        let lastError: unknown;
        for (const attempt of attempts) {
          if (attempt.delayMs > 0) {
            await waitMs(attempt.delayMs);
          }
          let yielded = false;
          try {
            const llmStream = await withTimeout(
              ai.models.generateContentStream({
                model: attempt.model,
                contents: buildTurnPrompt(params),
                config: {
                  systemInstruction: streamingInstruction,
                  thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
                },
              }),
              GEMINI_REQUEST_TIMEOUT_MS,
              'Coach stream'
            );

            for await (const chunk of llmStream) {
              if (chunk.text) {
                yielded = true;
                yield chunk.text;
              }
            }
            return;
          } catch (err) {
            lastError = err;
            if (yielded || !isTransientUnavailableError(err)) {
              throw err;
            }
            console.warn(`Transient 503 on stream ${attempt.model}; trying fallback.`);
          }
        }
        throw lastError;
      },

      async summarizeSession({ child, subject, topic, coachPersona, transcript }) {
        const { ai } = getGeminiClients();
        const teacherName = resolveCoachPersona(coachPersona ?? child.coachPersona).displayName;
        const lines = transcript
          .map((m) => `${m.speaker === 'coach' ? teacherName : child.name}: ${m.text}`)
          .join('\n');

        const response = await withTextModelFallback((model, thinkingLevel) =>
          withTimeout(
            ai.models.generateContent({
              model,
              contents: `Summarize this coaching session for ${child.name} (${child.primaryLevel} / ${child.gradeLevel}) on "${topic}" (${subject}).\n\nTranscript:\n${lines || '(Brief introductory session)'}`,
              config: {
                thinkingConfig: { thinkingLevel },
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    highlightSummary: { type: Type.STRING },
                    nextStepTip: { type: Type.STRING },
                    starsAwarded: { type: Type.INTEGER },
                  },
                  required: ['highlightSummary', 'nextStepTip', 'starsAwarded'],
                },
              },
            }),
            GEMINI_REQUEST_TIMEOUT_MS,
            'Session summary'
          )
        );

        return parseSessionSummaryResponse(response.text ?? '{}', {
          childName: child.name,
          topic,
          subject,
        });
      },
    },

    transcription: {
      async transcribeAudio({
        audioBase64,
        mimeType,
        childName,
        subject,
        topic,
        coachingLanguage = 'english',
      }) {
        const { betaAi } = getGeminiClients();
        const contextNote =
          topic && subject
            ? ` The lesson is "${topic}" (${subject}, language: ${coachingLanguage}).`
            : '';

        const runTranscribe = () =>
          withTimeout(
            betaAi.models.generateContent({
              model: TRANSCRIBE_MODEL,
              contents: {
                parts: [
                  { inlineData: { mimeType, data: audioBase64 } },
                  {
                    text: `Transcribe accurately what ${childName} says.${contextNote} Their speech may be slow, gentle, or include thoughtful pauses. Return only the spoken words cleanly without commentary.`,
                  },
                ],
              },
            }),
            GEMINI_REQUEST_TIMEOUT_MS,
            'Speech transcription'
          );

        let response;
        try {
          response = await runTranscribe();
        } catch (err) {
          if (!isTransientUnavailableError(err)) {
            throw err;
          }
          await waitMs(500);
          response = await runTranscribe();
        }

        return sanitizePlainText(response.text ?? '', MAX_TEXT_INPUT_LENGTH);
      },
    },

    speech: {
      async *streamSpeechPcm({ text, readingSpeed, coachPersona, voiceIntonation, coachingLanguage }) {
        const { betaAi: ttsAi } = getGeminiClients();
        const { persona } = resolvePersonaForVoice(coachPersona, voiceIntonation);
        const speechStyle = buildSpeechStyleDirection({
          readingSpeed,
          coachPersona,
          voiceIntonation,
          coachingLanguage,
        });
        const audioStream = await withTimeout(
          ttsAi.models.generateContentStream({
            model: TTS_MODEL,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text,
                    speechMetadata: { style: speechStyle },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: persona.geminiVoiceName },
                },
              },
            },
          }),
          GEMINI_REQUEST_TIMEOUT_MS,
          'Speech stream'
        );

        for await (const chunk of audioStream) {
          const data = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (data) yield data;
        }
      },

      async synthesizeSpeechWav({ text, readingSpeed, coachPersona, voiceIntonation, coachingLanguage }) {
        const { betaAi: ttsAi } = getGeminiClients();
        const { persona } = resolvePersonaForVoice(coachPersona, voiceIntonation);
        const speechStyle = buildSpeechStyleDirection({
          readingSpeed,
          coachPersona,
          voiceIntonation,
          coachingLanguage,
        });
        const response = await withTimeout(
          ttsAi.models.generateContent({
            model: TTS_MODEL,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text,
                    speechMetadata: { style: speechStyle },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: persona.geminiVoiceName },
                },
              },
            },
          }),
          GEMINI_REQUEST_TIMEOUT_MS,
          'Speech synthesis'
        );

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
          throw new Error('No audio returned from speech model.');
        }
        return base64Audio;
      },
    },

    live: {
      async connectLiveSession({
        child,
        subject,
        topic,
        coachingLanguage,
        coachPersona,
        voiceIntonation,
        curriculumUnit,
        isMasteryCheck,
        callbacks,
      }) {
        const { betaAi: liveAi } = getGeminiClients();
        const resolvedPersona = resolveCoachPersona(coachPersona ?? child.coachPersona);
        const systemInstruction = buildCoachSystemInstruction({
          child,
          subject,
          topic,
          isLiveVoice: true,
          coachingLanguage,
          coachPersona,
          voiceIntonation,
          curriculumUnit,
          isMasteryCheck,
        });

        const liveSession = await withTimeout(
          liveAi.live.connect({
            model: LIVE_MODEL,
            config: {
              responseModalities: [Modality.AUDIO],
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: resolvedPersona.geminiVoiceName },
                },
              },
              tools: [{ functionDeclarations: [updateStageCardTool] }],
              systemInstruction,
            },
            callbacks: {
              onmessage: (message: LiveServerMessage) => {
                const content = message.serverContent;
                if (content?.inputTranscription?.text) {
                  callbacks.onInputTranscript(content.inputTranscription.text);
                }
                if (content?.outputTranscription?.text) {
                  callbacks.onOutputTranscript(content.outputTranscription.text);
                }

                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    callbacks.onAudioChunk(part.inlineData.data);
                  }
                }

                for (const call of message.toolCall?.functionCalls ?? []) {
                  if (call.name === 'update_stage_card' && call.args) {
                    callbacks.onStageCardUpdate(
                      validateStageCard(call.args, topic, '', 1)
                    );
                  }
                  liveSession.sendToolResponse({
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
                  callbacks.onInterrupted();
                }
                if (content?.turnComplete) {
                  callbacks.onTurnComplete();
                }
              },
              onerror: (err: unknown) => {
                console.error('Gemini Live error:', err);
                callbacks.onError('Live voice connection encountered an issue.');
              },
              onclose: () => {
                callbacks.onClose();
              },
            },
          }),
          GEMINI_REQUEST_TIMEOUT_MS,
          'Live voice connection'
        );

        liveSession.sendRealtimeInput({
          text: `Greet ${child.name} warmly by name, introduce "${topic}" in 1-2 short friendly sentences, update_stage_card with our first question, and invite ${child.name} to answer.`,
        });

        return {
          sendAudioFrame(base64Pcm16: string) {
            liveSession.sendRealtimeInput({
              audio: {
                data: base64Pcm16,
                mimeType: 'audio/pcm;rate=16000',
              },
            });
          },
          sendText(text: string) {
            liveSession.sendRealtimeInput({ text });
          },
          close() {
            try {
              liveSession.close();
            } catch {
              // ignore close errors
            }
          },
        };
      },
    },

    vision: {
      async analyzeHomeworkImage({
        imageBase64,
        mimeType,
        child,
        subjectHint,
        questionNote,
        coachingLanguage = 'english',
        curriculumFramework = 'nerdc',
        coachPersona,
        voiceIntonation,
      }) {
        const { ai } = getGeminiClients();
        const { persona, intonation } = resolvePersonaForVoice(
          coachPersona ?? child.coachPersona,
          voiceIntonation ?? child.voiceIntonation
        );
        const systemInstruction = `You are ${persona.displayName} (${persona.shortTitle}), a warm Socratic homework helper in BrightDesk Coach assisting ${child.name} (Age ${child.age}, ${child.primaryLevel} / ${child.gradeLevel}, Curriculum Lens: ${curriculumFramework.toUpperCase()}, Language: ${coachingLanguage}).
VOICE & CULTURAL TONE: ${intonation.promptCadenceCue}
SOCRATIC GUARDRAIL (STRICT):
- Read the uploaded homework/worksheet photo and any handwritten student steps carefully.
- NEVER reveal the final numeric solution or completed final answer directly!
- Identify what the problem asks, gently note what ${child.name} already wrote correctly or where a step drifted, and formulate ONE encouraging first Socratic question plus 2-3 scaffolded hints and 2-3 quick tap-able intermediate reasoning choices (never putting a direct "giveaway final answer" label).`;

        const promptText = `Examine this student worksheet image.${
          subjectHint ? ` Subject hint: ${subjectHint}.` : ''
        }${questionNote ? ` Student note: "${questionNote}".` : ''} Return structured Socratic coaching fields in clean JSON.`;

        const runScan = (model: string, thinkingLevel: 'low' | 'minimal') =>
          withTimeout(
            ai.interactions.create({
              model,
              store: false,
              system_instruction: systemInstruction,
              input: [
                {
                  type: 'image',
                  mime_type: mimeType,
                  data: imageBase64,
                },
                {
                  type: 'text',
                  text: promptText,
                },
              ],
              generation_config: {
                thinking_level: thinkingLevel,
              },
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'object',
                  properties: {
                    detectedSubject: { type: 'string' },
                    detectedTopic: { type: 'string' },
                    studentWorkObservation: { type: 'string' },
                    gentleDiagnosis: { type: 'string' },
                    firstSocraticQuestion: { type: 'string' },
                    stepHints: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                    visualChoices: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                  },
                  required: [
                    'detectedSubject',
                    'detectedTopic',
                    'studentWorkObservation',
                    'gentleDiagnosis',
                    'firstSocraticQuestion',
                    'stepHints',
                    'visualChoices',
                  ],
                },
              },
            }),
            GEMINI_REQUEST_TIMEOUT_MS,
            'Homework scan'
          );

        let interaction;
        try {
          interaction = await runScan(FALLBACK_TUTOR_MODEL, 'low');
        } catch (err) {
          if (!isTransientUnavailableError(err)) {
            throw err;
          }
          await waitMs(350);
          interaction = await runScan(FAST_TUTOR_MODEL, 'minimal');
        }

        return parseHomeworkScanJson(
          interaction.output_text ?? '{}',
          subjectHint || 'Homework Coach'
        );
      },
    },
  };
}
