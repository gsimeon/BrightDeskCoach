import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSessionSummaryResponse,
  parseStreamCardBlock,
  parseTutorTurnJson,
} from '../server/schemas';

test('parseTutorTurnJson normalizes valid output and masteryCheck', () => {
  const json = JSON.stringify({
    coachReply: 'Well done Epiphany! What is 3/4 + 1/4?',
    feedbackTone: 'celebrate',
    feedbackLabel: 'Spot on!',
    earnedStar: true,
    masteryCheck: {
      assessed: true,
      objectiveMet: true,
      status: 'proficient',
      score: 88,
      evidenceNote: 'Added fractions accurately.',
    },
    lessonSummaryHint: 'Practiced fraction addition.',
    stageCard: {
      title: 'Fraction Check',
      promptDisplay: '3/4 + 1/4 = ?',
      visualHint: 'Same denominator!',
      choices: ['1', '3/8', '4/8', '2'],
      stepLabel: 'Step 2',
    },
  });

  const parsed = parseTutorTurnJson(json, {
    topic: 'Fractions',
    stepNumber: 2,
    hadStudentInput: true,
    isMasteryCheck: true,
  });

  assert.equal(parsed.feedbackTone, 'celebrate');
  assert.equal(parsed.masteryCheck?.assessed, true);
  assert.equal(parsed.masteryCheck?.objectiveMet, true);
  assert.equal(parsed.masteryCheck?.score, 88);
  assert.equal(parsed.stageCard.choices.length, 4);
});

test('parseTutorTurnJson throws on malformed JSON', () => {
  assert.throws(() =>
    parseTutorTurnJson('{broken json', {
      topic: 'Fractions',
      stepNumber: 1,
      hadStudentInput: false,
      isMasteryCheck: false,
    })
  );
});

test('parseStreamCardBlock separates effort star from unassessed practice turns', () => {
  const fullOutput =
    '<reply>Bonjour Assumpta! Can you say Merci?</reply><card>{"feedbackTone":"unknown_tone","earnedStar":true,"stageCard":{"title":"French","promptDisplay":"Say Merci","visualHint":"Means Thank you","choices":["Merci","Bonjour"]}}</card>';

  const parsed = parseStreamCardBlock(
    fullOutput,
    'Bonjour Assumpta! Can you say Merci?',
    {
      topic: 'Greetings',
      stepNumber: 1,
      hadStudentInput: true,
      isMasteryCheck: false,
    }
  );

  assert.equal(parsed.feedbackTone, 'encourage');
  assert.equal(parsed.earnedStar, true);
  assert.equal(parsed.masteryCheck?.assessed, false);
  assert.equal(parsed.masteryCheck?.status, 'not_assessed');
});

test('parseSessionSummaryResponse clamps starsAwarded and handles empty fallback', () => {
  const clamped = parseSessionSummaryResponse(
    JSON.stringify({ highlightSummary: 'Great work', nextStepTip: 'Keep going', starsAwarded: 99 }),
    { childName: 'Irene', topic: 'Phonics', subject: 'Reading' }
  );
  assert.equal(clamped.starsAwarded, 5);

  const fallback = parseSessionSummaryResponse('not-json', {
    childName: 'Irene',
    topic: 'Phonics',
    subject: 'Reading',
  });
  assert.equal(fallback.starsAwarded, 2);
  assert.ok(fallback.highlightSummary.includes('Irene'));
});

test('parseTutorTurnJson prevents inconsistent low-score mastery claims', () => {
  const inconsistent = JSON.stringify({
    coachReply: 'Good try!',
    feedbackTone: 'guide',
    feedbackLabel: 'Keep practicing',
    earnedStar: true,
    masteryCheck: {
      assessed: true,
      objectiveMet: true,
      status: 'mastered',
      score: 45,
      evidenceNote: 'Attempted check.',
    },
    stageCard: {
      title: 'Fractions',
      promptDisplay: 'Try one more',
      choices: ['1/2', '1/4'],
    },
  });

  const parsed = parseTutorTurnJson(inconsistent, {
    topic: 'Fractions',
    stepNumber: 1,
    hadStudentInput: true,
    isMasteryCheck: true,
  });

  assert.equal(parsed.masteryCheck?.assessed, true);
  assert.equal(parsed.masteryCheck?.objectiveMet, false);
  assert.equal(parsed.masteryCheck?.status, 'developing');
});
