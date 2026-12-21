import { getEffectiveTeacherSettings } from '../data/coachPersonas';
import { getAuthIdToken } from './firebase';
import { loadCachedSceneAudio, saveCachedSceneAudio } from './offlinePacks';
import {
  CoachingLanguage,
  CoachPersonaId,
  ReadingSpeed,
  VoiceIntonation,
} from '../types';

export interface AudioCacheItem {
  id: string;
  text: string;
}

export interface AudioFetchResult {
  cacheKey: string;
  audioBase64: string | null;
  fromCache: boolean;
  rateLimited: boolean;
}

export interface PrecacheBatchProgress {
  completed: number;
  total: number;
  newlyCached: number;
  alreadyCached: number;
  skippedDueToLimit: boolean;
}

const memoryAudioMap = new Map<string, string>();
let clientTtsCooldownUntilMs = 0;

export function buildTeacherAudioCacheKey(params: {
  itemId: string;
  readingSpeed: ReadingSpeed;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  coachingLanguage?: CoachingLanguage;
}): string {
  const { persona, intonation } = getEffectiveTeacherSettings({
    coachPersona: params.coachPersona,
    voiceIntonation: params.voiceIntonation,
  });
  const lang = params.coachingLanguage ?? 'english';
  return `${params.itemId}:${params.readingSpeed}:${persona.id}:${intonation.id}:${lang}`;
}

export function isTeacherAudioCooldownActive(): boolean {
  return Date.now() < clientTtsCooldownUntilMs;
}

export function resetAudioCacheStateForTests(): void {
  memoryAudioMap.clear();
  clientTtsCooldownUntilMs = 0;
}

export async function getCachedTeacherAudioOnly(cacheKey: string): Promise<string | null> {
  const mem = memoryAudioMap.get(cacheKey);
  if (mem) return mem;
  const disk = await loadCachedSceneAudio(cacheKey);
  if (disk) {
    memoryAudioMap.set(cacheKey, disk);
    return disk;
  }
  return null;
}

export async function countCachedAudioItems(params: {
  items: AudioCacheItem[];
  readingSpeed: ReadingSpeed;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  coachingLanguage?: CoachingLanguage;
}): Promise<number> {
  let cachedCount = 0;
  for (const item of params.items) {
    const key = buildTeacherAudioCacheKey({
      itemId: item.id,
      readingSpeed: params.readingSpeed,
      coachPersona: params.coachPersona,
      voiceIntonation: params.voiceIntonation,
      coachingLanguage: params.coachingLanguage,
    });
    const hit = await getCachedTeacherAudioOnly(key);
    if (hit) cachedCount += 1;
  }
  return cachedCount;
}

export async function getOrFetchTeacherAudio(params: {
  itemId: string;
  text: string;
  readingSpeed: ReadingSpeed;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  coachingLanguage?: CoachingLanguage;
  childId?: string;
  signal?: AbortSignal;
  getIdToken?: () => Promise<string>;
}): Promise<AudioFetchResult> {
  const cleanText = params.text.trim();
  const cacheKey = buildTeacherAudioCacheKey({
    itemId: params.itemId,
    readingSpeed: params.readingSpeed,
    coachPersona: params.coachPersona,
    voiceIntonation: params.voiceIntonation,
    coachingLanguage: params.coachingLanguage,
  });

  if (!cleanText) {
    return { cacheKey, audioBase64: null, fromCache: false, rateLimited: false };
  }

  const cached = await getCachedTeacherAudioOnly(cacheKey);
  if (cached) {
    return { cacheKey, audioBase64: cached, fromCache: true, rateLimited: false };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { cacheKey, audioBase64: null, fromCache: false, rateLimited: false };
  }

  if (isTeacherAudioCooldownActive()) {
    return { cacheKey, audioBase64: null, fromCache: false, rateLimited: true };
  }

  try {
    const idToken = params.getIdToken ? await params.getIdToken() : await getAuthIdToken();
    const { persona, intonation } = getEffectiveTeacherSettings({
      coachPersona: params.coachPersona,
      voiceIntonation: params.voiceIntonation,
    });

    const res = await fetch('/api/tutor/speak', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({
        childId: params.childId,
        text: cleanText,
        readingSpeed: params.readingSpeed,
        coachPersona: persona.id,
        voiceIntonation: intonation.id,
        coachingLanguage: params.coachingLanguage ?? 'english',
      }),
      signal: params.signal,
    });

    if (res.status === 429) {
      const retryAfterHeader = Number(res.headers?.get?.('Retry-After'));
      const waitMs =
        Number.isFinite(retryAfterHeader) && retryAfterHeader > 0
          ? Math.min(60_000, retryAfterHeader * 1000)
          : 15_000;
      clientTtsCooldownUntilMs = Date.now() + waitMs;
      return { cacheKey, audioBase64: null, fromCache: false, rateLimited: true };
    }

    if (!res.ok) {
      return { cacheKey, audioBase64: null, fromCache: false, rateLimited: false };
    }

    const data = (await res.json()) as { audioBase64?: string };
    if (typeof data.audioBase64 === 'string' && data.audioBase64.length > 0) {
      memoryAudioMap.set(cacheKey, data.audioBase64);
      await saveCachedSceneAudio(cacheKey, data.audioBase64);
      return {
        cacheKey,
        audioBase64: data.audioBase64,
        fromCache: false,
        rateLimited: false,
      };
    }

    return { cacheKey, audioBase64: null, fromCache: false, rateLimited: false };
  } catch {
    return { cacheKey, audioBase64: null, fromCache: false, rateLimited: false };
  }
}

