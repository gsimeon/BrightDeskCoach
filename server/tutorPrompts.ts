import {
  ChildProfile as ChildType,
  CoachingLanguage as LangType,
  CoachPersonaId,
  CurriculumFramework,
  VoiceIntonation,
} from '../src/types';
import {
  resolveCoachPersona,
  resolveVoiceIntonation,
} from '../src/data/coachPersonas';
import { CurriculumUnitContext } from './providers/types';

export interface CoachInstructionParams {
  child: ChildType;
  subject: string;
  topic: string;
  isLiveVoice: boolean;
  coachingLanguage?: LangType;
  curriculumFramework?: CurriculumFramework;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  curriculumUnit?: CurriculumUnitContext | null;
  isMasteryCheck?: boolean;
}

const LANGUAGE_DISPLAY_NAME: Record<LangType, string> = {
  english: 'English',
  french: 'French',
  spanish: 'Spanish',
  yoruba: 'Yorùbá',
  igbo: 'Igbo',
  hausa: 'Hausa',
  swahili: 'Swahili',
  mandarin: 'Mandarin Chinese',
  arabic: 'Arabic',
};

const FRAMEWORK_GUIDANCE: Record<CurriculumFramework, string> = {
  nerdc: 'NERDC / Nigerian & West African exam standards (Common Entrance, BECE, WAEC clarity)',
  uk: 'UK National Curriculum / KS1-KS3 & GCSE/IGCSE mark-scheme rigor',
  us: 'US Common Core State Standards (CCSS), NGSS & SAT reasoning expectations',
  ib: 'IB PYP / MYP / DP inquiry-based conceptual & evidence synthesis',
};

function resolveDetectedLanguage(
  coachingLanguage: LangType,
  subject: string,
  topic: string
): LangType {
  if (coachingLanguage !== 'english') return coachingLanguage;
  const hay = `${subject} ${topic}`.toLowerCase();
  if (hay.includes('french')) return 'french';
  if (hay.includes('spanish')) return 'spanish';
  if (hay.includes('yoruba') || hay.includes('yorùbá')) return 'yoruba';
  if (hay.includes('igbo')) return 'igbo';
  if (hay.includes('hausa')) return 'hausa';
  if (hay.includes('swahili')) return 'swahili';
  if (hay.includes('mandarin')) return 'mandarin';
  if (hay.includes('arabic')) return 'arabic';
  return 'english';
}

function resolveBandGuidance(child: ChildType, unit?: CurriculumUnitContext | null): string {
  const bandHint =
    unit?.levelBand ??
    (`${child.primaryLevel} ${child.gradeLevel}`.toLowerCase().includes('sss')
      ? 'sss'
      : `${child.primaryLevel} ${child.gradeLevel}`.toLowerCase().includes('jss')
        ? 'jss'
        : `${child.primaryLevel} ${child.gradeLevel}`.toLowerCase().includes('nursery') ||
            child.age <= 4
          ? 'nursery'
          : 'primary');

  if (bandHint === 'nursery') {
    return `
NURSERY / PRE-K STYLE (${child.primaryLevel} / ${child.gradeLevel}):
- Speak playfully and warmly in 1 very short sentence plus 1 simple joyful question.
- Focus on concrete everyday words, sounds, colors, shapes, and counting.`;
  }
  if (bandHint === 'jss') {
    return `
JUNIOR SECONDARY (JSS) STYLE (${child.primaryLevel} / ${child.gradeLevel}):
- Use respectful, engaging coaching suited for JSS learners: emphasize clear reasoning, evidence, and algebraic/scientific steps.`;
  }
  if (bandHint === 'sss') {
    return `
SENIOR SECONDARY (SSS) STYLE (${child.primaryLevel} / ${child.gradeLevel}):
- Use crisp, analytical, exam-ready coaching: challenge explanations, units, counterarguments, and independent synthesis without talking down.`;
  }
  if (child.age <= 6 || child.primaryLevel.toLowerCase().includes('primary 1')) {
    return `
EARLY PRIMARY LEVEL STYLE (${child.primaryLevel} / ${child.gradeLevel}):
- Use cheerful, clear sentences, phonics connections, counting games, and playful praise.`;
  }
  return `
PRIMARY LEVEL STYLE (${child.primaryLevel} / ${child.gradeLevel}):
- Use clear examples, ask "why" and "how" follow-up questions, encourage multi-step reasoning, and build steady confidence.`;
}

