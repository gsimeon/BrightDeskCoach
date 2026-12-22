const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
};

const ORDINAL_INDEX_PATTERNS: Array<{ pattern: RegExp; index: number }> = [
  { pattern: /\b(first|1st|option a|choice a|letter a)\b/i, index: 0 },
  { pattern: /\b(second|2nd|option b|choice b|letter b)\b/i, index: 1 },
  { pattern: /\b(third|3rd|option c|choice c|letter c)\b/i, index: 2 },
  { pattern: /\b(fourth|4th|option d|choice d|letter d)\b/i, index: 3 },
];

export function normalizeVoiceText(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s=+\-/.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function replaceSpokenNumbers(normalizedText: string): string {
  const tokens = normalizedText.split(' ').filter(Boolean);
  const out: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const cur = tokens[i];
    const next = tokens[i + 1];
    const curVal = NUMBER_WORDS[cur];
    const nextVal = next ? NUMBER_WORDS[next] : undefined;

    if (
      curVal !== undefined &&
      curVal >= 20 &&
      curVal <= 90 &&
      curVal % 10 === 0 &&
      nextVal !== undefined &&
      nextVal >= 1 &&
      nextVal <= 9
    ) {
      out.push(String(curVal + nextVal));
      i += 1;
      continue;
    }

    if (curVal !== undefined) {
      out.push(String(curVal));
    } else {
      out.push(cur);
    }
  }

  return out.join(' ');
}

function stripFillerWords(text: string): string {
  return text
    .replace(
      /\b(i think|it is|its|it's|the answer is|my answer is|maybe|um|uh|is|a|an|the)\b/g,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SpokenChoiceMatchResult {
  matchedChoice: string;
  confidence: 'exact' | 'numeric' | 'ordinal' | 'phrase';
}

export function matchSpokenAnswerToChoice(
  transcript: string,
  choices: string[]
): SpokenChoiceMatchResult | null {
  if (!transcript.trim() || choices.length === 0) return null;

  const normTranscript = normalizeVoiceText(transcript);
  if (!normTranscript) return null;

  const numericTranscript = replaceSpokenNumbers(normTranscript);
  const coreTranscript = stripFillerWords(numericTranscript) || numericTranscript;

  // 1. Direct normalized equality or full choice containment
  for (const choice of choices) {
    const normChoice = normalizeVoiceText(choice);
    const numericChoice = replaceSpokenNumbers(normChoice);
    if (!normChoice) continue;

    if (
      normTranscript === normChoice ||
      numericTranscript === numericChoice ||
      coreTranscript === numericChoice
    ) {
      return { matchedChoice: choice, confidence: 'exact' };
    }
  }

  // 2. Single-letter option cue ("a", "b", "c", "d") or explicit ordinals ("second", "option b")
  const trimmedLetters = coreTranscript.trim();
  if (/^[a-d]$/.test(trimmedLetters)) {
    const letterIdx = trimmedLetters.charCodeAt(0) - 97;
    if (choices[letterIdx]) {
      return { matchedChoice: choices[letterIdx], confidence: 'ordinal' };
    }
  }

  for (const ord of ORDINAL_INDEX_PATTERNS) {
    if (ord.pattern.test(normTranscript) && choices[ord.index]) {
      return { matchedChoice: choices[ord.index], confidence: 'ordinal' };
    }
  }

  // 3. Unique numeric overlap (e.g., child says "four" or "four mangoes" -> "4 mangoes")
  const spokenNums = Array.from(new Set(numericTranscript.match(/-?\d+(?:\.\d+)?/g) ?? []));
  if (spokenNums.length === 1) {
    const numMatches = choices.filter((choice) => {
      const choiceNums = replaceSpokenNumbers(normalizeVoiceText(choice)).match(
        /-?\d+(?:\.\d+)?/g
      );
      return choiceNums?.includes(spokenNums[0]);
    });
    if (numMatches.length === 1) {
      return { matchedChoice: numMatches[0], confidence: 'numeric' };
    }
  }

  // 4. Token / substring overlap scoring (only accept clear winner)
  const spokenTokens = new Set(
    coreTranscript.split(' ').filter((t) => t.length >= 2 || /^\d+$/.test(t))
  );
  if (spokenTokens.size === 0) return null;

  const scored = choices
    .map((choice) => {
      const normChoice = replaceSpokenNumbers(normalizeVoiceText(choice));
      const cleanChoice = stripFillerWords(normChoice) || normChoice;
      const choiceTokens = cleanChoice
        .split(' ')
        .filter((t) => t.length >= 2 || /^\d+$/.test(t));

      if (choiceTokens.length === 0) return { choice, score: 0 };

      let hits = 0;
      for (const tok of choiceTokens) {
        if (spokenTokens.has(tok)) hits += 1;
      }

      const choiceRatio = hits / choiceTokens.length;
      const containsBonus =
        coreTranscript.includes(cleanChoice) || cleanChoice.includes(coreTranscript) ? 0.35 : 0;

      return {
        choice,
        score: choiceRatio + containsBonus,
      };
    })
    .sort((a, b) => b.score - a.score);

  const top = scored[0];
  const second = scored[1];
  if (top && top.score >= 0.55 && (!second || top.score - second.score >= 0.25)) {
    return { matchedChoice: top.choice, confidence: 'phrase' };
  }

  return null;
}
