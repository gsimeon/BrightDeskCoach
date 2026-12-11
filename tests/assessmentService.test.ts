import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCuratedAssessment,
  finalizeSessionAssessment,
  signMasteryTurnReceipt,
  verifyMasteryAttestation,
} from '../server/services/assessmentService';
import { CURRICULUM_CATALOG_VERSION } from '../src/data/curriculumCatalog';

test('evaluateCuratedAssessment grades exact and normalized answers and emits a signed receipt', () => {
  const res1 = evaluateCuratedAssessment({
    uid: 'parent-1',
    childId: 'child-1',
    unitId: 'adp-math-1',
    questionId: 'adp-math-1-q1',
    submittedAnswer: '4',
  });
  assert.equal(res1.masteryCheck.assessed, true);
  assert.equal(res1.masteryCheck.objectiveMet, true);
  assert.equal(res1.masteryCheck.score, 100);
  assert.equal(res1.masteryCheck.status, 'proficient');
  assert.ok(res1.masteryCheck.receiptToken && res1.masteryCheck.receiptToken.includes('.'));

  const resSpanish = evaluateCuratedAssessment({
    uid: 'parent-1',
    childId: 'child-1',
    unitId: 'lang-es-bridge',
    questionId: 'lang-es-bridge-q1',
    submittedAnswer: 'me gusta la musica',
  });
  assert.equal(resSpanish.masteryCheck.objectiveMet, true);

  const wrong = evaluateCuratedAssessment({
    uid: 'parent-1',
    childId: 'child-1',
    unitId: 'adp-math-1',
    questionId: 'adp-math-1-q1',
    submittedAnswer: '16 coins',
  });
  assert.equal(wrong.masteryCheck.assessed, true);
  assert.equal(wrong.masteryCheck.objectiveMet, false);
  assert.equal(wrong.masteryCheck.score, 35);
  assert.equal(wrong.masteryCheck.status, 'developing');
});

test('evaluateCuratedAssessment rejects invalid units, questions, or empty answers', () => {
  assert.throws(
    () =>
      evaluateCuratedAssessment({
        uid: 'parent-1',
        childId: 'child-1',
        unitId: 'nonexistent-unit',
        questionId: 'q1',
        submittedAnswer: '4',
      }),
    /Unknown curriculum unit/i
  );

  assert.throws(
    () =>
      evaluateCuratedAssessment({
        uid: 'parent-1',
        childId: 'child-1',
        unitId: 'adp-math-1',
        questionId: 'unknown-question',
        submittedAnswer: '4 coins',
      }),
    /Unknown assessment question/i
  );

  assert.throws(
    () =>
      evaluateCuratedAssessment({
        uid: 'parent-1',
        childId: 'child-1',
        unitId: 'adp-math-1',
        questionId: 'adp-math-1-q1',
        submittedAnswer: '   ',
      }),
    /cannot be empty/i
  );
});

