import test from 'node:test';
import assert from 'node:assert/strict';
import { CURRICULUM_CATALOG } from '../src/data/curriculumCatalog';
import { downloadThreeLessonsOffline, saveThreePackBundleForUnitIds } from '../src/lib/offlinePacks';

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
