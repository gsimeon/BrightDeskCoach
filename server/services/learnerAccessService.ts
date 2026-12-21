import type {
  ChildProfile,
  CoachPersonaId,
  ReadingSpeed,
  SpeechMode,
  VisualSupportLevel,
  VoiceIntonation,
} from '../../src/types';
import type { ServerFirebaseConfig } from '../auth';
import { sanitizePlainText } from '../validation';

const SAFE_FIRESTORE_ID = /^[a-zA-Z0-9_-]{1,128}$/;

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  arrayValue?: {
    values?: Array<{ stringValue?: string }>;
  };
}

export interface FirestoreChildDoc {
  fields?: Record<string, FirestoreValue>;
}

export interface LearnerAccessResult {
  allowed: boolean;
  statusCode?: 400 | 403 | 404 | 503;
  reason?: string;
  child?: ChildProfile;
}

function readInt(val: FirestoreValue | undefined, fallback: number, min: number, max: number): number {
  const parsed = val?.integerValue !== undefined ? Number(val.integerValue) : val?.doubleValue;
  if (typeof parsed !== 'number' || !Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function readStringArray(val: FirestoreValue | undefined, maxItems: number, maxLen: number): string[] {
  const values = val?.arrayValue?.values;
  if (!Array.isArray(values)) return [];
  return values
    .slice(0, maxItems)
    .map((entry) => sanitizePlainText(entry?.stringValue, maxLen))
    .filter(Boolean);
}

export function parseAuthoritativeChildProfile(
  childId: string,
  uid: string,
  doc: FirestoreChildDoc
): ChildProfile | null {
  const fields = doc.fields;
  if (!fields) return null;

  const ownerId = fields.ownerId?.stringValue;
  if (ownerId !== uid) {
    return null;
  }

  const name = sanitizePlainText(fields.name?.stringValue, 50);
  if (!name) return null;

  const rawSpeechMode = fields.speechMode?.stringValue;
  const speechMode: SpeechMode =
    rawSpeechMode === 'live_conversation' ? 'live_conversation' : 'patient_turn';

  const rawSpeed = fields.readingSpeed?.stringValue;
  const readingSpeed: ReadingSpeed =
    rawSpeed === 'gentle' || rawSpeed === 'steady' || rawSpeed === 'brisk'
      ? rawSpeed
      : 'steady';

  const rawVisual = fields.visualSupportLevel?.stringValue;
  const visualSupportLevel: VisualSupportLevel =
    rawVisual === 'high_visual' || rawVisual === 'balanced' || rawVisual === 'study_desk'
      ? rawVisual
      : 'balanced';

  const favoriteSubjects = readStringArray(fields.favoriteSubjects, 8, 60);
  const earnedBadges = readStringArray(fields.earnedBadges, 20, 40);
  const rawPersona = fields.coachPersona?.stringValue;
  const coachPersona: CoachPersonaId | undefined =
    rawPersona === 'aunty_ada' ||
    rawPersona === 'uncle_tunde' ||
    rawPersona === 'malam_musa' ||
    rawPersona === 'coach_sunny'
      ? rawPersona
      : undefined;
  const rawIntonation = fields.voiceIntonation?.stringValue;
  const voiceIntonation: VoiceIntonation | undefined =
    rawIntonation === 'nigerian_warm' ||
    rawIntonation === 'nigerian_crisp' ||
    rawIntonation === 'british_clear' ||
    rawIntonation === 'neutral_global'
      ? rawIntonation
      : undefined;

  return {
    id: childId,
    ownerId: uid,
    name,
    age: readInt(fields.age, 7, 2, 18),
    primaryLevel: sanitizePlainText(fields.primaryLevel?.stringValue, 40) || 'Primary 1',
    gradeLevel: sanitizePlainText(fields.gradeLevel?.stringValue, 40) || 'Grade 1',
    learningTrack: sanitizePlainText(fields.learningTrack?.stringValue, 80) || 'Core Growth',
    speechMode,
    pauseToleranceMs: readInt(fields.pauseToleranceMs, 3000, 1000, 10000),
    readingSpeed,
    visualSupportLevel,
    avatarKey: sanitizePlainText(fields.avatarKey?.stringValue, 40) || 'paracleta',
    ...(coachPersona ? { coachPersona } : {}),
    ...(voiceIntonation ? { voiceIntonation } : {}),
    favoriteSubjects: favoriteSubjects.length > 0 ? favoriteSubjects : ['Reading'],
    parentGuidanceNote: sanitizePlainText(fields.parentGuidanceNote?.stringValue, 500),
    lastTopicSummary: sanitizePlainText(fields.lastTopicSummary?.stringValue, 400),
    starsEarned: readInt(fields.starsEarned, 0, 0, 100000),
    sessionsCompleted: readInt(fields.sessionsCompleted, 0, 0, 100000),
    earnedBadges,
    sortOrder: readInt(fields.sortOrder, 0, 0, 50),
  };
}

export async function verifyLearnerOwnershipAndLoadProfile(params: {
  uid: string;
  idToken?: string;
  childId: string;
  config: ServerFirebaseConfig;
  fetchImpl?: typeof fetch;
}): Promise<LearnerAccessResult> {
  const { uid, idToken, childId, config, fetchImpl = fetch } = params;

  if (!SAFE_FIRESTORE_ID.test(uid)) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Invalid family account identifier.',
    };
  }

  if (!SAFE_FIRESTORE_ID.test(childId)) {
    return {
      allowed: false,
      statusCode: 400,
      reason: 'Invalid learner profile identifier.',
    };
  }

  const token = (idToken ?? '').trim();
  if (!token) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Missing parent authorization token for learner verification.',
    };
  }

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    config.projectId
  )}/databases/${encodeURIComponent(config.databaseId)}/documents/families/${encodeURIComponent(
    uid
  )}/children/${encodeURIComponent(childId)}`;

  try {
    const res = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    });

    if (res.status === 404) {
      return {
        allowed: false,
        statusCode: 404,
        reason: 'Learner profile not found in your family account.',
      };
    }
    if (res.status === 401 || res.status === 403) {
      return {
        allowed: false,
        statusCode: 403,
        reason: 'Learner profile is not accessible to this family account.',
      };
    }
    if (!res.ok) {
      return {
        allowed: false,
        statusCode: 503,
        reason: 'Unable to verify learner profile right now.',
      };
    }

    const doc = (await res.json()) as FirestoreChildDoc;
    if (doc.fields?.ownerId?.stringValue !== uid) {
      return {
        allowed: false,
        statusCode: 403,
        reason: 'Learner profile does not belong to this parent account.',
      };
    }

    const child = parseAuthoritativeChildProfile(childId, uid, doc);
    if (!child) {
      return {
        allowed: false,
        statusCode: 403,
        reason: 'Learner profile record is incomplete or inaccessible.',
      };
    }

    return {
      allowed: true,
      child,
    };
  } catch (err) {
    console.error('Learner ownership verification error:', err);
    return {
      allowed: false,
      statusCode: 503,
      reason: 'Unable to verify learner profile right now.',
    };
  }
}
