import {
  ChildProfile,
  CoachingSession,
  CurriculumUnit,
  LevelBand,
  MasteryStatus,
  ThreeTierProgressSummary,
} from '../types';

export const CURRICULUM_CATALOG_VERSION = '2026.2';
export const CURRICULUM_SOURCE =
  'NERDC Primary/JSS/SSS Aligned Framework (Nursery uses configurable school-level labels) + Modern Languages';

export interface LevelPresetOption {
  band: LevelBand;
  primaryLevel: string;
  gradeLevel: string;
  label: string;
}

export const LEVEL_PRESET_OPTIONS: LevelPresetOption[] = [
  { band: 'adaptive', primaryLevel: 'Adaptive Path', gradeLevel: 'Personal Growth', label: 'Adaptive Path · Personal Growth' },
  { band: 'nursery', primaryLevel: 'Nursery 1', gradeLevel: 'Pre-K', label: 'Nursery 1 · Pre-K (School-level label)' },
  { band: 'nursery', primaryLevel: 'Nursery 2', gradeLevel: 'Kindergarten', label: 'Nursery 2 · Kindergarten (School-level label)' },
  { band: 'primary', primaryLevel: 'Primary 1', gradeLevel: 'Grade 1', label: 'Primary 1 · Grade 1' },
  { band: 'primary', primaryLevel: 'Primary 2', gradeLevel: 'Grade 2', label: 'Primary 2 · Grade 2' },
  { band: 'primary', primaryLevel: 'Primary 3', gradeLevel: 'Grade 3', label: 'Primary 3 · Grade 3' },
  { band: 'primary', primaryLevel: 'Primary 4', gradeLevel: 'Grade 4', label: 'Primary 4 · Grade 4' },
  { band: 'primary', primaryLevel: 'Primary 5', gradeLevel: 'Grade 5', label: 'Primary 5 · Grade 5' },
  { band: 'primary', primaryLevel: 'Primary 6', gradeLevel: 'Grade 6', label: 'Primary 6 · Grade 6' },
  { band: 'jss', primaryLevel: 'JSS 1', gradeLevel: 'Grade 7', label: 'JSS 1 · Grade 7' },
  { band: 'jss', primaryLevel: 'JSS 2', gradeLevel: 'Grade 8', label: 'JSS 2 · Grade 8' },
  { band: 'jss', primaryLevel: 'JSS 3', gradeLevel: 'Grade 9', label: 'JSS 3 · Grade 9' },
  { band: 'sss', primaryLevel: 'SSS 1', gradeLevel: 'Grade 10', label: 'SSS 1 · Grade 10' },
  { band: 'sss', primaryLevel: 'SSS 2', gradeLevel: 'Grade 11', label: 'SSS 2 · Grade 11' },
  { band: 'sss', primaryLevel: 'SSS 3', gradeLevel: 'Grade 12', label: 'SSS 3 · Grade 12' },
];

