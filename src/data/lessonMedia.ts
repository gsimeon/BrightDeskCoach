import { CoachingLanguage } from '../types';

export type SceneMotionPreset = 'zoom-in' | 'pan-left' | 'pan-right' | 'gentle-rise';

export interface PictureWordCue {
  word: string;
  spokenText: string;
  cueKind: 'color' | 'number' | 'sound' | 'word' | 'shape' | 'nature';
  accentColor: string;
  symbol: string;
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
}

export interface LessonMediaBundle {
  key: string;
  imageUrl: string;
  imageAlt: string;
  headline: string;
  writeUp: string;
  coachingLanguage: CoachingLanguage;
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
    t.includes('fraction') ||
    t.includes('equation') ||
    s.includes('math') ||
    s.includes('algebra') ||
    s.includes('counting')
  ) {
    return MEDIA_LIBRARY.counting;
  }
  if (
    t.includes('plant') ||
    t.includes('water') ||
    t.includes('weather') ||
    t.includes('matter') ||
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
    s.includes('reading') ||
    s.includes('speaking') ||
    s.includes('english')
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
