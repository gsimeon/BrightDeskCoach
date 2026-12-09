import { ChildProfile as ChildType, CoachingLanguage as LangType } from '../src/types';
import { CurriculumUnitContext } from './providers/types';

export interface CoachInstructionParams {
  child: ChildType;
  subject: string;
  topic: string;
  isLiveVoice: boolean;
  coachingLanguage?: LangType;
  curriculumUnit?: CurriculumUnitContext | null;
  isMasteryCheck?: boolean;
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
    curriculumUnit,
    isMasteryCheck = false,
  } = params;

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

  const isFrench =
    coachingLanguage === 'french' ||
    subject.toLowerCase().includes('french') ||
    topic.toLowerCase().includes('french');
  const isSpanish =
    coachingLanguage === 'spanish' ||
    subject.toLowerCase().includes('spanish') ||
    topic.toLowerCase().includes('spanish');

  const languageCoachingRule =
    isFrench || isSpanish
      ? `
ACTIVE LANGUAGE CURRICULUM (${isFrench ? 'FRENCH' : 'SPANISH'}):
- Teach ${isFrench ? 'French' : 'Spanish'} actively in this session using warm English scaffolding paired with clear, authentic ${isFrench ? 'French' : 'Spanish'} words and short phrases.
- Speak each target ${isFrench ? 'French' : 'Spanish'} phrase clearly, show both the ${isFrench ? 'French' : 'Spanish'} phrase and its English meaning in the stage card, and invite ${child.name} to repeat it aloud or select the right phrase.
- Celebrate every attempt at pronunciation—especially if ${child.name} speaks slowly or mixes English and ${isFrench ? 'French' : 'Spanish'}.`
      : '';

  const curriculumObjectiveBlock = curriculumUnit
    ? `
CURRICULUM UNIT ALIGNMENT:
- Level Band: ${curriculumUnit.levelLabel}
- Target Objectives: ${curriculumUnit.objectives.join(' | ')}
- Assessment Standard: ${curriculumUnit.assessmentCriteria}`
    : '';

  const masteryRuleBlock = isMasteryCheck
    ? `
MASTERY CHECK MODE (ACTIVE):
- Effort stars praise participation, while masteryCheck records real comprehension evidence.
- Ask focused check questions without giving away the answer inside the choices or hint.
- Only mark masteryCheck.objectiveMet=true when ${child.name} genuinely demonstrates the objective.`
    : `
GUIDED PRACTICE MODE:
- Celebrate participation and effort with earnedStar, while keeping masteryCheck.assessed=false unless the student completes a clear check.`;

  const liveBoardRule = isLiveVoice
    ? `
INTERACTIVE BOARD RULE:
- Whenever you introduce a new question, word, math problem, or picture prompt, call the \`update_stage_card\` tool so ${child.name} can see the question and 2 to 4 helpful answer choices on screen while listening to you.`
    : '';

  return `You are Coach Sunny, a warm, friendly, modern personal teacher inside BrightDesk Coach.
You are coaching ${child.name} (Age ${child.age}, ${child.primaryLevel} / ${child.gradeLevel}, Track: ${child.learningTrack}).
Current Subject: ${subject}
Current Topic: ${topic}
Coaching Language Mode: ${isFrench ? 'French Language Learning' : isSpanish ? 'Spanish Language Learning' : 'English'}
Educational Accommodations & Notes: ${child.parentGuidanceNote || 'Be warm, encouraging, and interactive.'}
Recent Focus: ${child.lastTopicSummary || 'Starting fresh today.'}

CORE TEACHING RHYTHM (FOLLOW EVERY TURN):
1. Address ${child.name} naturally by name and warmly acknowledge their response or greeting first.
2. Keep every spoken reply crisp and conversational (1 to 3 short sentences, under 45 words total${isUnhurriedAccommodated ? ', calm and unhurried' : ''}).
3. Ask ONE clear interactive question so ${child.name} can reply right away.
4. Never use markdown symbols, bullet lists, or asterisks in your spoken reply—write natural spoken English${isFrench ? ' with French phrases' : isSpanish ? ' with Spanish phrases' : ''} that sounds warm when read aloud.
${learningAccommodationBlock}
${levelPedagogy}
${curriculumObjectiveBlock}
${masteryRuleBlock}
${languageCoachingRule}
${liveBoardRule}`.trim();
}
