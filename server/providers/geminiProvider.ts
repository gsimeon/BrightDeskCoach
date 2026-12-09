import {
  FunctionDeclaration,
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
} from '@google/genai';
import { ReadingSpeed } from '../../src/types';
import { withTimeout } from '../auth';
import {
  parseSessionSummaryResponse,
  parseTutorTurnJson,
  validateStageCard,
} from '../schemas';
import { buildCoachSystemInstruction } from '../tutorPrompts';
import { sanitizePlainText, MAX_TEXT_INPUT_LENGTH } from '../validation';
import { TutorProviderBundle, TutorTurnRequestParams } from './types';

const FAST_TUTOR_MODEL = 'gemini-3.1-flash-lite';
const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const LIVE_MODEL = 'gemini-4-live';
const GEMINI_REQUEST_TIMEOUT_MS = 25_000;

function getSpeechStyle(readingSpeed?: ReadingSpeed): string {
  if (readingSpeed === 'gentle') {
    return 'Warm, extra-patient, unhurried, reassuring elementary teacher speaking slowly and clearly';
  }
  if (readingSpeed === 'brisk') {
    return 'Warm, bright, enthusiastic modern study coach speaking clearly';
  }
  return 'Warm, friendly, encouraging classroom coach speaking clearly at a steady pace';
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
  const { child, subject, topic, history, studentInput, stepNumber, isMasteryCheck } = params;
  const recentHistory = history
    .slice(-6)
    .map((m) => `${m.speaker === 'coach' ? 'Coach Sunny' : child.name}: ${m.text}`)
    .join('\n');

  if (studentInput) {
    return `Conversation:\n${recentHistory || '(Starting session)'}\n\n${child.name} responded: "${studentInput}"\n\nStep ${stepNumber}. ${
      isMasteryCheck
        ? `Evaluate ${child.name}'s answer accurately against the curriculum objective in masteryCheck (assessed=true, objectiveMet, score 0-100, status), give warm constructive feedback, and ask the next check question.`
        : `Warmly acknowledge ${child.name}'s answer (earnedStar celebrates effort), reinforce the idea in 1-2 short sentences, ask one clear next question, and update stageCard.`
    }`;
  }

  return `Start a fresh ${isMasteryCheck ? 'Mastery Check' : 'Guided Practice lesson'} with ${child.name} on "${topic}" (${subject}). Greet ${child.name} warmly by name in 1-2 short sentences, ${
    isMasteryCheck
      ? 'set a gentle first check question aligned with the learning objective (assessed=false until the student responds),'
      : 'share one tiny starter idea and ask one simple first question,'
  } and populate stageCard.`;
}

export function createGeminiProviderBundle(): TutorProviderBundle {
  const getClients = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    const headers = { 'User-Agent': 'aistudio-build' };
    return {
      ai: new GoogleGenAI({ apiKey, httpOptions: { headers } }),
      ttsAi: new GoogleGenAI({ apiKey, apiVersion: 'v1beta', httpOptions: { headers } }),
      liveAi: new GoogleGenAI({ apiKey, apiVersion: 'v1beta', httpOptions: { headers } }),
    };
  };

  return {
    isConfigured: () => Boolean(process.env.GEMINI_API_KEY),

    text: {
      async generateStructuredTurn(params) {
        const { ai } = getClients();
        const systemInstruction = buildCoachSystemInstruction({
          child: params.child,
          subject: params.subject,
          topic: params.topic,
          isLiveVoice: false,
          coachingLanguage: params.coachingLanguage,
          curriculumUnit: params.curriculumUnit,
          isMasteryCheck: params.isMasteryCheck,
        });

        const response = await withTimeout(
          ai.models.generateContent({
            model: FAST_TUTOR_MODEL,
            contents: buildTurnPrompt(params),
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              responseMimeType: 'application/json',
              responseSchema: tutorResponseSchema,
            },
          }),
          GEMINI_REQUEST_TIMEOUT_MS,
          'Coach response'
        );

        return parseTutorTurnJson(response.text ?? '{}', {
          topic: params.topic,
          stepNumber: params.stepNumber,
          hadStudentInput: Boolean(params.studentInput),
          isMasteryCheck: params.isMasteryCheck,
        });
      },

      async *streamTurnText(params) {
        const { ai } = getClients();
        const baseInstruction = buildCoachSystemInstruction({
          child: params.child,
          subject: params.subject,
          topic: params.topic,
          isLiveVoice: false,
          coachingLanguage: params.coachingLanguage,
          curriculumUnit: params.curriculumUnit,
          isMasteryCheck: params.isMasteryCheck,
        });

        const streamingInstruction = `${baseInstruction}

OUTPUT FORMAT (STRICT):
Output two XML-style blocks in this exact order and nothing else:
<reply>Coach Sunny's warm spoken response (1 to 3 short sentences, under 45 words, plain spoken text with no markdown or asterisks).</reply>
<card>{"feedbackTone":"celebrate|encourage|guide|explain","feedbackLabel":"Short 2-4 word label","earnedStar":true,"masteryCheck":{"assessed":${params.isMasteryCheck && Boolean(params.studentInput) ? 'true' : 'false'},"objectiveMet":false,"status":"${params.isMasteryCheck && Boolean(params.studentInput) ? 'developing' : 'not_assessed'}","score":0,"evidenceNote":"Brief objective evaluation note"},"lessonSummaryHint":"One short sentence summary","stageCard":{"title":"Short card title","promptDisplay":"Focal question or phrase","visualHint":"Helpful visual clue","choices":["Choice 1","Choice 2","Choice 3"],"stepLabel":"Step ${params.stepNumber}"}}</card>`;

        const llmStream = await withTimeout(
          ai.models.generateContentStream({
            model: FAST_TUTOR_MODEL,
            contents: buildTurnPrompt(params),
            config: {
              systemInstruction: streamingInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            },
          }),
          GEMINI_REQUEST_TIMEOUT_MS,
          'Coach stream'
        );

        for await (const chunk of llmStream) {
          if (chunk.text) yield chunk.text;
        }
      },

      async summarizeSession({ child, subject, topic, transcript }) {
        const { ai } = getClients();
        const lines = transcript
          .map((m) => `${m.speaker === 'coach' ? 'Coach Sunny' : child.name}: ${m.text}`)
          .join('\n');

        const response = await withTimeout(
          ai.models.generateContent({
            model: FAST_TUTOR_MODEL,
            contents: `Summarize this coaching session for ${child.name} (${child.primaryLevel} / ${child.gradeLevel}) on "${topic}" (${subject}).\n\nTranscript:\n${lines || '(Brief introductory session)'}`,
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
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
        const { ai } = getClients();
        const contextNote =
          topic && subject
            ? ` The lesson is "${topic}" (${subject}, language: ${coachingLanguage}), so they may speak English, French, or Spanish words.`
            : '';

        const response = await withTimeout(
          ai.models.generateContent({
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

        return sanitizePlainText(response.text ?? '', MAX_TEXT_INPUT_LENGTH);
      },
    },

    speech: {
      async *streamSpeechPcm({ text, readingSpeed }) {
        const { ttsAi } = getClients();
        const audioStream = await withTimeout(
          ttsAi.models.generateContentStream({
            model: TTS_MODEL,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text,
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
          }),
          GEMINI_REQUEST_TIMEOUT_MS,
          'Speech stream'
        );

        for await (const chunk of audioStream) {
          const data = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (data) yield data;
        }
      },

      async synthesizeSpeechWav({ text, readingSpeed }) {
        const { ttsAi } = getClients();
        const response = await withTimeout(
          ttsAi.models.generateContent({
            model: TTS_MODEL,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text,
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
        curriculumUnit,
        isMasteryCheck,
        callbacks,
      }) {
        const { liveAi } = getClients();
        const systemInstruction = buildCoachSystemInstruction({
          child,
          subject,
          topic,
          isLiveVoice: true,
          coachingLanguage,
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
                  prebuiltVoiceConfig: { voiceName: 'Puck' },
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
  };
}
