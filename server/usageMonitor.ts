import fs from 'node:fs';
import path from 'node:path';

export interface DailyQuotaSnapshot {
  dateKey: string;
  requestsUsed: number;
  dailyLimit: number;
  textTurns: number;
  speechStreams: number;
  transcriptions: number;
  liveSessions: number;
}

interface QuotaBucket {
  dateKey: string;
  requestsUsed: number;
  textTurns: number;
  speechStreams: number;
  transcriptions: number;
  liveSessions: number;
}

const DEFAULT_DAILY_LIMIT = 400;
const dailyBuckets = new Map<string, QuotaBucket>();
let loadedFromPath: string | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getConfiguredDailyLimit(): number {
  const raw = Number(process.env.DAILY_TUTOR_QUOTA_PER_PARENT);
  if (Number.isFinite(raw) && raw >= 10 && raw <= 10000) {
    return Math.round(raw);
  }
  return DEFAULT_DAILY_LIMIT;
}

function getStorePath(): string | null {
  const raw = (process.env.USAGE_STORE_PATH ?? '').trim();
  return raw ? path.resolve(raw) : null;
}

function ensureLoadedFromDisk(): void {
  const storePath = getStorePath();
  if (!storePath || loadedFromPath === storePath) return;
  loadedFromPath = storePath;
  try {
    if (!fs.existsSync(storePath)) return;
    const raw = fs.readFileSync(storePath, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, QuotaBucket>;
    const today = getTodayKey();
    for (const [uid, bucket] of Object.entries(parsed)) {
      if (
        bucket &&
        bucket.dateKey === today &&
        typeof bucket.requestsUsed === 'number' &&
        Number.isFinite(bucket.requestsUsed)
      ) {
        dailyBuckets.set(uid, {
          dateKey: today,
          requestsUsed: Math.max(0, Math.floor(bucket.requestsUsed)),
          textTurns: Math.max(0, Math.floor(bucket.textTurns || 0)),
          speechStreams: Math.max(0, Math.floor(bucket.speechStreams || 0)),
          transcriptions: Math.max(0, Math.floor(bucket.transcriptions || 0)),
          liveSessions: Math.max(0, Math.floor(bucket.liveSessions || 0)),
        });
      }
    }
  } catch (err) {
    console.warn(
      '[usageMonitor] Could not load persisted quota store; starting fresh:',
      err instanceof Error ? err.message : String(err)
    );
  }
}

function persistNowToDisk(storePath: string): void {
  try {
    const dir = path.dirname(storePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const today = getTodayKey();
    const snapshot: Record<string, QuotaBucket> = {};
    for (const [uid, bucket] of dailyBuckets.entries()) {
      if (bucket.dateKey === today) {
        snapshot[uid] = bucket;
      }
    }
    const tmpPath = `${storePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(snapshot), 'utf8');
    fs.renameSync(tmpPath, storePath);
  } catch (err) {
    console.warn(
      '[usageMonitor] Could not persist quota store:',
      err instanceof Error ? err.message : String(err)
    );
  }
}

function schedulePersist(): void {
  const storePath = getStorePath();
  if (!storePath) return;
  if (flushTimer !== null) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    persistNowToDisk(storePath);
  }, 500);
  if (typeof flushTimer.unref === 'function') {
    flushTimer.unref();
  }
}

function getOrCreateBucket(uid: string): QuotaBucket {
  ensureLoadedFromDisk();
  const today = getTodayKey();
  const existing = dailyBuckets.get(uid);
  if (existing && existing.dateKey === today) {
    return existing;
  }
  const fresh: QuotaBucket = {
    dateKey: today,
    requestsUsed: 0,
    textTurns: 0,
    speechStreams: 0,
    transcriptions: 0,
    liveSessions: 0,
  };
  dailyBuckets.set(uid, fresh);

  if (dailyBuckets.size > 2000) {
    for (const [k, v] of dailyBuckets.entries()) {
      if (v.dateKey !== today) dailyBuckets.delete(k);
    }
  }
  return fresh;
}

export type UsageKind = 'text_turn' | 'speech_stream' | 'transcription' | 'live_session';

export function checkAndRecordDailyUsage(
  uid: string,
  kind: UsageKind,
  customLimit?: number
): { allowed: boolean; snapshot: DailyQuotaSnapshot } {
  const limit = customLimit ?? getConfiguredDailyLimit();
  const bucket = getOrCreateBucket(uid);

  if (bucket.requestsUsed >= limit) {
    return {
      allowed: false,
      snapshot: { ...bucket, dailyLimit: limit },
    };
  }

  bucket.requestsUsed += 1;
  if (kind === 'text_turn') bucket.textTurns += 1;
  else if (kind === 'speech_stream') bucket.speechStreams += 1;
  else if (kind === 'transcription') bucket.transcriptions += 1;
  else if (kind === 'live_session') bucket.liveSessions += 1;

  schedulePersist();

  return {
    allowed: true,
    snapshot: { ...bucket, dailyLimit: limit },
  };
}

export function getDailyUsageSnapshot(uid: string): DailyQuotaSnapshot {
  const limit = getConfiguredDailyLimit();
  const bucket = getOrCreateBucket(uid);
  return { ...bucket, dailyLimit: limit };
}

export function flushUsageStoreNowForTest(): void {
  const storePath = getStorePath();
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (storePath) {
    persistNowToDisk(storePath);
  }
}

export function resetUsageBucketsForTest(): void {
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  dailyBuckets.clear();
  loadedFromPath = null;
}
