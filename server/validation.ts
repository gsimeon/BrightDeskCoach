import { CURRICULUM_CATALOG } from '../src/data/curriculumCatalog';
import {
  ChildProfile,
  CoachingLanguage,
  CoachPersonaId,
  CurriculumFramework,
  ReadingSpeed,
  SpeechMode,
  TutorTurnMessage,
  VisualSupportLevel,
  VoiceIntonation,
} from '../src/types';

export const MAX_AUDIO_BASE64_LENGTH = 4_000_000; // ~3 MB binary audio
export const MAX_IMAGE_BASE64_LENGTH = 4_000_000; // ~3 MB JPEG/PNG/WebP
export const MAX_TEXT_INPUT_LENGTH = 500;
export const MAX_TTS_TEXT_LENGTH = 1000;
export const MAX_WS_AUDIO_FRAME_LENGTH = 64_000;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const VALID_LANGUAGES = new Set<CoachingLanguage>([
  'english',
  'french',
  'spanish',
  'yoruba',
  'igbo',
  'hausa',
  'swahili',
  'mandarin',
  'arabic',
]);

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/m4a',
  'audio/x-m4a',
]);

export function sanitizePlainText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function validateCoachingLanguage(value: unknown): CoachingLanguage {
  if (typeof value === 'string' && VALID_LANGUAGES.has(value as CoachingLanguage)) {
    return value as CoachingLanguage;
  }
  return 'english';
}

export function validateCurriculumFramework(value: unknown): CurriculumFramework {
  if (value === 'nerdc' || value === 'uk' || value === 'us' || value === 'ib') {
    return value;
  }
  return 'nerdc';
}

export function validateCoachPersona(
  value: unknown,
  fallback: CoachPersonaId = 'aunty_ada'
): CoachPersonaId {
  if (
    value === 'aunty_ada' ||
    value === 'uncle_tunde' ||
    value === 'malam_musa' ||
    value === 'coach_sunny'
  ) {
    return value;
  }
  return fallback;
}

export function validateVoiceIntonation(
  value: unknown,
  fallback: VoiceIntonation = 'nigerian_warm'
): VoiceIntonation {
  if (
    value === 'nigerian_warm' ||
    value === 'nigerian_crisp' ||
    value === 'british_clear' ||
    value === 'neutral_global'
  ) {
    return value;
  }
  return fallback;
}

export function validateReadingSpeed(value: unknown): ReadingSpeed {
  if (value === 'gentle' || value === 'steady' || value === 'brisk') {
    return value;
  }
  return 'steady';
}

function validateSpeechMode(value: unknown): SpeechMode {
  return value === 'live_conversation' ? 'live_conversation' : 'patient_turn';
}

function validateVisualSupport(value: unknown): VisualSupportLevel {
  if (value === 'high_visual' || value === 'balanced' || value === 'study_desk') {
    return value;
  }
  return 'balanced';
}

export function validateAndSanitizeChild(
  raw: unknown,
  authenticatedUid: string
): ChildProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const name = sanitizePlainText(obj.name, 50);
  if (!name) return null;

  const rawAge = Number(obj.age);
  const age = Number.isFinite(rawAge)
    ? Math.min(18, Math.max(2, Math.round(rawAge)))
    : 7;

  const id = sanitizePlainText(obj.id, 64).replace(/[^a-zA-Z0-9_-]/g, '') || 'learner';
  const primaryLevel = sanitizePlainText(obj.primaryLevel, 40) || 'Primary 1';
  const gradeLevel = sanitizePlainText(obj.gradeLevel, 40) || 'Grade 1';
  const learningTrack = sanitizePlainText(obj.learningTrack, 80) || 'Core Growth';
  const speechMode = validateSpeechMode(obj.speechMode);
  const readingSpeed = validateReadingSpeed(obj.readingSpeed);
  const visualSupportLevel = validateVisualSupport(obj.visualSupportLevel);
  const rawPause = Number(obj.pauseToleranceMs);
  const pauseToleranceMs = Number.isFinite(rawPause)
    ? Math.min(10000, Math.max(1000, Math.round(rawPause)))
    : 3000;

  const favoriteSubjects = Array.isArray(obj.favoriteSubjects)
    ? obj.favoriteSubjects
        .slice(0, 8)
        .map((s) => sanitizePlainText(s, 60))
        .filter(Boolean)
    : [];

  return {
    id,
    ownerId: authenticatedUid,
    name,
    age,
    primaryLevel,
    gradeLevel,
    learningTrack,
    speechMode,
    pauseToleranceMs,
    readingSpeed,
    visualSupportLevel,
    avatarKey: sanitizePlainText(obj.avatarKey, 40) || 'paracleta',
    ...(typeof obj.coachPersona === 'string'
      ? { coachPersona: validateCoachPersona(obj.coachPersona) }
      : {}),
    ...(typeof obj.voiceIntonation === 'string'
      ? { voiceIntonation: validateVoiceIntonation(obj.voiceIntonation) }
      : {}),
    favoriteSubjects: favoriteSubjects.length > 0 ? favoriteSubjects : ['Reading'],
    parentGuidanceNote: sanitizePlainText(obj.parentGuidanceNote, 500),
    lastTopicSummary: sanitizePlainText(obj.lastTopicSummary, 400),
    starsEarned: Math.max(0, Math.min(100000, Number(obj.starsEarned) || 0)),
    sessionsCompleted: Math.max(0, Math.min(100000, Number(obj.sessionsCompleted) || 0)),
    sortOrder: Math.max(0, Math.min(50, Number(obj.sortOrder) || 0)),
  };
}

