import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  matchSpokenAnswerToChoice,
  replaceSpokenNumbers,
} from '../src/lib/voiceAnswerMatch';

describe('voiceAnswerMatch helpers', () => {
  it('converts spoken number words including compound numbers into digits', () => {
    assert.equal(replaceSpokenNumbers('four mangoes'), '4 mangoes');
    assert.equal(replaceSpokenNumbers('twenty four'), '24');
    assert.equal(replaceSpokenNumbers('the answer is twelve'), 'the answer is 12');
  });

  it('matches exact, numeric, ordinal, and letter spoken replies to choices', () => {
    const choices = ['3 mangoes', '4 mangoes', '5 mangoes', '6 mangoes'];
    assert.equal(matchSpokenAnswerToChoice('four', choices)?.matchedChoice, '4 mangoes');
    assert.equal(
      matchSpokenAnswerToChoice('I think it is four mangoes', choices)?.matchedChoice,
      '4 mangoes'
    );
    assert.equal(
      matchSpokenAnswerToChoice('option b', choices)?.matchedChoice,
      '4 mangoes'
    );
    assert.equal(
      matchSpokenAnswerToChoice('the third one', choices)?.matchedChoice,
      '5 mangoes'
    );
  });

  it('handles diacritics and Yoruba/Igbo/Hausa spoken answers cleanly', () => {
    const choices = ['Ẹ̀kọ́', 'Ọjà', 'Ilé', 'Omi'];
    assert.equal(matchSpokenAnswerToChoice('eko', choices)?.matchedChoice, 'Ẹ̀kọ́');
    assert.equal(matchSpokenAnswerToChoice('oja', choices)?.matchedChoice, 'Ọjà');
  });

  it('returns null when spoken input is ambiguous or unrelated', () => {
    const choices = ['Red triangle', 'Blue circle', 'Green square'];
    assert.equal(matchSpokenAnswerToChoice('hello teacher', choices), null);
    assert.equal(matchSpokenAnswerToChoice('', choices), null);
  });
});
