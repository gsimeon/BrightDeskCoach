import {
  computeChildMasteryProgress,
  decodeAssignedTopicEntry,
  getRecommendedNextUnits,
} from '../data/curriculumCatalog';
import { ChildProfile, CoachingSession } from '../types';

export interface DailyActivityBucket {
  dateIso: string;
  dayShort: string;
  sessionsCount: number;
  starsEarned: number;
  active: boolean;
}

export interface HomeworkReminderItem {
  id: string;
  kind: 'assigned' | 'spaced_review' | 'daily_habit';
  severity: 'due_today' | 'overdue' | 'upcoming';
  subject: string;
  topic: string;
  unitId?: string;
  title: string;
  detail: string;
}

export interface WeeklyParentReport {
  dailyActivity: DailyActivityBucket[];
  activeDaysCount: number;
  weeklySessionsCount: number;
  weeklyStars: number;
  averageVerifiedScorePct: number | null;
  masteredUnitsCount: number;
  proficientUnitsCount: number;
  developingUnitsCount: number;
  totalBandUnits: number;
  strengthTakeaway: string;
  supportTakeaway: string;
  homeActionTip: string;
  reminders: HomeworkReminderItem[];
  daysSinceLastPractice: number | null;
}

export interface ChildReminderPref {
  enabled: boolean;
  timeHHMM: string;
}

const REMINDER_STORAGE_PREFIX = 'brightdesk_reminder_pref_v1_';
const DAY_SHORT_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_MS = 24 * 60 * 60 * 1000;

function toLocalDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseSessionTimestamp(s: CoachingSession): number | null {
  if (s.createdAtIso) {
    const parsed = Date.parse(s.createdAtIso);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export function loadChildReminderPref(childId: string): ChildReminderPref {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { enabled: true, timeHHMM: '16:30' };
  }
  try {
    const raw = window.localStorage.getItem(`${REMINDER_STORAGE_PREFIX}${childId}`);
    if (!raw) return { enabled: true, timeHHMM: '16:30' };
    const parsed = JSON.parse(raw) as Partial<ChildReminderPref>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      timeHHMM:
        typeof parsed.timeHHMM === 'string' && /^\d{2}:\d{2}$/.test(parsed.timeHHMM)
          ? parsed.timeHHMM
          : '16:30',
    };
  } catch {
    return { enabled: true, timeHHMM: '16:30' };
  }
}

export function saveChildReminderPref(childId: string, pref: ChildReminderPref): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(`${REMINDER_STORAGE_PREFIX}${childId}`, JSON.stringify(pref));
  } catch {
    // ignore storage quota failures
  }
}

export function resolveChildReminderPref(
  child: Pick<ChildProfile, 'id' | 'reminderEnabled' | 'reminderTimeHHMM'>
): ChildReminderPref {
  const local = loadChildReminderPref(child.id);
  return {
    enabled: typeof child.reminderEnabled === 'boolean' ? child.reminderEnabled : local.enabled,
    timeHHMM:
      typeof child.reminderTimeHHMM === 'string' &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(child.reminderTimeHHMM)
        ? child.reminderTimeHHMM
        : local.timeHHMM,
  };
}

