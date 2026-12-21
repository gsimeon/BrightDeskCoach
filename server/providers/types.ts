import {
  ChildProfile,
  CoachingLanguage,
  CoachPersonaId,
  CurriculumFramework,
  HomeworkScanResponse,
  LevelBand,
  ReadingSpeed,
  SessionSummaryResponse,
  StageCard,
  TutorTurnMessage,
  TutorTurnResponse,
  VoiceIntonation,
} from '../../src/types';

export interface CurriculumUnitContext {
  id: string;
  levelBand: LevelBand;
  levelLabel: string;
  objectives: string[];
  assessmentCriteria: string;
}

export interface TutorTurnRequestParams {
  child: ChildProfile;
  subject: string;
  topic: string;
  coachingLanguage: CoachingLanguage;
  curriculumFramework?: CurriculumFramework;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  curriculumUnit?: CurriculumUnitContext | null;
  isMasteryCheck: boolean;
  history: TutorTurnMessage[];
  studentInput?: string;
  stepNumber: number;
}

export interface LiveVoiceConnectCallbacks {
  onInputTranscript: (text: string) => void;
  onOutputTranscript: (text: string) => void;
  onAudioChunk: (base64Audio: string) => void;
  onStageCardUpdate: (card: StageCard) => void;
  onInterrupted: () => void;
  onTurnComplete: () => void;
  onError: (message: string) => void;
  onClose: () => void;
}

export interface LiveVoiceSessionHandle {
  sendAudioFrame: (base64Pcm16: string) => void;
  sendText: (text: string) => void;
  close: () => void;
}

export interface TutorTextProvider {
  generateStructuredTurn: (params: TutorTurnRequestParams) => Promise<TutorTurnResponse>;
  streamTurnText: (params: TutorTurnRequestParams) => AsyncIterable<string>;
  summarizeSession: (params: {
    child: ChildProfile;
    subject: string;
    topic: string;
    coachPersona?: CoachPersonaId;
    transcript: TutorTurnMessage[];
  }) => Promise<SessionSummaryResponse>;
}

export interface TranscriptionProvider {
  transcribeAudio: (params: {
    audioBase64: string;
    mimeType: string;
    childName: string;
    subject?: string;
    topic?: string;
    coachingLanguage?: CoachingLanguage;
  }) => Promise<string>;
}

export interface SpeechSynthesisProvider {
  streamSpeechPcm: (params: {
    text: string;
    readingSpeed: ReadingSpeed;
    coachPersona?: CoachPersonaId;
    voiceIntonation?: VoiceIntonation;
    coachingLanguage?: CoachingLanguage;
  }) => AsyncIterable<string>;
  synthesizeSpeechWav: (params: {
    text: string;
    readingSpeed: ReadingSpeed;
    coachPersona?: CoachPersonaId;
    voiceIntonation?: VoiceIntonation;
    coachingLanguage?: CoachingLanguage;
  }) => Promise<string>;
}

export interface LiveVoiceProvider {
  connectLiveSession: (params: {
    child: ChildProfile;
    subject: string;
    topic: string;
    coachingLanguage: CoachingLanguage;
    coachPersona?: CoachPersonaId;
    voiceIntonation?: VoiceIntonation;
    curriculumUnit?: CurriculumUnitContext | null;
    isMasteryCheck: boolean;
    callbacks: LiveVoiceConnectCallbacks;
  }) => Promise<LiveVoiceSessionHandle>;
}

export interface HomeworkVisionProvider {
  analyzeHomeworkImage: (params: {
    imageBase64: string;
    mimeType: string;
    child: ChildProfile;
    subjectHint?: string;
    questionNote?: string;
    coachingLanguage?: CoachingLanguage;
    curriculumFramework?: CurriculumFramework;
    coachPersona?: CoachPersonaId;
    voiceIntonation?: VoiceIntonation;
  }) => Promise<HomeworkScanResponse>;
}

export interface TutorProviderBundle {
  isConfigured: () => boolean;
  text: TutorTextProvider;
  transcription: TranscriptionProvider;
  speech: SpeechSynthesisProvider;
  live: LiveVoiceProvider;
  vision?: HomeworkVisionProvider;
}
