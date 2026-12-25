import crypto from 'node:crypto';
import {
  CURRICULUM_CATALOG,
  CURRICULUM_CATALOG_VERSION,
  CURRICULUM_SOURCE,
  findCurriculumUnit,
} from '../../src/data/curriculumCatalog';
import type {
  CurriculumUnit,
  MasteryCheckResult,
  MasteryStatus,
} from '../../src/types';
import { sanitizePlainText } from '../validation';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32);
const RECEIPT_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_RECEIPTS_PER_SESSION = 50;

export class AssessmentValidationError extends Error {
  readonly statusCode: 400 | 403 | 404;

  constructor(statusCode: 400 | 403 | 404, message: string) {
    super(message);
    this.name = 'AssessmentValidationError';
    this.statusCode = statusCode;
  }
}

interface SignedReceiptPayload {
  v: 1;
  jti: string;
  kind: 'curated' | 'ai_turn';
  uid: string;
  childId: string;
  unitId?: string;
  questionId?: string;
  objectiveMet: boolean;
  score: number;
  issuedAt: number;
}

export interface CuratedAssessmentInput {
  uid: string;
  childId: string;
  unitId: string;
  questionId: string;
  submittedAnswer: string;
}

export interface CuratedAssessmentResponse {
  masteryCheck: MasteryCheckResult;
  questionId: string;
  unitId: string;
  curriculumVersion: string;
  curriculumSource: string;
  explanation: string;
}

export interface FinalizedSessionMastery {
  masteryStatus: MasteryStatus;
  masteryScore?: number;
  assessmentPassedCount: number;
  assessmentTotalCount: number;
  curriculumUnitId?: string;
  curriculumVersion: string;
  curriculumSource: string;
  masteryAttestation?: string;
}

let warnedEphemeralSecret = false;

function getSigningSecret(): string | Buffer {
  const configured = (process.env.ASSESSMENT_SIGNING_SECRET ?? '').trim();
  if (configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production' && !warnedEphemeralSecret) {
    warnedEphemeralSecret = true;
    console.warn(
      '[assessmentService] ASSESSMENT_SIGNING_SECRET is not set (min 16 chars). Using an ephemeral per-boot secret; signed mastery receipts will invalidate across restarts or replicas.'
    );
  }
  return EPHEMERAL_FALLBACK_SECRET;
}

function signDigestHex(data: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(data)
    .digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!/^[a-f0-9]+$/i.test(a) || !/^[a-f0-9]+$/i.test(b) || a.length !== b.length) {
    return false;
  }
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function encodeReceipt(payload: SignedReceiptPayload): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signDigestHex(encodedPayload);
  return `${encodedPayload}.${sig}`;
}

export function verifyReceiptToken(
  token: unknown,
  expectedUid: string,
  expectedChildId: string
): SignedReceiptPayload {
  if (typeof token !== 'string' || !token.trim() || token.length > 2048) {
    throw new AssessmentValidationError(400, 'Invalid assessment receipt format.');
  }

  const parts = token.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new AssessmentValidationError(400, 'Malformed assessment receipt token.');
  }

  const [encodedPayload, sigHex] = parts;
  const expectedSig = signDigestHex(encodedPayload);
  if (!timingSafeHexEqual(sigHex, expectedSig)) {
    throw new AssessmentValidationError(400, 'Assessment receipt signature verification failed.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
  } catch {
    throw new AssessmentValidationError(400, 'Assessment receipt payload could not be parsed.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new AssessmentValidationError(400, 'Assessment receipt payload is invalid.');
  }

  const p = parsed as Partial<SignedReceiptPayload>;
  if (
    p.v !== 1 ||
    typeof p.jti !== 'string' ||
    !p.jti ||
    (p.kind !== 'curated' && p.kind !== 'ai_turn') ||
    p.uid !== expectedUid ||
    p.childId !== expectedChildId ||
    typeof p.objectiveMet !== 'boolean' ||
    typeof p.score !== 'number' ||
    !Number.isFinite(p.score) ||
    p.score < 0 ||
    p.score > 100 ||
    typeof p.issuedAt !== 'number'
  ) {
    throw new AssessmentValidationError(
      400,
      'Assessment receipt does not match this family learner session.'
    );
  }

  const now = Date.now();
  if (p.issuedAt > now + 60_000 || now - p.issuedAt > RECEIPT_TTL_MS) {
    throw new AssessmentValidationError(400, 'Assessment receipt has expired.');
  }

  return p as SignedReceiptPayload;
}

function normalizeAnswerText(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?]+$/g, '')
    .trim();
}

