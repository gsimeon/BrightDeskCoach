import { CoachingLanguage, CoachingSession } from '../types';

export interface BadgeDefinition {
  id: string;
  title: string;
  language: 'french' | 'spanish' | 'bilingual' | 'general';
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
    milestoneSummary: 'Practiced and earned milestones in both French and Spanish.',
    encouragement: 'Amazing language skills! You unlocked the Bilingual Bridge badge!',
    tone: 'emerald',
  },
  {
    id: 'confident_speaker',
    title: 'Confident Speaker',
    language: 'general',
    milestoneSummary: 'Completed 3+ coaching sessions or shared 6+ voice/card answers in one session.',
    encouragement: 'Bravo! Your steady voice earned the Confident Speaker badge!',
    tone: 'emerald',
  },
];

export function isFrenchSessionMeta(subject: string, lang?: CoachingLanguage): boolean {
  return lang === 'french' || subject.toLowerCase().includes('french');
}

export function isSpanishSessionMeta(subject: string, lang?: CoachingLanguage): boolean {
  return lang === 'spanish' || subject.toLowerCase().includes('spanish');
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
  }

  const isCurrFrench = currentSession
    ? isFrenchSessionMeta(currentSession.subject, currentSession.coachingLanguage)
    : false;
  const isCurrSpanish = currentSession
    ? isSpanishSessionMeta(currentSession.subject, currentSession.coachingLanguage)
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

  const hasFrench =
    unlockedNow.has('french_explorer') || unlockedNow.has('french_scholar');
  const hasSpanish =
    unlockedNow.has('spanish_explorer') || unlockedNow.has('spanish_scholar');
  if (hasFrench && hasSpanish) {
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

  return newlyAwarded;
}
