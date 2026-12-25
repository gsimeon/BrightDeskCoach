export type CurriculumLabelMode = 'dual' | 'primary' | 'grade';
export type CurriculumFramework = 'nerdc' | 'uk' | 'us' | 'ib';
export type SpeechMode = 'patient_turn' | 'live_conversation';
export type ReadingSpeed = 'gentle' | 'steady' | 'brisk';
export type VisualSupportLevel = 'high_visual' | 'balanced' | 'study_desk';
export type CoachingLanguage =
  | 'english'
  | 'french'
  | 'spanish'
  | 'yoruba'
  | 'igbo'
  | 'hausa'
  | 'swahili'
  | 'mandarin'
  | 'arabic';
export type LevelBand = 'nursery' | 'primary' | 'jss' | 'sss' | 'adaptive';
export type MasteryStatus = 'not_assessed' | 'developing' | 'proficient' | 'mastered';
export type CurriculumTerm = 'Term 1' | 'Term 2' | 'Term 3' | 'Continuous';
export type StudioDeskMode = 'play_desk' | 'focus_desk' | 'exam_desk';
export type CoachPersonaId = 'aunty_ada' | 'uncle_tunde' | 'malam_musa' | 'coach_sunny';
export type VoiceIntonation =
  | 'nigerian_warm'
  | 'nigerian_crisp'
  | 'british_clear'
  | 'neutral_global';

export interface FluencyHistoryEntry {
  wcpm: number;
  accuracyPct: number;
  passageTitle: string;
  recordedAtIso: string;
}

export type ConsentStatus = 'accepted' | 'withdrawn';

export interface FamilyProfile {
  ownerId: string;
  displayName: string;
  email: string;
  curriculumLabelMode: CurriculumLabelMode;
  curriculumFramework?: CurriculumFramework;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  seededStarterProfiles: boolean;
  consentAccepted?: boolean;
  consentAcceptedAt?: string;
  consentStatus?: ConsentStatus;
  consentVersion?: string;
  consentPurpose?: string;
  consentWithdrawnAt?: string;
  parentPinHash?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChildProfile {
  id: string;
  ownerId: string;
  name: string;
  age: number;
  primaryLevel: string;
  gradeLevel: string;
  learningTrack: string;
  speechMode: SpeechMode;
  pauseToleranceMs: number;
  readingSpeed: ReadingSpeed;
  visualSupportLevel: VisualSupportLevel;
  avatarKey: string;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  favoriteSubjects: string[];
  parentGuidanceNote: string;
  lastTopicSummary: string;
  starsEarned: number;
  sessionsCompleted: number;
  earnedBadges?: string[];
  assignedTopics?: string[];
  streakDays?: number;
  streakFreezeRemaining?: number;
  lastPracticeDateIso?: string;
  recentFluencyWcpm?: number;
  recentFluencyHistory?: FluencyHistoryEntry[];
  reminderEnabled?: boolean;
  reminderTimeHHMM?: string;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MasteryCheckResult {
  assessed: boolean;
  objectiveMet: boolean;
  status: MasteryStatus;
  score: number; // 0-100 rubric score for this turn when assessed
  evidenceNote: string;
  receiptToken?: string;
}

export interface CurriculumAssessmentQuestion {
  id: string;
  prompt: string;
  choices: string[];
  expectedAnswer: string;
  explanation: string;
}

export interface CurriculumLessonContent {
  overview: string;
  keyExamples: string[];
  guidedSteps: string[];
}

export interface CurriculumUnit {
  id: string;
  levelBand: LevelBand;
  levelLabel: string;
  term: CurriculumTerm;
  subject: string;
  topic: string;
  subtopics: string[];
  prerequisites: string[];
  objectives: string[];
  lessonSteps: string[];
  lessonContent: CurriculumLessonContent;
  assessmentCriteria: string;
  assessmentQuestions: CurriculumAssessmentQuestion[];
  nerdcReference: string;
  frameworkAlignments?: Partial<Record<CurriculumFramework, string>>;
  examTags?: string[];
  masteryPassThreshold: number;
  coachingLanguage: CoachingLanguage;
}

export interface ThreeTierProgressSummary {
  participationSessions: number;
  effortStars: number;
  understandingUnits: number;
  masteredUnits: number;
  totalBandUnits: number;
}

export interface CoachingSession {
  id: string;
  ownerId: string;
  childId: string;
  childName: string;
  subject: string;
  topic: string;
  coachingLanguage?: CoachingLanguage;
  mode: SpeechMode;
  turnsCount: number;
  starsAwarded: number;
  effortStars?: number;
  curriculumUnitId?: string;
  curriculumVersion?: string;
  curriculumSource?: string;
  levelBand?: LevelBand;
  masteryStatus?: MasteryStatus;
  masteryScore?: number;
  assessmentPassedCount?: number;
  assessmentTotalCount?: number;
  masteryAttestation?: string;
  highlightSummary: string;
  nextStepTip: string;
  createdAtIso?: string;
  createdAt?: unknown;
}

export interface StageCard {
  title: string;
  promptDisplay: string;
  visualHint: string;
  choices: string[];
  stepLabel: string;
}

export interface TutorTurnMessage {
  id: string;
  speaker: 'coach' | 'child';
  text: string;
  feedbackTone?: 'celebrate' | 'encourage' | 'guide' | 'explain';
  feedbackLabel?: string;
  masteryCheck?: MasteryCheckResult;
  timestamp: string;
}

export interface TutorTurnResponse {
  coachReply: string;
  feedbackTone: 'celebrate' | 'encourage' | 'guide' | 'explain';
  feedbackLabel: string;
  earnedStar: boolean;
  masteryCheck?: MasteryCheckResult;
  lessonSummaryHint: string;
  stageCard: StageCard;
}

export interface SessionSummaryResponse {
  highlightSummary: string;
  nextStepTip: string;
  starsAwarded: number;
}

export interface HomeworkScanResponse {
  detectedSubject: string;
  detectedTopic: string;
  studentWorkObservation: string;
  gentleDiagnosis: string;
  firstSocraticQuestion: string;
  stepHints: string[];
  visualChoices: string[];
}

export interface ReadAlongEvaluationResponse {
  spokenTranscript: string;
  wcpm: number;
  accuracyPct: number;
  matchedWordsCount: number;
  totalWordsCount: number;
  trickyWords: string[];
  coachFeedback: string;
  earnedFluencyBadge: boolean;
}