export const CURRICULUM_CATALOG: CurriculumUnit[] = [
  // Adaptive Growth Units
  {
    id: 'adp-words-1',
    levelBand: 'adaptive',
    levelLabel: 'Adaptive Path · Personal Growth',
    term: 'Continuous',
    subject: 'Everyday Words & Reading',
    topic: 'Building Simple Sentences',
    subtopics: ['Naming words (nouns)', 'Action words (verbs)', 'Everyday polite phrases'],
    prerequisites: ['Recognizes common everyday objects and spoken words'],
    objectives: [
      'Combine a naming word and an action word into a clear short sentence.',
      'Identify the main idea in a 2-sentence everyday prompt.',
    ],
    lessonSteps: [
      'Hear a familiar 3-word starter example',
      'Pick or speak a matching action word',
      'Complete a 1-sentence check independently',
    ],
    lessonContent: {
      overview: 'Build confidence turning familiar naming words and actions into complete everyday sentences.',
      keyExamples: ['The dog runs.', 'Irene drinks water.', 'I like mangoes.'],
      guidedSteps: ['Name who or what the sentence is about', 'Choose what happens next', 'Read or tap the whole thought'],
    },
    assessmentCriteria: 'Learner independently forms or selects a grammatically complete 3-to-5 word sentence across two checks.',
    assessmentQuestions: [
      {
        id: 'adp-words-1-q1',
        prompt: 'Which group of words is a complete sentence?',
        choices: ['The boy reads a book.', 'Big blue ball', 'Running fast'],
        expectedAnswer: 'The boy reads a book.',
        explanation: 'A complete sentence tells who (the boy) and what they do (reads a book).',
      },
      {
        id: 'adp-words-1-q2',
        prompt: 'Pick the best action word to finish: "The bird ____ in the sky."',
        choices: ['flies', 'table', 'yellow'],
        expectedAnswer: 'flies',
        explanation: '"Flies" is the action word showing what the bird does.',
      },
    ],
    nerdcReference: 'Individualized Functional Literacy & Communication Accommodation Track',
    masteryPassThreshold: 70,
    coachingLanguage: 'english',
  },
  {
    id: 'adp-math-1',
    levelBand: 'adaptive',
    levelLabel: 'Adaptive Path · Personal Growth',
    term: 'Continuous',
    subject: 'Practical Math',
    topic: 'Counting Money & Change',
    subtopics: ['Everyday item prices', 'Counting up to find change', 'Simple totals within 20'],
    prerequisites: ['Counts sequentially from 1 to 20'],
    objectives: [
      'Match small everyday values to real-life purchases.',
      'Calculate simple change within 20 using step-by-step counting.',
    ],
    lessonSteps: [
      'Recognize two everyday item prices',
      'Count forward or subtract small amounts slowly',
      'Verify change on a snack-stand mini-problem',
    ],
    lessonContent: {
      overview: 'Use calm step-by-step counting on to add prices and check change.',
      keyExamples: ['10 - 6 = 4', 'Price 7 + Price 3 = 10', 'Count up from 7 to 10: 8, 9, 10 (3)'],
      guidedSteps: ['Find the price of the snack', 'Count up from the price to what you paid', 'Check your answer calmly'],
    },
    assessmentCriteria: 'Learner solves two practical change questions accurately without step-by-step hints.',
    assessmentQuestions: [
      {
        id: 'adp-math-1-q1',
        prompt: 'An apple costs 6 coins. You pay with 10 coins. How much change should you get?',
        choices: ['4 coins', '6 coins', '16 coins'],
        expectedAnswer: '4 coins',
        explanation: 'Counting up from 6 to 10 gives 7, 8, 9, 10 — that is 4 coins.',
      },
    ],
    nerdcReference: 'Functional Numeracy & Everyday Life Skills Accommodation Track',
    masteryPassThreshold: 70,
    coachingLanguage: 'english',
  },
  {
    id: 'adp-speak-1',
    levelBand: 'adaptive',
    levelLabel: 'Adaptive Path · Personal Growth',
    term: 'Continuous',
    subject: 'Confidence Speaking',
    topic: 'Sharing My Favorite Things',
    subtopics: ['Stating preferences', 'Adding one reason', 'Turn-taking in dialogue'],
    prerequisites: ['Responds via voice, card tap, or typed word'],
    objectives: [
      'Express a personal preference with one supporting reason.',
      'Respond calmly to a friendly follow-up question.',
    ],
    lessonSteps: [
      'Choose a favorite food, animal, or color',
      'State one reason why using a short starter phrase',
      'Answer a clarifying question clearly',
    ],
    lessonContent: {
      overview: 'Practice sharing personal ideas clearly with no time pressure using "I like ... because ...".',
      keyExamples: ['I like rice because it is warm.', 'My favorite color is blue like the sky.'],
      guidedSteps: ['Pick something you enjoy', 'Add "because..." with one detail', 'Listen and reply to a follow-up'],
    },
    assessmentCriteria: 'Learner shares a complete preference and reason clearly across two guided turns.',
    assessmentQuestions: [
      {
        id: 'adp-speak-1-q1',
        prompt: 'Which sentence gives BOTH a favorite thing and a reason?',
        choices: ['I like mangoes because they are sweet.', 'Mangoes.', 'Green and sweet.'],
        expectedAnswer: 'I like mangoes because they are sweet.',
        explanation: 'Using "because" explains why you like mangoes.',
      },
    ],
    nerdcReference: 'Expressive Communication & Confidence Building Track',
    masteryPassThreshold: 70,
    coachingLanguage: 'english',
  },

  // Nursery Units (Configurable school-level labels; not official NERDC curriculum grades)
  {
    id: 'nur-colors-1',
    levelBand: 'nursery',
    levelLabel: 'Nursery 1–2 · Pre-K / K (School-level)',
    term: 'Term 1',
    subject: 'Colors & Shapes',
    topic: 'Red, Blue, Yellow & Green',
    subtopics: ['Primary colors', 'Green everyday objects', 'Matching color pairs'],
    prerequisites: ['Attends to short visual and audio prompts'],
    objectives: [
      'Name primary colors from familiar everyday objects.',
      'Match spoken color words to the correct visual choice.',
    ],
    lessonSteps: [
      'Listen and repeat two bright color names',
      'Match a fruit or toy to its color',
      'Identify the target color in a quick check',
    ],
    lessonContent: {
      overview: 'Explore bright everyday colors through bananas, sky, apples, and leaves.',
      keyExamples: ['Red apple', 'Blue sky', 'Yellow sun', 'Green leaf'],
      guidedSteps: ['Look at the object', 'Say or tap its color', 'Play a matching check'],
    },
    assessmentCriteria: 'Child identifies at least 3 of 4 target colors accurately on visual checks.',
    assessmentQuestions: [
      {
        id: 'nur-colors-1-q1',
        prompt: 'What color is a ripe banana?',
        choices: ['Yellow', 'Blue', 'Red'],
        expectedAnswer: 'Yellow',
        explanation: 'A ripe banana is bright yellow!',
      },
    ],
    nerdcReference: 'School-Level Early Years Label (Not an official NERDC curriculum grade; ECCDE developmental play alignment)',
    masteryPassThreshold: 70,
    coachingLanguage: 'english',
  },
  {
    id: 'nur-count-1',
    levelBand: 'nursery',
    levelLabel: 'Nursery 1–2 · Pre-K / K (School-level)',
    term: 'Term 1',
    subject: 'Counting 1 to 10',
    topic: 'Count 1 to 5 with Fingers',
    subtopics: ['Counting 1 to 3', 'Counting 4 and 5', 'How many objects?'],
    prerequisites: ['Recognizes single vs. multiple objects'],
    objectives: [
      'Count objects sequentially from 1 to 5 with one-to-one correspondence.',
      'Identify "how many" in a small set up to 5.',
    ],
    lessonSteps: [
      'Count aloud 1 to 5 together',
      'Count animal friends in a small group',
      'Pick the matching number card',
    ],
    lessonContent: {
      overview: 'Count fingers and friendly toys slowly from 1 up to 5.',
      keyExamples: ['1, 2, 3 apples', '1, 2, 3, 4, 5 fingers on one hand'],
      guidedSteps: ['Point and count each item', 'Say the last number', 'Pick the matching number card'],
    },
    assessmentCriteria: 'Child counts two sets between 1 and 5 accurately without skipping numbers.',
    assessmentQuestions: [
      {
        id: 'nur-count-1-q1',
        prompt: 'Count these stars: ★ ★ ★ ★. How many stars are there?',
        choices: ['4', '2', '5'],
        expectedAnswer: '4',
        explanation: 'Counting 1, 2, 3, 4 gives 4 stars!',
      },
    ],
    nerdcReference: 'School-Level Early Years Label (Not an official NERDC curriculum grade; ECCDE early numeracy play)',
    masteryPassThreshold: 70,
    coachingLanguage: 'english',
  },
  {
    id: 'nur-animals-1',
    levelBand: 'nursery',
    levelLabel: 'Nursery 1–2 · Pre-K / K (School-level)',
    term: 'Term 2',
    subject: 'Animal Friends & Sounds',
    topic: 'Lion, Cow & Duck Sounds',
    subtopics: ['Farm animal sounds', 'Wild animals', 'Big and small animals'],
    prerequisites: ['Listens to short spoken animal clues'],
    objectives: [
      'Associate common animals with their names and sounds.',
      'Respond with a short word or sound prompt.',
    ],
    lessonSteps: [
      'Hear an animal sound clue',
      'Name the matching animal',
      'Compare big vs. small animals',
    ],
    lessonContent: {
      overview: 'Meet friendly farm and wild animals and match each animal to its sound.',
      keyExamples: ['Cow says moo', 'Duck says quack', 'Lion roars'],
      guidedSteps: ['Listen to the sound clue', 'Name the animal', 'Answer one quick sound check'],
    },
    assessmentCriteria: 'Child correctly matches three animals to their sounds or sizes.',
    assessmentQuestions: [
      {
        id: 'nur-animals-1-q1',
        prompt: 'Which friendly farm animal says "Moo"?',
        choices: ['Cow', 'Duck', 'Fish'],
        expectedAnswer: 'Cow',
        explanation: 'A cow says "Moo"!',
      },
    ],
    nerdcReference: 'School-Level Early Years Label (Not an official NERDC curriculum grade; ECCDE discovery play)',
    masteryPassThreshold: 70,
    coachingLanguage: 'english',
  },

  // Primary Units (P1–P6 / G1–G6)
  {
    id: 'pri-phonics-1',
    levelBand: 'primary',
    levelLabel: 'Primary 1–2 · Grades 1–2',
    term: 'Term 1',
    subject: 'Phonics & Sight Words',
    topic: 'Short Vowel Sounds (a, e, i)',
    subtopics: ['Short /a/ in cat & bag', 'Short /e/ in pen & bed', 'Short /i/ in pin & sit'],
    prerequisites: ['Knows letter names and initial consonant sounds'],
    objectives: [
      'Distinguish short /a/, /e/, and /i/ medial sounds in CVC words.',
      'Blend three sounds into a spoken and written word.',
    ],
    lessonSteps: [
      'Hear the vowel sound in isolation',
      'Blend c-a-t and p-e-n examples',
      'Pick the matching vowel word in a mastery check',
    ],
    lessonContent: {
      overview: 'Listen closely to the middle vowel sound in short 3-letter words.',
      keyExamples: ['c-a-t -> cat', 'p-e-n -> pen', 's-i-t -> sit'],
      guidedSteps: ['Stretch the middle sound', 'Blend all 3 sounds together', 'Check with a rhyming pair'],
    },
    assessmentCriteria: 'Learner accurately identifies short vowel CVC words in two independent checks.',
    assessmentQuestions: [
      {
        id: 'pri-phonics-1-q1',
        prompt: 'Which word has the short /e/ sound like "bed"?',
        choices: ['pen', 'cat', 'sit'],
        expectedAnswer: 'pen',
        explanation: 'Both "bed" and "pen" have the short /e/ vowel sound in the middle.',
      },
    ],
    nerdcReference: 'NERDC Primary 1–2 English Studies (Phonics & Phonemic Awareness)',
    masteryPassThreshold: 75,
    coachingLanguage: 'english',
  },
  {
    id: 'pri-sums-1',
    levelBand: 'primary',
    levelLabel: 'Primary 1–2 · Grades 1–2',
    term: 'Term 1',
    subject: 'Counting & Simple Sums',
    topic: 'Adding Up to 10',
    subtopics: ['Number bonds to 10', 'Counting on from larger addend', 'Simple addition stories'],
    prerequisites: ['Counts objects accurately 1 to 10'],
    objectives: [
      'Add two single-digit numbers with sums up to 10.',
      'Explain counting-on from the larger addend.',
    ],
    lessonSteps: [
      'Start from the bigger number',
      'Count on with visual apple counters',
      'Solve two addition facts accurately',
    ],
    lessonContent: {
      overview: 'Find quick totals up to 10 by starting at the bigger number and counting on.',
      keyExamples: ['6 + 3: start at 6, count 7, 8, 9', '5 + 5 = 10'],
      guidedSteps: ['Find the bigger number', 'Count on the smaller number', 'Check the sum'],
    },
    assessmentCriteria: 'Learner computes sums within 10 accurately across two independent checks.',
    assessmentQuestions: [
      {
        id: 'pri-sums-1-q1',
        prompt: 'You have 6 apples and get 3 more. How many apples do you have in all?',
        choices: ['9', '8', '10'],
        expectedAnswer: '9',
        explanation: 'Starting at 6 and counting on 3 gives 7, 8, 9.',
      },
    ],
    nerdcReference: 'NERDC Primary 1 Mathematics (Whole Numbers & Addition within 10)',
    masteryPassThreshold: 75,
    coachingLanguage: 'english',
  },
  {
    id: 'pri-mult-2',
    levelBand: 'primary',
    levelLabel: 'Primary 2–3 · Grades 2–3',
    term: 'Term 2',
    subject: 'Story Math & Multiplication',
    topic: 'Skip Counting & Times Tables',
    subtopics: ['Equal groups as repeated addition', 'Times tables for 2s and 5s', 'Sharing equally'],
    prerequisites: ['Adds 2-digit and 1-digit numbers reliably'],
    objectives: [
      'Connect equal groups to multiplication facts for 2s, 5s, and 10s.',
      'Solve one-step equal-group word stories.',
    ],
    lessonSteps: [
      'Count equal bundles by 2s and 5s',
      'Turn a story into a multiplication sentence',
      'Verify two multiplication facts',
    ],
    lessonContent: {
      overview: 'See multiplication as fast counting of equal groups.',
      keyExamples: ['3 bags of 5 oranges = 5 + 5 + 5 = 15 (3 x 5)', '4 pairs of shoes = 4 x 2 = 8'],
      guidedSteps: ['Identify how many groups', 'Count how many in each group', 'Skip count to find the product'],
    },
    assessmentCriteria: 'Learner translates a story into an equal-groups product and solves accurately twice.',
    assessmentQuestions: [
      {
        id: 'pri-mult-2-q1',
        prompt: 'There are 4 baskets with 5 mangoes in each basket. How many mangoes in total?',
        choices: ['20', '9', '15'],
        expectedAnswer: '20',
        explanation: '4 groups of 5 (5, 10, 15, 20) equals 20 mangoes.',
      },
    ],
    nerdcReference: 'NERDC Primary 2–3 Mathematics (Multiplication as Repeated Addition)',
    masteryPassThreshold: 75,
    coachingLanguage: 'english',
  },
  {
    id: 'pri-frac-4',
    levelBand: 'primary',
    levelLabel: 'Primary 4–6 · Grades 4–6',
    term: 'Term 1',
    subject: 'Word Problems & Fractions',
    topic: 'Fractions in Real Life',
    subtopics: ['Equivalent fractions', 'Comparing unlike denominators', 'Adding proper fractions'],
    prerequisites: ['Understands halves, quarters, and basic division'],
    objectives: [
      'Compare and simplify proper fractions using common denominators.',
      'Solve multi-step fraction sharing problems.',
    ],
    lessonSteps: [
      'Break a whole item into equal parts',
      'Compare two fractions with unlike denominators',
      'Solve a two-step sharing check',
    ],
    lessonContent: {
      overview: 'Use common denominators and real-world sharing to compare and add fractions accurately.',
      keyExamples: ['1/2 = 2/4', '3/4 > 2/4', '1/2 + 1/4 = 2/4 + 1/4 = 3/4'],
      guidedSteps: ['Check if denominators match', 'Convert to equivalent fractions if needed', 'Add or compare numerators'],
    },
    assessmentCriteria: 'Learner explains why two fractions compare or add to a target fraction correctly.',
    assessmentQuestions: [
      {
        id: 'pri-frac-4-q1',
        prompt: 'Which is larger: 3/4 of a cake or 1/2 of the same cake?',
        choices: ['3/4', '1/2', 'They are equal'],
        expectedAnswer: '3/4',
        explanation: '1/2 is equivalent to 2/4, and 3/4 is greater than 2/4.',
      },
    ],
    nerdcReference: 'NERDC Primary 4–5 Mathematics (Fractions, Equivalence & Operations)',
    masteryPassThreshold: 80,
    coachingLanguage: 'english',
  },
  {
    id: 'pri-sci-4',
    levelBand: 'primary',
    levelLabel: 'Primary 4–6 · Grades 4–6',
    term: 'Term 2',
    subject: 'Science Inquiry',
    topic: 'States of Matter & Heat',
    subtopics: ['Solid, liquid & gas properties', 'Melting & freezing', 'Evaporation & condensation'],
    prerequisites: ['Identifies common classroom/kitchen materials'],
    objectives: [
      'Distinguish solids, liquids, and gases by particle behavior.',
      'Explain melting, evaporation, and condensation using heat transfer.',
    ],
    lessonSteps: [
      'Classify everyday materials by state',
      'Trace what happens when ice warms and boils',
      'Explain a phase change in a mastery check',
    ],
    lessonContent: {
      overview: 'Understand how adding or removing heat changes water between ice, liquid water, and water vapor.',
      keyExamples: ['Ice + heat -> liquid water (melting)', 'Water vapor cooled -> droplets (condensation)'],
      guidedSteps: ['Observe whether shape/volume stays fixed', 'Check if heat was added or removed', 'Name the change of state'],
    },
    assessmentCriteria: 'Learner correctly predicts and explains phase changes caused by heating or cooling.',
    assessmentQuestions: [
      {
        id: 'pri-sci-4-q1',
        prompt: 'When steam from a warm pot touches a cool lid and forms water drops, what process is that?',
        choices: ['Condensation', 'Melting', 'Freezing'],
        expectedAnswer: 'Condensation',
        explanation: 'Cooling gas (water vapor) back into liquid droplets is called condensation.',
      },
    ],
    nerdcReference: 'NERDC Primary 4–5 Basic Science & Technology (Changes Around Us & Matter)',
    masteryPassThreshold: 80,
    coachingLanguage: 'english',
  },
  {
    id: 'pri-reason-4',
    levelBand: 'primary',
    levelLabel: 'Primary 4–6 · Grades 4–6',
    term: 'Term 3',
    subject: 'Verbal & Quantitative Reasoning',
    topic: 'Secondary Entrance Warmup',
    subtopics: ['Number pattern sequences', 'Word relationship analogies', 'Multi-step logic puzzles'],
    prerequisites: ['Fluent in basic four operations and vocabulary analogies'],
    objectives: [
      'Identify multi-step numeric and verbal analogy patterns.',
      'Justify the underlying rule before selecting an answer.',
    ],
    lessonSteps: [
      'Spot the difference or ratio rule in a number sequence',
      'Solve a word-relationship analogy',
      'Complete a timed-reasoning accuracy check',
    ],
    lessonContent: {
      overview: 'Discover hidden rules in number sequences and word pairs to prepare for secondary school transition.',
      keyExamples: ['3, 6, 12, 24 (x2 rule)', 'Doctor : Hospital :: Teacher : School'],
      guidedSteps: ['Compare adjacent terms to find the rule', 'Test the rule on the next term', 'Explain why your choice fits'],
    },
    assessmentCriteria: 'Learner identifies the rule and solves two reasoning items accurately.',
    assessmentQuestions: [
      {
        id: 'pri-reason-4-q1',
        prompt: 'What number comes next in the pattern: 4, 9, 14, 19, ___?',
        choices: ['24', '23', '25'],
        expectedAnswer: '24',
        explanation: 'Each number increases by +5, so 19 + 5 = 24.',
      },
    ],
    nerdcReference: 'Primary 4–6 Quantitative & Verbal Reasoning (Secondary Entrance Readiness)',
    masteryPassThreshold: 80,
    coachingLanguage: 'english',
  },

  // JSS Units (JSS 1–3 / Grades 7–9)
  {
    id: 'jss-alg-1',
    levelBand: 'jss',
    levelLabel: 'JSS 1–3 · Grades 7–9',
    term: 'Term 1',
    subject: 'Algebra & Linear Equations',
    topic: 'Solving One-Step & Two-Step Equations',
    subtopics: ['Variables & algebraic expressions', 'Inverse operations', 'Checking solutions'],
    prerequisites: ['pri-frac-4'],
    objectives: [
      'Balance equations using inverse operations.',
      'Translate word statements into linear expressions with variables.',
    ],
    lessonSteps: [
      'Identify the unknown variable and inverse operation',
      'Isolate the variable step by step',
      'Substitute back to verify the solution',
    ],
    lessonContent: {
      overview: 'Keep both sides of an equation balanced while undoing addition/subtraction and multiplication/division.',
      keyExamples: ['2x + 3 = 11 -> 2x = 8 -> x = 4', 'Check: 2(4) + 3 = 11'],
      guidedSteps: ['Undo constant terms first', 'Divide or multiply to isolate x', 'Substitute back to verify'],
    },
    assessmentCriteria: 'Student solves and verifies two linear equations accurately.',
    assessmentQuestions: [
      {
        id: 'jss-alg-1-q1',
        prompt: 'Solve for x: 3x - 4 = 11',
        choices: ['x = 5', 'x = 3', 'x = 7'],
        expectedAnswer: 'x = 5',
        explanation: 'Add 4 to both sides to get 3x = 15, then divide by 3 so x = 5.',
      },
    ],
    nerdcReference: 'NERDC JSS 1–2 Mathematics (Simple Equations in One Variable)',
    masteryPassThreshold: 80,
    coachingLanguage: 'english',
  },
  {
    id: 'jss-sci-1',
    levelBand: 'jss',
    levelLabel: 'JSS 1–3 · Grades 7–9',
    term: 'Term 2',
    subject: 'Basic Science & Energy',
    topic: 'Force, Energy Conservation & Circuits',
    subtopics: ['Kinetic vs. potential energy', 'Energy transformations', 'Open and closed circuits'],
    prerequisites: ['pri-sci-4'],
    objectives: [
      'Distinguish kinetic and potential energy transformations.',
      'Predict current flow in open vs. closed simple circuits.',
    ],
    lessonSteps: [
      'Trace energy conversions in everyday systems',
      'Inspect series circuit behavior',
      'Explain a circuit or energy check accurately',
    ],
    lessonContent: {
      overview: 'Track how energy changes form without disappearing, and why circuits need a complete closed loop.',
      keyExamples: ['Battery chemical energy -> electrical -> light + heat', 'Open switch stops current everywhere in series'],
      guidedSteps: ['Identify initial energy form', 'Trace the conversion output', 'Verify circuit continuity'],
    },
    assessmentCriteria: 'Student accurately traces energy conversion and circuit behavior in assessment questions.',
    assessmentQuestions: [
      {
        id: 'jss-sci-1-q1',
        prompt: 'What energy conversion happens inside a torchlight when switched on?',
        choices: ['Chemical -> Electrical -> Light & Heat', 'Light -> Chemical -> Sound', 'Kinetic -> Nuclear'],
        expectedAnswer: 'Chemical -> Electrical -> Light & Heat',
        explanation: 'Stored chemical energy in the battery drives electric current, producing light and heat in the bulb.',
      },
    ],
    nerdcReference: 'NERDC JSS 1–3 Basic Science (Energy, Work & Simple Electric Circuits)',
    masteryPassThreshold: 80,
    coachingLanguage: 'english',
  },
  {
    id: 'jss-eng-1',
    levelBand: 'jss',
    levelLabel: 'JSS 1–3 · Grades 7–9',
    term: 'Term 2',
    subject: 'English & Critical Reading',
    topic: 'Inference, Tone & Summary Writing',
    subtopics: ['Textual evidence for inference', 'Author tone', 'Objective one-sentence summary'],
    prerequisites: ['Reads multi-paragraph passages independently'],
    objectives: [
      'Infer implied meaning supported by textual evidence.',
      'Distinguish objective summary points from personal opinion.',
    ],
    lessonSteps: [
      'Read a concise JSS-level passage excerpt',
      'Cite a supporting clue for an inference',
      'Craft a 1-sentence objective summary',
    ],
    lessonContent: {
      overview: 'Combine passage clues with background logic to infer meaning and summarize objectively.',
      keyExamples: ['Clue: "wet umbrellas lined the hallway" -> Inference: it was raining outside'],
      guidedSteps: ['Locate exact words in the passage', 'Separate facts from opinions', 'Write a concise summary'],
    },
    assessmentCriteria: 'Student supports an inference with text evidence and writes an accurate concise summary.',
    assessmentQuestions: [
      {
        id: 'jss-eng-1-q1',
        prompt: 'Which statement is an objective summary rather than a personal opinion?',
        choices: [
          'The passage explains three ways solar panels reduce electricity bills.',
          'Solar panels are the coolest invention ever made.',
          'Everyone should dislike old generators.',
        ],
        expectedAnswer: 'The passage explains three ways solar panels reduce electricity bills.',
        explanation: 'An objective summary states what the text conveys without personal value judgments.',
      },
    ],
    nerdcReference: 'NERDC JSS 1–3 English Studies (Comprehension, Inference & Summary)',
    masteryPassThreshold: 80,
    coachingLanguage: 'english',
  },

  // SSS Units (SSS 1–3 / Grades 10–12)
  {
    id: 'sss-math-1',
    levelBand: 'sss',
    levelLabel: 'SSS 1–3 · Grades 10–12',
    term: 'Term 1',
    subject: 'Functions & Quadratics',
    topic: 'Quadratic Equations & Factoring',
    subtopics: ['Factoring trinomials', 'Roots and zero-product property', 'Vertex & intercepts'],
    prerequisites: ['jss-alg-1'],
    objectives: [
      'Factor quadratic expressions and locate roots accurately.',
      'Interpret vertex and intercept meaning in real-world models.',
    ],
    lessonSteps: [
      'Identify coefficients a, b, and c',
      'Factor or apply the quadratic formula',
      'Verify both roots in a mastery check',
    ],
    lessonContent: {
      overview: 'Solve ax^2 + bx + c = 0 by factoring or quadratic formula and verify roots via substitution.',
      keyExamples: ['x^2 - 5x + 6 = (x - 2)(x - 3) = 0 -> x = 2 or x = 3'],
      guidedSteps: ['Write in standard form = 0', 'Factor into two binomials', 'Set each factor to 0 and verify'],
    },
    assessmentCriteria: 'Student determines accurate roots and explains vertex behavior on two checks.',
    assessmentQuestions: [
      {
        id: 'sss-math-1-q1',
        prompt: 'What are the roots of x^2 - 7x + 12 = 0?',
        choices: ['x = 3 and x = 4', 'x = -3 and x = -4', 'x = 2 and x = 6'],
        expectedAnswer: 'x = 3 and x = 4',
        explanation: '(x - 3)(x - 4) = x^2 - 7x + 12, giving roots x = 3 and x = 4.',
      },
    ],
    nerdcReference: 'NERDC SSS 1–2 Mathematics (Quadratic Equations & Functions)',
    masteryPassThreshold: 85,
    coachingLanguage: 'english',
  },
  {
    id: 'sss-stem-1',
    levelBand: 'sss',
    levelLabel: 'SSS 1–3 · Grades 10–12',
    term: 'Term 1',
    subject: 'Physics & Quantitative Analysis',
    topic: 'Kinematics, Motion Graphs & Equations',
    subtopics: ['Velocity-time graph slope & area', 'Uniform acceleration (SUVAT)', 'SI unit consistency'],
    prerequisites: ['jss-alg-1', 'jss-sci-1'],
    objectives: [
      'Relate displacement, velocity, and acceleration using motion graphs.',
      'Apply SUVAT equations with consistent SI units.',
    ],
    lessonSteps: [
      'Interpret slope and area under a velocity-time graph',
      'Select the matching kinematic relation',
      'Compute a numerical velocity/distance problem',
    ],
    lessonContent: {
      overview: 'Analyze uniformly accelerated motion using v = u + at and v-t graph geometry.',
      keyExamples: ['Slope of v-t graph = acceleration', 'Area under v-t graph = displacement'],
      guidedSteps: ['List given quantities (u, v, a, t, s)', 'Check SI units (m, s, m/s)', 'Solve and interpret units'],
    },
    assessmentCriteria: 'Student computes kinematic quantities with correct units and graph interpretation.',
    assessmentQuestions: [
      {
        id: 'sss-stem-1-q1',
        prompt: 'A car starts from rest (u = 0) and accelerates at 3 m/s^2 for 4 s. What is its velocity?',
        choices: ['12 m/s', '7 m/s', '0.75 m/s'],
        expectedAnswer: '12 m/s',
        explanation: 'Using v = u + at = 0 + (3)(4) = 12 m/s.',
      },
    ],
    nerdcReference: 'NERDC SSS 1 Physics (Motion, Speed, Velocity & Rectilinear Acceleration)',
    masteryPassThreshold: 85,
    coachingLanguage: 'english',
  },
  {
    id: 'sss-essay-1',
    levelBand: 'sss',
    levelLabel: 'SSS 1–3 · Grades 10–12',
    term: 'Term 2',
    subject: 'Rhetoric & Exam Argumentation',
    topic: 'Thesis Claims & Evidence Synthesis',
    subtopics: ['Defensible thesis claims', 'Empirical evidence pairing', 'Rebutting counterarguments'],
    prerequisites: ['jss-eng-1'],
    objectives: [
      'Formulate a defensible thesis statement with counterargument awareness.',
      'Evaluate strength of evidence in persuasive passages.',
    ],
    lessonSteps: [
      'Refine a broad claim into a specific thesis',
      'Pair the claim with strong empirical reasoning',
      'Address a likely counterargument concisely',
    ],
    lessonContent: {
      overview: 'Construct senior secondary/WAEC-level argumentative theses backed by concrete evidence and rebuttal.',
      keyExamples: ['Claim + "because" reasoning + acknowledgment of a limitation'],
      guidedSteps: ['Narrow broad topic to a clear stance', 'Supply specific evidence', 'Address a counterargument'],
    },
    assessmentCriteria: 'Student produces a clear thesis and counterargument response meeting SSS rubric depth.',
    assessmentQuestions: [
      {
        id: 'sss-essay-1-q1',
        prompt: 'Which thesis statement is specific, arguable, and sets up reasoning?',
        choices: [
          'Expanding school science labs improves student inquiry because hands-on trials clarify abstract theory.',
          'Science is an important school subject.',
          'Many schools exist across the country.',
        ],
        expectedAnswer:
          'Expanding school science labs improves student inquiry because hands-on trials clarify abstract theory.',
        explanation: 'It takes a clear position and provides a specific causal mechanism ("because...").',
      },
    ],
    nerdcReference: 'NERDC SSS 1–3 English Language (Argumentative Essay & Critical Synthesis)',
    masteryPassThreshold: 85,
    coachingLanguage: 'english',
  },

  // World Languages Across Progression Bands
  {
    id: 'lang-fr-found',
    levelBand: 'primary',
    levelLabel: 'Nursery & Primary · French Foundations',
    term: 'Term 1',
    subject: 'French Language',
    topic: 'Bonjour & Everyday French Greetings',
    subtopics: ['Bonjour & Au revoir', 'Merci & S’il vous plaît', 'Numbers 1–10 in French'],
    prerequisites: ['Comfortable repeating short spoken syllables or tapping cards'],
    objectives: [
      'Greet politely using Bonjour, Merci, and Au revoir.',
      'Recognize and pronounce numbers 1–10 and common colors in French.',
    ],
    lessonSteps: [
      'Listen and repeat Bonjour and Merci',
      'Match French greetings to social situations',
      'Respond accurately in a short bilingual check',
    ],
    lessonContent: {
      overview: 'Learn warm everyday French greetings and numbers with clear pronunciation scaffolding.',
      keyExamples: ['Bonjour = Hello / Good morning', 'Merci = Thank you', 'Un, deux, trois = 1, 2, 3'],
      guidedSteps: ['Hear Coach Sunny speak the French phrase', 'Repeat aloud or tap the meaning', 'Complete a quick check'],
    },
    assessmentCriteria: 'Learner selects and uses target French greetings and vocabulary accurately in two turns.',
    assessmentQuestions: [
      {
        id: 'lang-fr-found-q1',
        prompt: 'How do you say "Thank you" politely in French?',
        choices: ['Merci', 'Bonjour', 'Au revoir'],
        expectedAnswer: 'Merci',
        explanation: '"Merci" means "Thank you" in French.',
      },
    ],
    nerdcReference: 'NERDC Primary French Language Foundations (Greetings & Everyday Numbers)',
    masteryPassThreshold: 70,
    coachingLanguage: 'french',
  },
  {
    id: 'lang-fr-bridge',
    levelBand: 'jss',
    levelLabel: 'Upper Primary / JSS / SSS · French Conversation',
    term: 'Term 2',
    subject: 'French Language',
    topic: 'French Introductions & Sentence Building',
    subtopics: ['Je m’appelle...', 'J’aime / Je n’aime pas', 'Classroom requests'],
    prerequisites: ['lang-fr-found'],
    objectives: [
      'Introduce oneself using Je m’appelle and J’aime.',
      'Construct short present-tense sentences accurately.',
    ],
    lessonSteps: [
      'Build an introduction sentence in French',
      'Practice polite classroom questions',
      'Complete a 2-part conversational mastery check',
    ],
    lessonContent: {
      overview: 'Move from single French words into full self-introductions and likes/dislikes.',
      keyExamples: ['Je m’appelle Epiphany.', 'J’aime les sciences.'],
      guidedSteps: ['Start with Je m’appelle + your name', 'Add what you like with J’aime', 'Check meaning in conversation'],
    },
    assessmentCriteria: 'Learner produces accurate French introduction phrases with correct meaning.',
    assessmentQuestions: [
      {
        id: 'lang-fr-bridge-q1',
        prompt: 'Which French phrase means "My name is..."?',
        choices: ['Je m’appelle...', 'Merci beaucoup', 'Au revoir'],
        expectedAnswer: 'Je m’appelle...',
        explanation: '"Je m’appelle..." translates to "My name is...".',
      },
    ],
    nerdcReference: 'NERDC JSS French Language (Self-Introduction & Simple Present Sentences)',
    masteryPassThreshold: 75,
    coachingLanguage: 'french',
  },
  {
    id: 'lang-es-found',
    levelBand: 'primary',
    levelLabel: 'Nursery & Primary · Spanish Foundations',
    term: 'Term 1',
    subject: 'Spanish Language',
    topic: 'Hola & Everyday Spanish Greetings',
    subtopics: ['Hola & Adiós', 'Gracias & Por favor', 'Uno, dos, tres counting'],
    prerequisites: ['Comfortable repeating short spoken syllables or tapping cards'],
    objectives: [
      'Greet warmly using Hola, Gracias, and Por favor.',
      'Count 1–10 and identify core colors and animals in Spanish.',
    ],
    lessonSteps: [
      'Hear and repeat Hola and Gracias',
      'Match Spanish words to English meanings',
      'Complete a quick Spanish comprehension check',
    ],
    lessonContent: {
      overview: 'Practice cheerful Spanish greetings, polite words, and counting 1–10.',
      keyExamples: ['Hola = Hello', 'Gracias = Thank you', 'Uno, dos, tres = 1, 2, 3'],
      guidedSteps: ['Listen to the Spanish word', 'Match it with its English meaning', 'Try speaking or tapping in a check'],
    },
    assessmentCriteria: 'Learner selects and translates target Spanish words accurately across two checks.',
    assessmentQuestions: [
      {
        id: 'lang-es-found-q1',
        prompt: 'What does "Gracias" mean in English?',
        choices: ['Thank you', 'Goodbye', 'Good morning'],
        expectedAnswer: 'Thank you',
        explanation: '"Gracias" means "Thank you" in Spanish.',
      },
    ],
    nerdcReference: 'Modern Languages Elective (Primary Spanish Foundations)',
    masteryPassThreshold: 70,
    coachingLanguage: 'spanish',
  },
  {
    id: 'lang-es-bridge',
    levelBand: 'jss',
    levelLabel: 'Upper Primary / JSS / SSS · Spanish Conversation',
    term: 'Term 2',
    subject: 'Spanish Language',
    topic: 'Spanish Introductions & Sentence Building',
    subtopics: ['Me llamo...', 'Me gusta...', 'Asking simple questions'],
    prerequisites: ['lang-es-found'],
    objectives: [
      'Introduce oneself using Me llamo and Me gusta.',
      'Ask and answer everyday questions in short Spanish sentences.',
    ],
    lessonSteps: [
      'Construct a personal introduction in Spanish',
      'Respond to a simple Spanish question',
      'Verify meaning and phrasing in a mastery check',
    ],
    lessonContent: {
      overview: 'Combine Me llamo and Me gusta into natural introductory Spanish conversation.',
      keyExamples: ['Me llamo Assumpta.', 'Me gusta leer libros.'],
      guidedSteps: ['Introduce yourself with Me llamo', 'Share an interest with Me gusta', 'Answer a check question'],
    },
    assessmentCriteria: 'Learner produces accurate Spanish introduction sentences with clear comprehension.',
    assessmentQuestions: [
      {
        id: 'lang-es-bridge-q1',
        prompt: 'How do you say "I like music" in Spanish?',
        choices: ['Me gusta la música.', 'Adiós, amigos.', 'Uno, dos, tres.'],
        expectedAnswer: 'Me gusta la música.',
        explanation: '"Me gusta..." expresses what you like in Spanish.',
      },
    ],
    nerdcReference: 'Modern Languages Elective (Secondary Spanish Conversation)',
    masteryPassThreshold: 75,
    coachingLanguage: 'spanish',
  },
];

