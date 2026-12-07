import { ChildProfile, CurriculumLabelMode } from '../types';

export interface SubjectSuggestion {
  subject: string;
  topics: string[];
}

export type StarterChildSeed = Omit<ChildProfile, 'ownerId' | 'createdAt' | 'updatedAt'>;

export const STARTER_CHILDREN_SEED: StarterChildSeed[] = [
  {
    id: 'paracleta',
    name: 'Paracleta',
    age: 11,
    primaryLevel: 'Adaptive Path',
    gradeLevel: 'Personal Growth',
    learningTrack: 'Gentle Mastery & Speech Confidence',
    speechMode: 'patient_turn',
    pauseToleranceMs: 6000,
    readingSpeed: 'gentle',
    visualSupportLevel: 'high_visual',
    avatarKey: 'paracleta',
    favoriteSubjects: [
      'Everyday Words & Reading',
      'Practical Math',
      'Nature & Stories',
      'Confidence Speaking',
      'French Language',
      'Spanish Language',
    ],
    parentGuidanceNote:
      'Affected by early jaundice; speaks slowly and needs calm, patient encouragement. Never rush, break ideas into tiny steps, give visual choice cards alongside voice, and celebrate effort.',
    lastTopicSummary: 'Ready to begin her first gentle confidence session with Coach Sunny.',
    starsEarned: 0,
    sessionsCompleted: 0,
    sortOrder: 0,
  },
  {
    id: 'epiphany',
    name: 'Epiphany',
    age: 9,
    primaryLevel: 'Primary 4',
    gradeLevel: 'Grade 4',
    learningTrack: 'Secondary School Readiness',
    speechMode: 'live_conversation',
    pauseToleranceMs: 2200,
    readingSpeed: 'steady',
    visualSupportLevel: 'study_desk',
    avatarKey: 'epiphany',
    favoriteSubjects: [
      'Word Problems & Fractions',
      'Comprehension & Grammar',
      'Science Inquiry',
      'Verbal & Quantitative Reasoning',
      'French Language',
      'Spanish Language',
    ],
    parentGuidanceNote:
      'Preparing to transition soon to secondary school. Challenge with why-questions, multi-step reasoning, and exam confidence.',
    lastTopicSummary: 'Ready for Primary 4 / Grade 4 bridge challenges toward secondary school.',
    starsEarned: 0,
    sessionsCompleted: 0,
    sortOrder: 1,
  },
  {
    id: 'assumpta',
    name: 'Assumpta',
    age: 7,
    primaryLevel: 'Primary 2',
    gradeLevel: 'Grade 2',
    learningTrack: 'Core Fluency & Discovery',
    speechMode: 'live_conversation',
    pauseToleranceMs: 2400,
    readingSpeed: 'steady',
    visualSupportLevel: 'balanced',
    avatarKey: 'assumpta',
    favoriteSubjects: [
      'Story Math & Multiplication',
      'Reading & Comprehension',
      'Living Things & Science',
      'Sentence Building',
      'French Language',
      'Spanish Language',
    ],
    parentGuidanceNote:
      'Enjoys interactive story problems, short reading questions, and warm encouragement.',
    lastTopicSummary: 'Ready to explore Primary 2 / Grade 2 stories and number puzzles.',
    starsEarned: 0,
    sessionsCompleted: 0,
    sortOrder: 2,
  },
  {
    id: 'irene',
    name: 'Irene',
    age: 5,
    primaryLevel: 'Primary 1',
    gradeLevel: 'Grade 1',
    learningTrack: 'Phonics & Early Numbers',
    speechMode: 'live_conversation',
    pauseToleranceMs: 2800,
    readingSpeed: 'gentle',
    visualSupportLevel: 'high_visual',
    avatarKey: 'irene',
    favoriteSubjects: [
      'Phonics & Sight Words',
      'Counting & Simple Sums',
      'Animals & Shapes',
      'Read-Along Stories',
      'French Language',
      'Spanish Language',
    ],
    parentGuidanceNote:
      'Thrives on cheerful praise, simple one-step questions, and playful sound games.',
    lastTopicSummary: 'Ready for Primary 1 / Grade 1 phonics and counting games.',
    starsEarned: 0,
    sessionsCompleted: 0,
    sortOrder: 3,
  },
  {
    id: 'aondohemba',
    name: 'Aondohemba',
    age: 3,
    primaryLevel: 'Nursery 1',
    gradeLevel: 'Pre-K',
    learningTrack: 'Playful Discovery & Sounds',
    speechMode: 'patient_turn',
    pauseToleranceMs: 4500,
    readingSpeed: 'gentle',
    visualSupportLevel: 'high_visual',
    avatarKey: 'aondohemba',
    favoriteSubjects: [
      'Colors & Shapes',
      'Counting 1 to 10',
      'Animal Friends & Sounds',
      'First Words & Rhymes',
      'French Language',
      'Spanish Language',
    ],
    parentGuidanceNote:
      'Pre-reader in Nursery 1. Use big picture words, joyful animal/object prompts, and short one-sentence questions.',
    lastTopicSummary: 'Ready for Nursery 1 / Pre-K colors, shapes, and counting play.',
    starsEarned: 0,
    sessionsCompleted: 0,
    sortOrder: 4,
  },
];

