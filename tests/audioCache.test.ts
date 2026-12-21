import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMediaBundleAudioItems,
  buildTeacherAudioCacheKey,
  isTeacherAudioCooldownActive,
  precacheTeacherAudioBatch,
  resetAudioCacheStateForTests,
} from '../src/lib/audioCache';
import { resolveLessonMedia } from '../src/data/lessonMedia';

test('audioCache builds deterministic persona-and-language keys and extracts bundle items', () => {
  const k1 = buildTeacherAudioCacheKey({
    itemId: 'yo-1',
    readingSpeed: 'gentle',
    coachPersona: 'aunty_ada',
    voiceIntonation: 'nigerian_warm',
    coachingLanguage: 'yoruba',
  });
  const k2 = buildTeacherAudioCacheKey({
    itemId: 'yo-1',
    readingSpeed: 'gentle',
    coachPersona: 'uncle_tunde',
    voiceIntonation: 'nigerian_warm',
    coachingLanguage: 'yoruba',
  });
  assert.notEqual(k1, k2);
  assert.ok(k1.includes('yo-1:gentle:aunty_ada:nigerian_warm:yoruba'));

  const yoMedia = resolveLessonMedia('Yoruba Language', 'Greetings', 'yoruba', 'Aunty Ada');
  const items = buildMediaBundleAudioItems(yoMedia);
  assert.ok(items.some((i) => i.id === 'yo-1'));
  assert.ok(items.some((i) => i.id.startsWith('card:')));
});

test('precacheTeacherAudioBatch caches audio cleanly, hits memory cache on retry, and stops on 429 cooldown', async () => {
  resetAudioCacheStateForTests();
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;

  try {
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      if (fetchCalls === 2) {
        return new Response(JSON.stringify({ error: 'rate limited' }), {
          status: 429,
          headers: { 'Retry-After': '10' },
        });
      }
      return new Response(JSON.stringify({ audioBase64: 'UklGRgAA' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const items = [
      { id: 'scene-a', text: 'Welcome to the fruit stall.' },
      { id: 'scene-b', text: 'Count three mangoes slowly.' },
      { id: 'scene-c', text: 'Say E se very kindly.' },
    ];

    const firstRun = await precacheTeacherAudioBatch({
      items,
      readingSpeed: 'gentle',
      coachPersona: 'aunty_ada',
      voiceIntonation: 'nigerian_warm',
      coachingLanguage: 'english',
      delayBetweenRequestsMs: 0,
      getIdToken: async () => 'test-token',
    });

    assert.equal(firstRun.newlyCached, 1);
    assert.equal(firstRun.skippedDueToLimit, true);
    assert.equal(isTeacherAudioCooldownActive(), true);
    assert.equal(fetchCalls, 2);

    // Repeating immediately hits cache for scene-a and skips HTTP during cooldown for remaining items
    const secondRun = await precacheTeacherAudioBatch({
      items,
      readingSpeed: 'gentle',
      coachPersona: 'aunty_ada',
      voiceIntonation: 'nigerian_warm',
      coachingLanguage: 'english',
      delayBetweenRequestsMs: 0,
      getIdToken: async () => 'test-token',
    });

    assert.equal(secondRun.alreadyCached, 1);
    assert.equal(secondRun.skippedDueToLimit, true);
    assert.equal(fetchCalls, 2);
  } finally {
    globalThis.fetch = originalFetch;
    resetAudioCacheStateForTests();
  }
});