export function inferLevelBandFromChild(
  child: Pick<ChildProfile, 'primaryLevel' | 'gradeLevel' | 'age'>
): LevelBand {
  const combined = `${child.primaryLevel} ${child.gradeLevel}`.toLowerCase();
  if (combined.includes('sss') || combined.includes('grade 10') || combined.includes('grade 11') || combined.includes('grade 12')) {
    return 'sss';
  }
  if (combined.includes('jss') || combined.includes('grade 7') || combined.includes('grade 8') || combined.includes('grade 9')) {
    return 'jss';
  }
  if (combined.includes('nursery') || combined.includes('pre-k') || combined.includes('kindergarten')) {
    return 'nursery';
  }
  if (combined.includes('adaptive') || combined.includes('personal growth')) {
    return 'adaptive';
  }
  if (combined.includes('primary') || combined.includes('grade')) {
    return 'primary';
  }
  if (child.age <= 4) return 'nursery';
  if (child.age <= 11) return 'primary';
  if (child.age <= 14) return 'jss';
  return 'sss';
}

export function getCatalogUnitsForBand(band: LevelBand): CurriculumUnit[] {
  const bandUnits = CURRICULUM_CATALOG.filter((u) => u.levelBand === band);
  const languageUnits = CURRICULUM_CATALOG.filter(
    (u) =>
      (u.coachingLanguage === 'french' || u.coachingLanguage === 'spanish') &&
      (band === 'jss' || band === 'sss'
        ? u.levelBand === 'jss'
        : u.levelBand === 'primary')
  );

  const seen = new Set<string>();
  const combined: CurriculumUnit[] = [];
  for (const unit of [...bandUnits, ...languageUnits]) {
    if (!seen.has(unit.id)) {
      seen.add(unit.id);
      combined.push(unit);
    }
  }
  return combined;
}

