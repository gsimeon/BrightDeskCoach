import test from 'node:test';
import assert from 'node:assert/strict';
import { CURRICULUM_CATALOG } from '../src/data/curriculumCatalog';
import {
  downloadThreeLessonsOffline,
  loadOfflinePacks,
  loadQueuedOfflineAttempts,
  queueOfflineAttempt,
  removeOfflinePack,
  saveThreePackBundleForUnitIds,
} from '../src/lib/offlinePacks';

test('saveThreePackBundleForUnitIds caps at 3 units and downloadThreeLessonsOffline prepares travel pack in Node fallback', async () => {
  const sampleIds = CURRICULUM_CATALOG.slice(0, 5).map((u) => u.id);
  const packed = saveThreePackBundleForUnitIds(sampleIds);
  assert.equal(packed.length, 3);

  const result = await downloadThreeLessonsOffline(
    {
      id: 'c_travel',
      primaryLevel: 'Primary 4',
      gradeLevel: 'Grade 4',
      age: 9,
      assignedTopics: [],
    },
    []
  );
  assert.equal(result.savedUnits.length, 3);
  for (const unit of result.savedUnits) {
    assert.ok(unit.assessmentQuestions.length >= 1);
  }
});

test('removeOfflinePack deletes targeted bundle and queueOfflineAttempt records offline quiz check', () => {
  const unit = CURRICULUM_CATALOG[0];
  const beforePacks = loadOfflinePacks();
  const targetId = beforePacks[0]?.unitId ?? unit.id;
  const afterRemove = removeOfflinePack(targetId);
  assert.equal(
    afterRemove.some((p) => p.unitId === targetId),
    false
  );

  const initialQueued = loadQueuedOfflineAttempts().length;
  const q = unit.assessmentQuestions[0];
  const queued = queueOfflineAttempt({
    childId: 'c_queue_test',
    unitId: unit.id,
    question: q,
    submittedAnswer: q.expectedAnswer,
  });
  assert.equal(queued.attempt.correct, true);
  assert.equal(loadQueuedOfflineAttempts().length, initialQueued + 1);
});
