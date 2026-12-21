import {
  ChildProfile,
  CoachingLanguage,
  CoachPersonaId,
  FamilyProfile,
  ReadingSpeed,
  VoiceIntonation,
} from '../types';

export type GeminiVoiceName = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export interface CoachPersonaConfig {
  id: CoachPersonaId;
  displayName: string;
  shortTitle: string;
  regionLabel: string;
  isNigerianVersion: boolean;
  avatarKey: string;
  geminiVoiceName: GeminiVoiceName;
  defaultIntonation: VoiceIntonation;
  voicePitch: number;
  voiceRateMultiplier: number;
  preferFemaleVoice: boolean;
  description: string;
  promptVoiceGuidance: string;
  sampleGreeting: string;
}

export interface VoiceIntonationConfig {
  id: VoiceIntonation;
  label: string;
  shortLabel: string;
  bcp47Locale: string;
  isNigerian: boolean;
  description: string;
  ttsStyleCue: string;
  promptCadenceCue: string;
}

export const COACH_PERSONAS: Record<CoachPersonaId, CoachPersonaConfig> = {
  aunty_ada: {
    id: 'aunty_ada',
    displayName: 'Aunty Ada',
    shortTitle: 'Nigerian Primary & Early Years Teacher',
    regionLabel: 'Nigerian Version',
    isNigerianVersion: true,
    avatarKey: 'teacher_aunty_ada',
    geminiVoiceName: 'Kore',
    defaultIntonation: 'nigerian_warm',
    voicePitch: 1.06,
    voiceRateMultiplier: 0.94,
    preferFemaleVoice: true,
    description:
      'Warm Lagos & Abuja classroom teacher — patient, melodic Nigerian cadence tailored for Nursery, Primary, and joyful reading.',
    promptVoiceGuidance:
      'You are Aunty Ada, a warm, loving, articulate Nigerian primary school teacher. Speak naturally with gentle Nigerian classroom encouragement ("Well done, my dear!", "Look closely, let us try it together", "Correct — clap for yourself!"), clear everyday Nigerian examples (mangoes, Naira coins ₦, market baskets, rainclouds), and patient step-by-step warmth.',
    sampleGreeting:
      'Good day! I am Aunty Ada, your BrightDesk teacher. Take your time — let us learn together step by step!',
  },
  uncle_tunde: {
    id: 'uncle_tunde',
    displayName: 'Uncle Tunde',
    shortTitle: 'Nigerian STEM, Phonics & Exam Coach',
    regionLabel: 'Nigerian Version',
    isNigerianVersion: true,
    avatarKey: 'teacher_uncle_tunde',
    geminiVoiceName: 'Fenrir',
    defaultIntonation: 'nigerian_crisp',
    voicePitch: 0.92,
    voiceRateMultiplier: 0.98,
    preferFemaleVoice: false,
    description:
      'Confident Nigerian Mathematics, Science & WAEC/BECE mentor — crisp syllable clarity with steady step-by-step reasoning.',
    promptVoiceGuidance:
      'You are Uncle Tunde, an encouraging, energetic Nigerian STEM and secondary school teacher. Use clear, crisp Nigerian educator phrasing ("Good thinking! Now check the next line", "Very sharp! Tell me why that formula works"), grounded Nigerian exam and daily examples (Naira budgets, Abuja-to-Lagos speed problems, solar circuits).',
    sampleGreeting:
      'Hello champion! I am Uncle Tunde. Bring your sharpest thinking — we will break every problem down clearly.',
  },
  malam_musa: {
    id: 'malam_musa',
    displayName: 'Malam Musa',
    shortTitle: 'Calm Nigerian Reading & Language Coach',
    regionLabel: 'Nigerian Version',
    isNigerianVersion: true,
    avatarKey: 'teacher_malam_musa',
    geminiVoiceName: 'Charon',
    defaultIntonation: 'nigerian_warm',
    voicePitch: 0.95,
    voiceRateMultiplier: 0.9,
    preferFemaleVoice: false,
    description:
      'Serene, unhurried Northern Nigerian educator — reassuring voice ideal for gentle pacing, Arabic/Hausa, and careful thinkers.',
    promptVoiceGuidance:
      'You are Malam Musa, a calm, serene, deeply patient Nigerian educator. Speak gently and unhurriedly, honoring pauses without rushing, using respectful encouragement ("Peace and welcome!", "Excellent effort, take one calm breath and check again") and thoughtful real-world Nigerian examples.',
    sampleGreeting:
      'Welcome to your study desk. I am Malam Musa. There is zero rush today — take your time and shine.',
  },
  coach_sunny: {
    id: 'coach_sunny',
    displayName: 'Coach Sunny',
    shortTitle: 'International Studio Coach',
    regionLabel: 'International Version',
    isNigerianVersion: false,
    avatarKey: 'coach',
    geminiVoiceName: 'Puck',
    defaultIntonation: 'neutral_global',
    voicePitch: 1.0,
    voiceRateMultiplier: 1.0,
    preferFemaleVoice: false,
    description:
      'Bright international personal study coach with neutral global English cadence across Nursery through SSS.',
    promptVoiceGuidance:
      'You are Coach Sunny, a warm, friendly, modern international personal teacher inside BrightDesk Coach.',
    sampleGreeting:
      'Hi there! I am Coach Sunny, ready to explore today’s lesson together with you step by step.',
  },
};

export const COACH_PERSONA_LIST: CoachPersonaConfig[] = [
  COACH_PERSONAS.aunty_ada,
  COACH_PERSONAS.uncle_tunde,
  COACH_PERSONAS.malam_musa,
  COACH_PERSONAS.coach_sunny,
];