export function findCurriculumUnit(
  subject: string,
  topic: string,
  band?: LevelBand
): CurriculumUnit | undefined {
  const sLower = subject.trim().toLowerCase();
  const tLower = topic.trim().toLowerCase();

  const exact = CURRICULUM_CATALOG.find(
    (u) => u.subject.toLowerCase() === sLower && u.topic.toLowerCase() === tLower
  );
  if (exact) return exact;

  const byBandAndSubject = band
    ? CURRICULUM_CATALOG.find(
        (u) => u.levelBand === band && u.subject.toLowerCase() === sLower
      )
    : undefined;
  if (byBandAndSubject) return byBandAndSubject;

  return CURRICULUM_CATALOG.find((u) => u.subject.toLowerCase() === sLower);
}

export interface UnitMasteryProgress {
  unit: CurriculumUnit;
  status: MasteryStatus;
  bestScore: number;
  assessedSessions: number;
  practiceSessions: number;
}

const MASTERY_RANK: Record<MasteryStatus, number> = {
  not_assessed: 0,
  developing: 1,
  proficient: 2,
  mastered: 3,
};

export function computeChildMasteryProgress(
  child: Pick<ChildProfile, 'id' | 'primaryLevel' | 'gradeLevel' | 'age'>,
  sessions: CoachingSession[]
): UnitMasteryProgress[] {
  const band = inferLevelBandFromChild(child);
  const units = getCatalogUnitsForBand(band);
  const childSessions = sessions.filter((s) => s.childId === child.id);

  return units.map((unit) => {
    const matching = childSessions.filter(
      (s) =>
        s.curriculumUnitId === unit.id ||
        (s.subject.toLowerCase() === unit.subject.toLowerCase() &&
          s.topic.toLowerCase() === unit.topic.toLowerCase())
    );

    let bestStatus: MasteryStatus = 'not_assessed';
    let bestScore = 0;
    let assessedSessions = 0;

    for (const s of matching) {
      const status = s.masteryStatus ?? 'not_assessed';
      if (status !== 'not_assessed' || (s.assessmentTotalCount ?? 0) > 0) {
        assessedSessions += 1;
      }
      if (MASTERY_RANK[status] > MASTERY_RANK[bestStatus]) {
        bestStatus = status;
      }
      if (typeof s.masteryScore === 'number' && s.masteryScore > bestScore) {
        bestScore = s.masteryScore;
      }
    }

    return {
      unit,
      status: bestStatus,
      bestScore,
      assessedSessions,
      practiceSessions: matching.length,
    };
  });
}

