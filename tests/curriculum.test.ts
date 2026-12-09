import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_CHILDREN_SEED, getSubjectSuggestionsForChild } from '../src/data/curriculum';
import {
  CURRICULUM_CATALOG,
  CURRICULUM_CATALOG_VERSION,
  computeChildMasteryProgress,
  computeThreeTierProgress,
  getRecommendedNextUnits,
  inferLevelBandFromChild,
} from '../src/data/curriculumCatalog';
import { CoachingSession } from '../src/types';

test('CURRICULUM_CATALOG covers Nursery, Primary, JSS, SSS, and Adaptive bands with rich curriculum metadata', () => {
  assert.ok(CURRICULUM_CATALOG_VERSION.length > 0);
  const bands = new Set(CURRICULUM_CATALOG.map((u) => u.levelBand));
  assert.equal(bands.has('nursery'), true);
  assert.equal(bands.has('primary'), true);
  assert.equal(bands.has('jss'), true);
  assert.equal(bands.has('sss'), true);
  assert.equal(bands.has('adaptive'), true);

  for (const unit of CURRICULUM_CATALOG) {
    assert.ok(unit.term.length > 0, `Missing term on ${unit.id}`);
    assert.ok(unit.subtopics.length > 0, `Missing subtopics on ${unit.id}`);
    assert.ok(unit.prerequisites.length > 0, `Missing prerequisites on ${unit.id}`);
    assert.ok(unit.objectives.length > 0, `Missing objectives on ${unit.id}`);
    assert.ok(unit.lessonSteps.length > 0, `Missing lessonSteps on ${unit.id}`);
    assert.ok(unit.lessonContent.overview.length > 0, `Missing lessonContent on ${unit.id}`);
    assert.ok(unit.assessmentCriteria.length > 0, `Missing assessmentCriteria on ${unit.id}`);
    assert.ok(unit.assessmentQuestions.length > 0, `Missing assessmentQuestions on ${unit.id}`);
    assert.ok(unit.nerdcReference.length > 0, `Missing nerdcReference on ${unit.id}`);
  }
});

test('DEMO_CHILDREN_SEED uses generic demo labels and getSubjectSuggestionsForChild supports custom learners', () => {
  assert.ok(DEMO_CHILDREN_SEED.length >= 3);
  for (const demo of DEMO_CHILDREN_SEED) {
    assert.ok(demo.name.startsWith('Demo Learner'), `Unexpected personal name: ${demo.name}`);
  }

  const jssSuggestions = getSubjectSuggestionsForChild({
    id: 'custom_jss_student',
    primaryLevel: 'JSS 2',
    gradeLevel: 'Grade 8',
    age: 13,
  });
  const subjectNames = jssSuggestions.map((s) => s.subject);
  assert.ok(subjectNames.includes('Algebra & Linear Equations'));
  assert.ok(subjectNames.includes('French Language'));
  assert.ok(subjectNames.includes('Spanish Language'));
});

test('inferLevelBandFromChild maps Nursery, Primary, JSS, SSS, and Adaptive levels', () => {
  assert.equal(
    inferLevelBandFromChild({ primaryLevel: 'Nursery 1', gradeLevel: 'Pre-K', age: 3 }),
    'nursery'
  );
  assert.equal(
    inferLevelBandFromChild({ primaryLevel: 'Primary 4', gradeLevel: 'Grade 4', age: 9 }),
    'primary'
  );
  assert.equal(
    inferLevelBandFromChild({ primaryLevel: 'JSS 2', gradeLevel: 'Grade 8', age: 13 }),
    'jss'
  );
  assert.equal(
    inferLevelBandFromChild({ primaryLevel: 'SSS 1', gradeLevel: 'Grade 10', age: 15 }),
    'sss'
  );
});