export async function precacheTeacherAudioBatch(params: {
  items: AudioCacheItem[];
  readingSpeed: ReadingSpeed;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  coachingLanguage?: CoachingLanguage;
  childId?: string;
  delayBetweenRequestsMs?: number;
  signal?: AbortSignal;
  getIdToken?: () => Promise<string>;
  onProgress?: (progress: PrecacheBatchProgress) => void;
}): Promise<PrecacheBatchProgress> {
  const uniqueItems = params.items.filter(
    (item, idx, arr) =>
      item.id.trim().length > 0 &&
      item.text.trim().length > 0 &&
      arr.findIndex((other) => other.id === item.id) === idx
  );

  const total = uniqueItems.length;
  let completed = 0;
  let newlyCached = 0;
  let alreadyCached = 0;
  let skippedDueToLimit = false;
  const delayMs = params.delayBetweenRequestsMs ?? 380;

  for (const item of uniqueItems) {
    if (params.signal?.aborted) break;

    const result = await getOrFetchTeacherAudio({
      itemId: item.id,
      text: item.text,
      readingSpeed: params.readingSpeed,
      coachPersona: params.coachPersona,
      voiceIntonation: params.voiceIntonation,
      coachingLanguage: params.coachingLanguage,
      childId: params.childId,
      signal: params.signal,
      getIdToken: params.getIdToken,
    });

    if (result.fromCache) {
      alreadyCached += 1;
      completed += 1;
    } else if (result.audioBase64) {
      newlyCached += 1;
      completed += 1;
      if (delayMs > 0 && completed < total && !params.signal?.aborted) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    } else if (result.rateLimited) {
      skippedDueToLimit = true;
      params.onProgress?.({
        completed,
        total,
        newlyCached,
        alreadyCached,
        skippedDueToLimit,
      });
      break;
    } else {
      completed += 1;
    }

    params.onProgress?.({
      completed,
      total,
      newlyCached,
      alreadyCached,
      skippedDueToLimit,
    });
  }

  return {
    completed,
    total,
    newlyCached,
    alreadyCached,
    skippedDueToLimit,
  };
}

export function buildMediaBundleAudioItems(bundle: {
  key: string;
  headline: string;
  writeUp: string;
  pictureCues?: Array<{ word: string; spokenText: string }>;
  bilingualCards?: Array<{ id: string; spokenPhrase: string }>;
  videoScenes?: Array<{
    id: string;
    narration: string;
    pauseQuestion?: { prompt: string };
  }>;
}): AudioCacheItem[] {
  const items: AudioCacheItem[] = [];
  for (const scene of bundle.videoScenes ?? []) {
    items.push({ id: scene.id, text: scene.narration });
    if (scene.pauseQuestion?.prompt) {
      items.push({
        id: `${scene.id}:pause`,
        text: scene.pauseQuestion.prompt,
      });
    }
  }
  items.push({
    id: `writeup:${bundle.key}`,
    text: `${bundle.headline}. ${bundle.writeUp}`,
  });
  for (const cue of bundle.pictureCues ?? []) {
    items.push({
      id: `cue:${bundle.key}:${cue.word}`,
      text: cue.spokenText,
    });
  }
  for (const card of bundle.bilingualCards ?? []) {
    items.push({
      id: `card:${card.id}`,
      text: card.spokenPhrase,
    });
  }
  return items;
}