export function computeThreeTierProgress(
  child: Pick<ChildProfile, 'id' | 'primaryLevel' | 'gradeLevel' | 'age' | 'starsEarned' | 'sessionsCompleted'>,
  sessions: CoachingSession[]
): ThreeTierProgressSummary {
  const progressList = computeChildMasteryProgress(child, sessions);
  const childSessions = sessions.filter((s) => s.childId === child.id);
  const understandingUnits = progressList.filter(
    (p) => p.status === 'proficient' || p.status === 'mastered'
  ).length;
  const masteredUnits = progressList.filter((p) => p.status === 'mastered').length;

  return {
    participationSessions: Math.max(child.sessionsCompleted, childSessions.length),
    effortStars: child.starsEarned,
    understandingUnits,
    masteredUnits,
    totalBandUnits: progressList.length,
  };
}

export interface RecommendedUnit {
  unit: CurriculumUnit;
  reason: string;
  priority: 'assessment_needed' | 'continue_mastery' | 'next_level';
}

export function getRecommendedNextUnits(
  child: Pick<ChildProfile, 'id' | 'primaryLevel' | 'gradeLevel' | 'age'>,
  sessions: CoachingSession[]
): RecommendedUnit[] {
  const progressList = computeChildMasteryProgress(child, sessions);
  const recommendations: RecommendedUnit[] = [];

  for (const item of progressList) {
    if (item.status === 'developing') {
      recommendations.push({
        unit: item.unit,
        reason: `Practiced (${item.bestScore}% check) — complete one more Mastery Check to reach Proficient.`,
        priority: 'continue_mastery',
      });
    } else if (item.status === 'not_assessed' && item.practiceSessions > 0) {
      recommendations.push({
        unit: item.unit,
        reason: 'Practiced conversationally, but no Mastery Check recorded yet.',
        priority: 'assessment_needed',
      });
    }
  }

  for (const item of progressList) {
    if (item.status === 'not_assessed' && item.practiceSessions === 0) {
      recommendations.push({
        unit: item.unit,
        reason: `${item.unit.term} objective ready to explore.`,
        priority: 'next_level',
      });
    }
  }

  if (recommendations.length === 0) {
    const band = inferLevelBandFromChild(child);
    const nextBand: LevelBand =
      band === 'nursery'
        ? 'primary'
        : band === 'primary' || band === 'adaptive'
          ? 'jss'
          : 'sss';
    const bridgeUnits = CURRICULUM_CATALOG.filter((u) => u.levelBand === nextBand).slice(0, 3);
    for (const unit of bridgeUnits) {
      recommendations.push({
        unit,
        reason: `Ready for next progression band (${unit.levelLabel}).`,
        priority: 'next_level',
      });
    }
  }

  return recommendations.slice(0, 4);
}
