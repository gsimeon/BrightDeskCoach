import { CoachingLanguage } from '../types';

export type SceneMotionPreset = 'zoom-in' | 'pan-left' | 'pan-right' | 'gentle-rise';
export type StemDiagramKind =
  | 'circuit'
  | 'particles'
  | 'kinematics'
  | 'quadratic'
  | 'balance'
  | 'fractions';

export interface PictureWordCue {
  word: string;
  spokenText: string;
  cueKind: 'color' | 'number' | 'sound' | 'word' | 'shape' | 'nature';
  accentColor: string;
  symbol: string;
}

export interface VideoPauseQuestion {
  prompt: string;
  choices: string[];
  expectedChoice: string;
  explanation: string;
}

export interface VideoLessonScene {
  id: string;
  title: string;
  caption: string;
  narration: string;
  focusLabel: string;
  imageUrl: string;
  objectPosition?: string;
  motionPreset: SceneMotionPreset;
  durationMs: number;
  diagramKind?: StemDiagramKind;
  pauseQuestion?: VideoPauseQuestion;
}

export interface LessonMediaBundle {
  key: string;
  imageUrl: string;
  imageAlt: string;
  headline: string;
  writeUp: string;
  coachingLanguage: CoachingLanguage;
  diagramKind?: StemDiagramKind;
  pictureCues: PictureWordCue[];
  videoTitle?: string;
  videoScenes?: VideoLessonScene[];
}

export const LESSON_IMAGE_ASSETS = {
  colorsShapes: '/src/assets/images/lesson_colors_shapes_1797003923902.jpg',
  countingFruits: '/src/assets/images/lesson_counting_fruits_1797003925066.jpg',
  animalFriends: '/src/assets/images/lesson_animal_friends_1797003925161.jpg',
  phonicsWords: '/src/assets/images/lesson_phonics_words_1797003926162.jpg',
  greetingsWorld: '/src/assets/images/lesson_greetings_world_1797003926352.jpg',
  plantsNature: '/src/assets/images/lesson_plants_nature_1797003926660.jpg',
} as const;

