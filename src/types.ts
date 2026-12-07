export type CurriculumLabelMode = 'dual' | 'primary' | 'grade';
export type SpeechMode = 'patient_turn' | 'live_conversation';
export type ReadingSpeed = 'gentle' | 'steady' | 'brisk';
export type VisualSupportLevel = 'high_visual' | 'balanced' | 'study_desk';
export type CoachingLanguage = 'english' | 'french' | 'spanish';

export interface FamilyProfile {
  ownerId: string;
  displayName: string;
  email: string;
  curriculumLabelMode: CurriculumLabelMode;
  seededStarterProfiles: boolean;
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
  favoriteSubjects: string[];
  parentGuidanceNote: string;
  lastTopicSummary: string;
  starsEarned: number;
  sessionsCompleted: number;
  earnedBadges?: string[];
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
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
  timestamp: string;
}

export interface TutorTurnResponse {
  coachReply: string;
  feedbackTone: 'celebrate' | 'encourage' | 'guide' | 'explain';
  feedbackLabel: string;
  earnedStar: boolean;
  lessonSummaryHint: string;
  stageCard: StageCard;
}

export interface SessionSummaryResponse {
  highlightSummary: string;
  nextStepTip: string;
  starsAwarded: number;
}
