import {
  ChildProfile,
  CoachingLanguage,
  CoachingSession,
  CurriculumAssessmentQuestion,
  CurriculumFramework,
  CurriculumUnit,
  LevelBand,
  MasteryStatus,
  StudioDeskMode,
  ThreeTierProgressSummary,
} from '../types';

export const CURRICULUM_CATALOG_VERSION = '2026.3';
export const CURRICULUM_SOURCE =
  'Multi-Framework Aligned (NERDC, UK National, US Common Core, IB) + Heritage & World Languages';

export const CURRICULUM_FRAMEWORK_OPTIONS: Array<{
  id: CurriculumFramework;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'nerdc',
    label: 'Nigeria · NERDC / WAEC / BECE',
    shortLabel: 'NERDC / WAEC',
    description: 'Primary 1–6, JSS 1–3 (BECE), and SSS 1–3 (WAEC/NECO) alignment.',
  },
  {
    id: 'uk',
    label: 'UK National Curriculum · GCSE / KS1–4',
    shortLabel: 'UK National / GCSE',
    description: 'Reception, Key Stages 1–4, and IGCSE/GCSE mastery alignment.',
  },
  {
    id: 'us',
    label: 'US Common Core · K–12 / SAT',
    shortLabel: 'Common Core / SAT',
    description: 'Pre-K to Grade 12 CCSS, NGSS science inquiry, and SAT readiness.',
  },
  {
    id: 'ib',
    label: 'International Baccalaureate (PYP / MYP / DP)',
    shortLabel: 'IB PYP / MYP / DP',
    description: 'Concept-driven transdisciplinary inquiry and global contexts.',
  },
];

