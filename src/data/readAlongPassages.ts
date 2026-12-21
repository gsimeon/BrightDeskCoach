import { CoachingLanguage, LevelBand } from '../types';
import { LESSON_IMAGE_ASSETS } from './lessonMedia';

export type ReadAlongCategory =
  | 'pre_reader'
  | 'primary_jss'
  | 'yoruba_bilingual'
  | 'igbo_bilingual'
  | 'hausa_bilingual';

export interface ReadAlongGlossaryItem {
  word: string;
  englishMeaning: string;
  phonetic: string;
  sampleSentence: string;
}

export interface ReadAlongPassage {
  id: string;
  title: string;
  category: ReadAlongCategory;
  levelBand: LevelBand;
  levelLabel: string;
  language: CoachingLanguage;
  text: string;
  bilingualTranslation?: string;
  bilingualLanguageLabel?: string;
  sceneImageUrl?: string;
  sceneAlt?: string;
  glossary?: ReadAlongGlossaryItem[];
}

export const READ_ALONG_PASSAGES: ReadAlongPassage[] = [
  {
    id: 'ra-early-1',
    title: 'Sunny Morning Walk',
    category: 'pre_reader',
    levelBand: 'nursery',
    levelLabel: 'Pre-K / Primary 1 · Starter',
    language: 'english',
    sceneImageUrl: LESSON_IMAGE_ASSETS.ngNatureRain,
    sceneAlt: 'Warm morning sunshine and garden raindrops over a young mango plant',
    text: 'The bright yellow sun wakes up the green garden. A little bird sits on the warm branch and sings a happy song.',
    glossary: [
      {
        word: 'garden',
        englishMeaning: 'a sunny outdoor place where plants and flowers grow',
        phonetic: 'gar-den',
        sampleSentence: 'Rain helps the green garden grow.',
      },
      {
        word: 'branch',
        englishMeaning: 'a strong wooden arm growing from a tree trunk',
        phonetic: 'branch',
        sampleSentence: 'A little bird rests on the branch.',
      },
    ],
  },
  {
    id: 'ra-pre-tunde-market',
    title: 'Tunde at the Mango Stall',
    category: 'pre_reader',
    levelBand: 'nursery',
    levelLabel: 'Pre-Reader · Picture Story',
    language: 'english',
    sceneImageUrl: LESSON_IMAGE_ASSETS.ngMarketCounting,
    sceneAlt: 'Sunlit Nigerian fruit stall with golden mangoes, oranges, and yellow bananas',
    text: 'Mama places five sweet mangoes inside a brown basket. Tunde counts slowly: one, two, three, four, five golden mangoes for home!',
    glossary: [
      {
        word: 'mangoes',
        englishMeaning: 'sweet golden tropical fruits',
        phonetic: 'man-gohz',
        sampleSentence: 'Five golden mangoes sit inside the basket.',
      },
      {
        word: 'basket',
        englishMeaning: 'a woven holder used to carry fruit from the market',
        phonetic: 'bas-kit',
        sampleSentence: 'Mama fills the woven basket gently.',
      },
    ],
  },
  {
    id: 'ra-pri-2',
    title: 'Ada Plants a Mango Seed',
    category: 'primary_jss',
    levelBand: 'primary',
    levelLabel: 'Primary 2–4 · Grades 2–4',
    language: 'english',
    sceneImageUrl: LESSON_IMAGE_ASSETS.ngNatureRain,
    sceneAlt: 'Children tending a sprouting mango tree in a Nigerian home garden',
    text: 'Ada carried cool water in a blue bucket to her small mango tree. Every morning she checked the green leaves growing taller in the warm sunlight.',
  },
  {
    id: 'ra-adp-3',
    title: 'Sharing at the Fruit Stand',
    category: 'primary_jss',
    levelBand: 'adaptive',
    levelLabel: 'Adaptive Growth · Steady Pace',
    language: 'english',
    sceneImageUrl: LESSON_IMAGE_ASSETS.ngMarketCounting,
    sceneAlt: 'Fresh bananas and oranges neatly arranged in woven baskets',
    text: 'Four sweet bananas sit in the woven basket. Tunde counts four coins slowly and smiles as he shares one fruit with his sister.',
  },
  {
    id: 'ra-jss-4',
    title: 'How Solar Panels Help Schools',
    category: 'primary_jss',
    levelBand: 'jss',
    levelLabel: 'Upper Primary / JSS · Informational',
    language: 'english',
    sceneImageUrl: LESSON_IMAGE_ASSETS.ngClassroomReading,
    sceneAlt: 'Bright sunlit Nigerian school reading corner and classroom desks',
    text: 'Clean solar panels capture bright sunlight during the day and store steady electrical energy inside safe batteries so science laboratories stay lit even after sunset.',
  },
  {
    id: 'ra-yo-1',
    title: 'Àárọ̀ Rere · Ayo’s Morning Song (Yorùbá)',
    category: 'yoruba_bilingual',
    levelBand: 'primary',
    levelLabel: 'Yorùbá & English · Bilingual Story',
    language: 'yoruba',
    bilingualLanguageLabel: 'Yorùbá -> English',
    sceneImageUrl: LESSON_IMAGE_ASSETS.ngHomeGreetings,
    sceneAlt: 'Nigerian grandparents, mother, and children greeting warmly at sunrise',
    text: 'Ẹ kú àárọ̀ bàbá àti ìyá. Ayọ̀ mú mángò mẹ́ta wá sí ilé. Ìyá rẹ̀ rẹ́rìn-ín ó sì wí pé ẹ ṣé púpọ̀!',
    bilingualTranslation:
      'Good morning Father and Mother. Ayo brings three mangoes home. His mother smiles and says thank you very much!',
    glossary: [
      {
        word: 'Ẹ kú àárọ̀',
        englishMeaning: 'Good morning (warm respectful greeting)',
        phonetic: 'Eh koo ah-roh',
        sampleSentence: 'Ẹ kú àárọ̀, Bàbá!',
      },
      {
        word: 'mángò mẹ́ta',
        englishMeaning: 'three mangoes',
        phonetic: 'mahn-goh meh-tah',
        sampleSentence: 'Ayọ̀ ní mángò mẹ́ta.',
      },
      {
        word: 'ẹ ṣé',
        englishMeaning: 'thank you',
        phonetic: 'eh sheh',
        sampleSentence: 'Ẹ ṣé púpọ̀ fún oúnjẹ.',
      },
    ],
  },
  {
    id: 'ra-yo-2',
    title: 'Ọjà Mángò · Counting at the Stall (Yorùbá)',
    category: 'yoruba_bilingual',
    levelBand: 'nursery',
    levelLabel: 'Yorùbá Starter · Bilingual',
    language: 'yoruba',
    bilingualLanguageLabel: 'Yorùbá -> English',
    sceneImageUrl: LESSON_IMAGE_ASSETS.ngMarketCounting,
    sceneAlt: 'Woven baskets full of mangoes and bananas at a bright Nigerian stall',
    text: 'Ọ̀kan, èjì, ẹ̀ta, ẹ̀rin! Màmá tò ògèdè dídùn sínú agbọ̀n. Ẹ ṣé Màmá!',
    bilingualTranslation:
      'One, two, three, four! Mama arranges sweet bananas inside the basket. Thank you, Mama!',
    glossary: [
      {
        word: 'Ọ̀kan · Èjì · Ẹ̀ta · Ẹ̀rin',
        englishMeaning: 'One, two, three, four',
        phonetic: 'Oh-kan, eh-jee, eh-tah, eh-rin',
        sampleSentence: 'Mo ka ọ̀kan, èjì, ẹ̀ta.',
      },
      {
        word: 'agbọ̀n',
        englishMeaning: 'woven basket',
        phonetic: 'ahg-bon',
        sampleSentence: 'Mángò wà nínú agbọ̀n.',
      },
    ],
  },
  {
    id: 'ra-ig-1',
    title: 'Ụtụtụ Ọma · Ada’s Courtyard Greeting (Igbo)',
    category: 'igbo_bilingual',
    levelBand: 'primary',
    levelLabel: 'Igbo & English · Bilingual Story',
    language: 'igbo',
    bilingualLanguageLabel: 'Igbo -> English',
    sceneImageUrl: LESSON_IMAGE_ASSETS.ngHomeGreetings,
    sceneAlt: 'Smiling Nigerian family courtyard greeting warmly at sunrise',
    text: 'Ụtụtụ ọma Nne na Nna! Ada buuru mmiri dị jụụ n’ime bọket. Nna ya mụmụrụ ọnụ ọchị sị ya daalụ nwa m.',
    bilingualTranslation:
      'Good morning Mother and Father! Ada carried cool water inside a bucket. Her father smiled brightly and said thank you, my child.',
    glossary: [
      {
        word: 'Ụtụtụ ọma',
        englishMeaning: 'Good morning',
        phonetic: 'Oo-too-too oh-ma',
        sampleSentence: 'Ụtụtụ ọma, Nne!',
      },
      {
        word: 'mmiri',
        englishMeaning: 'water',
        phonetic: 'm-mee-ree',
        sampleSentence: 'Nye m mmiri dị jụụ.',
      },
      {
        word: 'Daalụ',
        englishMeaning: 'Thank you / Well done',
        phonetic: 'Dah-loo',
        sampleSentence: 'Daalụ maka enyemaka gị.',
      },
    ],
  },
  {
    id: 'ra-ig-2',
    title: 'Ọrọma na Unere · Counting Fruit (Igbo)',
    category: 'igbo_bilingual',
    levelBand: 'nursery',
    levelLabel: 'Igbo Starter · Bilingual',
    language: 'igbo',
    bilingualLanguageLabel: 'Igbo -> English',
    sceneImageUrl: LESSON_IMAGE_ASSETS.ngMarketCounting,
    sceneAlt: 'Oranges and bananas neatly packed in woven market baskets',
    text: 'Otu, abụọ, atọ, anọ! Chidi na-agụ ọrọma n’ahịa. Daalụ Nne maka mkpụrụ osisi!',
    bilingualTranslation:
      'One, two, three, four! Chidi counts oranges at the market. Thank you Mother for the fresh fruit!',
    glossary: [
      {
        word: 'Otu · Abụọ · Atọ · Anọ',
        englishMeaning: 'One, two, three, four',
        phonetic: 'Oh-too, ah-bwo, ah-toh, ah-noh',
        sampleSentence: 'Anyị nwere ọrọma anọ.',
      },
      {
        word: 'ọrọma',
        englishMeaning: 'orange fruit',
        phonetic: 'oh-roh-mah',
        sampleSentence: 'Ọrọma a tọrọ ụtọ.',
      },
    ],
  },
  {
    id: 'ra-ha-1',
    title: 'Gonar Musa · Musa’s Rain Garden (Hausa)',
    category: 'hausa_bilingual',
    levelBand: 'primary',
    levelLabel: 'Hausa & English · Bilingual Story',
    language: 'hausa',
    bilingualLanguageLabel: 'Hausa -> English',
    sceneImageUrl: LESSON_IMAGE_ASSETS.ngNatureRain,
    sceneAlt: 'Young green mango tree growing in bright sunlight and gentle rain',
    text: 'Ina kwana Baba? Lafiya lau Musa! Ruwan sama ya ba ƙaramin itacen mangwaro ruwa, rana kuma ta haska ganyensa.',
    bilingualTranslation:
      'Good morning Father! Very well, Musa! Cool rain gave the small mango tree water, and warm sunshine lit up its green leaves.',
    glossary: [
      {
        word: 'Ina kwana',
        englishMeaning: 'Good morning (How did you sleep?)',
        phonetic: 'Ee-nah kwah-nah',
        sampleSentence: 'Ina kwana, Malam Musa?',
      },
      {
        word: 'Lafiya lau',
        englishMeaning: 'Very well / Healthy and calm',
        phonetic: 'Lah-fee-yah lah-oo',
        sampleSentence: 'Mun tashi lafiya lau.',
      },
      {
        word: 'Ruwan sama',
        englishMeaning: 'Rainwater',
        phonetic: 'Roo-wahn sah-mah',
        sampleSentence: 'Ruwan sama yana taimakon shuka.',
      },
    ],
  },
  {
    id: 'ra-ha-2',
    title: 'A Kasuwa · Market Fruit Count (Hausa)',
    category: 'hausa_bilingual',
    levelBand: 'nursery',
    levelLabel: 'Hausa Starter · Bilingual',
    language: 'hausa',
    bilingualLanguageLabel: 'Hausa -> English',
    sceneImageUrl: LESSON_IMAGE_ASSETS.ngMarketCounting,
    sceneAlt: 'Nigerian fruit market table filled with mangoes, oranges, and bananas',
    text: 'Ɗaya, biyu, uku, huɗu! Amina tana ƙirga ayaba da mangwaro a kwando. Na gode Mama!',
    bilingualTranslation:
      'One, two, three, four! Amina counts bananas and mangoes in the basket. Thank you, Mama!',
    glossary: [
      {
        word: 'Ɗaya · Biyu · Uku · Huɗu',
        englishMeaning: 'One, two, three, four',
        phonetic: 'Dah-yah, bee-yoo, oo-koo, hoo-doo',
        sampleSentence: 'Ina da mangwaro huɗu.',
      },
      {
        word: 'Na gode',
        englishMeaning: 'Thank you',
        phonetic: 'Nah go-deh',
        sampleSentence: 'Na gode sosai, Mama!',
      },
    ],
  },
];