const MEDIA_LIBRARY: Record<string, LessonMediaBundle> = {
  colors: {
    key: 'colors',
    imageUrl: LESSON_IMAGE_ASSETS.colorsShapes,
    imageAlt: 'Bright red apples, yellow banana, blue sky clouds, and wooden circle, square, and star blocks',
    headline: 'Bright Colors & Friendly Shapes',
    writeUp:
      'Look at the shiny red apples, the yellow banana, and the blue sky outside! Beside them sit a round circle, a square block, and a five-point star.',
    coachingLanguage: 'english',
    pictureCues: [
      { word: 'Red Apple', spokenText: 'Red apple. Apples can be bright red!', cueKind: 'color', accentColor: '#DC2626', symbol: '●' },
      { word: 'Yellow Banana', spokenText: 'Yellow banana. Bananas shine bright yellow!', cueKind: 'color', accentColor: '#D97706', symbol: '★' },
      { word: 'Blue Sky', spokenText: 'Blue sky. Look up at the blue sky and soft clouds!', cueKind: 'shape', accentColor: '#0284C7', symbol: '■' },
    ],
    videoTitle: 'Colors & Shapes Picture Show',
    videoScenes: [
      {
        id: 'colors-1',
        title: 'Spot Red & Yellow',
        caption: 'Red apples shine bright red, and a ripe banana is sunny yellow!',
        narration: 'Look closely at the table! Can you see the shiny red apples and the bright yellow banana?',
        focusLabel: 'Red · Yellow',
        imageUrl: LESSON_IMAGE_ASSETS.colorsShapes,
        objectPosition: '35% 55%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
      },
      {
        id: 'colors-2',
        title: 'Look Up at Blue & Green',
        caption: 'Green leaves grow on the apples, and the sky outside is bright blue.',
        narration: 'Now look at the fresh green leaves and the calm blue sky with fluffy white clouds.',
        focusLabel: 'Green · Blue',
        imageUrl: LESSON_IMAGE_ASSETS.colorsShapes,
        objectPosition: '50% 25%',
        motionPreset: 'pan-left',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Point: Which color is the sunny sky outside?',
          choices: ['Blue', 'Yellow', 'Red'],
          expectedChoice: 'Blue',
          explanation: 'Look up high — the sky outside is calm bright blue!',
        },
      },
      {
        id: 'colors-3',
        title: 'Meet Three Friendly Shapes',
        caption: 'A round circle, a four-sided square, and a bright star sit side by side.',
        narration: 'Next to the banana are three wooden shapes: a round circle, a neat square, and a five-point star!',
        focusLabel: 'Circle · Square · Star',
        imageUrl: LESSON_IMAGE_ASSETS.colorsShapes,
        objectPosition: '82% 60%',
        motionPreset: 'pan-right',
        durationMs: 7000,
      },
      {
        id: 'colors-4',
        title: 'Your Turn to Play',
        caption: 'Tap Start Lesson to name colors and shapes with Coach Sunny!',
        narration: 'You know your colors and shapes so well! Ready to play a quick game with Coach Sunny?',
        focusLabel: 'Ready to Practice',
        imageUrl: LESSON_IMAGE_ASSETS.colorsShapes,
        objectPosition: '50% 50%',
        motionPreset: 'gentle-rise',
        durationMs: 5500,
      },
    ],
  },

  counting: {
    key: 'counting',
    imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
    imageAlt: 'Glossy red apples and colorful wooden counting blocks lined up in a sunny classroom',
    headline: 'Count Slowly with Apples & Blocks',
    writeUp:
      'Point to each red apple and wooden block along the table. Counting slowly from one to five helps us see how many are in a row.',
    coachingLanguage: 'english',
    pictureCues: [
      { word: '1 · 2 · 3', spokenText: 'One, two, three! Count three apples slowly.', cueKind: 'number', accentColor: '#0284C7', symbol: '123' },
      { word: '4 · 5', spokenText: 'Four, five! Five fingers on one hand.', cueKind: 'number', accentColor: '#059669', symbol: '45' },
      { word: 'Add +1', spokenText: 'One more makes the group bigger!', cueKind: 'number', accentColor: '#D97706', symbol: '+1' },
    ],
    videoTitle: 'Counting & Adding Story Video',
    videoScenes: [
      {
        id: 'count-1',
        title: 'Point and Count Slowly',
        caption: 'Start on the left side and tap one block or apple at a time.',
        narration: 'Let us count together slowly! Start at the blue block on the left and count one, two, three.',
        focusLabel: '1 · 2 · 3',
        imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
        objectPosition: '22% 65%',
        motionPreset: 'pan-right',
        durationMs: 6500,
      },
      {
        id: 'count-2',
        title: 'Keep Going to Five',
        caption: 'After three comes four and five! The last number tells how many.',
        narration: 'Keep going right along the table: four, five! The last number we say tells us how many are in all.',
        focusLabel: '4 · 5',
        imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
        objectPosition: '60% 65%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
      },
      {
        id: 'count-3',
        title: 'Put Groups Together',
        caption: 'Two red apples plus two more apples makes four apples altogether!',
        narration: 'When we put two apples and two more apples together, we count one, two, three, four apples in all!',
        focusLabel: '2 + 2 = 4',
        imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
        objectPosition: '82% 65%',
        motionPreset: 'pan-left',
        durationMs: 7000,
        pauseQuestion: {
          prompt: 'Pause & Count: What is 2 apples plus 2 more apples?',
          choices: ['4 apples', '2 apples', '5 apples'],
          expectedChoice: '4 apples',
          explanation: 'Count all together: 1, 2, 3, 4 red apples!',
        },
      },
      {
        id: 'count-4',
        title: 'Count with Coach Sunny',
        caption: 'Now tap Start Lesson to count and add together!',
        narration: 'Wonderful counting! Now tap Start Lesson to count apples with Coach Sunny.',
        focusLabel: 'Ready to Count',
        imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
        objectPosition: '50% 55%',
        motionPreset: 'gentle-rise',
        durationMs: 5500,
      },
    ],
  },

  animals: {
    key: 'animals',
    imageUrl: LESSON_IMAGE_ASSETS.animalFriends,
    imageAlt: 'Friendly spotted cow, cheerful yellow duckling, and playful baby lion cub on a sunny meadow',
    headline: 'Meet Friendly Animal Pals',
    writeUp:
      'Say hello to our three meadow friends: a gentle spotted cow, a cheerful yellow duck, and a smiling lion cub. Every animal makes its own special sound!',
    coachingLanguage: 'english',
    pictureCues: [
      { word: 'Cow · Moo', spokenText: 'The spotted cow says Moo!', cueKind: 'sound', accentColor: '#0284C7', symbol: 'Moo' },
      { word: 'Duck · Quack', spokenText: 'The yellow duck says Quack quack!', cueKind: 'sound', accentColor: '#D97706', symbol: 'Quack' },
      { word: 'Lion · Roar', spokenText: 'The baby lion says Roar!', cueKind: 'sound', accentColor: '#DC2626', symbol: 'Roar' },
    ],
    videoTitle: 'Animal Friends & Sounds Video',
    videoScenes: [
      {
        id: 'animal-1',
        title: 'Meet the Spotted Cow',
        caption: 'A big friendly cow wears a gold bell and says "Moo!"',
        narration: 'First, say hello to the spotted cow! Look at her shiny bell. A gentle cow says Moo!',
        focusLabel: 'Cow · "Moo"',
        imageUrl: LESSON_IMAGE_ASSETS.animalFriends,
        objectPosition: '30% 55%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
      },
      {
        id: 'animal-2',
        title: 'Meet the Yellow Duckling',
        caption: 'In the middle, a little yellow duck flaps its wing and says "Quack!"',
        narration: 'Right in the middle is a happy little duck! Can you say Quack quack with the duckling?',
        focusLabel: 'Duck · "Quack"',
        imageUrl: LESSON_IMAGE_ASSETS.animalFriends,
        objectPosition: '50% 60%',
        motionPreset: 'gentle-rise',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Listen: Which animal friend says "Quack, quack!"?',
          choices: ['Yellow Duck', 'Spotted Cow', 'Lion Cub'],
          expectedChoice: 'Yellow Duck',
          explanation: 'The cheerful yellow duckling says Quack, quack!',
        },
      },
      {
        id: 'animal-3',
        title: 'Meet the Playful Lion Cub',
        caption: 'On the sunny grass, a fuzzy lion cub stretches its paws and lets out a gentle "Roar!"',
        narration: 'And look on the right! A friendly baby lion loves to smile and give a big playful Roar!',
        focusLabel: 'Lion · "Roar"',
        imageUrl: LESSON_IMAGE_ASSETS.animalFriends,
        objectPosition: '76% 55%',
        motionPreset: 'pan-left',
        durationMs: 7000,
      },
      {
        id: 'animal-4',
        title: 'Play Animal Sounds!',
        caption: 'Ready to tell Coach Sunny what each animal friend says?',
        narration: 'Great listening! Tap Start Lesson to match animal sounds with Coach Sunny.',
        focusLabel: 'Ready to Play',
        imageUrl: LESSON_IMAGE_ASSETS.animalFriends,
        objectPosition: '50% 50%',
        motionPreset: 'pan-right',
        durationMs: 5500,
      },
    ],
  },

  phonics: {
    key: 'phonics',
    imageUrl: LESSON_IMAGE_ASSETS.phonicsWords,
    imageAlt: 'Friendly orange cat beside a bright yellow pen and cozy blue bed in a sunny room',
    headline: 'Picture Sounds & First Words',
    writeUp:
      'Look at three picture words in this sunny room: a furry orange cat, a bright yellow pen, and a cozy blue bed. Hear the middle sound in each word!',
    coachingLanguage: 'english',
    pictureCues: [
      { word: 'Cat (/a/)', spokenText: 'Cuh, ah, tuh. Cat! Cat has the short ah sound.', cueKind: 'word', accentColor: '#D97706', symbol: 'a' },
      { word: 'Pen (/e/)', spokenText: 'Puh, eh, nuh. Pen! Pen has the short eh sound.', cueKind: 'word', accentColor: '#0284C7', symbol: 'e' },
      { word: 'Bed (/e/)', spokenText: 'Buh, eh, duh. Bed! Bed rhymes with red.', cueKind: 'word', accentColor: '#059669', symbol: 'eh' },
    ],
    videoTitle: 'Phonics Sound Blending Video',
    videoScenes: [
      {
        id: 'phonics-1',
        title: 'Short /a/ as in Cat',
        caption: 'Stretch the three sounds together: c — a — t makes "cat"!',
        narration: 'Look at the friendly orange cat! Let us stretch the sounds slowly: cuh, ah, tuh. Cat!',
        focusLabel: 'c · a · t -> cat',
        imageUrl: LESSON_IMAGE_ASSETS.phonicsWords,
        objectPosition: '32% 65%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
      },
      {
        id: 'phonics-2',
        title: 'Short /e/ as in Pen',
        caption: 'On the rug lies a yellow pen: p — e — n makes "pen".',
        narration: 'Now spot the yellow pen on the rug! Stretch its middle eh sound: puh, eh, nuh. Pen!',
        focusLabel: 'p · e · n -> pen',
        imageUrl: LESSON_IMAGE_ASSETS.phonicsWords,
        objectPosition: '46% 85%',
        motionPreset: 'pan-right',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Blend: Blend p - e - n together. What word do you hear?',
          choices: ['pen', 'cat', 'bed'],
          expectedChoice: 'pen',
          explanation: 'puh - eh - nuh blends into "pen"!',
        },
      },
      {
        id: 'phonics-3',
        title: 'Short /e/ as in Bed',
        caption: 'Behind the cat is a blue bed: b — e — d makes "bed".',
        narration: 'Behind the cat sits a cozy blue bed! Buh, eh, duh makes bed. Pen and bed share the same eh sound!',
        focusLabel: 'b · e · d -> bed',
        imageUrl: LESSON_IMAGE_ASSETS.phonicsWords,
        objectPosition: '75% 45%',
        motionPreset: 'pan-left',
        durationMs: 7000,
      },
      {
        id: 'phonics-4',
        title: 'Sound Out Words Together',
        caption: 'Tap Start Lesson to blend and match words with Coach Sunny!',
        narration: 'Awesome sound spotting! Tap Start Lesson to blend fun words with Coach Sunny.',
        focusLabel: 'Ready to Blend',
        imageUrl: LESSON_IMAGE_ASSETS.phonicsWords,
        objectPosition: '50% 50%',
        motionPreset: 'gentle-rise',
        durationMs: 5500,
      },
    ],
  },

  fractions: {
    key: 'fractions',
    imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
    imageAlt: 'Fraction comparison diagram showing equivalent halves, fourths, and sixths',
    headline: 'Equivalent Fractions & Ratios',
    writeUp:
      'Compare whole bars sliced into halves, quarters, and sixths. When both numerator and denominator scale by the same number, the shaded fraction stays equal!',
    coachingLanguage: 'english',
    diagramKind: 'fractions',
    pictureCues: [
      { word: '1/2 = 2/4', spokenText: 'One half covers the exact same bar length as two fourths!', cueKind: 'number', accentColor: '#0284C7', symbol: '½' },
      { word: 'Denominator', spokenText: 'The bottom number tells how many equal slices make one whole.', cueKind: 'number', accentColor: '#059669', symbol: '/n' },
      { word: 'Ratio Check', spokenText: 'Simplify a ratio or fraction by dividing both parts by their greatest common factor.', cueKind: 'number', accentColor: '#D97706', symbol: '∶' },
    ],
    videoTitle: 'Visualizing Equivalent Fractions',
    videoScenes: [
      {
        id: 'frac-1',
        title: 'Equal Wholes, Different Slices',
        caption: 'One half ($1/2$) and two fourths ($2/4$) cover identical bar length.',
        narration: 'Compare the two shaded bars! Cutting each half in two gives two fourths with the exact same total value.',
        focusLabel: '1/2 = 2/4 = 3/6',
        imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
        diagramKind: 'fractions',
        motionPreset: 'zoom-in',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Check: Which fraction equals 1/2?',
          choices: ['3/6', '3/4', '2/3'],
          expectedChoice: '3/6',
          explanation: 'Multiplying numerator and denominator of 1/2 by 3 gives 3/6.',
        },
      },
    ],
  },

  algebra: {
    key: 'algebra',
    imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
    imageAlt: 'Balanced algebra pan scale representing 3x - 4 = 11',
    headline: 'Solving Equations with a Pan Balance',
    writeUp:
      'Treat every equation like a balanced scale: whatever operation you apply to the left side must also happen on the right side until the unknown variable stands alone.',
    coachingLanguage: 'english',
    diagramKind: 'balance',
    pictureCues: [
      { word: '3x - 4 = 11', spokenText: 'Start by undoing minus four on both sides.', cueKind: 'number', accentColor: '#0284C7', symbol: '=' },
      { word: '+4 Both Pans', spokenText: 'Adding four leaves 3x equals 15.', cueKind: 'number', accentColor: '#059669', symbol: '+4' },
      { word: 'Check x = 5', spokenText: 'Plug 5 back in: 3 times 5 minus 4 equals 11!', cueKind: 'number', accentColor: '#D97706', symbol: 'x=5' },
    ],
    videoTitle: 'Linear Equation Balance Walkthrough',
    videoScenes: [
      {
        id: 'alg-1',
        title: 'Keep Both Pans Balanced',
        caption: 'Undo subtraction first (+4), then undo multiplication (÷3).',
        narration: 'To solve 3x minus 4 equals 11, first add 4 to both sides so 3x equals 15, then divide by 3.',
        focusLabel: '3x - 4 = 11 -> x = 5',
        imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
        diagramKind: 'balance',
        motionPreset: 'zoom-in',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Solve: After adding 4 to both sides of 3x - 4 = 11, what is the next balanced equation?',
          choices: ['3x = 15', '3x = 7', 'x = 15'],
          expectedChoice: '3x = 15',
          explanation: '11 + 4 equals 15, so 3x = 15!',
        },
      },
    ],
  },

  quadratics: {
    key: 'quadratics',
    imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
    imageAlt: 'Quadratic parabola graph showing vertex and x-intercepts',
    headline: 'Quadratic Functions, Roots & Turning Points',
    writeUp:
      'A quadratic curve forms a symmetric parabola. Read the vertex form $y = (x - h)^2 + k$ to spot its turning point $(h, k)$ and roots immediately.',
    coachingLanguage: 'english',
    diagramKind: 'quadratic',
    pictureCues: [
      { word: 'Vertex (h, k)', spokenText: 'The lowest or highest turning point sits on the line of symmetry.', cueKind: 'shape', accentColor: '#0284C7', symbol: '◡' },
      { word: 'Factoring Roots', spokenText: 'At x-intercepts, y equals zero.', cueKind: 'number', accentColor: '#059669', symbol: 'x' },
      { word: 'Discriminant', spokenText: 'b squared minus 4ac tells how many real roots exist.', cueKind: 'number', accentColor: '#D97706', symbol: 'Δ' },
    ],
    videoTitle: 'Parabolas & Quadratic Roots Video',
    videoScenes: [
      {
        id: 'quad-1',
        title: 'Symmetry & Vertex',
        caption: 'The line of symmetry passes straight through vertex $(2, -1)$.',
        narration: 'Notice how both roots sit at equal distance on either side of the vertex line x equals 2.',
        focusLabel: 'y = (x - 2)² - 1',
        imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
        diagramKind: 'quadratic',
        motionPreset: 'zoom-in',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Analyze: What are the roots where y = (x - 2)² - 1 crosses y = 0?',
          choices: ['x = 1 and x = 3', 'x = 0 and x = 4', 'x = -2 only'],
          expectedChoice: 'x = 1 and x = 3',
          explanation: '(x - 2)² = 1 gives x - 2 = ±1, so x = 1 or x = 3.',
        },
      },
    ],
  },

  circuits: {
    key: 'circuits',
    imageUrl: LESSON_IMAGE_ASSETS.plantsNature,
    imageAlt: 'Series electrical circuit diagram with battery, switch, and two bulbs',
    headline: 'Electric Circuits, Ohm’s Law & Continuity',
    writeUp:
      'Electric current needs an unbroken conducting loop from battery terminal back to battery. Ohm’s Law relates potential difference, current, and resistance: $V = IR$.',
    coachingLanguage: 'english',
    diagramKind: 'circuit',
    pictureCues: [
      { word: 'V = I × R', spokenText: 'Voltage equals current times resistance.', cueKind: 'number', accentColor: '#0284C7', symbol: 'Ω' },
      { word: 'Closed Loop', spokenText: 'Any break in a series loop stops every lamp along that branch.', cueKind: 'shape', accentColor: '#059669', symbol: '⚡' },
      { word: 'Ammeter Series', spokenText: 'Connect an ammeter in series to measure circuit current.', cueKind: 'word', accentColor: '#D97706', symbol: 'A' },
    ],
    videoTitle: 'Series & Parallel Circuit Lab',
    videoScenes: [
      {
        id: 'circ-1',
        title: 'Closed Path Continuity',
        caption: 'Opening the single switch interrupts current to both L1 and L2.',
        narration: 'In a series circuit, charge follows one path. Open the switch anywhere and both bulbs go out together.',
        focusLabel: 'V = I · R',
        imageUrl: LESSON_IMAGE_ASSETS.plantsNature,
        diagramKind: 'circuit',
        motionPreset: 'zoom-in',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Predict: If Bulb L1 unscrews in a series loop, what happens to L2?',
          choices: ['L2 turns off too', 'L2 glows twice as bright', 'Only the battery warms up'],
          expectedChoice: 'L2 turns off too',
          explanation: 'Unscrewing L1 breaks the single closed series path, stopping current to L2.',
        },
      },
    ],
  },

  particles: {
    key: 'particles',
    imageUrl: LESSON_IMAGE_ASSETS.plantsNature,
    imageAlt: 'Particle arrangement diagram comparing solid, liquid, and gas states of matter',
    headline: 'States of Matter & Kinetic Particle Theory',
    writeUp:
      'All matter consists of tiny moving particles. Solids hold regular vibrating positions, liquids slide closely past neighbors, and gases zoom apart filling every container.',
    coachingLanguage: 'english',
    diagramKind: 'particles',
    pictureCues: [
      { word: 'Solid Lattice', spokenText: 'Solid particles pack neatly and vibrate in fixed positions.', cueKind: 'shape', accentColor: '#0284C7', symbol: '■' },
      { word: 'Liquid Flow', spokenText: 'Liquid particles touch closely yet slide smoothly past one another.', cueKind: 'nature', accentColor: '#059669', symbol: '≈' },
      { word: 'Gas Expansion', spokenText: 'Heating increases kinetic energy so gas particles spread fast and collide with walls.', cueKind: 'nature', accentColor: '#D97706', symbol: '💨' },
    ],
    videoTitle: 'Kinetic Particle Model Video',
    videoScenes: [
      {
        id: 'part-1',
        title: 'Solid, Liquid & Gas Spacing',
        caption: 'Compare how tightly particles pack as thermal energy rises.',
        narration: 'Look inside the container! Heating supplies kinetic energy so particles loosen from neat rows into fast random motion.',
        focusLabel: 'Solid · Liquid · Gas',
        imageUrl: LESSON_IMAGE_ASSETS.plantsNature,
        diagramKind: 'particles',
        motionPreset: 'zoom-in',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Check: Why can a gas be compressed easily while a solid cannot?',
          choices: ['Gas has large empty spaces between particles', 'Gas particles vanish when pressed', 'Solid particles are made of iron'],
          expectedChoice: 'Gas has large empty spaces between particles',
          explanation: 'Large spaces between gas molecules allow them to be pushed closer together.',
        },
      },
    ],
  },

  kinematics: {
    key: 'kinematics',
    imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
    imageAlt: 'Velocity-time kinematics graph showing shaded displacement area',
    headline: 'Kinematics Graphs, Acceleration & Motion',
    writeUp:
      'On a velocity–time graph, the slope equals acceleration $a = \\frac{\\Delta v}{\\Delta t}$ and the area beneath the line equals total displacement $s$.',
    coachingLanguage: 'english',
    diagramKind: 'kinematics',
    pictureCues: [
      { word: 'Slope = a', spokenText: 'Steeper v-t line means larger acceleration!', cueKind: 'number', accentColor: '#0284C7', symbol: 'a' },
      { word: 'Area = s', spokenText: 'Area under the velocity-time graph gives displacement in meters.', cueKind: 'number', accentColor: '#059669', symbol: 's' },
      { word: 'v = u + at', spokenText: 'Final velocity equals initial velocity plus acceleration times time.', cueKind: 'number', accentColor: '#D97706', symbol: 'v' },
    ],
    videoTitle: 'Decoding Velocity–Time Graphs',
    videoScenes: [
      {
        id: 'kin-1',
        title: 'Gradient & Shaded Area',
        caption: 'Gradient measures acceleration; shaded area measures displacement.',
        narration: 'Two secrets live inside every v-t graph: slope gives acceleration, and the shaded area underneath gives distance travelled.',
        focusLabel: 'v = u + at · s = ½at²',
        imageUrl: LESSON_IMAGE_ASSETS.countingFruits,
        diagramKind: 'kinematics',
        motionPreset: 'zoom-in',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Calculate: If an object starts from rest and reaches 12 m/s in 4 s, what is its acceleration?',
          choices: ['3 m/s²', '48 m/s²', '8 m/s²'],
          expectedChoice: '3 m/s²',
          explanation: 'Acceleration is change in velocity divided by time: 12 ÷ 4 = 3 m/s².',
        },
      },
    ],
  },

  french: {
    key: 'french',
    imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
    imageAlt: 'Three cheerful children waving hello under a bright rainbow in a sunny school garden',
    headline: 'Bonjour! Say Hello in French',
    writeUp:
      'Wave hello with new friends under the rainbow! Say "Bonjour" to greet someone, "Merci" to say thank you, and "Au revoir" when waving goodbye.',
    coachingLanguage: 'french',
    pictureCues: [
      { word: 'Bonjour', spokenText: 'Bonjour! Bonjour means Hello in French.', cueKind: 'word', accentColor: '#0284C7', symbol: 'Hi' },
      { word: 'Merci', spokenText: 'Merci! Merci means Thank you in French.', cueKind: 'word', accentColor: '#059669', symbol: '★' },
      { word: 'Au revoir', spokenText: 'Au revoir! Au revoir means Goodbye.', cueKind: 'word', accentColor: '#D97706', symbol: 'Bye' },
    ],
    videoTitle: 'Bonjour! French Greetings Video',
    videoScenes: [
      {
        id: 'fr-1',
        title: 'Wave and Say Bonjour',
        caption: '"Bonjour" means Hello! Wave with a warm smile.',
        narration: 'Bonjour! Look at our friends waving under the rainbow. In French, Hello is Bonjour!',
        focusLabel: 'Bonjour = Hello',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '35% 55%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
      },
      {
        id: 'fr-2',
        title: 'Say Merci Kindly',
        caption: '"Merci" means Thank you! A kind word brightens the day.',
        narration: 'When someone shares a toy or a smile, we say Merci! Merci means Thank you.',
        focusLabel: 'Merci = Thank you',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '52% 55%',
        motionPreset: 'gentle-rise',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Speak: Which French word means "Thank you"?',
          choices: ['Merci', 'Bonjour', 'Deux'],
          expectedChoice: 'Merci',
          explanation: 'Merci means Thank you in French!',
        },
      },
      {
        id: 'fr-3',
        title: 'Count Un, Deux, Trois',
        caption: 'Count our three smiling friends in French: Un, Deux, Trois!',
        narration: 'Look! How many friends are waving? Let us count in French: Un, Deux, Trois! One, two, three!',
        focusLabel: 'Un · Deux · Trois',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '65% 55%',
        motionPreset: 'pan-left',
        durationMs: 6500,
      },
      {
        id: 'fr-4',
        title: 'Practice Speaking French',
        caption: 'Tap Start Lesson to greet Coach Sunny in French!',
        narration: 'Tres bien! Tap Start Lesson to practice Bonjour and Merci with Coach Sunny.',
        focusLabel: 'C’est parti!',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '50% 45%',
        motionPreset: 'pan-right',
        durationMs: 5500,
      },
    ],
  },

  spanish: {
    key: 'spanish',
    imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
    imageAlt: 'Three joyful children waving hello beneath a sunny rainbow',
    headline: '¡Hola! Say Hello in Spanish',
    writeUp:
      'Smile and wave hello with your garden friends! Say "Hola" for hello, "Gracias" for thank you, and count "Uno, dos, tres!" together.',
    coachingLanguage: 'spanish',
    pictureCues: [
      { word: 'Hola', spokenText: 'Hola! Hola means Hello in Spanish.', cueKind: 'word', accentColor: '#0284C7', symbol: 'Hi' },
      { word: 'Gracias', spokenText: 'Gracias! Gracias means Thank you in Spanish.', cueKind: 'word', accentColor: '#059669', symbol: '★' },
      { word: 'Uno, Dos, Tres', spokenText: 'Uno, dos, tres! One, two, three in Spanish.', cueKind: 'number', accentColor: '#D97706', symbol: '123' },
    ],
    videoTitle: '¡Hola! Spanish Greetings Video',
    videoScenes: [
      {
        id: 'es-1',
        title: 'Wave and Say Hola',
        caption: '"Hola" means Hello! Give a cheerful wave.',
        narration: 'Hola amigos! Look at our friends smiling in the sunshine. In Spanish, Hello is Hola!',
        focusLabel: 'Hola = Hello',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '35% 55%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
      },
      {
        id: 'es-2',
        title: 'Say Gracias Kindly',
        caption: '"Gracias" means Thank you!',
        narration: 'When a friend helps you, say Gracias! Gracias means Thank you in Spanish.',
        focusLabel: 'Gracias = Thank you',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '52% 55%',
        motionPreset: 'gentle-rise',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Speak: Which Spanish word means "Thank you"?',
          choices: ['Gracias', 'Hola', 'Tres'],
          expectedChoice: 'Gracias',
          explanation: 'Gracias means Thank you in Spanish!',
        },
      },
      {
        id: 'es-3',
        title: 'Count Uno, Dos, Tres',
        caption: 'Count three happy friends: Uno, dos, tres!',
        narration: 'Let us count our three smiling friends in Spanish: Uno, dos, tres!',
        focusLabel: 'Uno · Dos · Tres',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '65% 55%',
        motionPreset: 'pan-left',
        durationMs: 6500,
      },
      {
        id: 'es-4',
        title: 'Practice Speaking Spanish',
        caption: 'Tap Start Lesson to talk in Spanish with Coach Sunny!',
        narration: 'Muy bien! Tap Start Lesson to practice Hola and Gracias with Coach Sunny.',
        focusLabel: '¡Vamos!',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '50% 45%',
        motionPreset: 'pan-right',
        durationMs: 5500,
      },
    ],
  },

  nature: {
    key: 'nature',
    imageUrl: LESSON_IMAGE_ASSETS.plantsNature,
    imageAlt: 'Green sprout growing from rich soil with rain drops and a warm smiling sun',
    headline: 'Sun, Rain & Growing Plants',
    writeUp:
      'Watch how a tiny green sprout drinks cool water from raindrops and reaches up for warm golden sunlight to grow strong leaves and roots!',
    coachingLanguage: 'english',
    pictureCues: [
      { word: 'Soil & Roots', spokenText: 'Roots hold the plant steady in rich brown soil.', cueKind: 'nature', accentColor: '#92400E', symbol: '▼' },
      { word: 'Water Drops', spokenText: 'Cool raindrops give the green leaves a drink.', cueKind: 'nature', accentColor: '#0284C7', symbol: '●' },
      { word: 'Warm Sun', spokenText: 'Golden sunshine helps green leaves make food.', cueKind: 'nature', accentColor: '#D97706', symbol: '☀' },
    ],
    videoTitle: 'How Plants Grow Science Video',
    videoScenes: [
      {
        id: 'plant-1',
        title: 'Roots in the Soil',
        caption: 'Tiny roots stretch down into soft brown soil to hold the sprout.',
        narration: 'Look beneath the green sprout! Roots stretch into rich brown soil to drink water and hold steady.',
        focusLabel: 'Soil & Roots',
        imageUrl: LESSON_IMAGE_ASSETS.plantsNature,
        objectPosition: '50% 82%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
      },
      {
        id: 'plant-2',
        title: 'Cool Raindrops Fall',
        caption: 'Blue clouds send gentle raindrops so the thirsty plant can drink.',
        narration: 'Gentle blue clouds drop cool rain onto the leaves and down into the soil.',
        focusLabel: 'Water & Rain',
        imageUrl: LESSON_IMAGE_ASSETS.plantsNature,
        objectPosition: '36% 26%',
        motionPreset: 'pan-right',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Check: Which part of a plant drinks water underground from soil?',
          choices: ['Roots', 'Cloud', 'Petal'],
          expectedChoice: 'Roots',
          explanation: 'Roots reach down into soil to absorb water and hold the plant steady!',
        },
      },
      {
        id: 'plant-3',
        title: 'Warm Golden Sunlight',
        caption: 'Bright warm sunlight shines on green leaves to help them grow tall.',
        narration: 'The warm golden sun shines bright light on the leaves so the sprout can grow big and strong!',
        focusLabel: 'Sunlight & Growth',
        imageUrl: LESSON_IMAGE_ASSETS.plantsNature,
        objectPosition: '68% 30%',
        motionPreset: 'pan-left',
        durationMs: 6500,
      },
      {
        id: 'plant-4',
        title: 'Talk About Nature',
        caption: 'Tap Start Lesson to explore plants and nature with Coach Sunny!',
        narration: 'You learned what every plant needs: soil, water, air, and sunlight! Tap Start Lesson to talk with Coach Sunny.',
        focusLabel: 'Ready to Explore',
        imageUrl: LESSON_IMAGE_ASSETS.plantsNature,
        objectPosition: '50% 50%',
        motionPreset: 'gentle-rise',
        durationMs: 5500,
      },
    ],
  },

  sentences: {
    key: 'sentences',
    imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
    imageAlt: 'Happy children waving and sharing friendly stories in a sunny garden',
    headline: 'Picture Stories & Friendly Words',
    writeUp:
      'Every picture tells a story! Look at who is in the garden, what they are doing, and use bright clear words to share what you see.',
    coachingLanguage: 'english',
    pictureCues: [
      { word: 'Who?', spokenText: 'Who is in the picture? Three happy friends!', cueKind: 'word', accentColor: '#0284C7', symbol: '☺' },
      { word: 'Action', spokenText: 'What are they doing? Waving hello and smiling!', cueKind: 'word', accentColor: '#059669', symbol: '▶' },
      { word: 'Where?', spokenText: 'Where are they? In a sunny flower garden!', cueKind: 'nature', accentColor: '#D97706', symbol: '✦' },
    ],
    videoTitle: 'Build a Picture Story Video',
    videoScenes: [
      {
        id: 'story-1',
        title: 'First: Name Who',
        caption: 'Start by naming who is in the picture: "Three friends..."',
        narration: 'Every good story starts with Who! Look at the picture and name who you see: three happy friends.',
        focusLabel: 'Who: Three Friends',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '48% 58%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
      },
      {
        id: 'story-2',
        title: 'Next: Tell What They Do',
        caption: 'Add an action word: "...wave hello under the rainbow!"',
        narration: 'Now add what they are doing! Three happy friends wave hello with big smiles.',
        focusLabel: 'Action: Wave Hello',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '50% 35%',
        motionPreset: 'gentle-rise',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Build: Which action word fits what the friends are doing?',
          choices: ['wave', 'sleep', 'dig'],
          expectedChoice: 'wave',
          explanation: 'The friends wave hello under the bright rainbow!',
        },
      },
      {
        id: 'story-3',
        title: 'Put It All Together',
        caption: '"Three friends wave hello in the sunny garden!" That is a complete thought.',
        narration: 'Put both parts together: Three friends wave hello in the sunny garden! That makes a full sentence.',
        focusLabel: 'Complete Sentence',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '50% 50%',
        motionPreset: 'pan-right',
        durationMs: 6500,
      },
    ],
  },

  yoruba: {
    key: 'yoruba',
    imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
    imageAlt: 'Smiling children waving warmly under a rainbow in Yorùbá class',
    headline: 'Ẹ kú àárọ̀! Friendly Yorùbá Greetings',
    writeUp:
      'Greet friends and elders with warmth in Yorùbá! Say "Ẹ kú àárọ̀" in the morning, "Ẹ ṣé" to say thank you, and count "Ọ̀kan, èjì, ẹ̀ta" (1, 2, 3).',
    coachingLanguage: 'yoruba',
    pictureCues: [
      { word: 'Ẹ kú àárọ̀', spokenText: 'Eh koo ah-roh! Good morning in Yoruba.', cueKind: 'word', accentColor: '#0284C7', symbol: '☀' },
      { word: 'Ẹ ṣé', spokenText: 'Eh sheh! Thank you respectfully in Yoruba.', cueKind: 'word', accentColor: '#059669', symbol: '★' },
      { word: 'Ọ̀kan · Èjì · Ẹ̀ta', spokenText: 'Oh-kan, eh-jee, eh-ta! One, two, three in Yoruba.', cueKind: 'number', accentColor: '#D97706', symbol: '123' },
    ],
    videoTitle: 'Ẹ kú àárọ̀! Yorùbá Greetings Video',
    videoScenes: [
      {
        id: 'yo-1',
        title: 'Morning Greeting · Ẹ kú àárọ̀',
        caption: 'Say "Ẹ kú àárọ̀" with a warm smile to wish someone Good morning!',
        narration: 'Look at our friends smiling in the morning light! In Yoruba, Good morning is E ku aaro.',
        focusLabel: 'Ẹ kú àárọ̀ = Good morning',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '40% 55%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
      },
      {
        id: 'yo-2',
        title: 'Gratitude · Ẹ ṣé',
        caption: 'Say "Ẹ ṣé" when someone helps you or shares something nice.',
        narration: 'To say Thank you in Yoruba, say E se! Polite words build friendship everywhere.',
        focusLabel: 'Ẹ ṣé = Thank you',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '58% 55%',
        motionPreset: 'pan-left',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Check: Which Yorùbá phrase means "Thank you"?',
          choices: ['Ẹ ṣé', 'O dàbọ̀', 'Ọ̀kan'],
          expectedChoice: 'Ẹ ṣé',
          explanation: 'Ẹ ṣé means Thank you respectfully in Yorùbá!',
        },
      },
    ],
  },

  igbo: {
    key: 'igbo',
    imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
    imageAlt: 'Friendly children greeting joyfully in Igbo',
    headline: 'Ụtụtụ ọma! Cheerful Igbo Greetings',
    writeUp:
      'Share warm hospitality in Igbo! Say "Ụtụtụ ọma" for good morning, "Daalụ" for thank you, and count "Otu, abụọ, atọ" (1, 2, 3).',
    coachingLanguage: 'igbo',
    pictureCues: [
      { word: 'Ụtụtụ ọma', spokenText: 'Oo-too-too oh-ma! Good morning in Igbo.', cueKind: 'word', accentColor: '#0284C7', symbol: '☀' },
      { word: 'Daalụ', spokenText: 'Dah-loo! Thank you in Igbo.', cueKind: 'word', accentColor: '#059669', symbol: '★' },
      { word: 'Otu · Abụọ · Atọ', spokenText: 'Oh-too, ah-bwo, ah-toh! One, two, three in Igbo.', cueKind: 'number', accentColor: '#D97706', symbol: '123' },
    ],
    videoTitle: 'Ụtụtụ ọma! Igbo Greetings Video',
    videoScenes: [
      {
        id: 'ig-1',
        title: 'Morning Greeting · Ụtụtụ ọma',
        caption: 'Wave warmly and greet someone with "Ụtụtụ ọma!"',
        narration: 'In Igbo, Good morning is Ututu oma! Say it with a warm morning smile.',
        focusLabel: 'Ụtụtụ ọma = Good morning',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '40% 55%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
      },
      {
        id: 'ig-2',
        title: 'Gratitude · Daalụ',
        caption: 'Say "Daalụ" when someone gives a gift or lends a hand.',
        narration: 'To say Thank you in Igbo, say Daalu!',
        focusLabel: 'Daalụ = Thank you',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '60% 55%',
        motionPreset: 'pan-left',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Check: Which Igbo word means "Thank you"?',
          choices: ['Daalụ', 'Ndewo', 'Atọ'],
          expectedChoice: 'Daalụ',
          explanation: 'Daalụ means Thank you in Igbo!',
        },
      },
    ],
  },

  hausa: {
    key: 'hausa',
    imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
    imageAlt: 'Welcoming students smiling together in Hausa language class',
    headline: 'Ina kwana! Warm Hausa Greetings',
    writeUp:
      'Greet neighbors kindly in Hausa! Ask "Ina kwana?" (How did you sleep / Good morning), reply "Lafiya lau" (Very well), and say "Na gode" for thank you.',
    coachingLanguage: 'hausa',
    pictureCues: [
      { word: 'Ina kwana', spokenText: 'Ee-nah kwah-nah! Good morning in Hausa.', cueKind: 'word', accentColor: '#0284C7', symbol: '☀' },
      { word: 'Na gode', spokenText: 'Nah go-deh! Thank you in Hausa.', cueKind: 'word', accentColor: '#059669', symbol: '★' },
      { word: 'Ɗaya · Biyu · Uku', spokenText: 'Dah-yah, bee-yoo, oo-koo! One, two, three in Hausa.', cueKind: 'number', accentColor: '#D97706', symbol: '123' },
    ],
    videoTitle: 'Ina kwana! Hausa Greetings Video',
    videoScenes: [
      {
        id: 'ha-1',
        title: 'Ask Ina kwana?',
        caption: 'Greet warmly in the morning with "Ina kwana?" and reply "Lafiya lau".',
        narration: 'In Hausa, ask Ina kwana for Good morning, and answer Lafiya lau for Very well!',
        focusLabel: 'Ina kwana = Good morning',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '42% 55%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Check: How do you reply warmly to "Ina kwana?"',
          choices: ['Lafiya lau', 'Sai an jima', 'Uku'],
          expectedChoice: 'Lafiya lau',
          explanation: 'Lafiya lau means I am very well!',
        },
      },
    ],
  },

  swahili: {
    key: 'swahili',
    imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
    imageAlt: 'Students greeting one another in Swahili',
    headline: 'Jambo & Habari! Swahili Greetings',
    writeUp:
      'Say hello across East Africa in Kiswahili! Say "Habari" (How are you), answer "Nzuri" (Good/Fine), say "Asante" for thank you, and count "Moja, mbili, tatu".',
    coachingLanguage: 'swahili',
    pictureCues: [
      { word: 'Habari · Nzuri', spokenText: 'Hah-bah-ree! Nzoo-ree means fine in Swahili.', cueKind: 'word', accentColor: '#0284C7', symbol: 'Hi' },
      { word: 'Asante', spokenText: 'Ah-sahn-teh! Asante means Thank you in Swahili.', cueKind: 'word', accentColor: '#059669', symbol: '★' },
      { word: 'Moja · Mbili · Tatu', spokenText: 'Mo-jah, mbee-lee, tah-too! One, two, three in Swahili.', cueKind: 'number', accentColor: '#D97706', symbol: '123' },
    ],
    videoTitle: 'Habari! Swahili Greetings Video',
    videoScenes: [
      {
        id: 'sw-1',
        title: 'Greet with Habari & Asante',
        caption: 'Ask "Habari?", answer "Nzuri!", and always say "Asante" for Thank you.',
        narration: 'In Swahili, ask Habari to say How are you, reply Nzuri for Fine, and say Asante for Thank you!',
        focusLabel: 'Asante = Thank you',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '48% 55%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Check: What does "Asante" mean in Swahili?',
          choices: ['Thank you', 'Goodbye', 'Three'],
          expectedChoice: 'Thank you',
          explanation: 'Asante means Thank you in Kiswahili!',
        },
      },
    ],
  },

  mandarin: {
    key: 'mandarin',
    imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
    imageAlt: 'Children smiling together while practicing Mandarin Chinese',
    headline: 'Nǐ hǎo! Mandarin Tones & Counting',
    writeUp:
      'Explore Mandarin Chinese! Wave and say "Nǐ hǎo" (Hello), "Xièxie" (Thank you), and count "Yī, èr, sān" (One, two, three) with clear tonal rhythm.',
    coachingLanguage: 'mandarin',
    pictureCues: [
      { word: 'Nǐ hǎo (你好)', spokenText: 'Nee how! Hello in Mandarin.', cueKind: 'word', accentColor: '#0284C7', symbol: '好' },
      { word: 'Xièxie (谢谢)', spokenText: 'Shyeh-shyeh! Thank you in Mandarin.', cueKind: 'word', accentColor: '#059669', symbol: '★' },
      { word: 'Yī · Èr · Sān', spokenText: 'Yee, arr, sahn! One, two, three in Mandarin.', cueKind: 'number', accentColor: '#D97706', symbol: '123' },
    ],
    videoTitle: 'Nǐ hǎo! Mandarin Video Lesson',
    videoScenes: [
      {
        id: 'zh-1',
        title: 'Say Nǐ hǎo & Count Yī, Èr, Sān',
        caption: 'Wave and greet "Nǐ hǎo!", then count Yī (1), Èr (2), Sān (3).',
        narration: 'In Mandarin, wave hello with Ni hao, say Xiexie for Thank you, and count Yi, Er, San!',
        focusLabel: 'Nǐ hǎo · Xièxie',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '48% 55%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Check: Which Mandarin phrase means "Hello"?',
          choices: ['Nǐ hǎo (你好)', 'Xièxie (谢谢)', 'Sān (三)'],
          expectedChoice: 'Nǐ hǎo (你好)',
          explanation: 'Nǐ hǎo (你好) is Hello in Mandarin Chinese!',
        },
      },
    ],
  },

  arabic: {
    key: 'arabic',
    imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
    imageAlt: 'Friendly children waving together while practicing Arabic greetings and numbers',
    headline: 'Marḥaban! Friendly Arabic Greetings',
    writeUp:
      'Wave hello in Arabic! Say "Marḥaban" (مَرْحَبًا) for hello, "Shukran" (شُكْرًا) for thank you, and count "Wāḥid, Ithnān, Thalāthah" (1, 2, 3).',
    coachingLanguage: 'arabic',
    pictureCues: [
      { word: 'Marḥaban (مَرْحَبًا)', spokenText: 'Mar-ha-ban! Hello in Arabic.', cueKind: 'word', accentColor: '#0284C7', symbol: 'م' },
      { word: 'Shukran (شُكْرًا)', spokenText: 'Shook-ran! Thank you in Arabic.', cueKind: 'word', accentColor: '#059669', symbol: '★' },
      { word: 'Wāḥid · Ithnān · Thalāthah', spokenText: 'Wahid, Ithnan, Thalathah! One, two, three in Arabic.', cueKind: 'number', accentColor: '#D97706', symbol: '١٢٣' },
    ],
    videoTitle: 'Marḥaban! Arabic Greetings Video',
    videoScenes: [
      {
        id: 'ar-1',
        title: 'Greet with Marḥaban',
        caption: 'Say "Marḥaban" with a cheerful wave to welcome a friend.',
        narration: 'Marhaban! In Arabic, Hello is Marhaban. Wave and say Marhaban together!',
        focusLabel: 'Marḥaban = Hello',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '38% 55%',
        motionPreset: 'zoom-in',
        durationMs: 6500,
      },
      {
        id: 'ar-2',
        title: 'Say Shukran & Count 1–3',
        caption: '"Shukran" means Thank you, and Wāḥid, Ithnān, Thalāthah counts 1, 2, 3!',
        narration: 'Say Shukran for Thank you! And count our friends: Wahid, Ithnan, Thalathah!',
        focusLabel: 'Shukran = Thank you',
        imageUrl: LESSON_IMAGE_ASSETS.greetingsWorld,
        objectPosition: '58% 55%',
        motionPreset: 'pan-left',
        durationMs: 6500,
        pauseQuestion: {
          prompt: 'Pause & Check: Which Arabic word means "Thank you"?',
          choices: ['Shukran (شُكْرًا)', 'Marḥaban (مَرْحَبًا)', 'Wāḥid (وَاحِد)'],
          expectedChoice: 'Shukran (شُكْرًا)',
          explanation: 'Shukran (شُكْرًا) means Thank you in Arabic!',
        },
      },
    ],
  },
};

