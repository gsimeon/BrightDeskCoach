import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SUBJECT_TOPICS_BY_CHILD } from '../src/data/curriculum';
import {
  LESSON_IMAGE_ASSETS,
  resolveLessonMedia,
  topicHasVideoLesson,
} from '../src/data/lessonMedia';

test('All lesson image assets exist on disk and are referenced cleanly', () => {
  for (const [key, relUrl] of Object.entries(LESSON_IMAGE_ASSETS)) {
    assert.ok(relUrl.startsWith('/src/assets/images/'), `Unexpected path for ${key}: ${relUrl}`);
    const fullPath = path.resolve(process.cwd(), relUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(fullPath), `Missing generated image asset on disk: ${fullPath}`);
  }
});

test('Every starter curriculum topic resolves to a bold image with write-up and tender-age tracks include video lessons', () => {
  for (const [profileId, groups] of Object.entries(SUBJECT_TOPICS_BY_CHILD)) {
    for (const group of groups) {
      const lang =
        group.subject === 'French Language'
          ? 'french'
          : group.subject === 'Spanish Language'
            ? 'spanish'
            : 'english';

      for (const topic of group.topics) {
        const media = resolveLessonMedia(group.subject, topic, lang);
        assert.ok(media.imageUrl.length > 0, `Missing image for ${profileId}/${group.subject}/${topic}`);
        assert.ok(media.headline.trim().length > 0, `Missing headline for ${topic}`);
        assert.ok(media.writeUp.trim().length > 10, `Missing writeUp for ${topic}`);
        assert.ok(media.pictureCues.length >= 3, `Expected picture cues for ${topic}`);
      }
    }
  }

  assert.equal(topicHasVideoLesson('Colors & Shapes', 'Red, Blue, Yellow & Green'), true);
  assert.equal(topicHasVideoLesson('Animal Friends & Sounds', 'Lion, Cow & Duck Sounds'), true);
  assert.equal(topicHasVideoLesson('Phonics & Sight Words', 'Short Vowel Sounds (a, e, i)'), true);
  assert.equal(topicHasVideoLesson('Counting 1 to 10', 'Count 1 to 5 with Fingers'), true);
  assert.equal(topicHasVideoLesson('French Language', 'Bonjour & Everyday French Greetings', 'french'), true);
  assert.equal(topicHasVideoLesson('Spanish Language', 'Hola & Everyday Spanish Greetings', 'spanish'), true);
  assert.equal(topicHasVideoLesson('Arabic Language', 'Marḥaban! Arabic Greetings & Counting', 'arabic'), true);

  assert.equal(resolveLessonMedia('Basic Science', 'Electric Circuits & Conductivity').diagramKind, 'circuit');
  assert.equal(resolveLessonMedia('Physics', 'States of Matter & Particle Model').diagramKind, 'particles');
  assert.equal(resolveLessonMedia('Mathematics', 'Quadratic Functions & Parabolas').diagramKind, 'quadratic');
  assert.equal(resolveLessonMedia('Physics', 'Kinematics v-t Graphs').diagramKind, 'kinematics');
  assert.equal(resolveLessonMedia('Algebra', 'Linear Equations 3x - 4 = 11').diagramKind, 'balance');
  assert.equal(resolveLessonMedia('Mathematics', 'Fractions & Equivalent Bars').diagramKind, 'fractions');
});