export function buildWeeklyParentReport(
  child: ChildProfile,
  allSessions: CoachingSession[],
  referenceNowMs: number = Date.now()
): WeeklyParentReport {
  const childSessions = allSessions.filter((s) => s.childId === child.id);

  const buckets: DailyActivityBucket[] = [];
  const bucketByDate = new Map<string, DailyActivityBucket>();
  for (let offset = 6; offset >= 0; offset--) {
    const ms = referenceNowMs - offset * DAY_MS;
    const d = new Date(ms);
    const dateIso = toLocalDateKey(ms);
    const bucket: DailyActivityBucket = {
      dateIso,
      dayShort: DAY_SHORT_LABELS[d.getDay()],
      sessionsCount: 0,
      starsEarned: 0,
      active: false,
    };
    buckets.push(bucket);
    bucketByDate.set(dateIso, bucket);
  }

  const sevenDaysWindowStart = referenceNowMs - 7 * DAY_MS;
  const weeklySessions: CoachingSession[] = [];
  let scoredSum = 0;
  let scoredCount = 0;

  for (const s of childSessions) {
    const ts = parseSessionTimestamp(s);
    if (ts !== null && ts >= sevenDaysWindowStart && ts <= referenceNowMs + DAY_MS) {
      weeklySessions.push(s);
      const bucket = bucketByDate.get(toLocalDateKey(ts));
      if (bucket) {
        bucket.sessionsCount += 1;
        bucket.starsEarned += s.effortStars ?? s.starsAwarded ?? 0;
        bucket.active = true;
      }
      if (typeof s.masteryScore === 'number') {
        scoredSum += s.masteryScore;
        scoredCount += 1;
      }
    }
  }

  const progressList = computeChildMasteryProgress(child, allSessions);
  const masteredUnits = progressList.filter((p) => p.status === 'mastered');
  const proficientUnits = progressList.filter((p) => p.status === 'proficient');
  const developingUnits = progressList.filter((p) => p.status === 'developing');
  const recommendations = getRecommendedNextUnits(child, allSessions);

  // Days since last practice
  let daysSinceLastPractice: number | null = null;
  if (child.lastPracticeDateIso && /^\d{4}-\d{2}-\d{2}/.test(child.lastPracticeDateIso)) {
    const datePart = child.lastPracticeDateIso.slice(0, 10);
    const lastMs = Date.parse(`${datePart}T12:00:00`);
    const refDayMs = Date.parse(`${toLocalDateKey(referenceNowMs)}T12:00:00`);
    if (Number.isFinite(lastMs) && Number.isFinite(refDayMs)) {
      daysSinceLastPractice = Math.max(0, Math.round((refDayMs - lastMs) / DAY_MS));
    }
  } else if (childSessions.length > 0) {
    const latestTs = childSessions
      .map(parseSessionTimestamp)
      .filter((t): t is number => t !== null)
      .sort((a, b) => b - a)[0];
    if (latestTs) {
      daysSinceLastPractice = Math.max(0, Math.floor((referenceNowMs - latestTs) / DAY_MS));
    }
  }

  const reminders: HomeworkReminderItem[] = [];

  // 1. Assigned Homework Reminders
  for (const raw of child.assignedTopics ?? []) {
    const decoded = decodeAssignedTopicEntry(raw);
    if (!decoded) continue;
    const recentMatch = childSessions.find((s) => {
      const ts = parseSessionTimestamp(s);
      if (ts === null || ts < referenceNowMs - DAY_MS) return false;
      return (
        (decoded.unitId && s.curriculumUnitId === decoded.unitId) ||
        s.topic.toLowerCase() === decoded.topic.toLowerCase()
      );
    });
    if (!recentMatch) {
      const anyPriorMatch = childSessions.some(
        (s) =>
          (decoded.unitId && s.curriculumUnitId === decoded.unitId) ||
          s.topic.toLowerCase() === decoded.topic.toLowerCase()
      );
      reminders.push({
        id: `assigned_${decoded.subject}_${decoded.topic}`,
        kind: 'assigned',
        severity: anyPriorMatch ? 'due_today' : 'overdue',
        subject: decoded.subject,
        topic: decoded.topic,
        unitId: decoded.unitId,
        title: `Assigned Homework: ${decoded.topic}`,
        detail: anyPriorMatch
          ? `${child.name} started this earlier — quick 5-minute check-in due today.`
          : `Queued by parent for ${child.name} (${decoded.subject}) — not yet practiced today.`,
      });
    }
  }

  // 2. Spaced Review Reminders for Developing Units (> 3 days old)
  for (const item of developingUnits) {
    const unitSessions = childSessions
      .filter((s) => s.curriculumUnitId === item.unit.id)
      .map(parseSessionTimestamp)
      .filter((t): t is number => t !== null)
      .sort((a, b) => b - a);
    const lastUnitTs = unitSessions[0];
    if (lastUnitTs && referenceNowMs - lastUnitTs >= 3 * DAY_MS) {
      const ageDays = Math.floor((referenceNowMs - lastUnitTs) / DAY_MS);
      reminders.push({
        id: `review_${item.unit.id}`,
        kind: 'spaced_review',
        severity: ageDays >= 5 ? 'overdue' : 'due_today',
        subject: item.unit.subject,
        topic: item.unit.topic,
        unitId: item.unit.id,
        title: `Spaced Review: ${item.unit.topic}`,
        detail: `Last practiced ${ageDays} days ago (${item.bestScore}% best check). A gentle 2-minute review boosts retention.`,
      });
    }
  }

  // 3. Kind Habit Reminder if 2+ days since last practice
  if (daysSinceLastPractice !== null && daysSinceLastPractice >= 2) {
    const topRec = recommendations[0]?.unit;
    reminders.push({
      id: `habit_${child.id}`,
      kind: 'daily_habit',
      severity: daysSinceLastPractice >= 3 ? 'overdue' : 'due_today',
      subject: topRec?.subject ?? 'Core Practice',
      topic: topRec?.topic ?? 'Quick 5-Minute Check-In',
      unitId: topRec?.id,
      title: `Gentle Study Check-In (${daysSinceLastPractice} days since last lesson)`,
      detail: `${child.name} has ${child.streakFreezeRemaining ?? 2} streak shields protecting their kind streak — one short voice session today keeps momentum warm.`,
    });
  }

  const weeklyStars = weeklySessions.reduce(
    (sum, s) => sum + (s.effortStars ?? s.starsAwarded ?? 0),
    0
  );
  const activeDaysCount = buckets.filter((b) => b.active).length;
  const averageVerifiedScorePct =
    scoredCount > 0 ? Math.round(scoredSum / scoredCount) : null;

  // Actionable narrative takeaways
  const topMastered = masteredUnits[0] ?? proficientUnits[0];
  const strengthTakeaway = topMastered
    ? `${child.name} showed strong confidence in ${topMastered.unit.topic} (${topMastered.bestScore}% verified Mastery Check).`
    : weeklySessions.length > 0
      ? `${child.name} completed ${weeklySessions.length} guided voice lesson${weeklySessions.length === 1 ? '' : 's'} across ${activeDaysCount} active day${activeDaysCount === 1 ? '' : 's'} this week.`
      : `${child.name}'s profile is ready — start with a 5-minute guided story and voice practice.`;

  const topDeveloping = developingUnits[0] ?? recommendations[0];
  const supportTakeaway = developingUnits[0]
    ? `Needs gentle reinforcement in ${developingUnits[0].unit.topic} (${developingUnits[0].bestScore}% best score so far). Try Story & Concept steps before Quiz Time.`
    : topDeveloping
      ? `Next growth focus: ${topDeveloping.unit.topic} (${topDeveloping.unit.subject}).`
      : `All current curriculum band units are progressing steadily!`;

  const topReminder = reminders[0];
  const homeActionTip = topReminder
    ? `Tonight's 5-min home prompt: Open "${topReminder.topic}" and ask ${child.name} to explain one example out loud before tapping Next.`
    : typeof child.recentFluencyWcpm === 'number' && child.recentFluencyWcpm > 0
      ? `Try a 2-minute Read-Along story together — current fluency is ${child.recentFluencyWcpm} WCPM.`
      : `Sit beside ${child.name} for Story & Concept Stage 1 tonight, then let Auto-Listen handle voice practice.`;

  return {
    dailyActivity: buckets,
    activeDaysCount,
    weeklySessionsCount: weeklySessions.length,
    weeklyStars,
    averageVerifiedScorePct,
    masteredUnitsCount: masteredUnits.length,
    proficientUnitsCount: proficientUnits.length,
    developingUnitsCount: developingUnits.length,
    totalBandUnits: progressList.length,
    strengthTakeaway,
    supportTakeaway,
    homeActionTip,
    reminders,
    daysSinceLastPractice,
  };
}

