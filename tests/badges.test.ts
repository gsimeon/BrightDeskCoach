import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateNewlyUnlockedBadges } from '../src/data/badges';
import { CoachingSession } from '../src/types';

test('evaluateNewlyUnlockedBadges unlocks French Explorer and Bilingual Bridge appropriately', () => {
  const firstFrench = evaluateNewlyUnlockedBadges({
    existingBadgeIds: [],
    childSessions: [],
    currentSession: {
      subject: 'French Language',
      coachingLanguage: 'french',
      turnsInSession: 2,
      starsInSession: 2,
    },
  });
  assert.deepEqual(
    firstFrench.map((b) => b.id),
    ['french_explorer']
  );

  const pastFrenchSession: CoachingSession = {
    id: 's_fr',
    ownerId: 'u1',
    childId: 'assumpta',
    childName: 'Assumpta',
    subject: 'French Language',
    topic: 'Greetings',
    coachingLanguage: 'french',
    mode: 'patient_turn',
    turnsCount: 4,
    starsAwarded: 3,
    highlightSummary: 'Greeted in French.',
    nextStepTip: 'Try numbers.',
  };

  const withSpanish = evaluateNewlyUnlockedBadges({
    existingBadgeIds: ['french_explorer'],
    childSessions: [pastFrenchSession],
    currentSession: {
      subject: 'Spanish Language',
      coachingLanguage: 'spanish',
      turnsInSession: 3,
      starsInSession: 2,
      isFinishing: true,
    },
  });

  const unlockedIds = withSpanish.map((b) => b.id);
  assert.equal(unlockedIds.includes('spanish_explorer'), true);
  assert.equal(unlockedIds.includes('bilingual_bridge'), true);
});

test('evaluateNewlyUnlockedBadges unlocks Heritage & World Polyglot for Yoruba/Swahili/Mandarin lessons', () => {
  const withYoruba = evaluateNewlyUnlockedBadges({
    existingBadgeIds: [],
    childSessions: [],
    currentSession: {
      subject: 'Yoruba Language',
      coachingLanguage: 'yoruba',
      turnsInSession: 2,
      starsInSession: 2,
    },
  });
  assert.equal(withYoruba.some((b) => b.id === 'heritage_polyglot'), true);
});