export const SUBJECT_TOPICS_BY_CHILD: Record<string, SubjectSuggestion[]> = {
  paracleta: [
    {
      subject: 'Everyday Words & Reading',
      topics: ['Building Simple Sentences', 'Understanding Short Stories', 'Everyday Polite Phrases'],
    },
    {
      subject: 'Practical Math',
      topics: ['Counting Money & Change', 'Friendly Addition Steps', 'Telling Time Together'],
    },
    {
      subject: 'Nature & Stories',
      topics: ['How Plants Grow', 'Healthy Habits & Water', 'Describing Pictures Out Loud'],
    },
    {
      subject: 'Confidence Speaking',
      topics: ['Sharing My Favorite Things', 'Answering Calmly Step by Step', 'Asking Clear Questions'],
    },
    {
      subject: 'French Language',
      topics: [
        'Gentle French Greetings (Bonjour, Merci)',
        'Everyday French Words & Colors',
        'Counting 1 to 10 in French',
      ],
    },
    {
      subject: 'Spanish Language',
      topics: [
        'Gentle Spanish Greetings (Hola, Gracias)',
        'Everyday Spanish Words & Colors',
        'Counting 1 to 10 in Spanish',
      ],
    },
  ],
  epiphany: [
    {
      subject: 'Word Problems & Fractions',
      topics: ['Fractions in Real Life', 'Multi-Step Word Problems', 'Factors, Multiples & Ratios'],
    },
    {
      subject: 'Comprehension & Grammar',
      topics: ['Finding Main Ideas & Inference', 'Active Verbs & Strong Sentences', 'Persuasive Paragraph Craft'],
    },
    {
      subject: 'Science Inquiry',
      topics: ['States of Matter & Heat', 'Human Body & Circulation', 'Solar System & Gravity'],
    },
    {
      subject: 'Verbal & Quantitative Reasoning',
      topics: ['Number Pattern Sequences', 'Analogies & Logic Puzzles', 'Secondary Entrance Warmup'],
    },
    {
      subject: 'French Language',
      topics: [
        'French Introductions & Polite Conversation',
        'French Numbers, Days & Classroom Words',
        'Building Short French Sentences',
      ],
    },
    {
      subject: 'Spanish Language',
      topics: [
        'Spanish Introductions & Polite Conversation',
        'Spanish Numbers, Days & Classroom Words',
        'Building Short Spanish Sentences',
      ],
    },
  ],
  assumpta: [
    {
      subject: 'Story Math & Multiplication',
      topics: ['Skip Counting & Times Tables', 'Two-Digit Addition & Borrowing', 'Sharing Equally (Early Division)'],
    },
    {
      subject: 'Reading & Comprehension',
      topics: ['Why Characters Act That Way', 'New Vocabulary Clues', 'Retelling a Short Story'],
    },
    {
      subject: 'Living Things & Science',
      topics: ['Animals & Their Habitats', 'Weather & Seasons', 'Healthy Food Groups'],
    },
    {
      subject: 'Sentence Building',
      topics: ['Capital Letters & Punctuation', 'Describing Words (Adjectives)', 'Writing Three-Sentence Stories'],
    },
    {
      subject: 'French Language',
      topics: [
        'Bonjour! French Greetings & Family Words',
        'French Colors, Animals & Numbers',
        'Fun French Mini-Dialogues',
      ],
    },
    {
      subject: 'Spanish Language',
      topics: [
        'Hola! Spanish Greetings & Family Words',
        'Spanish Colors, Animals & Numbers',
        'Fun Spanish Mini-Dialogues',
      ],
    },
  ],
  irene: [
    {
      subject: 'Phonics & Sight Words',
      topics: ['Short Vowel Sounds (a, e, i)', 'Blending Three-Letter Words', 'Everyday Sight Words'],
    },
    {
      subject: 'Counting & Simple Sums',
      topics: ['Adding Up to 10', 'Taking Away with Apples', 'Counting by 2s and 5s'],
    },
    {
      subject: 'Animals & Shapes',
      topics: ['2D Shapes Around the House', 'Farm & Wild Animals', 'Big, Medium, and Small'],
    },
    {
      subject: 'Read-Along Stories',
      topics: ['Who Is in the Story?', 'What Happens Next?', 'Rhyming Word Pairs'],
    },
    {
      subject: 'French Language',
      topics: [
        'Bonjour & Merci Play Words',
        'French Colors & Animal Friends',
        'Counting 1 to 10 in French',
      ],
    },
    {
      subject: 'Spanish Language',
      topics: [
        'Hola & Gracias Play Words',
        'Spanish Colors & Animal Friends',
        'Counting 1 to 10 in Spanish',
      ],
    },
  ],
  aondohemba: [
    {
      subject: 'Colors & Shapes',
      topics: ['Red, Blue, Yellow & Green', 'Circles, Squares & Stars', 'Find the Matching Color'],
    },
    {
      subject: 'Counting 1 to 10',
      topics: ['Count 1 to 5 with Fingers', 'Count 6 to 10 Slowly', 'One More Toy'],
    },
    {
      subject: 'Animal Friends & Sounds',
      topics: ['Lion, Cow & Duck Sounds', 'Big Elephant, Tiny Mouse', 'Where Animals Live'],
    },
    {
      subject: 'First Words & Rhymes',
      topics: ['Body Parts Song Game', 'Fruit & Food Names', 'Happy & Friendly Words'],
    },
    {
      subject: 'French Language',
      topics: [
        'Say Bonjour & Merci!',
        'French Color & Animal Words',
        'Count Un, Deux, Trois!',
      ],
    },
    {
      subject: 'Spanish Language',
      topics: [
        'Say Hola & Gracias!',
        'Spanish Color & Animal Words',
        'Count Uno, Dos, Tres!',
      ],
    },
  ],
};

export function formatClassLevel(
  child: Pick<ChildProfile, 'primaryLevel' | 'gradeLevel'>,
  mode: CurriculumLabelMode
): string {
  if (mode === 'primary') return child.primaryLevel;
  if (mode === 'grade') return child.gradeLevel;
  return `${child.primaryLevel} · ${child.gradeLevel}`;
}