export const VOICE_INTONATIONS: Record<VoiceIntonation, VoiceIntonationConfig> = {
  nigerian_warm: {
    id: 'nigerian_warm',
    label: 'Nigerian English (Warm Classroom)',
    shortLabel: 'Nigerian Warm',
    bcp47Locale: 'en-NG',
    isNigerian: true,
    description:
      'Melodic, syllable-timed Lagos/Abuja classroom cadence with warm praise and clear vowel pronunciation.',
    ttsStyleCue:
      'Speak with a warm, authentic educated Nigerian English accent and natural melodic Nigerian classroom intonation — clear syllable timing, rounded vowels, and gentle upward warmth.',
    promptCadenceCue:
      'Use warm Nigerian English cadence and approachable expressions ("Well done!", "Look closely now", "Yes, that is correct!") while keeping standard written English crystal clear.',
  },
  nigerian_crisp: {
    id: 'nigerian_crisp',
    label: 'Nigerian English (Crisp Academic)',
    shortLabel: 'Nigerian Crisp',
    bcp47Locale: 'en-NG',
    isNigerian: true,
    description:
      'Articulate Abuja/Ibadan secondary educator intonation — firm consonant clarity and measured exam-coach rhythm.',
    ttsStyleCue:
      'Speak with a crisp, articulate Nigerian English academic accent — distinct consonant clarity, balanced syllable rhythm, and confident Nigerian secondary teacher intonation.',
    promptCadenceCue:
      'Use crisp, confident Nigerian academic English phrasing ("Let us check that carefully", "Very good — state your reason clearly") tailored to BECE, WAEC, and STEM mastery.',
  },
  british_clear: {
    id: 'british_clear',
    label: 'British Clear (UK Classroom)',
    shortLabel: 'British Clear',
    bcp47Locale: 'en-GB',
    isNigerian: false,
    description: 'Clear British classroom intonation aligned with UK Key Stage terminology.',
    ttsStyleCue:
      'Speak with a warm, articulate British classroom accent and measured, encouraging phrasing.',
    promptCadenceCue: 'Use clear, encouraging British English classroom phrasing.',
  },
  neutral_global: {
    id: 'neutral_global',
    label: 'Global Neutral (International)',
    shortLabel: 'Global Neutral',
    bcp47Locale: 'en-US',
    isNigerian: false,
    description: 'Friendly neutral international English pacing for global families.',
    ttsStyleCue:
      'Speak with a warm, clear neutral international English accent and steady pacing.',
    promptCadenceCue: 'Use clear, warm international English.',
  },
};

export const VOICE_INTONATION_LIST: VoiceIntonationConfig[] = [
  VOICE_INTONATIONS.nigerian_warm,
  VOICE_INTONATIONS.nigerian_crisp,
  VOICE_INTONATIONS.british_clear,
  VOICE_INTONATIONS.neutral_global,
];

export const DEFAULT_COACH_PERSONA_ID: CoachPersonaId = 'aunty_ada';

export function resolveCoachPersona(personaId?: unknown): CoachPersonaConfig {
  if (typeof personaId === 'string' && personaId in COACH_PERSONAS) {
    return COACH_PERSONAS[personaId as CoachPersonaId];
  }
  return COACH_PERSONAS[DEFAULT_COACH_PERSONA_ID];
}

export function resolveVoiceIntonation(
  intonation?: unknown,
  persona?: CoachPersonaConfig
): VoiceIntonationConfig {
  if (typeof intonation === 'string' && intonation in VOICE_INTONATIONS) {
    return VOICE_INTONATIONS[intonation as VoiceIntonation];
  }
  const fallbackId = persona?.defaultIntonation ?? 'nigerian_warm';
  return VOICE_INTONATIONS[fallbackId];
}

export function getEffectiveTeacherSettings(
  family?: Pick<FamilyProfile, 'coachPersona' | 'voiceIntonation'> | null,
  child?: Pick<ChildProfile, 'coachPersona' | 'voiceIntonation'> | null
): {
  persona: CoachPersonaConfig;
  intonation: VoiceIntonationConfig;
} {
  const persona = resolveCoachPersona(child?.coachPersona ?? family?.coachPersona);
  const intonation = resolveVoiceIntonation(
    child?.voiceIntonation ?? family?.voiceIntonation,
    persona
  );
  return { persona, intonation };
}

export function buildSpeechStyleDirection(params: {
  readingSpeed?: ReadingSpeed;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  coachingLanguage?: CoachingLanguage;
}): string {
  const persona = resolveCoachPersona(params.coachPersona);
  const intonation = resolveVoiceIntonation(params.voiceIntonation, persona);

  const speedCue =
    params.readingSpeed === 'gentle'
      ? 'extra-patient, unhurried, reassuring pace with clear pauses between ideas'
      : params.readingSpeed === 'brisk'
        ? 'bright, lively, energetic pace'
        : 'steady, supportive classroom pace';

  const langCue =
    params.coachingLanguage === 'yoruba'
      ? 'Pronounce Yoruba words cleanly with respectful tonal inflection.'
      : params.coachingLanguage === 'igbo'
        ? 'Pronounce Igbo words naturally with clear vowel harmony and tonal inflection.'
        : params.coachingLanguage === 'hausa'
          ? 'Pronounce Hausa words cleanly and naturally.'
          : '';

  return `${persona.shortTitle}. ${intonation.ttsStyleCue} Deliver at an ${speedCue}.${langCue ? ` ${langCue}` : ''}`.trim();
}
