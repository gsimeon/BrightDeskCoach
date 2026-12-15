import { CoachingLanguage, ReadAlongEvaluationResponse } from '../../src/types';

function normalizeWordToken(word: string): string {
  return word
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9']/g, '')
    .trim();
}

export function tokenizePassageWords(text: string): string[] {
  return text
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => normalizeWordToken(w).length > 0);
}

export function evaluateReadAlongPassage(params: {
  childName: string;
  targetText: string;
  spokenTranscript: string;
  durationSec: number;
  coachingLanguage?: CoachingLanguage;
}): ReadAlongEvaluationResponse {
  const targetTokensRaw = tokenizePassageWords(params.targetText);
  const spokenTokens = tokenizePassageWords(params.spokenTranscript).map(normalizeWordToken);

  if (targetTokensRaw.length === 0) {
    return {
      spokenTranscript: params.spokenTranscript,
      wcpm: 0,
      accuracyPct: 0,
      matchedWordsCount: 0,
      totalWordsCount: 0,
      trickyWords: [],
      coachFeedback: `Ready whenever you want to read a story aloud, ${params.childName}.`,
      earnedFluencyBadge: false,
    };
  }

  // Greedy forward alignment with a small lookahead window so skipped words don't cascade errors
  let spokenIdx = 0;
  let matchedCount = 0;
  const trickyWords: string[] = [];

  for (const rawTarget of targetTokensRaw) {
    const cleanTarget = normalizeWordToken(rawTarget);
    let foundOffset = -1;
    const lookaheadLimit = Math.min(spokenTokens.length, spokenIdx + 4);
    for (let j = spokenIdx; j < lookaheadLimit; j += 1) {
      if (spokenTokens[j] === cleanTarget) {
        foundOffset = j;
        break;
      }
    }

    if (foundOffset !== -1) {
      matchedCount += 1;
      spokenIdx = foundOffset + 1;
    } else {
      const displayWord = rawTarget.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '') || rawTarget;
      if (!trickyWords.includes(displayWord)) {
        trickyWords.push(displayWord);
      }
    }
  }

  const totalWords = targetTokensRaw.length;
  const accuracyPct = Math.round((matchedCount / totalWords) * 100);
  const safeDurationMin = Math.max(4, Math.min(300, params.durationSec || 12)) / 60;
  const wcpm = Math.min(260, Math.round(matchedCount / safeDurationMin));

  const earnedFluencyBadge = accuracyPct >= 75 && matchedCount >= 5;
  let coachFeedback = '';

  if (accuracyPct >= 90) {
    coachFeedback = `Wonderful fluent reading, ${params.childName}! You read smoothly at ${wcpm} words per minute with ${accuracyPct}% accuracy.`;
  } else if (accuracyPct >= 70) {
    const practiceWord = trickyWords[0] ? ` Let us tap and sound out "${trickyWords[0]}" together once more.` : '';
    coachFeedback = `Strong effort, ${params.childName}! You read ${matchedCount} of ${totalWords} words clearly.${practiceWord}`;
  } else {
    const practiceSlice = trickyWords.slice(0, 2).join('" and "');
    coachFeedback = `Proud of you for reading out loud, ${params.childName}! Let us slow down and practice "${practiceSlice || 'the first line'}" syllable by syllable.`;
  }

  return {
    spokenTranscript: params.spokenTranscript,
    wcpm,
    accuracyPct,
    matchedWordsCount: matchedCount,
    totalWordsCount: totalWords,
    trickyWords: trickyWords.slice(0, 6),
    coachFeedback,
    earnedFluencyBadge,
  };
}
