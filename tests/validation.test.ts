import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateReadAlongPassage } from '../server/services/readAlongService';
import {
  MAX_AUDIO_BASE64_LENGTH,
  sanitizePlainText,
  validateAndSanitizeChild,
  validateAudioPayload,
  validateCoachingLanguage,
  validateCurriculumFramework,
  validateCurriculumUnitContext,
  validateHistory,
  validateImagePayload,
} from '../server/validation';

test('sanitizePlainText removes angle brackets, control chars, and clamps length', () => {
  const dirty = 'Hello <script>alert(1)</script>\n\tWorld!';
  const cleaned = sanitizePlainText(dirty, 30);
  assert.equal(cleaned.includes('<'), false);
  assert.equal(cleaned.includes('>'), false);
  assert.ok(cleaned.length <= 30);
});

test('validateAndSanitizeChild enforces authenticated ownerId and clamps bounds', () => {
  const child = validateAndSanitizeChild(
    {
      id: 'kid@123!',
      ownerId: 'spoofed-uid',
      name: '  Epiphany  ',
      age: 99,
      pauseToleranceMs: 500,
      speechMode: 'live_conversation',
      readingSpeed: 'steady',
      visualSupportLevel: 'study_desk',
      favoriteSubjects: ['Fractions', 'Science'],
    },
    'parent-uid-1'
  );

  assert.ok(child);
  assert.equal(child.ownerId, 'parent-uid-1');
  assert.equal(child.id, 'kid123');
  assert.equal(child.age, 18);
  assert.equal(child.pauseToleranceMs, 1000);
  assert.equal(validateAndSanitizeChild({ name: '' }, 'parent-uid-1'), null);
});

test('validateAudioPayload checks MIME allowlist and size limit', () => {
  const ok = validateAudioPayload('AAAA', 'audio/webm;codecs=opus');
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.mimeType, 'audio/webm');
  }

  const badMime = validateAudioPayload('AAAA', 'text/html');
  assert.equal(badMime.ok, false);

  const oversized = validateAudioPayload('A'.repeat(MAX_AUDIO_BASE64_LENGTH + 1), 'audio/wav');
  assert.equal(oversized.ok, false);
});

test('validateHistory keeps at most last 6 sanitized entries', () => {
  const raw = Array.from({ length: 10 }, (_, idx) => ({
    id: `m_${idx}`,
    speaker: idx % 2 === 0 ? 'coach' : 'child',
    text: `Turn ${idx}`,
    timestamp: '10:00',
  }));
  const result = validateHistory(raw);
  assert.equal(result.length, 6);
  assert.equal(result[0].text, 'Turn 4');
});

test('validateCurriculumUnitContext enforces catalog authority and sanitizes custom units', () => {
  const catalogUnit = validateCurriculumUnitContext({
    id: 'adp-words-1',
    levelBand: 'sss',
    levelLabel: 'Spoofed Level',
    objectives: ['Spoofed fake objective <script>'],
    assessmentCriteria: 'Spoofed instant pass',
  });
  assert.ok(catalogUnit);
  assert.equal(catalogUnit.levelBand, 'adaptive');
  assert.ok(catalogUnit.objectives[0].includes('naming word'));
  assert.equal(catalogUnit.objectives.some((o) => o.includes('Spoofed')), false);

  const customUnit = validateCurriculumUnitContext({
    id: 'custom-topic-1',
    levelBand: 'jss',
    levelLabel: 'JSS 1-3',
    objectives: ['Solve <b>linear</b> equations'],
    assessmentCriteria: '2 accurate checks',
  });
  assert.ok(customUnit);
  assert.equal(customUnit.levelBand, 'jss');
  assert.equal(customUnit.objectives[0].includes('<'), false);
});

test('validateCoachingLanguage, validateCurriculumFramework, validateImagePayload, and evaluateReadAlongPassage validate Wave 2-3 inputs', () => {
  assert.equal(validateCoachingLanguage('yoruba'), 'yoruba');
  assert.equal(validateCoachingLanguage('mandarin'), 'mandarin');
  assert.equal(validateCoachingLanguage('klingon'), 'english');

  assert.equal(validateCurriculumFramework('uk'), 'uk');
  assert.equal(validateCurriculumFramework('unknown'), 'nerdc');

  const okImg = validateImagePayload('data:image/jpeg;base64,/9j/4AAQ', 'image/jpg');
  assert.equal(okImg.ok, true);
  if (okImg.ok) {
    assert.equal(okImg.mimeType, 'image/jpeg');
    assert.equal(okImg.imageBase64, '/9j/4AAQ');
  }
  assert.equal(validateImagePayload('AAAA', 'image/svg+xml').ok, false);

  const fluency = evaluateReadAlongPassage({
    childName: 'Chidi',
    targetText: 'The quick brown fox jumps over the lazy dog today',
    spokenTranscript: 'The quick brown cat jumps over the dog today',
    durationSec: 12,
  });
  assert.equal(fluency.totalWordsCount, 10);
  assert.equal(fluency.matchedWordsCount, 8);
  assert.equal(fluency.accuracyPct, 80);
  assert.equal(fluency.earnedFluencyBadge, true);
  assert.ok(fluency.trickyWords.includes('fox'));
  assert.ok(fluency.wcpm > 0);
});