export const COACHING_LANGUAGE_OPTIONS: Array<{
  id: CoachingLanguage;
  label: string;
  nativeGreeting: string;
  subjectName: string;
}> = [
  { id: 'english', label: 'English', nativeGreeting: 'Hello', subjectName: 'Everyday Words & Reading' },
  { id: 'french', label: 'French', nativeGreeting: 'Bonjour', subjectName: 'French Language' },
  { id: 'spanish', label: 'Spanish', nativeGreeting: 'Hola', subjectName: 'Spanish Language' },
  { id: 'yoruba', label: 'Yorùbá', nativeGreeting: 'Ẹ kú àárọ̀', subjectName: 'Yoruba Language' },
  { id: 'igbo', label: 'Igbo', nativeGreeting: 'Ụtụtụ ọma', subjectName: 'Igbo Language' },
  { id: 'hausa', label: 'Hausa', nativeGreeting: 'Sannu', subjectName: 'Hausa Language' },
  { id: 'swahili', label: 'Swahili', nativeGreeting: 'Habari', subjectName: 'Swahili Language' },
  { id: 'mandarin', label: 'Mandarin', nativeGreeting: 'Nǐ hǎo', subjectName: 'Mandarin Language' },
  { id: 'arabic', label: 'Arabic', nativeGreeting: 'Marḥaban', subjectName: 'Arabic Language' },
];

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
      keyExamples: ['The dog runs.', 'Ada drinks water.', 'I like mangoes.'],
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
      {
        id: 'adp-words-1-q3',
        prompt: 'Which word names a person or thing in: "Sister pours cool water"?',
        choices: ['Sister', 'pours', 'cool'],
        expectedAnswer: 'Sister',
        explanation: '"Sister" is the naming word (noun) telling us who is doing the action.',
      },
      {
        id: 'adp-words-1-q4',
        prompt: 'Finish this polite request: "Please ____ me the blue cup."',
        choices: ['pass', 'chair', 'quietly'],
        expectedAnswer: 'pass',
        explanation: '"Pass" is the action word that completes the polite sentence.',
      },
      {
        id: 'adp-words-1-q5',
        prompt: 'Choose the sentence with a clear who and action:',
        choices: ['The puppy sleeps calmly.', 'Under the red chair', 'Warm morning sun'],
        expectedAnswer: 'The puppy sleeps calmly.',
        explanation: 'It tells who (the puppy) and what it does (sleeps calmly).',
      },
    ],
    nerdcReference: 'Individualized Functional Literacy & Communication Accommodation Track',
    frameworkAlignments: {
      nerdc: 'Individualized Functional Literacy & Communication Track',
      uk: 'SEND & Key Stage 1 Sentence Foundations',
      us: 'CCSS.ELA-LITERACY.L.1.1 Functional Sentence Building',
      ib: 'IB PYP Personal Language Communication',
    },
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
      {
        id: 'adp-math-1-q2',
        prompt: 'A pencil costs 5 coins and an eraser costs 3 coins. How many coins do both cost together?',
        choices: ['8 coins', '2 coins', '15 coins'],
        expectedAnswer: '8 coins',
        explanation: '5 + 3 = 8 coins altogether.',
      },
      {
        id: 'adp-math-1-q3',
        prompt: 'A banana snack is 8 coins. You hand over 12 coins. What is your change?',
        choices: ['4 coins', '2 coins', '20 coins'],
        expectedAnswer: '4 coins',
        explanation: 'Count up from 8: 9, 10, 11, 12 — that is 4 coins back.',
      },
      {
        id: 'adp-math-1-q4',
        prompt: 'You have 15 coins and buy a notebook for 10 coins. How many coins remain?',
        choices: ['5 coins', '10 coins', '25 coins'],
        expectedAnswer: '5 coins',
        explanation: '15 take away 10 leaves 5 coins.',
      },
      {
        id: 'adp-math-1-q5',
        prompt: 'Two oranges cost 4 coins each. How much do you pay for both oranges?',
        choices: ['8 coins', '6 coins', '2 coins'],
        expectedAnswer: '8 coins',
        explanation: '4 coins + 4 coins = 8 coins total.',
      },
    ],
    nerdcReference: 'Functional Numeracy & Everyday Life Skills Accommodation Track',
    frameworkAlignments: {
      nerdc: 'Functional Numeracy & Everyday Life Skills Track',
      uk: 'KS1/KS2 Practical Money & Change Fluency',
      us: 'CCSS.MATH.2.MD.C.8 Everyday Money & Word Problems',
      ib: 'IB PYP Functional Numeracy Application',
    },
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
      {
        id: 'adp-speak-1-q2',
        prompt: 'Which phrase is a helpful way to ask a friend to repeat calmly?',
        choices: ['Could you say that again please?', 'Talk faster now.', 'Never mind.'],
        expectedAnswer: 'Could you say that again please?',
        explanation: 'Polite turn-taking keeps conversations calm and clear.',
      },
      {
        id: 'adp-speak-1-q3',
        prompt: 'Which sentence shares a reason for liking soccer?',
        choices: ['I enjoy soccer because running with friends is fun.', 'Soccer ball.', 'Blue shoes.'],
        expectedAnswer: 'I enjoy soccer because running with friends is fun.',
        explanation: 'It names the activity (soccer) and explains why (running with friends is fun).',
      },
      {
        id: 'adp-speak-1-q4',
        prompt: 'If someone asks "What did you eat for breakfast?", which reply is clearest?',
        choices: ['I ate warm oats and banana.', 'Because yellow.', 'Kitchen table.'],
        expectedAnswer: 'I ate warm oats and banana.',
        explanation: 'It directly answers the question in one complete sentence.',
      },
      {
        id: 'adp-speak-1-q5',
        prompt: 'Which linking word connects your choice with a reason?',
        choices: ['because', 'purple', 'pencil'],
        expectedAnswer: 'because',
        explanation: '"Because" introduces the reason behind your choice.',
      },
    ],
    nerdcReference: 'Expressive Communication & Confidence Building Track',
    frameworkAlignments: {
      nerdc: 'Expressive Communication & Confidence Building Track',
      uk: 'UK Spoken Language & Turn-Taking Foundations',
      us: 'CCSS.ELA-LITERACY.SL.1.4 Expressive Speaking',
      ib: 'IB PYP Oral Expression & Reflection',
    },
    masteryPassThreshold: 70,
    coachingLanguage: 'english',
  },

  // Nursery Units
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
      {
        id: 'nur-colors-1-q2',
        prompt: 'What color is a shiny sweet strawberry or red apple?',
        choices: ['Red', 'Yellow', 'Blue'],
        expectedAnswer: 'Red',
        explanation: 'Strawberries and red apples are bright red!',
      },
      {
        id: 'nur-colors-1-q3',
        prompt: 'Look outside on a sunny day. What color is the clear sky?',
        choices: ['Blue', 'Green', 'Red'],
        expectedAnswer: 'Blue',
        explanation: 'A sunny sky is bright blue!',
      },
      {
        id: 'nur-colors-1-q4',
        prompt: 'What color are fresh leaves growing on a tree?',
        choices: ['Green', 'Yellow', 'Blue'],
        expectedAnswer: 'Green',
        explanation: 'Healthy leaves on a tree are green!',
      },
      {
        id: 'nur-colors-1-q5',
        prompt: 'Which shape is completely round like a wheel or a ball?',
        choices: ['Circle', 'Square', 'Star'],
        expectedAnswer: 'Circle',
        explanation: 'A circle is completely round with no sharp corners.',
      },
    ],
    nerdcReference: 'School-Level Early Years Label (ECCDE Developmental Play Alignment)',
    frameworkAlignments: {
      nerdc: 'ECCDE Early Years Colors & Shapes Play',
      uk: 'EYFS Reception · Understanding Shapes & Colors',
      us: 'Pre-K Head Start · Geometry & Visual Discrimination',
      ib: 'IB PYP Early Years Visual Inquiry',
    },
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
      {
        id: 'nur-count-1-q2',
        prompt: 'Count the apples: 🍎 🍎 🍎. How many apples?',
        choices: ['3', '5', '1'],
        expectedAnswer: '3',
        explanation: 'One, two, three — there are 3 apples!',
      },
      {
        id: 'nur-count-1-q3',
        prompt: 'How many fingers are on one open hand (including your thumb)?',
        choices: ['5', '3', '2'],
        expectedAnswer: '5',
        explanation: 'Count 1, 2, 3, 4, 5 fingers on one hand!',
      },
      {
        id: 'nur-count-1-q4',
        prompt: 'What number comes right after 2 when we count 1, 2, ___?',
        choices: ['3', '5', '1'],
        expectedAnswer: '3',
        explanation: 'After 1 and 2 comes 3!',
      },
      {
        id: 'nur-count-1-q5',
        prompt: 'You have 2 toy blocks and get 1 more block. How many blocks now?',
        choices: ['3', '2', '5'],
        expectedAnswer: '3',
        explanation: '2 plus 1 more makes 3 blocks!',
      },
    ],
    nerdcReference: 'School-Level Early Years Label (ECCDE Early Numeracy Play)',
    frameworkAlignments: {
      nerdc: 'ECCDE Early Numeracy · Counting 1–5',
      uk: 'EYFS Reception · Early Number Cardinality',
      us: 'CCSS.MATH.K.CC.B.4 Counting & Cardinality',
      ib: 'IB PYP Early Years Number Exploration',
    },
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
      {
        id: 'nur-animals-1-q2',
        prompt: 'Which little yellow bird splashes in a pond and says "Quack"?',
        choices: ['Duck', 'Lion', 'Cow'],
        expectedAnswer: 'Duck',
        explanation: 'A duck splashes and says "Quack, quack!"',
      },
      {
        id: 'nur-animals-1-q3',
        prompt: 'Which wild cat has a fuzzy mane and gives a loud "Roar"?',
        choices: ['Lion', 'Duck', 'Mouse'],
        expectedAnswer: 'Lion',
        explanation: 'A lion gives a big "Roar!"',
      },
      {
        id: 'nur-animals-1-q4',
        prompt: 'Which animal is much bigger: an elephant or a tiny mouse?',
        choices: ['Elephant', 'Mouse', 'Bee'],
        expectedAnswer: 'Elephant',
        explanation: 'An elephant is huge compared to a tiny mouse!',
      },
      {
        id: 'nur-animals-1-q5',
        prompt: 'Which animal lives underwater and swims with fins?',
        choices: ['Fish', 'Cow', 'Lion'],
        expectedAnswer: 'Fish',
        explanation: 'Fish swim happily underwater using fins.',
      },
    ],
    nerdcReference: 'School-Level Early Years Label (ECCDE Discovery Play)',
    frameworkAlignments: {
      nerdc: 'ECCDE Early Years Discovery & Nature Play',
      uk: 'EYFS Understanding the World · Animals',
      us: 'Pre-K NGSS · Living Things & Animal Sounds',
      ib: 'IB PYP Early Years Sharing the Planet',
    },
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
      {
        id: 'pri-phonics-1-q2',
        prompt: 'Which word has the short /a/ sound like "bag"?',
        choices: ['cat', 'pen', 'pin'],
        expectedAnswer: 'cat',
        explanation: '"Cat" and "bag" share the short /a/ sound in the middle.',
      },
      {
        id: 'pri-phonics-1-q3',
        prompt: 'Blend the three sounds /s/ - /i/ - /t/. Which word do they make?',
        choices: ['sit', 'sat', 'set'],
        expectedAnswer: 'sit',
        explanation: 'Putting s + i + t together makes the word "sit".',
      },
      {
        id: 'pri-phonics-1-q4',
        prompt: 'Which word rhymes with "hat" and shares the /a/ vowel sound?',
        choices: ['mat', 'met', 'mit'],
        expectedAnswer: 'mat',
        explanation: '"Hat" and "mat" both end in "-at" with short /a/.',
      },
      {
        id: 'pri-phonics-1-q5',
        prompt: 'Which word has the short /i/ sound like "fish"?',
        choices: ['pin', 'pan', 'pen'],
        expectedAnswer: 'pin',
        explanation: '"Pin" has the short /i/ sound in the middle.',
      },
    ],
    nerdcReference: 'NERDC Primary 1–2 English Studies (Phonics & Phonemic Awareness)',
    frameworkAlignments: {
      nerdc: 'NERDC Primary 1–2 English Studies · Phonics & Blending',
      uk: 'UK Key Stage 1 · Letters & Sounds Phonics Screening',
      us: 'CCSS.ELA-LITERACY.RF.1.2 Phonological Awareness',
      ib: 'IB PYP Phase 1–2 Word & Sound Patterns',
    },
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
      {
        id: 'pri-sums-1-q2',
        prompt: 'What number makes 10 when added to 7? (7 + ___ = 10)',
        choices: ['3', '4', '2'],
        expectedAnswer: '3',
        explanation: '7 and 3 are number bonds that make 10.',
      },
      {
        id: 'pri-sums-1-q3',
        prompt: 'What is 4 + 4?',
        choices: ['8', '6', '9'],
        expectedAnswer: '8',
        explanation: 'Double 4 equals 8.',
      },
      {
        id: 'pri-sums-1-q4',
        prompt: 'There are 5 red birds and 2 blue birds on a branch. How many birds in all?',
        choices: ['7', '6', '8'],
        expectedAnswer: '7',
        explanation: 'Start at 5 and count on two more: 6, 7.',
      },
      {
        id: 'pri-sums-1-q5',
        prompt: 'You have 9 blocks and put 2 blocks away. How many blocks are left?',
        choices: ['7', '10', '6'],
        expectedAnswer: '7',
        explanation: '9 minus 2 equals 7 blocks left.',
      },
    ],
    nerdcReference: 'NERDC Primary 1 Mathematics (Whole Numbers & Addition within 10)',
    frameworkAlignments: {
      nerdc: 'NERDC Primary 1 Mathematics · Whole Numbers & Addition',
      uk: 'UK Year 1 Maths · Number Bonds to 10',
      us: 'CCSS.MATH.1.OA.C.6 Addition & Subtraction within 10',
      ib: 'IB PYP Phase 1 Number Operations',
    },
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
      {
        id: 'pri-mult-2-q2',
        prompt: 'Skip count by 2s six times (6 x 2). What is the product?',
        choices: ['12', '8', '10'],
        expectedAnswer: '12',
        explanation: '2, 4, 6, 8, 10, 12 gives 12.',
      },
      {
        id: 'pri-mult-2-q3',
        prompt: 'There are 3 boxes with 10 crayons in each box. How many crayons altogether?',
        choices: ['30', '13', '20'],
        expectedAnswer: '30',
        explanation: '3 groups of 10 = 10 + 10 + 10 = 30 crayons.',
      },
      {
        id: 'pri-mult-2-q4',
        prompt: 'Share 12 stickers equally between 2 friends. How many stickers does each friend get?',
        choices: ['6', '4', '10'],
        expectedAnswer: '6',
        explanation: '12 divided into 2 equal groups gives 6 stickers each (2 x 6 = 12).',
      },
      {
        id: 'pri-mult-2-q5',
        prompt: 'Which multiplication sentence matches 5 + 5 + 5?',
        choices: ['3 x 5', '5 x 5', '3 + 5'],
        expectedAnswer: '3 x 5',
        explanation: 'Adding 5 three times is 3 groups of 5, written 3 x 5.',
      },
    ],
    nerdcReference: 'NERDC Primary 2–3 Mathematics (Multiplication as Repeated Addition)',
    frameworkAlignments: {
      nerdc: 'NERDC Primary 2–3 Mathematics · Multiplication & Grouping',
      uk: 'UK Year 2/3 Maths · 2, 5, and 10 Times Tables',
      us: 'CCSS.MATH.3.OA.A.1 Equal Groups & Multiplication',
      ib: 'IB PYP Pattern & Multiplication Inquiry',
    },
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
      {
        id: 'pri-frac-4-q2',
        prompt: 'What is 1/2 + 1/4?',
        choices: ['3/4', '2/6', '1/4'],
        expectedAnswer: '3/4',
        explanation: 'Convert 1/2 to 2/4, then 2/4 + 1/4 = 3/4.',
      },
      {
        id: 'pri-frac-4-q3',
        prompt: 'Which fraction is equivalent to 2/6 when simplified?',
        choices: ['1/3', '1/2', '2/3'],
        expectedAnswer: '1/3',
        explanation: 'Divide numerator and denominator of 2/6 by 2 to get 1/3.',
      },
      {
        id: 'pri-frac-4-q4',
        prompt: 'You ate 2/5 of a bread loaf and your sister ate 1/5. How much of the loaf was eaten?',
        choices: ['3/5', '3/10', '1/5'],
        expectedAnswer: '3/5',
        explanation: 'With matching denominators, add numerators: 2/5 + 1/5 = 3/5.',
      },
      {
        id: 'pri-frac-4-q5',
        prompt: 'How many quarters (1/4 pieces) make one whole pizza?',
        choices: ['4', '2', '8'],
        expectedAnswer: '4',
        explanation: '4/4 equals 1 whole pizza.',
      },
    ],
    nerdcReference: 'NERDC Primary 4–5 Mathematics (Fractions, Equivalence & Operations)',
    frameworkAlignments: {
      nerdc: 'NERDC Primary 4–5 Mathematics · Fractions & Equivalence',
      uk: 'UK Key Stage 2 Year 4/5 · Equivalent Fractions & Addition',
      us: 'CCSS.MATH.4.NF.A.1 & 5.NF.A.1 Fractions',
      ib: 'IB PYP Part-Whole Reasoning',
    },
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
      {
        id: 'pri-sci-4-q2',
        prompt: 'Which state of matter keeps BOTH its own fixed shape and fixed volume?',
        choices: ['Solid', 'Liquid', 'Gas'],
        expectedAnswer: 'Solid',
        explanation: 'Solids hold a fixed shape and volume because particles are packed tightly.',
      },
      {
        id: 'pri-sci-4-q3',
        prompt: 'Wet clothes dry on a sunny washing line because liquid water changes into vapor. What is this called?',
        choices: ['Evaporation', 'Freezing', 'Condensation'],
        expectedAnswer: 'Evaporation',
        explanation: 'Sun heat turns liquid water into invisible water vapor by evaporation.',
      },
      {
        id: 'pri-sci-4-q4',
        prompt: 'What happens when liquid water is cooled to 0°C inside a freezer?',
        choices: ['It freezes into solid ice', 'It evaporates into steam', 'It stays a gas'],
        expectedAnswer: 'It freezes into solid ice',
        explanation: 'Removing heat at 0°C causes water to freeze into solid ice.',
      },
      {
        id: 'pri-sci-4-q5',
        prompt: 'Why does a liquid take the shape of whatever cup you pour it into?',
        choices: ['Its particles can slide past one another', 'It has no mass', 'It always floats in air'],
        expectedAnswer: 'Its particles can slide past one another',
        explanation: 'Liquid particles flow past each other while keeping a fixed volume.',
      },
    ],
    nerdcReference: 'NERDC Primary 4–5 Basic Science & Technology (Changes Around Us & Matter)',
    frameworkAlignments: {
      nerdc: 'NERDC Primary 4–5 Basic Science · States of Matter',
      uk: 'UK KS2 Year 4 Science · States of Matter',
      us: 'NGSS 5-PS1-1 Structure & Properties of Matter',
      ib: 'IB PYP How the World Works · Matter & Heat',
    },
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
      {
        id: 'pri-reason-4-q2',
        prompt: 'Complete the analogy: Doctor is to Hospital as Teacher is to ___.',
        choices: ['School', 'Market', 'Airplane'],
        expectedAnswer: 'School',
        explanation: 'A doctor works in a hospital; a teacher works in a school.',
      },
      {
        id: 'pri-reason-4-q3',
        prompt: 'Find the next number in this doubling sequence: 3, 6, 12, 24, ___?',
        choices: ['48', '36', '30'],
        expectedAnswer: '48',
        explanation: 'Each term doubles (x2), so 24 x 2 = 48.',
      },
      {
        id: 'pri-reason-4-q4',
        prompt: 'Which word is the ODD one out? Mango, Orange, Banana, Chair',
        choices: ['Chair', 'Mango', 'Orange'],
        expectedAnswer: 'Chair',
        explanation: 'Mango, orange, and banana are fruits, while a chair is furniture.',
      },
      {
        id: 'pri-reason-4-q5',
        prompt: 'Book : Read :: Fork : ___',
        choices: ['Eat', 'Sleep', 'Drive'],
        expectedAnswer: 'Eat',
        explanation: 'You use a book to read and a fork to eat.',
      },
    ],
    nerdcReference: 'Primary 4–6 Quantitative & Verbal Reasoning (Secondary Entrance Readiness)',
    frameworkAlignments: {
      nerdc: 'Primary 4–6 Common Entrance Quantitative & Verbal Reasoning',
      uk: 'UK 11+ / KS2 Reasoning & Number Sequences',
      us: 'CCSS.MATH.4.OA.C.5 Pattern & Analogy Logic',
      ib: 'IB PYP Logical Systems & Relationships',
    },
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
      {
        id: 'jss-alg-1-q2',
        prompt: 'Solve for y: 2y + 7 = 19',
        choices: ['y = 6', 'y = 13', 'y = 5'],
        expectedAnswer: 'y = 6',
        explanation: 'Subtract 7 to get 2y = 12, then divide by 2 so y = 6.',
      },
      {
        id: 'jss-alg-1-q3',
        prompt: 'Solve for n: n / 4 + 2 = 5',
        choices: ['n = 12', 'n = 3', 'n = 28'],
        expectedAnswer: 'n = 12',
        explanation: 'Subtract 2 to get n / 4 = 3, then multiply by 4 so n = 12.',
      },
      {
        id: 'jss-alg-1-q4',
        prompt: 'Five times a number minus 3 equals 22. Which equation represents this?',
        choices: ['5x - 3 = 22', '5x + 3 = 22', 'x / 5 - 3 = 22'],
        expectedAnswer: '5x - 3 = 22',
        explanation: '"Five times a number" is 5x, and "minus 3 equals 22" gives 5x - 3 = 22.',
      },
      {
        id: 'jss-alg-1-q5',
        prompt: 'Solve for x: 4x + 1 = 2x + 9',
        choices: ['x = 4', 'x = 5', 'x = 8'],
        expectedAnswer: 'x = 4',
        explanation: 'Subtract 2x and 1 from both sides: 2x = 8, so x = 4.',
      },
    ],
    nerdcReference: 'NERDC JSS 1–2 Mathematics (Simple Equations in One Variable)',
    frameworkAlignments: {
      nerdc: 'NERDC JSS 1–2 Mathematics · BECE Simple Equations',
      uk: 'UK Key Stage 3 Maths · Solving Linear Equations',
      us: 'CCSS.MATH.7.EE.B.4 Linear Equations',
      ib: 'IB MYP Mathematics · Algebraic Balancing',
    },
    examTags: ['BECE', 'KS3', 'CCSS'],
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
      {
        id: 'jss-sci-1-q2',
        prompt: 'What happens to two bulbs wired in a single series loop if one bulb burns out?',
        choices: ['Both bulbs go out because the circuit is broken', 'The second bulb shines twice as bright', 'Only the first bulb goes out'],
        expectedAnswer: 'Both bulbs go out because the circuit is broken',
        explanation: 'In a series circuit there is only one path, so any break stops current everywhere.',
      },
      {
        id: 'jss-sci-1-q3',
        prompt: 'Which type of energy does a stretched rubber band or book on a high shelf store?',
        choices: ['Potential energy', 'Sound energy', 'Thermal energy'],
        expectedAnswer: 'Potential energy',
        explanation: 'Stored energy due to position or stretch is potential energy.',
      },
      {
        id: 'jss-sci-1-q4',
        prompt: 'Which material conducts electricity well to close a circuit?',
        choices: ['Copper wire', 'Dry wooden stick', 'Rubber eraser'],
        expectedAnswer: 'Copper wire',
        explanation: 'Metals such as copper are electrical conductors; dry wood and rubber are insulators.',
      },
      {
        id: 'jss-sci-1-q5',
        prompt: 'As a ball rolls faster down a hill, its potential energy converts mainly into:',
        choices: ['Kinetic energy', 'Nuclear energy', 'Chemical energy'],
        expectedAnswer: 'Kinetic energy',
        explanation: 'Energy of motion is kinetic energy.',
      },
    ],
    nerdcReference: 'NERDC JSS 1–3 Basic Science (Energy, Work & Simple Electric Circuits)',
    frameworkAlignments: {
      nerdc: 'NERDC JSS 1–3 Basic Science · BECE Energy & Circuits',
      uk: 'UK Key Stage 3 Physics · Energy Transfers & Circuits',
      us: 'NGSS MS-PS3-5 Energy Conservation & Circuits',
      ib: 'IB MYP Sciences · Energy & Systems',
    },
    examTags: ['BECE', 'KS3', 'NGSS'],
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
      {
        id: 'jss-eng-1-q2',
        prompt: 'A passage reads: "Ada tucked her dripping umbrella inside the doorway and shook raindrops off her coat." What can you infer?',
        choices: ['It was raining outside.', 'It was a dry desert afternoon.', 'Ada was leaving for the beach.'],
        expectedAnswer: 'It was raining outside.',
        explanation: '"Dripping umbrella" and "raindrops off her coat" provide direct textual clues.',
      },
      {
        id: 'jss-eng-1-q3',
        prompt: 'Which word best describes a speaker who writes calmly using facts, dates, and research studies?',
        choices: ['Analytical and objective', 'Furious and panicked', 'Playful and silly'],
        expectedAnswer: 'Analytical and objective',
        explanation: 'Relying on facts and studies reflects an analytical, objective tone.',
      },
      {
        id: 'jss-eng-1-q4',
        prompt: 'What should NEVER appear inside an objective summary of an informational article?',
        choices: ['Your personal feelings about whether you liked it', 'The central main idea', 'Key supporting facts'],
        expectedAnswer: 'Your personal feelings about whether you liked it',
        explanation: 'Objective summaries exclude personal judgments and focus strictly on text facts.',
      },
      {
        id: 'jss-eng-1-q5',
        prompt: 'If a narrator keeps checking the clock every two minutes while tapping her foot, what mood is implied?',
        choices: ['Anxious or impatient', 'Deeply sleepy', 'Bored and relaxed'],
        expectedAnswer: 'Anxious or impatient',
        explanation: 'Repeatedly checking a clock and tapping a foot signals impatience or anxiety.',
      },
    ],
    nerdcReference: 'NERDC JSS 1–3 English Studies (Comprehension, Inference & Summary)',
    frameworkAlignments: {
      nerdc: 'NERDC JSS 1–3 English Studies · BECE Comprehension & Summary',
      uk: 'UK Key Stage 3 English · Inference & Textual Evidence',
      us: 'CCSS.ELA-LITERACY.RI.8.2 Objective Summary & Inference',
      ib: 'IB MYP Language & Literature · Critical Reading',
    },
    examTags: ['BECE', 'KS3'],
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
      {
        id: 'sss-math-1-q2',
        prompt: 'Factorize completely: x^2 - 9 = 0',
        choices: ['x = 3 and x = -3', 'x = 9 only', 'x = 3 only'],
        expectedAnswer: 'x = 3 and x = -3',
        explanation: 'Difference of two squares: (x - 3)(x + 3) = 0 gives x = 3 and x = -3.',
      },
      {
        id: 'sss-math-1-q3',
        prompt: 'For f(x) = (x - 2)^2 + 5, what are the coordinates of the vertex (minimum point)?',
        choices: ['(2, 5)', '(-2, 5)', '(2, -5)'],
        expectedAnswer: '(2, 5)',
        explanation: 'In vertex form a(x - h)^2 + k, the vertex is (h, k) = (2, 5).',
      },
      {
        id: 'sss-math-1-q4',
        prompt: 'What does the discriminant b^2 - 4ac > 0 tell you about a quadratic equation?',
        choices: ['Two distinct real roots', 'No real roots', 'One repeated root'],
        expectedAnswer: 'Two distinct real roots',
        explanation: 'A positive discriminant means the parabola crosses the x-axis at two distinct real roots.',
      },
      {
        id: 'sss-math-1-q5',
        prompt: 'Solve for x: x^2 + 5x + 6 = 0',
        choices: ['x = -2 and x = -3', 'x = 2 and x = 3', 'x = -1 and x = -6'],
        expectedAnswer: 'x = -2 and x = -3',
        explanation: '(x + 2)(x + 3) = 0 implies x = -2 and x = -3.',
      },
    ],
    nerdcReference: 'NERDC SSS 1–2 Mathematics (Quadratic Equations & Functions)',
    frameworkAlignments: {
      nerdc: 'NERDC SSS 1–2 Mathematics · WAEC Quadratics',
      uk: 'UK GCSE / IGCSE Mathematics · Quadratic Functions',
      us: 'CCSS.MATH.HSA.REI.B.4 & SAT Heart of Algebra / Passport',
      ib: 'IB DP / MYP Extended · Quadratic Modeling',
    },
    examTags: ['WAEC', 'IGCSE', 'SAT'],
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
      {
        id: 'sss-stem-1-q2',
        prompt: 'On a velocity-time (v-t) graph, what physical quantity does the gradient (slope) represent?',
        choices: ['Acceleration', 'Displacement', 'Mass'],
        expectedAnswer: 'Acceleration',
        explanation: 'Gradient = change in velocity / change in time = acceleration.',
      },
      {
        id: 'sss-stem-1-q3',
        prompt: 'What physical quantity does the area beneath a velocity-time (v-t) graph represent?',
        choices: ['Displacement', 'Acceleration', 'Force'],
        expectedAnswer: 'Displacement',
        explanation: 'Area = velocity x time = displacement covered.',
      },
      {
        id: 'sss-stem-1-q4',
        prompt: 'An object starts from rest (u = 0) with acceleration a = 2 m/s^2 for t = 5 s. Find displacement s using s = ut + 0.5 a t^2.',
        choices: ['25 m', '10 m', '50 m'],
        expectedAnswer: '25 m',
        explanation: 's = 0 + 0.5(2)(5^2) = 25 m.',
      },
      {
        id: 'sss-stem-1-q5',
        prompt: 'If a velocity-time line is completely flat and horizontal at v = 10 m/s, what is the acceleration?',
        choices: ['0 m/s^2', '10 m/s^2', '5 m/s^2'],
        expectedAnswer: '0 m/s^2',
        explanation: 'Constant velocity has zero slope, so acceleration is 0 m/s^2.',
      },
    ],
    nerdcReference: 'NERDC SSS 1 Physics (Motion, Speed, Velocity & Rectilinear Acceleration)',
    frameworkAlignments: {
      nerdc: 'NERDC SSS 1 Physics · WAEC Kinematics & SUVAT',
      uk: 'UK GCSE / A-Level Physics · Motion Graphs & Kinematics',
      us: 'NGSS HS-PS2-1 & AP Physics 1 Kinematics',
      ib: 'IB DP Physics Topic 2 · Mechanics & Motion',
    },
    examTags: ['WAEC', 'IGCSE', 'SAT'],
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
      {
        id: 'sss-essay-1-q2',
        prompt: 'Why should an exam essay acknowledge a thoughtful counterargument?',
        choices: [
          'It demonstrates fair synthesis and strengthens your rebuttal.',
          'It proves your original thesis is wrong.',
          'It lets you skip providing evidence.',
        ],
        expectedAnswer: 'It demonstrates fair synthesis and strengthens your rebuttal.',
        explanation: 'Addressing an objection directly makes an argument nuanced and convincing.',
      },
      {
        id: 'sss-essay-1-q3',
        prompt: 'Which form of evidence carries the strongest weight in an analytical policy essay?',
        choices: [
          'Peer-reviewed data or documented longitudinal outcomes',
          'A single vague rumor heard online',
          'Repeating the same claim loudly',
        ],
        expectedAnswer: 'Peer-reviewed data or documented longitudinal outcomes',
        explanation: 'Verifiable empirical evidence grounds claims credibly.',
      },
      {
        id: 'sss-essay-1-q4',
        prompt: 'Which transition signals an effective rebuttal after conceding a minor point?',
        choices: ['Nevertheless, long-term data indicates...', 'In conclusion, pizza...', 'First of all, earlier...'],
        expectedAnswer: 'Nevertheless, long-term data indicates...',
        explanation: '"Nevertheless" smoothly pivots from concession back to your primary claim.',
      },
      {
        id: 'sss-essay-1-q5',
        prompt: 'A strong concluding paragraph in an argumentative essay should:',
        choices: [
          'Synthesize key implications without merely copying the introduction word for word',
          'Introduce three unrelated brand-new topics',
          'Apologize for writing the essay',
        ],
        expectedAnswer: 'Synthesize key implications without merely copying the introduction word for word',
        explanation: 'Conclusions elevate the thesis by showing why the argument matters.',
      },
    ],
    nerdcReference: 'NERDC SSS 1–3 English Language (Argumentative Essay & Critical Synthesis)',
    frameworkAlignments: {
      nerdc: 'NERDC SSS 1–3 English · WAEC Argumentative Essay',
      uk: 'UK GCSE / A-Level English · Persuasive Rhetoric',
      us: 'CCSS.ELA-LITERACY.W.11-12.1 & SAT Evidence-Based Writing',
      ib: 'IB DP Extended / Language A · Critical Synthesis',
    },
    examTags: ['WAEC', 'IGCSE', 'SAT'],
    masteryPassThreshold: 85,
    coachingLanguage: 'english',
  },

  // World & Heritage Languages Across Progression Bands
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
      {
        id: 'lang-fr-found-q2',
        prompt: 'How do you say "Hello" or "Good morning" in French?',
        choices: ['Bonjour', 'Merci', 'Deux'],
        expectedAnswer: 'Bonjour',
        explanation: '"Bonjour" is used to say Hello / Good morning.',
      },
      {
        id: 'lang-fr-found-q3',
        prompt: 'How do you say "Goodbye" when waving to a friend in French?',
        choices: ['Au revoir', 'Bonjour', 'Bleu'],
        expectedAnswer: 'Au revoir',
        explanation: '"Au revoir" means Goodbye in French.',
      },
      {
        id: 'lang-fr-found-q4',
        prompt: 'Count 1, 2, 3 in French:',
        choices: ['Un, deux, trois', 'Uno, dos, tres', 'Quatre, cinq, six'],
        expectedAnswer: 'Un, deux, trois',
        explanation: 'Un (1), deux (2), trois (3)!',
      },
      {
        id: 'lang-fr-found-q5',
        prompt: 'Which French word means the color "blue"?',
        choices: ['Bleu', 'Rouge', 'Vert'],
        expectedAnswer: 'Bleu',
        explanation: 'Bleu = blue, Rouge = red, Vert = green.',
      },
    ],
    nerdcReference: 'NERDC Primary French Language Foundations (Greetings & Everyday Numbers)',
    frameworkAlignments: {
      nerdc: 'NERDC Primary French Language Foundations',
      uk: 'UK KS2 Modern Foreign Languages · French',
      us: 'ACTFL Novice Low · French Greetings',
      ib: 'IB PYP Language Acquisition · French',
    },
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
      keyExamples: ['Je m’appelle Ada.', 'J’aime les sciences.'],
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
      {
        id: 'lang-fr-bridge-q2',
        prompt: 'How do you say "I like music" in French?',
        choices: ['J’aime la musique.', 'Je suis un livre.', 'Bonjour, merci.'],
        expectedAnswer: 'J’aime la musique.',
        explanation: '"J’aime..." means "I like..." in French.',
      },
      {
        id: 'lang-fr-bridge-q3',
        prompt: 'How do you ask "How are you?" politely in French?',
        choices: ['Comment allez-vous ?', 'Au revoir !', 'S’il vous plaît.'],
        expectedAnswer: 'Comment allez-vous ?',
        explanation: '"Comment allez-vous ?" asks "How are you?" politely.',
      },
      {
        id: 'lang-fr-bridge-q4',
        prompt: 'What does "Je n’aime pas les mathématiques" mean?',
        choices: ['I do not like mathematics', 'I love mathematics', 'I am a math teacher'],
        expectedAnswer: 'I do not like mathematics',
        explanation: '"ne ... pas" makes a French verb negative.',
      },
      {
        id: 'lang-fr-bridge-q5',
        prompt: 'Which polite French phrase means "Please"?',
        choices: ['S’il vous plaît', 'Très bien', 'À demain'],
        expectedAnswer: 'S’il vous plaît',
        explanation: '"S’il vous plaît" is "Please" in polite French.',
      },
    ],
    nerdcReference: 'NERDC JSS French Language (Self-Introduction & Simple Present Sentences)',
    frameworkAlignments: {
      nerdc: 'NERDC JSS French · BECE Oral & Written Introductions',
      uk: 'UK KS3/GCSE French · Self & Preferences',
      us: 'ACTFL Novice Mid · French Conversation',
      ib: 'IB MYP Language Acquisition · French',
    },
    examTags: ['BECE', 'GCSE'],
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
      {
        id: 'lang-es-found-q2',
        prompt: 'How do you greet a friend and say "Hello" in Spanish?',
        choices: ['Hola', 'Adiós', 'Rojo'],
        expectedAnswer: 'Hola',
        explanation: '"Hola" means Hello in Spanish.',
      },
      {
        id: 'lang-es-found-q3',
        prompt: 'How do you say "Please" in Spanish?',
        choices: ['Por favor', 'Gracias', 'Uno'],
        expectedAnswer: 'Por favor',
        explanation: '"Por favor" means Please.',
      },
      {
        id: 'lang-es-found-q4',
        prompt: 'Count 1, 2, 3 in Spanish:',
        choices: ['Uno, dos, tres', 'Un, deux, trois', 'Cinco, seis, siete'],
        expectedAnswer: 'Uno, dos, tres',
        explanation: 'Uno (1), dos (2), tres (3)!',
      },
      {
        id: 'lang-es-found-q5',
        prompt: 'Which Spanish word means "Goodbye"?',
        choices: ['Adiós', 'Buenos días', 'Amarillo'],
        expectedAnswer: 'Adiós',
        explanation: '"Adiós" means Goodbye.',
      },
    ],
    nerdcReference: 'Modern Languages Elective (Primary Spanish Foundations)',
    frameworkAlignments: {
      nerdc: 'Modern Languages Elective · Primary Spanish',
      uk: 'UK KS2 Modern Foreign Languages · Spanish',
      us: 'ACTFL Novice Low · Spanish Greetings',
      ib: 'IB PYP Language Acquisition · Spanish',
    },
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
      keyExamples: ['Me llamo Tunde.', 'Me gusta leer libros.'],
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
      {
        id: 'lang-es-bridge-q2',
        prompt: 'How do you say "My name is Ada" in Spanish?',
        choices: ['Me llamo Ada.', 'Gracias, Ada.', '¿Dónde está Ada?'],
        expectedAnswer: 'Me llamo Ada.',
        explanation: '"Me llamo..." means "My name is...".',
      },
      {
        id: 'lang-es-bridge-q3',
        prompt: 'What does "¿Cómo estás?" ask?',
        choices: ['How are you?', 'What time is it?', 'Where is the school?'],
        expectedAnswer: 'How are you?',
        explanation: '"¿Cómo estás?" is how you ask "How are you?".',
      },
      {
        id: 'lang-es-bridge-q4',
        prompt: 'Pick the best Spanish reply to "¿Cómo estás?" when you feel good:',
        choices: ['Estoy muy bien, gracias.', 'Me gusta el rojo.', 'Buenas noches, adiós.'],
        expectedAnswer: 'Estoy muy bien, gracias.',
        explanation: '"Estoy muy bien, gracias" means "I am very well, thank you."',
      },
      {
        id: 'lang-es-bridge-q5',
        prompt: 'How do you say "Good morning" in Spanish?',
        choices: ['Buenos días', 'Buenas noches', 'Mucho gusto'],
        expectedAnswer: 'Buenos días',
        explanation: '"Buenos días" greets someone in the morning.',
      },
    ],
    nerdcReference: 'Modern Languages Elective (Secondary Spanish Conversation)',
    frameworkAlignments: {
      nerdc: 'Modern Languages Elective · Secondary Spanish',
      uk: 'UK KS3/GCSE Spanish · Personal Introductions',
      us: 'ACTFL Novice Mid · Spanish Conversation',
      ib: 'IB MYP Language Acquisition · Spanish',
    },
    examTags: ['GCSE', 'ACTFL'],
    masteryPassThreshold: 75,
    coachingLanguage: 'spanish',
  },
  {
    id: 'lang-yo-found',
    levelBand: 'primary',
    levelLabel: 'All Ages · Yorùbá Heritage Foundations',
    term: 'Term 1',
    subject: 'Yoruba Language',
    topic: 'Ẹ kú àárọ̀! Yorùbá Greetings & Counting',
    subtopics: ['Ẹ kú àárọ̀ (Good morning)', 'Ẹ ṣé (Thank you)', 'Ọ̀kan, èjì, ẹ̀ta (1–3)'],
    prerequisites: ['Enjoys repeating warm rhythmic greetings aloud'],
    objectives: [
      'Greet elders and friends respectfully in Yorùbá.',
      'Count 1 to 3 and express thanks using Ẹ ṣé.',
    ],
    lessonSteps: [
      'Hear and repeat Ẹ kú àárọ̀ with tone melody',
      'Practice Ẹ ṣé and O dàbọ̀ in daily life',
      'Complete a gentle Yorùbá greeting check',
    ],
    lessonContent: {
      overview: 'Learn respectful Yorùbá greetings, polite expressions, and early counting with tonal clarity.',
      keyExamples: ['Ẹ kú àárọ̀ = Good morning', 'Ẹ ṣé = Thank you', 'Ọ̀kan, èjì, ẹ̀ta = 1, 2, 3'],
      guidedSteps: ['Listen to the gentle rising/falling tone', 'Match each greeting to the time of day', 'Celebrate speaking proudly'],
    },
    assessmentCriteria: 'Learner matches polite Yorùbá greetings and numbers 1–3 accurately.',
    assessmentQuestions: [
      {
        id: 'lang-yo-found-q1',
        prompt: 'How do you say "Good morning" respectfully in Yorùbá?',
        choices: ['Ẹ kú àárọ̀', 'O dàbọ̀', 'Ẹ ṣé'],
        expectedAnswer: 'Ẹ kú àárọ̀',
        explanation: '"Ẹ kú àárọ̀" is the respectful Yorùbá morning greeting.',
      },
      {
        id: 'lang-yo-found-q2',
        prompt: 'How do you say "Thank you" in Yorùbá?',
        choices: ['Ẹ ṣé', 'Bẹ́ẹ̀ ni', 'Ọ̀kan'],
        expectedAnswer: 'Ẹ ṣé',
        explanation: '"Ẹ ṣé" (or "O ṣé" to peers) means Thank you.',
      },
      {
        id: 'lang-yo-found-q3',
        prompt: 'What does "O dàbọ̀" mean?',
        choices: ['Goodbye', 'Good morning', 'Welcome'],
        expectedAnswer: 'Goodbye',
        explanation: '"O dàbọ̀" means Goodbye.',
      },
      {
        id: 'lang-yo-found-q4',
        prompt: 'Count 1, 2, 3 in Yorùbá:',
        choices: ['Ọ̀kan, èjì, ẹ̀ta', 'Mọ́kànlá', 'Àádọ́ta'],
        expectedAnswer: 'Ọ̀kan, èjì, ẹ̀ta',
        explanation: 'Ọ̀kan (1), Èjì (2), Ẹ̀ta (3).',
      },
      {
        id: 'lang-yo-found-q5',
        prompt: 'What does "Ẹ káàbọ̀" mean when someone arrives home?',
        choices: ['Welcome', 'Good night', 'Please sit'],
        expectedAnswer: 'Welcome',
        explanation: '"Ẹ káàbọ̀" warmly welcomes someone arriving.',
      },
    ],
    nerdcReference: 'NERDC Nigerian Languages Curriculum (Yorùbá Foundations)',
    frameworkAlignments: {
      nerdc: 'NERDC Nigerian Languages · Yorùbá Studies',
      uk: 'Heritage & Community Languages · Yorùbá',
      us: 'ACTFL Heritage Language · Yorùbá Foundations',
      ib: 'IB Mother Tongue & Cultural Heritage · Yorùbá',
    },
    masteryPassThreshold: 70,
    coachingLanguage: 'yoruba',
  },
  {
    id: 'lang-ig-found',
    levelBand: 'primary',
    levelLabel: 'All Ages · Igbo Heritage Foundations',
    term: 'Term 1',
    subject: 'Igbo Language',
    topic: 'Ụtụtụ ọma! Igbo Greetings & Polite Words',
    subtopics: ['Ụtụtụ ọma (Good morning)', 'Daalụ / Imela (Thank you)', 'Otu, abụọ, atọ (1–3)'],
    prerequisites: ['Enjoys listening and repeating friendly greetings'],
    objectives: [
      'Greet with Ụtụtụ ọma and Nnọọ warmly.',
      'Say Daalụ (thank you) and count 1–3 in Igbo.',
    ],
    lessonSteps: [
      'Practice Ụtụtụ ọma and Nnọọ',
      'Say Daalụ when receiving something kind',
      'Count Otu, abụọ, atọ in a quick check',
    ],
    lessonContent: {
      overview: 'Explore cheerful Igbo greetings, hospitality words, and counting 1 to 3.',
      keyExamples: ['Ụtụtụ ọma = Good morning', 'Daalụ = Thank you', 'Otu, abụọ, atọ = 1, 2, 3'],
      guidedSteps: ['Repeat the greeting calmly', 'Connect Nnọọ to welcoming guests', 'Answer a quick check'],
    },
    assessmentCriteria: 'Learner identifies core Igbo greetings and numbers 1–3 accurately.',
    assessmentQuestions: [
      {
        id: 'lang-ig-found-q1',
        prompt: 'How do you say "Good morning" in Igbo?',
        choices: ['Ụtụtụ ọma', 'Ka ọ dị', 'Otu'],
        expectedAnswer: 'Ụtụtụ ọma',
        explanation: '"Ụtụtụ ọma" means Good morning in Igbo.',
      },
      {
        id: 'lang-ig-found-q2',
        prompt: 'Which Igbo word means "Thank you"?',
        choices: ['Daalụ', 'Abụọ', 'Bịa'],
        expectedAnswer: 'Daalụ',
        explanation: '"Daalụ" (or "Imela") means Thank you.',
      },
      {
        id: 'lang-ig-found-q3',
        prompt: 'What does "Nnọọ" mean when greeting a visitor?',
        choices: ['Welcome', 'Goodbye', 'Good night'],
        expectedAnswer: 'Welcome',
        explanation: '"Nnọọ" means Welcome in Igbo.',
      },
      {
        id: 'lang-ig-found-q4',
        prompt: 'Count 1, 2, 3 in Igbo:',
        choices: ['Otu, abụọ, atọ', 'Iri, abụọ', 'Asaa, asatọ'],
        expectedAnswer: 'Otu, abụọ, atọ',
        explanation: 'Otu (1), abụọ (2), atọ (3).',
      },
      {
        id: 'lang-ig-found-q5',
        prompt: 'How do you say "Goodbye / See you later" in Igbo?',
        choices: ['Ka ọ dị', 'Ụtụtụ ọma', 'Daalụ'],
        expectedAnswer: 'Ka ọ dị',
        explanation: '"Ka ọ dị" means Goodbye / See you later.',
      },
    ],
    nerdcReference: 'NERDC Nigerian Languages Curriculum (Igbo Foundations)',
    frameworkAlignments: {
      nerdc: 'NERDC Nigerian Languages · Igbo Studies',
      uk: 'Heritage & Community Languages · Igbo',
      us: 'ACTFL Heritage Language · Igbo Foundations',
      ib: 'IB Mother Tongue & Cultural Heritage · Igbo',
    },
    masteryPassThreshold: 70,
    coachingLanguage: 'igbo',
  },
  {
    id: 'lang-ha-found',
    levelBand: 'primary',
    levelLabel: 'All Ages · Hausa Heritage Foundations',
    term: 'Term 1',
    subject: 'Hausa Language',
    topic: 'Sannu! Everyday Hausa Greetings',
    subtopics: ['Sannu / Ina kwana', 'Na gode (Thank you)', 'Ɗaya, biyu, uku (1–3)'],
    prerequisites: ['Comfortable repeating short spoken greetings'],
    objectives: [
      'Use Sannu and Ina kwana to greet friends warmly.',
      'Say Na gode (thank you) and count 1–3 in Hausa.',
    ],
    lessonSteps: [
      'Greet politely with Sannu and Ina kwana',
      'Express thanks using Na gode',
      'Count ɗaya, biyu, uku in a quick check',
    ],
    lessonContent: {
      overview: 'Practice warm Hausa greetings, polite expressions of gratitude, and numbers 1–3.',
      keyExamples: ['Sannu = Hello', 'Ina kwana = Good morning', 'Na gode = Thank you', 'Ɗaya, biyu, uku = 1, 2, 3'],
      guidedSteps: ['Hear the greeting phrase', 'Practice answering Lafiya lau', 'Complete a quick check'],
    },
    assessmentCriteria: 'Learner accurately identifies Hausa greetings and numbers 1–3.',
    assessmentQuestions: [
      {
        id: 'lang-ha-found-q1',
        prompt: 'How do you say "Hello" in Hausa?',
        choices: ['Sannu', 'Biyu', 'Sai an jima'],
        expectedAnswer: 'Sannu',
        explanation: '"Sannu" is a friendly greeting meaning Hello in Hausa.',
      },
      {
        id: 'lang-ha-found-q2',
        prompt: 'How do you say "Thank you" in Hausa?',
        choices: ['Na gode', 'Ina kwana', 'Uku'],
        expectedAnswer: 'Na gode',
        explanation: '"Na gode" means Thank you.',
      },
      {
        id: 'lang-ha-found-q3',
        prompt: 'What does "Ina kwana?" ask in the morning?',
        choices: ['Good morning / How did you sleep?', 'Where are you going?', 'Goodbye'],
        expectedAnswer: 'Good morning / How did you sleep?',
        explanation: '"Ina kwana?" is the traditional Hausa morning greeting.',
      },
      {
        id: 'lang-ha-found-q4',
        prompt: 'Count 1, 2, 3 in Hausa:',
        choices: ['Ɗaya, biyu, uku', 'Goma, biyar', 'Huɗu, biyar'],
        expectedAnswer: 'Ɗaya, biyu, uku',
        explanation: 'Ɗaya (1), biyu (2), uku (3).',
      },
      {
        id: 'lang-ha-found-q5',
        prompt: 'What is a warm reply meaning "I am very well" in Hausa?',
        choices: ['Lafiya lau', 'Na gode', 'Sannu'],
        expectedAnswer: 'Lafiya lau',
        explanation: '"Lafiya lau" means "In complete peace / very well."',
      },
    ],
    nerdcReference: 'NERDC Nigerian Languages Curriculum (Hausa Foundations)',
    frameworkAlignments: {
      nerdc: 'NERDC Nigerian Languages · Hausa Studies',
      uk: 'Heritage & Community Languages · Hausa',
      us: 'ACTFL Heritage Language · Hausa Foundations',
      ib: 'IB Mother Tongue & Cultural Heritage · Hausa',
    },
    masteryPassThreshold: 70,
    coachingLanguage: 'hausa',
  },
  {
    id: 'lang-sw-found',
    levelBand: 'primary',
    levelLabel: 'All Ages · Kiswahili Global Foundations',
    term: 'Term 1',
    subject: 'Swahili Language',
    topic: 'Habari! Everyday Swahili Greetings',
    subtopics: ['Jambo / Habari', 'Asante (Thank you)', 'Moja, mbili, tatu (1–3)'],
    prerequisites: ['Enjoys speaking rhythmic greetings'],
    objectives: [
      'Greet using Habari / Jambo and reply Nzuri.',
      'Say Asante (thank you) and count 1–3 in Kiswahili.',
    ],
    lessonSteps: [
      'Greet warmly with Habari and Jambo',
      'Say Asante and Karibu',
      'Count moja, mbili, tatu cleanly',
    ],
    lessonContent: {
      overview: 'Discover East Africa’s most widely spoken language through greetings, thanks, and numbers.',
      keyExamples: ['Habari = How are you / News?', 'Asante = Thank you', 'Moja, mbili, tatu = 1, 2, 3'],
      guidedSteps: ['Greet with Habari', 'Say Asante politely', 'Count 1–3 in Swahili'],
    },
    assessmentCriteria: 'Learner matches core Swahili greetings and numbers 1–3 accurately.',
    assessmentQuestions: [
      {
        id: 'lang-sw-found-q1',
        prompt: 'How do you say "Thank you" in Swahili?',
        choices: ['Asante', 'Karibu', 'Kwaheri'],
        expectedAnswer: 'Asante',
        explanation: '"Asante" means Thank you in Swahili.',
      },
      {
        id: 'lang-sw-found-q2',
        prompt: 'What does "Karibu" mean when someone says Asante or arrives at your door?',
        choices: ['Welcome', 'Goodbye', 'Good morning'],
        expectedAnswer: 'Welcome',
        explanation: '"Karibu" means Welcome / You are welcome.',
      },
      {
        id: 'lang-sw-found-q3',
        prompt: 'If someone greets you "Habari?", what friendly reply means "Good / Fine"?',
        choices: ['Nzuri', 'Kwaheri', 'Tatu'],
        expectedAnswer: 'Nzuri',
        explanation: '"Nzuri" means good or fine.',
      },
      {
        id: 'lang-sw-found-q4',
        prompt: 'Count 1, 2, 3 in Swahili:',
        choices: ['Moja, mbili, tatu', 'Nne, tano, sita', 'Kumi'],
        expectedAnswer: 'Moja, mbili, tatu',
        explanation: 'Moja (1), mbili (2), tatu (3).',
      },
      {
        id: 'lang-sw-found-q5',
        prompt: 'Which Swahili word means "Goodbye"?',
        choices: ['Kwaheri', 'Habari', 'Asante'],
        expectedAnswer: 'Kwaheri',
        explanation: '"Kwaheri" means Goodbye in Swahili.',
      },
    ],
    nerdcReference: 'Global African Languages Elective (Kiswahili Foundations)',
    frameworkAlignments: {
      nerdc: 'African Union Continental Language Elective · Kiswahili',
      uk: 'UK Global Languages Enrichment · Kiswahili',
      us: 'ACTFL Novice Low · Swahili Foundations',
      ib: 'IB PYP Language Acquisition · Kiswahili',
    },
    masteryPassThreshold: 70,
    coachingLanguage: 'swahili',
  },
  {
    id: 'lang-zh-found',
    levelBand: 'primary',
    levelLabel: 'All Ages · Mandarin Foundations',
    term: 'Term 1',
    subject: 'Mandarin Language',
    topic: 'Nǐ hǎo! Greetings & Pinyin Tones',
    subtopics: ['Nǐ hǎo (Hello)', 'Xièxie (Thank you)', 'Yī, èr, sān (1–3)'],
    prerequisites: ['Curious to listen and repeat musical tones'],
    objectives: [
      'Greet politely using Nǐ hǎo and Xièxie.',
      'Count Yī, èr, sān (1–3) with steady tone awareness.',
    ],
    lessonSteps: [
      'Listen to Nǐ hǎo and Xièxie',
      'Practice Zàijiàn for goodbye',
      'Match Pinyin greetings and numbers 1–3',
    ],
    lessonContent: {
      overview: 'Learn everyday Mandarin greetings and counting using clear Pinyin pronunciation.',
      keyExamples: ['Nǐ hǎo (你好) = Hello', 'Xièxie (谢谢) = Thank you', 'Yī, èr, sān = 1, 2, 3'],
      guidedSteps: ['Hear the gentle tone curve', 'Repeat Nǐ hǎo and Xièxie', 'Check your understanding'],
    },
    assessmentCriteria: 'Learner accurately identifies core Mandarin Pinyin greetings and numbers 1–3.',
    assessmentQuestions: [
      {
        id: 'lang-zh-found-q1',
        prompt: 'How do you say "Hello" in Mandarin (Pinyin)?',
        choices: ['Nǐ hǎo', 'Zàijiàn', 'Xièxie'],
        expectedAnswer: 'Nǐ hǎo',
        explanation: '"Nǐ hǎo" (你好) means Hello in Mandarin.',
      },
      {
        id: 'lang-zh-found-q2',
        prompt: 'What does "Xièxie" (谢谢) mean?',
        choices: ['Thank you', 'Goodbye', 'One'],
        expectedAnswer: 'Thank you',
        explanation: '"Xièxie" means Thank you.',
      },
      {
        id: 'lang-zh-found-q3',
        prompt: 'How do you say "Goodbye" in Mandarin?',
        choices: ['Zàijiàn', 'Nǐ hǎo', 'Sān'],
        expectedAnswer: 'Zàijiàn',
        explanation: '"Zàijiàn" (再见) means Goodbye.',
      },
      {
        id: 'lang-zh-found-q4',
        prompt: 'Count 1, 2, 3 in Mandarin Pinyin:',
        choices: ['Yī, èr, sān', 'Sì, wǔ, liù', 'Shí'],
        expectedAnswer: 'Yī, èr, sān',
        explanation: 'Yī (1), èr (2), sān (3).',
      },
      {
        id: 'lang-zh-found-q5',
        prompt: 'How do you say "Good morning" in Mandarin?',
        choices: ['Zǎo ān', 'Wǎn ān', 'Xièxie'],
        expectedAnswer: 'Zǎo ān',
        explanation: '"Zǎo ān" (早安) greets someone in the morning.',
      },
    ],
    nerdcReference: 'Global Modern Languages Elective (Mandarin Chinese Foundations)',
    frameworkAlignments: {
      nerdc: 'Modern Languages Global Elective · Mandarin',
      uk: 'UK Mandarin Excellence Foundations',
      us: 'ACTFL Novice Low · Mandarin Pinyin',
      ib: 'IB PYP Language Acquisition · Mandarin',
    },
    masteryPassThreshold: 70,
    coachingLanguage: 'mandarin',
  },
  {
    id: 'lang-ar-found',
    levelBand: 'primary',
    levelLabel: 'All Ages · Arabic Foundations',
    term: 'Term 1',
    subject: 'Arabic Language',
    topic: 'Marḥaban! Arabic Greetings & Counting',
    subtopics: ['Marḥaban (Hello)', 'Shukran (Thank you)', 'Wāḥid, ithnān, thalātha (1–3)'],
    prerequisites: ['Enjoys repeating clear spoken greetings'],
    objectives: [
      'Greet politely using Marḥaban and Shukran.',
      'Count 1 to 3 cleanly in Modern Standard Arabic.',
    ],
    lessonSteps: [
      'Listen and repeat Marḥaban and Shukran',
      'Practice greeting replies with As-salāmu ʿalaykum',
      'Count Wāḥid, ithnān, thalātha in a quick check',
    ],
    lessonContent: {
      overview: 'Build warm everyday Arabic greetings, thank-you expressions, and counting 1 to 3.',
      keyExamples: ['Marḥaban (مرحبا) = Hello', 'Shukran (شكرا) = Thank you', 'Wāḥid, ithnān, thalātha = 1, 2, 3'],
      guidedSteps: ['Listen to the smooth syllables', 'Pair greeting and polite reply', 'Answer a quick Arabic check'],
    },
    assessmentCriteria: 'Learner accurately identifies core Arabic greetings and numbers 1–3.',
    assessmentQuestions: [
      {
        id: 'lang-ar-found-q1',
        prompt: 'How do you say "Hello / Welcome" in Arabic?',
        choices: ['Marḥaban', 'Shukran', 'Maʿa s-salāma'],
        expectedAnswer: 'Marḥaban',
        explanation: '"Marḥaban" (مرحبا) means Hello / Welcome in Arabic.',
      },
      {
        id: 'lang-ar-found-q2',
        prompt: 'What does "Shukran" (شكرا) mean?',
        choices: ['Thank you', 'Goodbye', 'Good night'],
        expectedAnswer: 'Thank you',
        explanation: '"Shukran" means Thank you.',
      },
      {
        id: 'lang-ar-found-q3',
        prompt: 'How do you say "Goodbye / Go in peace" in Arabic?',
        choices: ['Maʿa s-salāma', 'Marḥaban', 'Ṣabāḥ al-khayr'],
        expectedAnswer: 'Maʿa s-salāma',
        explanation: '"Maʿa s-salāma" (مع السلامة) means Goodbye.',
      },
      {
        id: 'lang-ar-found-q4',
        prompt: 'Count 1, 2, 3 in Arabic:',
        choices: ['Wāḥid, ithnān, thalātha', 'Khamsa, sitta, sabʿa', 'ʿAshara'],
        expectedAnswer: 'Wāḥid, ithnān, thalātha',
        explanation: 'Wāḥid (1), ithnān (2), thalātha (3).',
      },
      {
        id: 'lang-ar-found-q5',
        prompt: 'How do you say "Good morning" in Arabic?',
        choices: ['Ṣabāḥ al-khayr', 'Shukran', 'Wāḥid'],
        expectedAnswer: 'Ṣabāḥ al-khayr',
        explanation: '"Ṣabāḥ al-khayr" (صباح الخير) means Good morning.',
      },
    ],
    nerdcReference: 'NERDC Arabic Language Elective Foundations (Greetings & Counting)',
    frameworkAlignments: {
      nerdc: 'NERDC Primary & JSS Arabic Elective Foundations',
      uk: 'UK Modern Languages · Arabic Foundations',
      us: 'ACTFL Novice Low · Modern Standard Arabic',
      ib: 'IB PYP Language Acquisition · Arabic',
    },
    masteryPassThreshold: 70,
    coachingLanguage: 'arabic',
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

export function resolveStudioDeskMode(
  child: Pick<ChildProfile, 'primaryLevel' | 'gradeLevel' | 'age' | 'visualSupportLevel'>
): StudioDeskMode {
  const band = inferLevelBandFromChild(child);
  if (band === 'nursery' || child.age <= 6) {
    return 'play_desk';
  }
  if (band === 'jss' || band === 'sss') {
    return 'exam_desk';
  }
  return 'focus_desk';
}

export function formatFrameworkReference(
  unit: CurriculumUnit,
  framework: CurriculumFramework = 'nerdc'
): string {
  return unit.frameworkAlignments?.[framework] ?? unit.nerdcReference;
}

export function getCatalogUnitsForBand(band: LevelBand): CurriculumUnit[] {
  const bandUnits = CURRICULUM_CATALOG.filter((u) => u.levelBand === band);
  const languageUnits = CURRICULUM_CATALOG.filter((u) => {
    if (u.coachingLanguage === 'english') return false;
    if (u.coachingLanguage === 'french' || u.coachingLanguage === 'spanish') {
      return band === 'jss' || band === 'sss' ? u.levelBand === 'jss' : u.levelBand === 'primary';
    }
    // Heritage & global starter language units (Yoruba, Igbo, Hausa, Swahili, Mandarin) available across bands
    return true;
  });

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

export function pickNextUnitQuestion(
  unit: CurriculumUnit,
  seenQuestionIds: string[] = []
): CurriculumAssessmentQuestion | null {
  const pool = unit.assessmentQuestions;
  if (!pool || pool.length === 0) return null;
  const unseen = pool.filter((q) => !seenQuestionIds.includes(q.id));
  const candidates = unseen.length > 0 ? unseen : pool;
  const idx = Math.floor(Math.random() * candidates.length);
  return candidates[idx] ?? candidates[0];
}

export interface UnitMasteryProgress {
  unit: CurriculumUnit;
  status: MasteryStatus;
  bestScore: number;
  assessedSessions: number;
  practiceSessions: number;
  lastPracticedIso?: string;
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
    let lastPracticedIso: string | undefined;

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
      if (s.createdAtIso && (!lastPracticedIso || s.createdAtIso > lastPracticedIso)) {
        lastPracticedIso = s.createdAtIso;
      }
    }

    return {
      unit,
      status: bestStatus,
      bestScore,
      assessedSessions,
      practiceSessions: matching.length,
      ...(lastPracticedIso ? { lastPracticedIso } : {}),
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

export interface DailyQuestStep {
  id: string;
  kind: 'parent_assigned' | 'spaced_review' | 'new_discovery';
  badgeLabel: string;
  unit: CurriculumUnit;
  rationale: string;
}

export function decodeAssignedTopicEntry(entry: string): {
  unitId?: string;
  subject: string;
  topic: string;
} | null {
  const parts = entry.split('|');
  if (parts.length === 3 && parts[1] && parts[2]) {
    return { unitId: parts[0] || undefined, subject: parts[1], topic: parts[2] };
  }
  if (parts.length === 2 && parts[0] && parts[1]) {
    return { subject: parts[0], topic: parts[1] };
  }
  return null;
}

export function encodeAssignedTopicEntry(unit: Pick<CurriculumUnit, 'id' | 'subject' | 'topic'>): string {
  return `${unit.id}|${unit.subject}|${unit.topic}`.slice(0, 140);
}

export function buildDailyQuestForChild(
  child: Pick<ChildProfile, 'id' | 'primaryLevel' | 'gradeLevel' | 'age' | 'assignedTopics'>,
  sessions: CoachingSession[],
  referenceDate: Date = new Date()
): DailyQuestStep[] {
  const progressList = computeChildMasteryProgress(child, sessions);
  const steps: DailyQuestStep[] = [];
  const usedUnitIds = new Set<string>();

  // 1. Parent-assigned priority topic if available
  for (const raw of child.assignedTopics ?? []) {
    const decoded = decodeAssignedTopicEntry(raw);
    if (!decoded) continue;
    const unit =
      (decoded.unitId ? CURRICULUM_CATALOG.find((u) => u.id === decoded.unitId) : undefined) ??
      findCurriculumUnit(decoded.subject, decoded.topic, inferLevelBandFromChild(child));
    if (unit && !usedUnitIds.has(unit.id)) {
      usedUnitIds.add(unit.id);
      steps.push({
        id: `quest_parent_${unit.id}`,
        kind: 'parent_assigned',
        badgeLabel: 'Parent Plan',
        unit,
        rationale: 'Assigned by parent for today’s focus.',
      });
      break;
    }
  }

  // 2. Spaced Review (developing OR proficient practiced >= 3 days ago)
  const nowMs = referenceDate.getTime();
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
  const spacedCandidate =
    progressList.find(
      (p) => !usedUnitIds.has(p.unit.id) && p.status === 'developing'
    ) ??
    progressList.find((p) => {
      if (usedUnitIds.has(p.unit.id) || p.status !== 'proficient') return false;
      if (!p.lastPracticedIso) return true;
      const lastMs = Date.parse(p.lastPracticedIso);
      return Number.isFinite(lastMs) ? nowMs - lastMs >= threeDaysMs : true;
    });

  if (spacedCandidate) {
    usedUnitIds.add(spacedCandidate.unit.id);
    steps.push({
      id: `quest_review_${spacedCandidate.unit.id}`,
      kind: 'spaced_review',
      badgeLabel: 'Memory Refresh',
      unit: spacedCandidate.unit,
      rationale:
        spacedCandidate.status === 'developing'
          ? 'Quick confidence refresh to reach Proficient!'
          : 'Spaced review to lock this skill into long-term memory.',
    });
  }

  // 3. Fill up to 3 steps with fresh objectives in the child's band
  for (const item of progressList) {
    if (steps.length >= 3) break;
    if (usedUnitIds.has(item.unit.id)) continue;
    if (item.status === 'mastered') continue;
    usedUnitIds.add(item.unit.id);
    steps.push({
      id: `quest_new_${item.unit.id}`,
      kind: 'new_discovery',
      badgeLabel: 'Fresh Discovery',
      unit: item.unit,
      rationale: `${item.unit.term} goal ready to explore with Coach Sunny.`,
    });
  }

  // Fallback if all band units mastered
  if (steps.length < 3) {
    for (const item of progressList) {
      if (steps.length >= 3) break;
      if (!usedUnitIds.has(item.unit.id)) {
        usedUnitIds.add(item.unit.id);
        steps.push({
          id: `quest_keep_${item.unit.id}`,
          kind: 'spaced_review',
          badgeLabel: 'Mastery Recall',
          unit: item.unit,
          rationale: 'Keep sharp with a quick 2-minute recall check.',
        });
      }
    }
  }

  return steps.slice(0, 3);
}

export function computeKindStreakUpdate(
  child: Pick<ChildProfile, 'streakDays' | 'streakFreezeRemaining' | 'lastPracticeDateIso'>,
  todayDateIso: string = new Date().toISOString().slice(0, 10)
): {
  streakDays: number;
  streakFreezeRemaining: number;
  lastPracticeDateIso: string;
  usedRestShield: boolean;
} {
  const prevStreak = Math.max(0, child.streakDays ?? 0);
  const prevShields =
    typeof child.streakFreezeRemaining === 'number' ? Math.max(0, child.streakFreezeRemaining) : 2;
  const lastIso = (child.lastPracticeDateIso ?? '').slice(0, 10);

  if (!lastIso) {
    return {
      streakDays: 1,
      streakFreezeRemaining: prevShields,
      lastPracticeDateIso: todayDateIso,
      usedRestShield: false,
    };
  }

  if (lastIso === todayDateIso) {
    return {
      streakDays: Math.max(1, prevStreak),
      streakFreezeRemaining: prevShields,
      lastPracticeDateIso: todayDateIso,
      usedRestShield: false,
    };
  }

  const lastMs = Date.parse(`${lastIso}T00:00:00Z`);
  const todayMs = Date.parse(`${todayDateIso}T00:00:00Z`);
  const diffDays =
    Number.isFinite(lastMs) && Number.isFinite(todayMs)
      ? Math.round((todayMs - lastMs) / (24 * 60 * 60 * 1000))
      : 1;

  if (diffDays === 1) {
    return {
      streakDays: prevStreak + 1,
      streakFreezeRemaining: Math.min(3, prevShields),
      lastPracticeDateIso: todayDateIso,
      usedRestShield: false,
    };
  }

  if (diffDays === 2 && prevShields > 0) {
    // Kind streak: 1 rest day automatically shielded without breaking progress
    return {
      streakDays: prevStreak + 1,
      streakFreezeRemaining: prevShields - 1,
      lastPracticeDateIso: todayDateIso,
      usedRestShield: true,
    };
  }

  return {
    streakDays: 1,
    streakFreezeRemaining: Math.max(1, prevShields),
    lastPracticeDateIso: todayDateIso,
    usedRestShield: false,
  };
}
