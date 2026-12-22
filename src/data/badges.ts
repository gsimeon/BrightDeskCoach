import { CoachingLanguage, CoachingSession } from '../types';

export interface BadgeDefinition {
  id: string;
  title: string;
  language: CoachingLanguage | 'bilingual' | 'general';
  milestoneSummary: string;
  encouragement: string;
  tone: 'sky' | 'amber' | 'emerald';
}

export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    id: 'french_explorer',
    title: 'French Explorer',
    language: 'french',
    milestoneSummary: 'Started speaking & practicing French with Coach Sunny (2+ stars or turns).',
    encouragement: 'Magnifique! You unlocked the French Explorer badge!',
    tone: 'sky',
  },
  {
    id: 'french_scholar',
    title: 'French Scholar',
    language: 'french',
    milestoneSummary: 'Completed 2+ French sessions or 6+ French practice milestones.',
    encouragement: 'Tres bien! You earned the French Scholar badge!',
    tone: 'sky',
  },
  {
    id: 'spanish_explorer',
    title: 'Spanish Explorer',
    language: 'spanish',
    milestoneSummary: 'Started speaking & practicing Spanish with Coach Sunny (2+ stars or turns).',
    encouragement: 'Excelente! You unlocked the Spanish Explorer badge!',
    tone: 'amber',
  },
  {
    id: 'spanish_scholar',
    title: 'Spanish Scholar',
    language: 'spanish',
    milestoneSummary: 'Completed 2+ Spanish sessions or 6+ Spanish practice milestones.',
    encouragement: 'Fantastico! You earned the Spanish Scholar badge!',
    tone: 'amber',
  },
  {
    id: 'bilingual_bridge',
    title: 'Bilingual Bridge',
    language: 'bilingual',
    milestoneSummary: 'Practiced and earned milestones in two or more global languages.',
    encouragement: 'Amazing language skills! You unlocked the Bilingual Bridge badge!',
    tone: 'emerald',
  },
  {
    id: 'heritage_polyglot',
    title: 'Heritage & World Explorer',
    language: 'bilingual',
    milestoneSummary: 'Practiced Yoruba, Igbo, Hausa, Swahili, Mandarin, or Arabic with Coach Sunny.',
    encouragement: 'Wonderful cultural curiosity! You unlocked the Heritage & World Explorer badge!',
    tone: 'amber',
  },
  {
    id: 'fluency_reader',
    title: 'Read-Along Star',
    language: 'general',
    milestoneSummary: 'Completed a Read Along With Me oral fluency practice or strong phonics run.',
    encouragement: 'What a clear, steady reader! You unlocked the Read-Along Star badge!',
    tone: 'sky',
  },
  {
    id: 'confident_speaker',
    title: 'Confident Speaker',
    language: 'general',
    milestoneSummary: 'Completed 3+ coaching sessions or shared 6+ voice/card answers in one session.',
    encouragement: 'Bravo! Your steady voice earned the Confident Speaker badge!',
    tone: 'emerald',
  },
  {
    id: 'first_lesson_spark',
    title: 'Curious Learner',
    language: 'general',
    milestoneSummary: 'Completed an interactive teaching walkthrough before taking a quiz.',
    encouragement: 'Awesome focus! Learning step by step unlocked the Curious Learner badge!',
    tone: 'sky',
  },
  {
    id: 'quiz_champion',
    title: 'Quiz Champion',
    language: 'general',
    milestoneSummary: 'Scored 80% or higher on a Quiz Time Mastery Check.',
    encouragement: 'Omo daadaa! You conquered Quiz Time and earned Quiz Champion!',
    tone: 'amber',
  },
  {
    id: 'steady_streak',
    title: '3-Day Kind Streak',
    language: 'general',
    milestoneSummary: 'Practiced kindly across 3 days with rest shields supporting you.',
    encouragement: 'Steady wins! You unlocked the 3-Day Kind Streak badge!',
    tone: 'emerald',
  },
];

export function isFrenchSessionMeta(subject: string, lang?: CoachingLanguage): boolean {
  return lang === 'french' || subject.toLowerCase().includes('french');
}

export function isSpanishSessionMeta(subject: string, lang?: CoachingLanguage): boolean {
  return lang === 'spanish' || subject.toLowerCase().includes('spanish');
}

export function isHeritageOrAsianLanguageMeta(
  subject: string,
  lang?: CoachingLanguage
): boolean {
  const s = subject.toLowerCase();
  return (
    lang === 'yoruba' ||
    lang === 'igbo' ||
    lang === 'hausa' ||
    lang === 'swahili' ||
    lang === 'mandarin' ||
    lang === 'arabic' ||
    s.includes('yoruba') ||
    s.includes('igbo') ||
    s.includes('hausa') ||
    s.includes('swahili') ||
    s.includes('mandarin') ||
    s.includes('arabic')
  );
}

export function getBadgeById(id: string): BadgeDefinition | undefined {
  return BADGE_CATALOG.find((b) => b.id === id);
}

export interface BadgeEvaluationInput {
  existingBadgeIds: string[];
  childSessions: CoachingSession[];
  currentSession?: {
    subject: string;
    coachingLanguage: CoachingLanguage;
    turnsInSession: number;
    starsInSession: number;
    isFinishing?: boolean;
    completedReadAlong?: boolean;
    completedLessonStep?: boolean;
    quizMastered?: boolean;
    streakDays?: number;
  };
}

