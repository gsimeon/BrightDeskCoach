import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectFamilyDocsPaginated,
  deleteChildSessionsPaginated,
  PaginatedDoc,
} from '../src/lib/firebasePagination';

function makeDocs(count: number, childIdForIdx: (idx: number) => string): Array<PaginatedDoc<string>> {
  return Array.from({ length: count }, (_, idx) => ({
    id: `doc_${idx}`,
    ref: `ref_${idx}`,
    data: () => ({ childId: childIdForIdx(idx) }),
  }));
}

test('collectFamilyDocsPaginated iterates across multiple pages using cursor snapshots', async () => {
  const dataset = makeDocs(520, () => 'child-a');
  const seenCursors: Array<string | null> = [];

  const collected = await collectFamilyDocsPaginated({
    pageSize: 200,
    fetchPage: async (cursor, pageSize) => {
      seenCursors.push(cursor ? cursor.id : null);
      const start = cursor ? dataset.findIndex((d) => d.id === cursor.id) + 1 : 0;
      return { docs: dataset.slice(start, start + pageSize) };
    },
  });

  assert.equal(collected.length, 520);
  assert.deepEqual(seenCursors, [null, 'doc_199', 'doc_399']);
});

test('deleteChildSessionsPaginated deletes all matching child sessions beyond 200 in chunked batches without touching sibling sessions', async () => {
  // 650 total sessions: indices 0..449 belong to target child, 450..649 belong to sibling
  const dataset = makeDocs(650, (idx) => (idx < 450 ? 'target-child' : 'sibling-child'));
  const deletedSet = new Set<string>();
  const batchSizes: number[] = [];
  const deletedRefs: string[] = [];

  const totalDeleted = await deleteChildSessionsPaginated<string>({
    childId: 'target-child',
    pageSize: 200,
    batchLimit: 400,
    fetchPage: async (cursor, pageSize) => {
      const active = dataset.filter((d) => !deletedSet.has(d.ref));
      const start = cursor ? active.findIndex((d) => d.id === cursor.id) + 1 : 0;
      return { docs: active.slice(start, start + pageSize) };
    },
    createBatch: () => {
      const pending: string[] = [];
      return {
        delete(ref) {
          pending.push(ref);
        },
        async commit() {
          batchSizes.push(pending.length);
          for (const ref of pending) {
            deletedSet.add(ref);
            deletedRefs.push(ref);
          }
        },
      };
    },
  });

  assert.equal(totalDeleted, 450);
  assert.deepEqual(batchSizes, [400, 50]);
  assert.equal(deletedRefs.length, 450);
  assert.equal(deletedRefs.includes('ref_450'), false);
  assert.equal(dataset.filter((d) => !deletedSet.has(d.ref)).length, 200);
});

test('deleteChildSessionsPaginated performs a verification pass and cleans up stragglers on pass 2', async () => {
  const dataset = makeDocs(210, () => 'target-child');
  const deletedSet = new Set<string>();
  let passAttempt = 0;

  const totalDeleted = await deleteChildSessionsPaginated<string>({
    childId: 'target-child',
    pageSize: 100,
    batchLimit: 400,
    fetchPage: async (cursor, pageSize) => {
      const active = dataset.filter((d) => !deletedSet.has(d.ref));
      const start = cursor ? active.findIndex((d) => d.id === cursor.id) + 1 : 0;
      return { docs: active.slice(start, start + pageSize) };
    },
    createBatch: () => {
      const pending: string[] = [];
      return {
        delete(ref) {
          pending.push(ref);
        },
        async commit() {
          passAttempt += 1;
          // Simulate one doc escaping commit on first batch, then succeeding on pass 2
          const toDelete = passAttempt === 1 ? pending.slice(1) : pending;
          for (const ref of toDelete) {
            deletedSet.add(ref);
          }
        },
      };
    },
  });

  assert.equal(totalDeleted, 211);
  assert.equal(dataset.filter((d) => !deletedSet.has(d.ref)).length, 0);
});

test('deleteChildSessionsPaginated throws if orphaned child sessions still remain after verification passes', async () => {
  const dataset = makeDocs(5, () => 'stuck-child');

  await assert.rejects(
    () =>
      deleteChildSessionsPaginated<string>({
        childId: 'stuck-child',
        pageSize: 10,
        batchLimit: 10,
        fetchPage: async (cursor, pageSize) => {
          const start = cursor ? dataset.findIndex((d) => d.id === cursor.id) + 1 : 0;
          return { docs: dataset.slice(start, start + pageSize) };
        },
        createBatch: () => ({
          delete() {},
          async commit() {
            // Simulate failed backend removal leaving docs intact
          },
        }),
      }),
    /Incomplete deletion verification/i
  );
});