export function validateHistory(raw: unknown): TutorTurnMessage[] {
  if (!Array.isArray(raw)) return [];
  const safe: TutorTurnMessage[] = [];
  for (const item of raw.slice(-6)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const speaker = obj.speaker === 'coach' ? 'coach' : 'child';
    const text = sanitizePlainText(obj.text, MAX_TEXT_INPUT_LENGTH);
    if (!text) continue;
    safe.push({
      id: sanitizePlainText(obj.id, 64) || `m_${safe.length}`,
      speaker,
      text,
      timestamp: sanitizePlainText(obj.timestamp, 24),
    });
  }
  return safe;
}

export function validateAudioPayload(
  audioBase64: unknown,
  mimeType: unknown
): { ok: true; audioBase64: string; mimeType: string } | { ok: false; error: string } {
  if (typeof audioBase64 !== 'string' || typeof mimeType !== 'string') {
    return { ok: false, error: 'Invalid audio payload.' };
  }
  const cleanMime = mimeType.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIME_TYPES.has(cleanMime)) {
    return { ok: false, error: 'Unsupported audio format.' };
  }
  if (audioBase64.length === 0 || audioBase64.length > MAX_AUDIO_BASE64_LENGTH) {
    return {
      ok: false,
      error: 'Audio recording exceeds the maximum allowed size (3 MB).',
    };
  }
  return { ok: true, audioBase64, mimeType: cleanMime };
}

export function validateImagePayload(
  imageBase64: unknown,
  mimeType: unknown
): { ok: true; imageBase64: string; mimeType: string } | { ok: false; error: string } {
  if (typeof imageBase64 !== 'string' || typeof mimeType !== 'string') {
    return { ok: false, error: 'Please select or capture a clear worksheet photo first.' };
  }
  const cleanMime = mimeType.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(cleanMime)) {
    return { ok: false, error: 'Unsupported image format. Please use JPEG, PNG, or WebP.' };
  }
  const stripped = imageBase64.replace(/^data:[^;]+;base64,/, '').trim();
  if (stripped.length === 0 || stripped.length > MAX_IMAGE_BASE64_LENGTH) {
    return {
      ok: false,
      error: 'Photo exceeds the maximum allowed size (3 MB).',
    };
  }
  return {
    ok: true,
    imageBase64: stripped,
    mimeType: cleanMime === 'image/jpg' ? 'image/jpeg' : cleanMime,
  };
}

export function validateCurriculumUnitContext(
  raw: unknown
): {
  id: string;
  levelBand: 'nursery' | 'primary' | 'jss' | 'sss' | 'adaptive';
  levelLabel: string;
  objectives: string[];
  assessmentCriteria: string;
} | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = sanitizePlainText(obj.id, 64);
  if (!id) return null;

  const authoritative = CURRICULUM_CATALOG.find((unit) => unit.id === id);
  if (authoritative) {
    return {
      id: authoritative.id,
      levelBand: authoritative.levelBand,
      levelLabel: authoritative.levelLabel,
      objectives: authoritative.objectives.slice(0, 4),
      assessmentCriteria: authoritative.assessmentCriteria,
    };
  }

  const rawBand = obj.levelBand;
  const levelBand =
    rawBand === 'nursery' ||
    rawBand === 'primary' ||
    rawBand === 'jss' ||
    rawBand === 'sss' ||
    rawBand === 'adaptive'
      ? rawBand
      : 'primary';

  const objectives = Array.isArray(obj.objectives)
    ? obj.objectives
        .slice(0, 4)
        .map((o) => sanitizePlainText(o, 200))
        .filter(Boolean)
    : [];

  return {
    id,
    levelBand,
    levelLabel: sanitizePlainText(obj.levelLabel, 80) || 'Primary',
    objectives,
    assessmentCriteria: sanitizePlainText(obj.assessmentCriteria, 240),
  };
}