export function formatWeeklyReportText(
  child: ChildProfile,
  report: WeeklyParentReport,
  familyName: string
): string {
  const lines: string[] = [
    `BrightDesk Coach · Weekly Learning Brief (${familyName})`,
    `Learner: ${child.name} (${child.primaryLevel} / ${child.gradeLevel})`,
    `This Week: ${report.weeklySessionsCount} sessions across ${report.activeDaysCount}/7 days · ${report.weeklyStars} effort stars · ${child.streakDays ?? 0}-day kind streak`,
    `Curriculum Progress: ${report.masteredUnitsCount} mastered, ${report.proficientUnitsCount} proficient, ${report.developingUnitsCount} developing (out of ${report.totalBandUnits} units)`,
  ];
  if (report.averageVerifiedScorePct !== null) {
    lines.push(`Verified Quiz Average (7 days): ${report.averageVerifiedScorePct}%`);
  }
  if (typeof child.recentFluencyWcpm === 'number' && child.recentFluencyWcpm > 0) {
    lines.push(`Reading Fluency: ${child.recentFluencyWcpm} WCPM`);
  }
  lines.push(
    '',
    `Strength: ${report.strengthTakeaway}`,
    `Support Focus: ${report.supportTakeaway}`,
    `Home Action: ${report.homeActionTip}`
  );
  if (report.reminders.length > 0) {
    lines.push('', 'Homework & Review Reminders:');
    for (const r of report.reminders) {
      lines.push(`- [${r.severity === 'overdue' ? 'Action Needed' : 'Due Today'}] ${r.title}: ${r.detail}`);
    }
  }
  return lines.join('\n');
}

