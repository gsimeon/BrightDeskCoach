import {
  HomeworkScanResponse,
  MasteryCheckResult,
  MasteryStatus,
  SessionSummaryResponse,
  StageCard,
  TutorTurnResponse,
} from '../src/types';
import { sanitizePlainText } from './validation';

const VALID_TONES = new Set<TutorTurnResponse['feedbackTone']>([
  'celebrate',
  'encourage',
  'guide',
  'explain',
]);

const VALID_MASTERY_STATUSES = new Set<MasteryStatus>([
  'not_assessed',
  'developing',
  'proficient',
  'mastered',
]);

export interface TutorTurnValidationFallback {
  topic: string;
  stepNumber: number;
  replyText?: string;
  hadStudentInput: boolean;
  isMasteryCheck: boolean;
}

export function validateStageCard(
  raw: unknown,
  fallbackTopic: string,
  fallbackPrompt: string,
  stepNumber: number
): StageCard {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const choices = Array.isArray(obj.choices)
    ? obj.choices
        .slice(0, 4)
        .map((c) => sanitizePlainText(c, 80))
        .filter(Boolean)
    : [];

  return {
    title: sanitizePlainText(obj.title, 60) || sanitizePlainText(fallbackTopic, 60) || 'Lesson Step',
    promptDisplay:
      sanitizePlainText(obj.promptDisplay, 220) ||
      sanitizePlainText(fallbackPrompt, 220) ||
      'Let us take the next step together!',
    visualHint:
      sanitizePlainText(obj.visualHint, 180) ||
      `Practicing ${sanitizePlainText(fallbackTopic, 60) || 'this topic'} step by step.`,
    choices,
    stepLabel: sanitizePlainText(obj.stepLabel, 32) || `Step ${stepNumber}`,
  };
}

export function validateMasteryCheck(
  raw: unknown,
  isMasteryCheck: boolean
): MasteryCheckResult {
  if (!isMasteryCheck && (!raw || typeof raw !== 'object')) {
    return {
      assessed: false,
      objectiveMet: false,
      status: 'not_assessed',
      score: 0,
      evidenceNote: 'Guided practice turn.',
    };
  }

  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const assessed = Boolean(obj.assessed ?? isMasteryCheck);
  if (!assessed) {
    return {
      assessed: false,
      objectiveMet: false,
      status: 'not_assessed',
      score: 0,
      evidenceNote: 'Guided practice turn.',
    };
  }

  const rawScore = Number(obj.score);
  const score = Number.isFinite(rawScore)
    ? Math.min(100, Math.max(0, Math.round(rawScore)))
    : 0;
  const objectiveMet = Boolean(obj.objectiveMet) && score >= 70;
  const rawStatus = typeof obj.status === 'string' ? (obj.status as MasteryStatus) : undefined;
  let status: MasteryStatus;
  if (!objectiveMet) {
    status = 'developing';
  } else if (rawStatus && VALID_MASTERY_STATUSES.has(rawStatus) && (rawStatus === 'proficient' || rawStatus === 'mastered')) {
    status = score >= 90 ? rawStatus : 'proficient';
  } else {
    status = score >= 90 ? 'mastered' : 'proficient';
  }

  return {
    assessed: true,
    objectiveMet,
    status,
    score,
    evidenceNote:
      sanitizePlainText(obj.evidenceNote, 180) ||
      (objectiveMet ? 'Demonstrated understanding on check.' : 'Developing — needs one more guided try.'),
  };
}

export function validateAndNormalizeTutorTurn(
  raw: unknown,
  fallback: TutorTurnValidationFallback
): TutorTurnResponse {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawTone = typeof obj.feedbackTone === 'string' ? obj.feedbackTone : '';
  const feedbackTone: TutorTurnResponse['feedbackTone'] = VALID_TONES.has(
    rawTone as TutorTurnResponse['feedbackTone']
  )
    ? (rawTone as TutorTurnResponse['feedbackTone'])
    : 'encourage';

  const coachReply =
    sanitizePlainText(fallback.replyText, 400) ||
    sanitizePlainText(obj.coachReply, 400) ||
    `Nice try! Let us explore ${sanitizePlainText(fallback.topic, 60)} together.`;

  const feedbackLabel = sanitizePlainText(obj.feedbackLabel, 48) || 'Great effort!';
  const earnedStar =
    typeof obj.earnedStar === 'boolean' ? obj.earnedStar : fallback.hadStudentInput;
  const lessonSummaryHint =
    sanitizePlainText(obj.lessonSummaryHint, 200) ||
    `Practiced ${sanitizePlainText(fallback.topic, 80)}.`;

  return {
    coachReply,
    feedbackTone,
    feedbackLabel,
    earnedStar,
    masteryCheck: validateMasteryCheck(obj.masteryCheck, fallback.isMasteryCheck),
    lessonSummaryHint,
    stageCard: validateStageCard(
      obj.stageCard,
      fallback.topic,
      coachReply,
      fallback.stepNumber
    ),
  };
}