test('finalizeSessionAssessment prevents tampering, cross-child theft, and replay inflation', () => {
  const q1 = evaluateCuratedAssessment({
    uid: 'parent-1',
    childId: 'child-1',
    unitId: 'adp-words-1',
    questionId: 'adp-words-1-q1',
    submittedAnswer: 'The boy reads a book.',
  });
  const q2 = evaluateCuratedAssessment({
    uid: 'parent-1',
    childId: 'child-1',
    unitId: 'adp-words-1',
    questionId: 'adp-words-1-q2',
    submittedAnswer: 'flies',
  });

  const token1 = q1.masteryCheck.receiptToken!;
  const token2 = q2.masteryCheck.receiptToken!;

  // Tampered signature rejected
  const tampered = `${token1.slice(0, -1)}${token1.endsWith('a') ? 'b' : 'a'}`;
  assert.throws(
    () =>
      finalizeSessionAssessment({
        uid: 'parent-1',
        childId: 'child-1',
        unitId: 'adp-words-1',
        subject: 'Everyday Words & Reading',
        topic: 'Building Simple Sentences',
        receiptTokens: [tampered],
      }),
    /signature/i
  );

  // Cross-child receipt rejected
  assert.throws(
    () =>
      finalizeSessionAssessment({
        uid: 'parent-1',
        childId: 'sibling-child',
        unitId: 'adp-words-1',
        subject: 'Everyday Words & Reading',
        topic: 'Building Simple Sentences',
        receiptTokens: [token1],
      }),
    /does not match/i
  );

  // Exact receipt token replay rejected
  assert.throws(
    () =>
      finalizeSessionAssessment({
        uid: 'parent-1',
        childId: 'child-1',
        unitId: 'adp-words-1',
        subject: 'Everyday Words & Reading',
        topic: 'Building Simple Sentences',
        receiptTokens: [token1, token1],
      }),
    /Duplicate assessment receipt/i
  );

  // Two distinct tokens for the same curated questionId deduplicate to 1 (cannot fake mastered)
  const q1Duplicate = evaluateCuratedAssessment({
    uid: 'parent-1',
    childId: 'child-1',
    unitId: 'adp-words-1',
    questionId: 'adp-words-1-q1',
    submittedAnswer: 'The boy reads a book.',
  });
  const deduped = finalizeSessionAssessment({
    uid: 'parent-1',
    childId: 'child-1',
    unitId: 'adp-words-1',
    subject: 'Everyday Words & Reading',
    topic: 'Building Simple Sentences',
    receiptTokens: [token1, q1Duplicate.masteryCheck.receiptToken!],
  });
  assert.equal(deduped.assessmentTotalCount, 1);
  assert.equal(deduped.assessmentPassedCount, 1);
  assert.equal(deduped.masteryStatus, 'proficient');

  // Two distinct curated checks passing yields mastered + valid attestation
  const mastered = finalizeSessionAssessment({
    uid: 'parent-1',
    childId: 'child-1',
    unitId: 'adp-words-1',
    subject: 'Everyday Words & Reading',
    topic: 'Building Simple Sentences',
    receiptTokens: [token1, token2],
  });
  assert.equal(mastered.masteryStatus, 'mastered');
  assert.equal(mastered.masteryScore, 100);
  assert.equal(mastered.assessmentPassedCount, 2);
  assert.equal(mastered.assessmentTotalCount, 2);
  assert.ok(mastered.masteryAttestation);
  assert.equal(
    verifyMasteryAttestation({
      attestation: mastered.masteryAttestation!,
      uid: 'parent-1',
      childId: 'child-1',
      unitId: 'adp-words-1',
      masteryStatus: 'mastered',
      masteryScore: 100,
      passedCount: 2,
      totalCount: 2,
      curriculumVersion: CURRICULUM_CATALOG_VERSION,
    }),
    true
  );
  assert.equal(
    verifyMasteryAttestation({
      attestation: mastered.masteryAttestation!,
      uid: 'parent-1',
      childId: 'child-1',
      unitId: 'adp-words-1',
      masteryStatus: 'mastered',
      masteryScore: 99,
      passedCount: 2,
      totalCount: 2,
      curriculumVersion: CURRICULUM_CATALOG_VERSION,
    }),
    false
  );
});

test('signMasteryTurnReceipt signs AI mastery turns and finalizeSessionAssessment handles empty receipts', () => {
  const signed = signMasteryTurnReceipt({
    uid: 'parent-2',
    childId: 'child-2',
    unitId: 'adp-math-1',
    masteryCheck: {
      assessed: true,
      objectiveMet: true,
      status: 'proficient',
      score: 85,
      evidenceNote: 'Solved problem cleanly.',
    },
  });
  assert.ok(signed.receiptToken);

  const singleTurn = finalizeSessionAssessment({
    uid: 'parent-2',
    childId: 'child-2',
    unitId: 'adp-math-1',
    subject: 'Practical Math',
    topic: 'Counting Money & Change',
    receiptTokens: [signed.receiptToken!],
  });
  assert.equal(singleTurn.masteryStatus, 'proficient');
  assert.equal(singleTurn.masteryScore, 85);

  const unassessed = finalizeSessionAssessment({
    uid: 'parent-2',
    childId: 'child-2',
    subject: 'Practical Math',
    topic: 'Counting Money & Change',
    receiptTokens: [],
  });
  assert.equal(unassessed.masteryStatus, 'not_assessed');
  assert.equal(unassessed.masteryAttestation, undefined);
});