function isCuratedAnswerCorrect(
  submittedRaw: string,
  expectedRaw: string,
  choices: string[]
): boolean {
  const submitted = normalizeAnswerText(submittedRaw);
  const expected = normalizeAnswerText(expectedRaw);
  if (!submitted || !expected) return false;
  if (submitted === expected) return true;

  // Allow compact algebraic spacing such as "x=5" for "x = 5"
  if (expected.includes('=') && submitted.replace(/\s*=\s*/g, '=') === expected.replace(/\s*=\s*/g, '=')) {
    return true;
  }

  // Allow bare numeric answer when expected is "<number> <unit>" (e.g., "4" for "4 coins")
  // provided no distractor choice shares that leading number.
  const unitNumericMatch = /^(-?\d+(?:\.\d+)?)\s+[a-z/]+$/i.exec(expected);
  if (unitNumericMatch && /^-?\d+(?:\.\d+)?$/.test(submitted)) {
    const expectedNum = unitNumericMatch[1];
    if (submitted === expectedNum) {
      const normalizedChoices = choices.map(normalizeAnswerText);
      const conflictingDistractor = normalizedChoices.some(
        (c) => c !== expected && c.startsWith(`${expectedNum} `)
      );
      if (!conflictingDistractor) {
        return true;
      }
    }
  }

  return false;
}

export function evaluateCuratedAssessment(
  input: CuratedAssessmentInput
): CuratedAssessmentResponse {
  const uid = sanitizePlainText(input.uid, 128);
  const childId = sanitizePlainText(input.childId, 128);
  const unitId = sanitizePlainText(input.unitId, 64);
  const questionId = sanitizePlainText(input.questionId, 80);
  const submittedAnswer = sanitizePlainText(input.submittedAnswer, 300);

  if (!uid || !childId) {
    throw new AssessmentValidationError(400, 'Missing parent or learner identifier.');
  }
  if (!unitId) {
    throw new AssessmentValidationError(400, 'Curriculum unit identifier is required.');
  }
  if (!questionId) {
    throw new AssessmentValidationError(400, 'Assessment question identifier is required.');
  }
  if (!submittedAnswer) {
    throw new AssessmentValidationError(400, 'Submitted assessment answer cannot be empty.');
  }

  const unit = CURRICULUM_CATALOG.find((u) => u.id === unitId);
  if (!unit) {
    throw new AssessmentValidationError(400, 'Unknown curriculum unit for assessment.');
  }

  const question = unit.assessmentQuestions.find((q) => q.id === questionId);
  if (!question) {
    throw new AssessmentValidationError(
      400,
      'Unknown assessment question for this curriculum unit.'
    );
  }

  const objectiveMet = isCuratedAnswerCorrect(
    submittedAnswer,
    question.expectedAnswer,
    question.choices
  );
  const score = objectiveMet ? 100 : 35;
  const status: MasteryStatus = objectiveMet ? 'proficient' : 'developing';
  const evidenceNote = objectiveMet
    ? `Verified curated check (${question.id}): ${question.explanation}`
    : `Needs guided review on curated check (${question.id}): ${question.explanation}`;

  const receiptToken = encodeReceipt({
    v: 1,
    jti: crypto.randomUUID(),
    kind: 'curated',
    uid,
    childId,
    unitId: unit.id,
    questionId: question.id,
    objectiveMet,
    score,
    issuedAt: Date.now(),
  });

  return {
    masteryCheck: {
      assessed: true,
      objectiveMet,
      status,
      score,
      evidenceNote,
      receiptToken,
    },
    questionId: question.id,
    unitId: unit.id,
    curriculumVersion: CURRICULUM_CATALOG_VERSION,
    curriculumSource: CURRICULUM_SOURCE,
    explanation: question.explanation,
  };
}

export function signMasteryTurnReceipt(params: {
  uid: string;
  childId: string;
  unitId?: string;
  masteryCheck: MasteryCheckResult;
}): MasteryCheckResult {
  const { uid, childId, unitId, masteryCheck } = params;
  if (!masteryCheck.assessed) {
    return {
      assessed: false,
      objectiveMet: false,
      status: 'not_assessed',
      score: 0,
      evidenceNote: masteryCheck.evidenceNote,
    };
  }

  const score = Math.min(100, Math.max(0, Math.round(masteryCheck.score)));
  const objectiveMet = Boolean(masteryCheck.objectiveMet) && score >= 70;
  const status: MasteryStatus = objectiveMet
    ? masteryCheck.status === 'mastered'
      ? 'proficient'
      : masteryCheck.status === 'proficient'
        ? 'proficient'
        : 'proficient'
    : 'developing';

  const receiptToken = encodeReceipt({
    v: 1,
    jti: crypto.randomUUID(),
    kind: 'ai_turn',
    uid,
    childId,
    ...(unitId ? { unitId } : {}),
    objectiveMet,
    score,
    issuedAt: Date.now(),
  });

  return {
    assessed: true,
    objectiveMet,
    status,
    score,
    evidenceNote: masteryCheck.evidenceNote,
    receiptToken,
  };
}

function buildMasteryAttestationCanonical(params: {
  uid: string;
  childId: string;
  unitId?: string;
  masteryStatus: MasteryStatus;
  masteryScore: number;
  passedCount: number;
  totalCount: number;
  curriculumVersion: string;
}): string {
  return [
    params.uid,
    params.childId,
    params.unitId ?? '',
    params.masteryStatus,
    String(params.masteryScore),
    String(params.passedCount),
    String(params.totalCount),
    params.curriculumVersion,
  ].join('|');
}