export function parseTutorTurnJson(
  jsonText: string,
  fallback: TutorTurnValidationFallback
): TutorTurnResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText.trim());
  } catch {
    throw new Error('Tutor model returned invalid JSON output.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Tutor model returned non-object JSON output.');
  }
  return validateAndNormalizeTutorTurn(parsed, fallback);
}

export function parseStreamCardBlock(
  fullOutput: string,
  emittedReplyText: string,
  fallback: TutorTurnValidationFallback
): TutorTurnResponse {
  const cardMatch = /<card>\s*([\s\S]*?)\s*<\/card>/i.exec(fullOutput);
  let parsedCard: unknown = {};
  if (cardMatch?.[1]) {
    try {
      parsedCard = JSON.parse(cardMatch[1]);
    } catch {
      parsedCard = {};
    }
  }

  const cleanReply =
    emittedReplyText.trim() ||
    fullOutput
      .replace(/<card>[\s\S]*?<\/card>/gi, '')
      .replace(/<[^>]+>/g, '')
      .trim();

  return validateAndNormalizeTutorTurn(parsedCard, {
    ...fallback,
    replyText: cleanReply,
  });
}

export function parseSessionSummaryResponse(
  jsonText: string,
  fallback: { childName: string; topic: string; subject: string }
): SessionSummaryResponse {
  let obj: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(jsonText.trim());
    if (parsed && typeof parsed === 'object') {
      obj = parsed as Record<string, unknown>;
    }
  } catch {
    obj = {};
  }

  const rawStars = Number(obj.starsAwarded);
  const starsAwarded = Number.isFinite(rawStars)
    ? Math.min(5, Math.max(1, Math.round(rawStars)))
    : 2;

  return {
    highlightSummary:
      sanitizePlainText(obj.highlightSummary, 450) ||
      `${fallback.childName} practiced ${fallback.topic} in ${fallback.subject}.`,
    nextStepTip:
      sanitizePlainText(obj.nextStepTip, 240) ||
      `Try a quick Mastery Check on ${fallback.topic} next session.`,
    starsAwarded,
  };
}

export function parseHomeworkScanJson(
  jsonText: string,
  fallbackSubject: string
): HomeworkScanResponse {
  let obj: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(jsonText.trim());
    if (parsed && typeof parsed === 'object') {
      obj = parsed as Record<string, unknown>;
    }
  } catch {
    throw new Error('Could not parse worksheet diagnosis cleanly. Please snap a clearer view.');
  }

  const stepHints = Array.isArray(obj.stepHints)
    ? obj.stepHints.slice(0, 4).map((h) => sanitizePlainText(h, 180)).filter(Boolean)
    : [];

  const visualChoices = Array.isArray(obj.visualChoices)
    ? obj.visualChoices.slice(0, 4).map((c) => sanitizePlainText(c, 80)).filter(Boolean)
    : [];

  return {
    detectedSubject:
      sanitizePlainText(obj.detectedSubject, 60) || sanitizePlainText(fallbackSubject, 60) || 'Homework Help',
    detectedTopic:
      sanitizePlainText(obj.detectedTopic, 100) || 'Step-by-Step Worksheet Coaching',
    studentWorkObservation:
      sanitizePlainText(obj.studentWorkObservation, 260) ||
      'No completed student steps detected yet — ready to begin together.',
    gentleDiagnosis:
      sanitizePlainText(obj.gentleDiagnosis ?? obj.diagnosisSummary, 320) ||
      'Let us break this question down one calm step at a time.',
    firstSocraticQuestion:
      sanitizePlainText(obj.firstSocraticQuestion, 240) ||
      'What information or numbers can we spot first in this question?',
    stepHints:
      stepHints.length > 0
        ? stepHints
        : ['Read what the question is asking for first.', 'Identify the key numbers or clue words.'],
    visualChoices:
      visualChoices.length >= 2
        ? visualChoices
        : ['Break it into steps', 'Give me a smaller clue'],
  };
}