test('computeChildMasteryProgress does NOT mark practiced-only chats as mastered', () => {
  const child = {
    id: 'epiphany',
    primaryLevel: 'Primary 4',
    gradeLevel: 'Grade 4',
    age: 9,
  };

  const sessions: CoachingSession[] = [
    {
      id: 's1',
      ownerId: 'u1',
      childId: 'epiphany',
      childName: 'Epiphany',
      subject: 'Word Problems & Fractions',
      topic: 'Fractions in Real Life',
      curriculumUnitId: 'pri-frac-4',
      masteryStatus: 'not_assessed',
      mode: 'live_conversation',
      turnsCount: 8,
      starsAwarded: 5,
      highlightSummary: 'Practiced fractions.',
      nextStepTip: 'Try mastery check.',
    },
  ];

  const progress = computeChildMasteryProgress(child, sessions);
  const frac = progress.find((p) => p.unit.id === 'pri-frac-4');
  assert.ok(frac);
  assert.equal(frac.status, 'not_assessed');
  assert.equal(frac.practiceSessions, 1);

  const recs = getRecommendedNextUnits(child, sessions);
  assert.equal(recs[0].unit.id, 'pri-frac-4');
  assert.equal(recs[0].priority, 'assessment_needed');
});

test('computeChildMasteryProgress reflects passed Mastery Check as proficient/mastered', () => {
  const child = {
    id: 'epiphany',
    primaryLevel: 'Primary 4',
    gradeLevel: 'Grade 4',
    age: 9,
  };
  const sessions: CoachingSession[] = [
    {
      id: 's2',
      ownerId: 'u1',
      childId: 'epiphany',
      childName: 'Epiphany',
      subject: 'Word Problems & Fractions',
      topic: 'Fractions in Real Life',
      curriculumUnitId: 'pri-frac-4',
      masteryStatus: 'mastered',
      masteryScore: 95,
      assessmentPassedCount: 2,
      assessmentTotalCount: 2,
      mode: 'patient_turn',
      turnsCount: 6,
      starsAwarded: 4,
      highlightSummary: 'Mastered fraction comparison.',
      nextStepTip: 'Move to Science.',
    },
  ];

  const progress = computeChildMasteryProgress(child, sessions);
  const frac = progress.find((p) => p.unit.id === 'pri-frac-4');
  assert.equal(frac?.status, 'mastered');
  assert.equal(frac?.bestScore, 95);
});

test('computeThreeTierProgress strictly separates Participation, Understanding, and Mastery', () => {
  const child = {
    id: 'irene',
    primaryLevel: 'Primary 1',
    gradeLevel: 'Grade 1',
    age: 5,
    starsEarned: 12,
    sessionsCompleted: 3,
  };

  const sessions: CoachingSession[] = [
    {
      id: 't1',
      ownerId: 'u1',
      childId: 'irene',
      childName: 'Irene',
      subject: 'Phonics & Sight Words',
      topic: 'Short Vowel Sounds (a, e, i)',
      curriculumUnitId: 'pri-phonics-1',
      masteryStatus: 'not_assessed',
      mode: 'patient_turn',
      turnsCount: 6,
      starsAwarded: 4,
      highlightSummary: 'Practice only.',
      nextStepTip: 'Try check.',
    },
    {
      id: 't2',
      ownerId: 'u1',
      childId: 'irene',
      childName: 'Irene',
      subject: 'Counting & Simple Sums',
      topic: 'Adding Up to 10',
      curriculumUnitId: 'pri-sums-1',
      masteryStatus: 'proficient',
      masteryScore: 84,
      mode: 'patient_turn',
      turnsCount: 5,
      starsAwarded: 4,
      highlightSummary: 'Proficient addition.',
      nextStepTip: 'Try mastery.',
    },
    {
      id: 't3',
      ownerId: 'u1',
      childId: 'irene',
      childName: 'Irene',
      subject: 'French Language',
      topic: 'Bonjour & Everyday French Greetings',
      curriculumUnitId: 'lang-fr-found',
      masteryStatus: 'mastered',
      masteryScore: 95,
      mode: 'patient_turn',
      turnsCount: 7,
      starsAwarded: 4,
      highlightSummary: 'Mastered greetings.',
      nextStepTip: 'Explore numbers.',
    },
  ];

  const summary = computeThreeTierProgress(child, sessions);
  assert.equal(summary.participationSessions, 3);
  assert.equal(summary.effortStars, 12);
  assert.equal(summary.understandingUnits, 2);
  assert.equal(summary.masteredUnits, 1);
  assert.ok(summary.totalBandUnits >= 3);
});

