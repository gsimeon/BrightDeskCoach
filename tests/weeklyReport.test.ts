import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudyReminderIcs,
  buildWeeklyParentReport,
  formatWeeklyReportText,
  resolveChildReminderPref,
} from '../src/lib/weeklyReport';
import { ChildProfile, CoachingSession } from '../src/types';

const BASE_CHILD: ChildProfile = {
  id: 'child_1',
  ownerId: 'parent_1',
  name: 'Chidi',
  age: 8,
  primaryLevel: 'Primary 3',
  gradeLevel: 'Grade 3',
  learningTrack: 'Core Fluency & Discovery',
  speechMode: 'patient_turn',
  pauseToleranceMs: 2600,
  readingSpeed: 'gentle',
  visualSupportLevel: 'high_visual',
  avatarKey: 'lion',
  favoriteSubjects: ['Mathematics', 'English'],
  parentGuidanceNote: 'Give extra thinking time.',
  lastTopicSummary: '',
  starsEarned: 14,
  sessionsCompleted: 3,
  assignedTopics: ['custom|Mathematics|Multiplication Tables 3x'],
  streakDays: 2,
  streakFreezeRemaining: 2,
  lastPracticeDateIso: '2026-12-19',
  recentFluencyWcpm: 58,
  sortOrder: 0,
};

test('buildWeeklyParentReport computes 7-day breakdown, score average, and overdue homework reminders', () => {
  const refNowMs = Date.parse('2026-12-22T15:00:00Z');
  const sessions: CoachingSession[] = [
    {
      id: 's1',
      ownerId: 'parent_1',
      childId: 'child_1',
      childName: 'Chidi',
      subject: 'English & Phonics',
      topic: 'Vowels & Digraphs',
      mode: 'patient_turn',
      turnsCount: 6,
      starsAwarded: 4,
      effortStars: 4,
      masteryScore: 85,
      masteryStatus: 'proficient',
      highlightSummary: 'Read vowel pairs well.',
      nextStepTip: 'Practice oa words.',
      createdAtIso: '2026-12-20T14:00:00Z',
    },
    {
      id: 's2',
      ownerId: 'parent_1',
      childId: 'child_1',
      childName: 'Chidi',
      subject: 'Mathematics',
      topic: 'Place Value',
      mode: 'patient_turn',
      turnsCount: 5,
      starsAwarded: 3,
      effortStars: 3,
      masteryScore: 75,
      masteryStatus: 'developing',
      highlightSummary: 'Sorted hundreds and tens.',
      nextStepTip: 'Review expanded form.',
      createdAtIso: '2026-12-21T16:00:00Z',
    },
  ];

  const report = buildWeeklyParentReport(BASE_CHILD, sessions, refNowMs);

  assert.equal(report.dailyActivity.length, 7);
  assert.equal(report.weeklySessionsCount, 2);
  assert.equal(report.activeDaysCount, 2);
  assert.equal(report.weeklyStars, 7);
  assert.equal(report.averageVerifiedScorePct, 80);
  assert.equal(report.daysSinceLastPractice, 3);

  // Should remind about uncompleted assigned topic and 3-day practice gap
  assert.equal(
    report.reminders.some((r) => r.kind === 'assigned' && r.topic.includes('Multiplication')),
    true
  );
  assert.equal(
    report.reminders.some((r) => r.kind === 'daily_habit' && r.severity === 'overdue'),
    true
  );

  const briefText = formatWeeklyReportText(BASE_CHILD, report, 'Okonkwo Family');
  assert.match(briefText, /Okonkwo Family/);
  assert.match(briefText, /Verified Quiz Average \(7 days\): 80%/);
  assert.match(briefText, /Multiplication Tables 3x/);
});

test('buildStudyReminderIcs generates valid recurring iCalendar reminder', () => {
  const ics = buildStudyReminderIcs(
    BASE_CHILD,
    '17:15',
    new Date('2026-12-22T10:00:00Z')
  );
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /RRULE:FREQ=DAILY/);
  assert.match(ics, /SUMMARY:BrightDesk Study Time with Chidi/);
  assert.match(ics, /T171500/);
  assert.match(ics, /END:VCALENDAR/);
});

test('resolveChildReminderPref prefers Firestore profile fields over defaults', () => {
  const fromCloud = resolveChildReminderPref({
    ...BASE_CHILD,
    reminderEnabled: false,
    reminderTimeHHMM: '18:45',
  });
  assert.deepEqual(fromCloud, { enabled: false, timeHHMM: '18:45' });

  const fallback = resolveChildReminderPref({
    ...BASE_CHILD,
    reminderEnabled: undefined,
    reminderTimeHHMM: 'invalid',
  });
  assert.equal(fallback.enabled, true);
  assert.match(fallback.timeHHMM, /^([01]\d|2[0-3]):[0-5]\d$/);
});