export function createMasteryAttestation(params: {
  uid: string;
  childId: string;
  unitId?: string;
  masteryStatus: MasteryStatus;
  masteryScore: number;
  passedCount: number;
  totalCount: number;
  curriculumVersion: string;
}): string {
  const canonical = buildMasteryAttestationCanonical(params);
  return `v1.${signDigestHex(canonical)}`;
}

export function verifyMasteryAttestation(params: {
  attestation: string;
  uid: string;
  childId: string;
  unitId?: string;
  masteryStatus: MasteryStatus;
  masteryScore: number;
  passedCount: number;
  totalCount: number;
  curriculumVersion: string;
}): boolean {
  if (!params.attestation.startsWith('v1.')) return false;
  const providedHex = params.attestation.slice(3);
  const expectedHex = signDigestHex(buildMasteryAttestationCanonical(params));
  return timingSafeHexEqual(providedHex, expectedHex);
}

export function finalizeSessionAssessment(params: {
  uid: string;
  childId: string;
  unitId?: string;
  subject: string;
  topic: string;
  receiptTokens?: unknown;
}): FinalizedSessionMastery {
  const { uid, childId, subject, topic } = params;
  const cleanUnitId = sanitizePlainText(params.unitId, 64);

  let matchedUnit: CurriculumUnit | undefined;
  if (cleanUnitId) {
    matchedUnit = CURRICULUM_CATALOG.find((u) => u.id === cleanUnitId);
    if (!matchedUnit) {
      throw new AssessmentValidationError(400, 'Unknown curriculum unit identifier.');
    }
  } else {
    matchedUnit = findCurriculumUnit(subject, topic);
  }

  const rawTokens = params.receiptTokens ?? [];
  if (!Array.isArray(rawTokens)) {
    throw new AssessmentValidationError(400, 'Assessment receipts must be an array.');
  }
  if (rawTokens.length > MAX_RECEIPTS_PER_SESSION) {
    throw new AssessmentValidationError(400, 'Too many assessment receipts in a single session.');
  }

  const seenJtis = new Set<string>();
  const dedupedReceipts: SignedReceiptPayload[] = [];
  const curatedByQuestion = new Map<string, SignedReceiptPayload>();

  for (const rawToken of rawTokens) {
    const verified = verifyReceiptToken(rawToken, uid, childId);
    if (seenJtis.has(verified.jti)) {
      throw new AssessmentValidationError(400, 'Duplicate assessment receipt detected.');
    }
    seenJtis.add(verified.jti);

    if (cleanUnitId && verified.unitId && verified.unitId !== cleanUnitId) {
      throw new AssessmentValidationError(
        400,
        'Assessment receipt does not belong to the active curriculum unit.'
      );
    }

    if (verified.kind === 'curated' && verified.questionId) {
      // One scored outcome per unique curated question prevents replay inflation.
      if (!curatedByQuestion.has(verified.questionId)) {
        curatedByQuestion.set(verified.questionId, verified);
        dedupedReceipts.push(verified);
      }
    } else {
      dedupedReceipts.push(verified);
    }
  }

  if (dedupedReceipts.length === 0) {
    return {
      masteryStatus: 'not_assessed',
      assessmentPassedCount: 0,
      assessmentTotalCount: 0,
      ...(matchedUnit ? { curriculumUnitId: matchedUnit.id } : {}),
      curriculumVersion: CURRICULUM_CATALOG_VERSION,
      curriculumSource: CURRICULUM_SOURCE,
    };
  }

  const assessmentTotalCount = dedupedReceipts.length;
  const assessmentPassedCount = dedupedReceipts.filter((r) => r.objectiveMet).length;
  const masteryScore = Math.round(
    dedupedReceipts.reduce((sum, r) => sum + r.score, 0) / assessmentTotalCount
  );

  const passThreshold = matchedUnit?.masteryPassThreshold ?? 80;
  let masteryStatus: MasteryStatus = 'developing';
  if (masteryScore >= 90 && assessmentPassedCount >= 2 && matchedUnit) {
    masteryStatus = 'mastered';
  } else if (masteryScore >= passThreshold && assessmentPassedCount >= 1) {
    masteryStatus = 'proficient';
  }

  const masteryAttestation = createMasteryAttestation({
    uid,
    childId,
    unitId: matchedUnit?.id,
    masteryStatus,
    masteryScore,
    passedCount: assessmentPassedCount,
    totalCount: assessmentTotalCount,
    curriculumVersion: CURRICULUM_CATALOG_VERSION,
  });

  return {
    masteryStatus,
    masteryScore,
    assessmentPassedCount,
    assessmentTotalCount,
    ...(matchedUnit ? { curriculumUnitId: matchedUnit.id } : {}),
    curriculumVersion: CURRICULUM_CATALOG_VERSION,
    curriculumSource: CURRICULUM_SOURCE,
    masteryAttestation,
  };
}