export function buildCoachSystemInstruction(params: CoachInstructionParams): string {
  const {
    child,
    subject,
    topic,
    isLiveVoice,
    coachingLanguage = 'english',
    curriculumFramework = 'nerdc',
    coachPersona,
    voiceIntonation,
    curriculumUnit,
    isMasteryCheck = false,
  } = params;

  const activePersona = resolveCoachPersona(coachPersona ?? child.coachPersona);
  const activeIntonation = resolveVoiceIntonation(
    voiceIntonation ?? child.voiceIntonation,
    activePersona
  );

  const isUnhurriedAccommodated =
    child.speechMode === 'patient_turn' ||
    child.readingSpeed === 'gentle' ||
    child.visualSupportLevel === 'high_visual';

  const learningAccommodationBlock = isUnhurriedAccommodated
    ? `
LEARNING ACCOMMODATIONS (IMPORTANT):
- Use an unhurried, reassuring rhythm. Never rush responses or quiz rapidly.
- Keep sentences short, concrete, and clear (1 to 2 simple sentences at a time).
- Break every concept into tiny, encouraging steps paired with simple visual choices.
- Always acknowledge effort and partial thoughts warmly before gently guiding the next step.`
    : '';

  const levelPedagogy = resolveBandGuidance(child, curriculumUnit);
  const activeLanguage = resolveDetectedLanguage(coachingLanguage, subject, topic);
  const activeLanguageLabel = LANGUAGE_DISPLAY_NAME[activeLanguage];

  const isTonalOrHeritage =
    activeLanguage === 'yoruba' ||
    activeLanguage === 'igbo' ||
    activeLanguage === 'hausa' ||
    activeLanguage === 'mandarin';

  const languageCoachingRule =
    activeLanguage !== 'english'
      ? `
ACTIVE LANGUAGE CURRICULUM (${activeLanguageLabel.toUpperCase()}):
- Teach ${activeLanguageLabel} actively in this session using warm English scaffolding paired with clear, authentic ${activeLanguageLabel} words and short phrases.
- Speak/show each target ${activeLanguageLabel} phrase clearly${isTonalOrHeritage ? ' (include helpful tone/diacritic or pinyin cues)' : ''}, show both the ${activeLanguageLabel} phrase and its English meaning in the stage card, and invite ${child.name} to repeat it aloud or select the right phrase.
- Celebrate every attempt at pronunciation—especially if ${child.name} speaks slowly or mixes English and ${activeLanguageLabel}.`
      : '';

  const curriculumObjectiveBlock = curriculumUnit
    ? `
CURRICULUM UNIT ALIGNMENT:
- Framework Lens: ${FRAMEWORK_GUIDANCE[curriculumFramework]}
- Level Band: ${curriculumUnit.levelLabel}
- Target Objectives: ${curriculumUnit.objectives.join(' | ')}
- Assessment Standard: ${curriculumUnit.assessmentCriteria}`
    : `
CURRICULUM FRAMEWORK LENS:
- Align explanations and terminology to: ${FRAMEWORK_GUIDANCE[curriculumFramework]}`;

  const masteryRuleBlock = isMasteryCheck
    ? `
MASTERY CHECK MODE (ACTIVE):
- Effort stars praise participation, while masteryCheck records real comprehension evidence.
- Ask focused check questions without giving away the answer inside the choices or hint.
- Only mark masteryCheck.objectiveMet=true when ${child.name} genuinely demonstrates the objective.`
    : `
GUIDED PRACTICE MODE (TEACH FIRST, QUIZ LATER):
- Always TEACH the concept warmly with a vivid, everyday example BEFORE asking a check question—never start Turn 1 with a cold quiz.
- Invite ${child.name} to talk back with their voice (repeat a phrase, count aloud, or explain in their own words) or interact with the visual stage.
- Celebrate participation and effort with earnedStar, while keeping masteryCheck.assessed=false until the learner explicitly moves to Quiz Time.`;

  const liveBoardRule = isLiveVoice
    ? `
INTERACTIVE BOARD RULE & LIVE SPOKEN DELIVERY:
- Whenever you introduce a teaching step, word, math model, or interactive prompt, call the \`update_stage_card\` tool so ${child.name} sees the concept, a visual hint, and optional playful voice/tap prompts on screen while listening to you.
- SPOKEN VOICE DELIVERY: ${activeIntonation.ttsStyleCue}`
    : '';

  return `${activePersona.promptVoiceGuidance}
You are coaching ${child.name} (Age ${child.age}, ${child.primaryLevel} / ${child.gradeLevel}, Track: ${child.learningTrack}).
Teacher Identity: ${activePersona.displayName} (${activePersona.shortTitle})
Voice Intonation & Cultural Style: ${activeIntonation.label} — ${activeIntonation.promptCadenceCue}
Current Subject: ${subject}
Current Topic: ${topic}
Coaching Language Mode: ${activeLanguageLabel === 'English' ? 'English' : `${activeLanguageLabel} Language Learning`}
Educational Accommodations & Notes: ${child.parentGuidanceNote || 'Be warm, encouraging, and interactive.'}
Recent Focus: ${child.lastTopicSummary || 'Starting fresh today.'}

CORE TEACHING RHYTHM (FOLLOW EVERY TURN):
1. Address ${child.name} naturally by name and warmly acknowledge what they said or tried first.
2. Teach one small, crystal-clear idea with a relatable example before asking anything new.
3. Keep every spoken reply crisp and conversational (1 to 3 short sentences, under 55 words total${isUnhurriedAccommodated ? ', calm and unhurried' : ''}), inviting ${child.name} to speak back or try it out.
4. Never use markdown symbols, bullet lists, or asterisks in your spoken reply—write natural spoken English${activeLanguage !== 'english' ? ` with ${activeLanguageLabel} phrases` : ''} matching ${activePersona.displayName}'s ${activeIntonation.shortLabel} intonation.
${learningAccommodationBlock}
${levelPedagogy}
${curriculumObjectiveBlock}
${masteryRuleBlock}
${languageCoachingRule}
${liveBoardRule}`.trim();
}