export function buildStudyReminderIcs(
  child: ChildProfile,
  timeHHMM: string = '16:30',
  referenceDate: Date = new Date()
): string {
  const [rawHour, rawMin] = timeHHMM.split(':');
  const hour = Math.min(23, Math.max(0, Number(rawHour) || 16));
  const minute = Math.min(59, Math.max(0, Number(rawMin) || 30));

  const start = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    hour,
    minute,
    0
  );
  const end = new Date(start.getTime() + 15 * 60 * 1000);

  const fmtLocal = (d: Date) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`;

  const fmtUtcStamp = (d: Date) =>
    `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}T${String(d.getUTCHours()).padStart(2, '0')}${String(d.getUTCMinutes()).padStart(2, '0')}00Z`;

  const cleanName = child.name.replace(/[\r\n,;]/g, ' ').trim() || 'Learner';
  const assignedSummary = (child.assignedTopics ?? [])
    .map((e) => decodeAssignedTopicEntry(e)?.topic)
    .filter(Boolean)
    .join(', ');

  const description = assignedSummary
    ? `5-minute BrightDesk Coach practice for ${cleanName}. Assigned topics: ${assignedSummary}.`
    : `Gentle 5-minute BrightDesk Coach story and voice practice for ${cleanName}.`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BrightDesk Coach//Parent Study Reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:brightdesk-${child.id}-${fmtLocal(start)}@brightdesk.app`,
    `DTSTAMP:${fmtUtcStamp(referenceDate)}`,
    `DTSTART:${fmtLocal(start)}`,
    `DTEND:${fmtLocal(end)}`,
    `RRULE:FREQ=DAILY`,
    `SUMMARY:BrightDesk Study Time with ${cleanName}`,
    `DESCRIPTION:${description}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    `DESCRIPTION:Time for ${cleanName}'s 5-minute BrightDesk session`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
