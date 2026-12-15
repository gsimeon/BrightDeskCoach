import { CoachingLanguage, LevelBand } from '../types';

export interface ReadAlongPassage {
  id: string;
  title: string;
  levelBand: LevelBand;
  levelLabel: string;
  language: CoachingLanguage;
  text: string;
}

export const READ_ALONG_PASSAGES: ReadAlongPassage[] = [
  {
    id: 'ra-early-1',
    title: 'Sunny Morning Walk',
    levelBand: 'nursery',
    levelLabel: 'Pre-K / Primary 1 · Starter',
    language: 'english',
    text: 'The bright yellow sun wakes up the green garden. A little bird sits on the warm branch and sings a happy song.',
  },
  {
    id: 'ra-pri-2',
    title: 'Ada Plants a Mango Seed',
    levelBand: 'primary',
    levelLabel: 'Primary 2–4 · Grades 2–4',
    language: 'english',
    text: 'Ada carried cool water in a blue bucket to her small mango tree. Every morning she checked the green leaves growing taller in the warm sunlight.',
  },
  {
    id: 'ra-adp-3',
    title: 'Sharing at the Fruit Stand',
    levelBand: 'adaptive',
    levelLabel: 'Adaptive Growth · Steady Pace',
    language: 'english',
    text: 'Four sweet bananas sit in the woven basket. Tunde counts four coins slowly and smiles as he shares one fruit with his sister.',
  },
  {
    id: 'ra-jss-4',
    title: 'How Solar Panels Help Schools',
    levelBand: 'jss',
    levelLabel: 'Upper Primary / JSS · Informational',
    language: 'english',
    text: 'Clean solar panels capture bright sunlight during the day and store steady electrical energy inside safe batteries so science laboratories stay lit even after sunset.',
  },
];