export function evaluateNewlyUnlockedBadges(input: BadgeEvaluationInput): BadgeDefinition[] {
  const { existingBadgeIds, childSessions, currentSession } = input;
  const owned = new Set(existingBadgeIds);

  let frenchSessionsCount = 0;
  let frenchTotalStars = 0;
  let frenchTotalTurns = 0;

  let spanishSessionsCount = 0;
  let spanishTotalStars = 0;
  let spanishTotalTurns = 0;

  let worldSessionsCount = 0;

  for (const s of childSessions) {
    if (isFrenchSessionMeta(s.subject, s.coachingLanguage)) {
      frenchSessionsCount += 1;
      frenchTotalStars += s.starsAwarded;
      frenchTotalTurns += s.turnsCount;
    }
    if (isSpanishSessionMeta(s.subject, s.coachingLanguage)) {
      spanishSessionsCount += 1;
      spanishTotalStars += s.starsAwarded;
      spanishTotalTurns += s.turnsCount;
    }
    if (isHeritageOrAsianLanguageMeta(s.subject, s.coachingLanguage)) {
      worldSessionsCount += 1;
    }
  }

  const isCurrFrench = currentSession
    ? isFrenchSessionMeta(currentSession.subject, currentSession.coachingLanguage)
    : false;
  const isCurrSpanish = currentSession
    ? isSpanishSessionMeta(currentSession.subject, currentSession.coachingLanguage)
    : false;
  const isCurrWorld = currentSession
    ? isHeritageOrAsianLanguageMeta(currentSession.subject, currentSession.coachingLanguage)
    : false;

  if (currentSession) {
    if (isCurrFrench) {
      frenchTotalStars += currentSession.starsInSession;
      frenchTotalTurns += currentSession.turnsInSession;
      if (currentSession.isFinishing) frenchSessionsCount += 1;
    }
    if (isCurrSpanish) {
      spanishTotalStars += currentSession.starsInSession;
      spanishTotalTurns += currentSession.turnsInSession;
      if (currentSession.isFinishing) spanishSessionsCount += 1;
    }
    if (isCurrWorld && (currentSession.turnsInSession >= 1 || currentSession.isFinishing)) {
      worldSessionsCount += 1;
    }
  }

  const unlockedNow = new Set(owned);
  const newlyAwarded: BadgeDefinition[] = [];

  const grant = (id: string) => {
    if (unlockedNow.has(id)) return;
    unlockedNow.add(id);
    const def = getBadgeById(id);
    if (def) newlyAwarded.push(def);
  };

  if (
    frenchSessionsCount >= 1 ||
    (isCurrFrench &&
      currentSession &&
      (currentSession.starsInSession >= 2 ||
        currentSession.turnsInSession >= 2 ||
        (currentSession.isFinishing && currentSession.turnsInSession >= 1)))
  ) {
    grant('french_explorer');
  }

  if (frenchSessionsCount >= 2 || frenchTotalStars >= 6 || frenchTotalTurns >= 8) {
    grant('french_scholar');
  }

  if (
    spanishSessionsCount >= 1 ||
    (isCurrSpanish &&
      currentSession &&
      (currentSession.starsInSession >= 2 ||
        currentSession.turnsInSession >= 2 ||
        (currentSession.isFinishing && currentSession.turnsInSession >= 1)))
  ) {
    grant('spanish_explorer');
  }

  if (spanishSessionsCount >= 2 || spanishTotalStars >= 6 || spanishTotalTurns >= 8) {
    grant('spanish_scholar');
  }

  if (worldSessionsCount >= 1) {
    grant('heritage_polyglot');
  }

  if (currentSession?.completedReadAlong) {
    grant('fluency_reader');
  }

  const hasFrench =
    unlockedNow.has('french_explorer') || unlockedNow.has('french_scholar');
  const hasSpanish =
    unlockedNow.has('spanish_explorer') || unlockedNow.has('spanish_scholar');
  const hasWorld = unlockedNow.has('heritage_polyglot');
  if ((hasFrench && hasSpanish) || (hasWorld && (hasFrench || hasSpanish))) {
    grant('bilingual_bridge');
  }

  const totalSessionsWithFinish =
    childSessions.length + (currentSession?.isFinishing ? 1 : 0);
  if (
    totalSessionsWithFinish >= 3 ||
    (currentSession && currentSession.turnsInSession >= 6)
  ) {
    grant('confident_speaker');
  }

  if (
    currentSession?.completedLessonStep ||
    childSessions.length >= 1 ||
    Boolean(currentSession?.isFinishing && currentSession.turnsInSession >= 1)
  ) {
    grant('first_lesson_spark');
  }

  const hasHistoricMastery = childSessions.some(
    (s) => s.masteryStatus === 'mastered' || (typeof s.masteryScore === 'number' && s.masteryScore >= 80)
  );
  if (currentSession?.quizMastered || hasHistoricMastery) {
    grant('quiz_champion');
  }

  if ((currentSession?.streakDays ?? 0) >= 3) {
    grant('steady_streak');
  }

  return newlyAwarded;
}
