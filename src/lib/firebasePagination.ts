export interface PaginatedDoc<TRef = unknown> {
  id: string;
  ref: TRef;
  data: () => Record<string, unknown>;
}

export interface PaginatedPage<TRef = unknown> {
  docs: Array<PaginatedDoc<TRef>>;
}

export interface BatchWriter<TRef = unknown> {
  delete: (ref: TRef) => void;
  commit: () => Promise<void>;
}

export async function collectFamilyDocsPaginated<TRef>(options: {
  fetchPage: (
    cursor: PaginatedDoc<TRef> | null,
    pageSize: number
  ) => Promise<PaginatedPage<TRef>>;
  pageSize?: number;
  maxPages?: number;
}): Promise<Array<PaginatedDoc<TRef>>> {
  const pageSize = Math.max(1, Math.min(500, options.pageSize ?? 200));
  const maxPages = Math.max(1, options.maxPages ?? 50);
  const collected: Array<PaginatedDoc<TRef>> = [];
  let cursor: PaginatedDoc<TRef> | null = null;

  for (let page = 0; page < maxPages; page += 1) {
    const snap = await options.fetchPage(cursor, pageSize);
    if (snap.docs.length === 0) break;
    collected.push(...snap.docs);
    if (snap.docs.length < pageSize) break;
    cursor = snap.docs[snap.docs.length - 1];
  }

  return collected;
}

export async function deleteChildSessionsPaginated<TRef>(options: {
  childId: string;
  fetchPage: (
    cursor: PaginatedDoc<TRef> | null,
    pageSize: number
  ) => Promise<PaginatedPage<TRef>>;
  createBatch: () => BatchWriter<TRef>;
  pageSize?: number;
  batchLimit?: number;
  maxPages?: number;
}): Promise<number> {
  const pageSize = Math.max(1, Math.min(400, options.pageSize ?? 200));
  const batchLimit = Math.max(1, Math.min(450, options.batchLimit ?? 400));

  const collectMatchingRefs = async () => {
    const allDocs = await collectFamilyDocsPaginated({
      fetchPage: options.fetchPage,
      pageSize,
      maxPages: options.maxPages ?? 100,
    });
    return allDocs
      .filter((d) => (d.data() as { childId?: unknown }).childId === options.childId)
      .map((d) => d.ref);
  };

  let totalDeleted = 0;
  const maxPasses = 2;

  for (let pass = 0; pass < maxPasses; pass += 1) {
    const matchingRefs = await collectMatchingRefs();
    if (matchingRefs.length === 0) {
      return totalDeleted;
    }

    for (let i = 0; i < matchingRefs.length; i += batchLimit) {
      const slice = matchingRefs.slice(i, i + batchLimit);
      const batch = options.createBatch();
      for (const ref of slice) {
        batch.delete(ref);
      }
      await batch.commit();
      totalDeleted += slice.length;
    }
  }

  const remaining = await collectMatchingRefs();
  if (remaining.length > 0) {
    throw new Error(
      `Incomplete deletion verification: ${remaining.length} learner session(s) could not be removed. Please retry.`
    );
  }

  return totalDeleted;
}