export function resolveLessonMedia(
  subject: string,
  topic: string,
  coachingLanguage: CoachingLanguage = 'english'
): LessonMediaBundle {
  const s = subject.toLowerCase();
  const t = topic.toLowerCase();

  if (coachingLanguage === 'french' || s.includes('french')) {
    return MEDIA_LIBRARY.french;
  }
  if (coachingLanguage === 'spanish' || s.includes('spanish')) {
    return MEDIA_LIBRARY.spanish;
  }
  if (coachingLanguage === 'yoruba' || s.includes('yoruba') || s.includes('yorùbá')) {
    return MEDIA_LIBRARY.yoruba;
  }
  if (coachingLanguage === 'igbo' || s.includes('igbo')) {
    return MEDIA_LIBRARY.igbo;
  }
  if (coachingLanguage === 'hausa' || s.includes('hausa')) {
    return MEDIA_LIBRARY.hausa;
  }
  if (coachingLanguage === 'swahili' || s.includes('swahili')) {
    return MEDIA_LIBRARY.swahili;
  }
  if (coachingLanguage === 'mandarin' || s.includes('mandarin')) {
    return MEDIA_LIBRARY.mandarin;
  }
  if (coachingLanguage === 'arabic' || s.includes('arabic')) {
    return MEDIA_LIBRARY.arabic;
  }
  if (t.includes('circuit') || t.includes('electricity') || t.includes('energy') || s.includes('electricity')) {
    return MEDIA_LIBRARY.circuits;
  }
  if (t.includes('matter') || t.includes('particle') || t.includes('heat') || t.includes('solid')) {
    return MEDIA_LIBRARY.particles;
  }
  if (t.includes('kinematics') || t.includes('velocity') || t.includes('motion')) {
    return MEDIA_LIBRARY.kinematics;
  }
  if (t.includes('quadratic') || t.includes('parabola')) {
    return MEDIA_LIBRARY.quadratics;
  }
  if (t.includes('equation') || t.includes('algebra') || s.includes('algebra')) {
    return MEDIA_LIBRARY.algebra;
  }
  if (t.includes('fraction') || t.includes('ratio')) {
    return MEDIA_LIBRARY.fractions;
  }
  if (t.includes('color') || t.includes('shape') || s.includes('color') || s.includes('shape')) {
    return MEDIA_LIBRARY.colors;
  }
  if (
    t.includes('animal') ||
    t.includes('lion') ||
    t.includes('cow') ||
    t.includes('duck') ||
    t.includes('habitat') ||
    s.includes('animal')
  ) {
    return MEDIA_LIBRARY.animals;
  }
  if (
    t.includes('count') ||
    t.includes('add') ||
    t.includes('sum') ||
    t.includes('number') ||
    t.includes('money') ||
    t.includes('multiplication') ||
    t.includes('skip') ||
    s.includes('math') ||
    s.includes('counting')
  ) {
    return MEDIA_LIBRARY.counting;
  }
  if (
    t.includes('plant') ||
    t.includes('water') ||
    t.includes('weather') ||
    t.includes('body') ||
    t.includes('solar') ||
    s.includes('nature') ||
    s.includes('science') ||
    s.includes('living') ||
    s.includes('physics')
  ) {
    return MEDIA_LIBRARY.nature;
  }
  if (
    t.includes('vowel') ||
    t.includes('phonics') ||
    t.includes('blend') ||
    t.includes('sight') ||
    t.includes('rhyme') ||
    t.includes('word') ||
    s.includes('phonics')
  ) {
    return MEDIA_LIBRARY.phonics;
  }
  if (
    t.includes('sentence') ||
    t.includes('story') ||
    t.includes('stories') ||
    t.includes('favorite') ||
    t.includes('greeting') ||
    t.includes('thesis') ||
    t.includes('inference') ||
    s.includes('reading') ||
    s.includes('speaking') ||
    s.includes('english') ||
    s.includes('rhetoric')
  ) {
    return MEDIA_LIBRARY.sentences;
  }

  return MEDIA_LIBRARY.colors;
}

export function topicHasVideoLesson(
  subject: string,
  topic: string,
  coachingLanguage: CoachingLanguage = 'english'
): boolean {
  const media = resolveLessonMedia(subject, topic, coachingLanguage);
  return Boolean(media.videoScenes && media.videoScenes.length > 0);
}
