import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getSubjectSuggestionsForChild } from '../data/curriculum';
import { isFrenchSessionMeta, isSpanishSessionMeta } from '../data/badges';
import { ChildProfile, CoachingSession } from '../types';

interface ChildProgressChartProps {
  child: ChildProfile;
  sessions: CoachingSession[];
}

interface TimelinePoint {
  label: string;
  fullDate: string;
  subject: string;
  topic: string;
  lessonsCompleted: number;
  overallProficiency: number;
  verifiedMastery: number;
  frenchProficiency: number;
  spanishProficiency: number;
  starsInSession: number;
  masteryLabel: string;
}

interface SubjectRow {
  subject: string;
  shortLabel: string;
  lessonsCompleted: number;
  proficiencyPct: number;
  verifiedMasteryPct: number;
  starsEarned: number;
}

function abbreviateSubject(subject: string): string {
  const lower = subject.toLowerCase();
  if (lower.includes('french')) return 'French';
  if (lower.includes('spanish')) return 'Spanish';
  if (lower.includes('math') || lower.includes('fraction') || lower.includes('counting') || lower.includes('algebra') || lower.includes('quadratic')) {
    return 'Math';
  }
  if (lower.includes('reading') || lower.includes('phonics') || lower.includes('comprehension') || lower.includes('rhetoric')) {
    return 'Reading';
  }
  if (lower.includes('science') || lower.includes('living') || lower.includes('nature') || lower.includes('physics')) {
    return 'Science';
  }
  if (lower.includes('reasoning')) return 'Reasoning';
  if (lower.includes('sentence')) return 'Writing';
  if (lower.includes('speaking')) return 'Speaking';
  if (lower.includes('color')) return 'Colors';
  if (lower.includes('animal')) return 'Animals';
  if (lower.includes('words') || lower.includes('rhymes')) return 'Words';
  return subject.split(' ')[0].slice(0, 10);
}

function computeProficiency(sessionsCount: number, starsCount: number, turnsCount: number): number {
  if (sessionsCount === 0 && starsCount === 0 && turnsCount === 0) return 0;
  return Math.min(100, Math.round(sessionsCount * 16 + starsCount * 4 + turnsCount * 1.5));
}

function computeVerifiedMastery(sessions: CoachingSession[]): number {
  const assessed = sessions.filter(
    (s) =>
      typeof s.masteryScore === 'number' ||
      (s.masteryStatus && s.masteryStatus !== 'not_assessed')
  );
  if (assessed.length === 0) return 0;
  const total = assessed.reduce((acc, s) => {
    if (typeof s.masteryScore === 'number') return acc + s.masteryScore;
    if (s.masteryStatus === 'mastered') return acc + 95;
    if (s.masteryStatus === 'proficient') return acc + 80;
    if (s.masteryStatus === 'developing') return acc + 50;
    return acc;
  }, 0);
  return Math.round(total / assessed.length);
}

export function ChildProgressChart({ child, sessions }: ChildProgressChartProps) {
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  useEffect(() => {
    setSubjectFilter('all');
  }, [child.id]);

  const childSessions = useMemo(
    () =>
      sessions
        .filter((s) => s.childId === child.id)
        .slice()
        .sort((a, b) => (a.createdAtIso ?? '').localeCompare(b.createdAtIso ?? '')),
    [sessions, child.id]
  );

  const curriculumSubjects = useMemo(() => {
    const preset = getSubjectSuggestionsForChild(child).map((s) => s.subject);
    const merged = new Set<string>([...preset, ...child.favoriteSubjects]);
    for (const s of childSessions) {
      if (s.subject) merged.add(s.subject);
    }
    return Array.from(merged);
  }, [child, childSessions]);

  const timelineData: TimelinePoint[] = useMemo(() => {
    const filtered =
      subjectFilter === 'all'
        ? childSessions
        : childSessions.filter((s) => s.subject === subjectFilter);

    let cumLessons = 0;
    let cumStars = 0;
    let cumTurns = 0;

    let frSessions = 0;
    let frStars = 0;
    let frTurns = 0;

    let esSessions = 0;
    let esStars = 0;
    let esTurns = 0;

    const runningSessions: CoachingSession[] = [];

    return filtered.map((s, idx) => {
      runningSessions.push(s);
      cumLessons += 1;
      cumStars += s.starsAwarded;
      cumTurns += s.turnsCount;

      if (isFrenchSessionMeta(s.subject, s.coachingLanguage)) {
        frSessions += 1;
        frStars += s.starsAwarded;
        frTurns += s.turnsCount;
      }
      if (isSpanishSessionMeta(s.subject, s.coachingLanguage)) {
        esSessions += 1;
        esStars += s.starsAwarded;
        esTurns += s.turnsCount;
      }

      const d = s.createdAtIso ? new Date(s.createdAtIso) : new Date();
      const shortDate = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      const fullDate = d.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      const masteryLabel =
        s.masteryStatus === 'mastered'
          ? 'Mastered'
          : s.masteryStatus === 'proficient'
            ? 'Proficient'
            : s.masteryStatus === 'developing'
              ? 'Developing'
              : 'Practice only';

      return {
        label: `${shortDate} #${idx + 1}`,
        fullDate,
        subject: s.subject,
        topic: s.topic,
        lessonsCompleted: cumLessons,
        overallProficiency: computeProficiency(cumLessons, cumStars, cumTurns),
        verifiedMastery: computeVerifiedMastery(runningSessions),
        frenchProficiency: computeProficiency(frSessions, frStars, frTurns),
        spanishProficiency: computeProficiency(esSessions, esStars, esTurns),
        starsInSession: s.starsAwarded,
        masteryLabel,
      };
    });
  }, [childSessions, subjectFilter]);

  const subjectData: SubjectRow[] = useMemo(() => {
    return curriculumSubjects.map((subj) => {
      const matching = childSessions.filter((s) => s.subject === subj);
      const starsEarned = matching.reduce((acc, s) => acc + s.starsAwarded, 0);
      const turnsCount = matching.reduce((acc, s) => acc + s.turnsCount, 0);
      return {
        subject: subj,
        shortLabel: abbreviateSubject(subj),
        lessonsCompleted: matching.length,
        proficiencyPct: computeProficiency(matching.length, starsEarned, turnsCount),
        verifiedMasteryPct: computeVerifiedMastery(matching),
        starsEarned,
      };
    });
  }, [curriculumSubjects, childSessions]);

  const frenchSummary = subjectData.find((r) => r.subject === 'French Language');
  const spanishSummary = subjectData.find((r) => r.subject === 'Spanish Language');
  const totalOverallPct = computeProficiency(
    childSessions.length,
    childSessions.reduce((acc, s) => acc + s.starsAwarded, 0),
    childSessions.reduce((acc, s) => acc + s.turnsCount, 0)
  );
  const totalVerifiedMasteryPct = computeVerifiedMastery(childSessions);

  return (
    <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div className="space-y-1">
          <h3 className="font-display text-xl font-bold text-slate-900">
            {child.name}&apos;s Progress, Mastery &amp; Language Growth
          </h3>
          <p className="text-xs text-slate-600">
            <span className="font-mono-num font-semibold text-slate-900">
              {childSessions.length}
            </span>{' '}
            lessons logged <span aria-hidden="true">·</span> Practice growth{' '}
            <span className="font-mono-num font-semibold text-emerald-700">{totalOverallPct}%</span>{' '}
            <span aria-hidden="true">·</span> Verified mastery{' '}
            <span className="font-mono-num font-semibold text-indigo-700">
              {totalVerifiedMasteryPct}%
            </span>{' '}
            <span aria-hidden="true">·</span> French{' '}
            <span className="font-mono-num font-semibold text-sky-700">
              {frenchSummary?.proficiencyPct ?? 0}%
            </span>{' '}
            <span aria-hidden="true">·</span> Spanish{' '}
            <span className="font-mono-num font-semibold text-amber-700">
              {spanishSummary?.proficiencyPct ?? 0}%
            </span>
          </p>
        </div>

        {/* Subject filter for timeline */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubjectFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subjectFilter === 'all'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            All Subjects
          </button>
          {curriculumSubjects.map((subj) => (
            <button
              key={subj}
              type="button"
              onClick={() => setSubjectFilter(subj)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subjectFilter === subj
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              {abbreviateSubject(subj)}
            </button>
          ))}
        </div>
      </div>

      {childSessions.length === 0 ? (
        <div className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">
            No completed sessions recorded for {child.name} yet
          </p>
          <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
            Once {child.name} finishes a lesson in the Coaching Studio and taps Save &amp; Finish,
            lessons completed and French, Spanish, and core subject proficiency growth will appear
            here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Chart 1: Progress Over Time */}
          <div className="lg:col-span-7 bg-[#FAFBFD] border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-semibold text-slate-900">
                Lessons &amp; Language Growth Over Time
              </h4>
              <span className="text-[11px] text-slate-500">
                {subjectFilter === 'all' ? 'All subjects' : subjectFilter}
              </span>
            </div>

            {timelineData.length === 0 ? (
              <div className="h-[260px] flex items-center justify-center text-xs text-slate-500 text-center px-4">
                No completed lessons yet for {subjectFilter}.
              </div>
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={timelineData}
                    margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="left"
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      domain={[0, 100]}
                      unit="%"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const point = payload[0]?.payload as TimelinePoint;
                        return (
                          <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm text-xs space-y-1">
                            <div className="font-semibold text-slate-900">{point.topic}</div>
                            <div className="text-slate-500">
                              {point.subject} · {point.fullDate}
                            </div>
                            <div className="pt-1 space-y-0.5 font-mono-num">
                              <div className="text-sky-700">
                                Lessons completed: {point.lessonsCompleted}
                              </div>
                              <div className="text-emerald-700">
                                Practice proficiency: {point.overallProficiency}%
                              </div>
                              <div className="text-indigo-700">
                                Verified mastery: {point.verifiedMastery}% ({point.masteryLabel})
                              </div>
                              {subjectFilter === 'all' && (
                                <>
                                  <div className="text-sky-600">
                                    French growth: {point.frenchProficiency}%
                                  </div>
                                  <div className="text-amber-700">
                                    Spanish growth: {point.spanishProficiency}%
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                    <Bar
                      yAxisId="left"
                      dataKey="lessonsCompleted"
                      name="Lessons Completed"
                      fill="#0284C7"
                      radius={[6, 6, 0, 0]}
                      barSize={24}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="overallProficiency"
                      name="Practice %"
                      stroke="#059669"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#059669' }}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="verifiedMastery"
                      name="Verified Mastery %"
                      stroke="#4F46E5"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{ r: 3, fill: '#4F46E5' }}
                    />
                    {subjectFilter === 'all' && (
                      <>
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="frenchProficiency"
                          name="French %"
                          stroke="#38BDF8"
                          strokeWidth={2}
                          dot={{ r: 3, fill: '#38BDF8' }}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="spanishProficiency"
                          name="Spanish %"
                          stroke="#D97706"
                          strokeWidth={2}
                          dot={{ r: 3, fill: '#D97706' }}
                        />
                      </>
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Chart 2: Per-Subject Breakdown */}
          <div className="lg:col-span-5 bg-[#FAFBFD] border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-semibold text-slate-900">
                Practice vs. Verified Mastery by Subject
              </h4>
              <span className="text-[11px] text-slate-500">0–100% scale</span>
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={subjectData}
                  margin={{ top: 8, right: 8, left: -16, bottom: 4 }}
                >
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0]?.payload as SubjectRow;
                      return (
                        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm text-xs space-y-1">
                          <div className="font-semibold text-slate-900">{row.subject}</div>
                          <div className="font-mono-num space-y-0.5">
                            <div className="text-emerald-700">
                              Practice growth: {row.proficiencyPct}%
                            </div>
                            <div className="text-indigo-700">
                              Verified mastery: {row.verifiedMasteryPct}%
                            </div>
                            <div className="text-sky-700">
                              Lessons completed: {row.lessonsCompleted}
                            </div>
                            <div className="text-amber-700">Effort stars: {row.starsEarned}</div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Bar
                    dataKey="proficiencyPct"
                    name="Practice %"
                    fill="#059669"
                    radius={[6, 6, 0, 0]}
                    barSize={16}
                  />
                  <Bar
                    dataKey="verifiedMasteryPct"
                    name="Mastery %"
                    fill="#4F46E5"
                    radius={[6, 6, 0, 0]}
                    barSize={16}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {(child.recentFluencyHistory?.length ?? 0) > 0 && (
        <div className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-display text-sm font-semibold text-slate-900">
                Oral Reading Fluency (WCPM &amp; Phonics Accuracy Over Time)
              </h4>
              <p className="text-xs text-slate-500">
                Latest Read-Along speed: <span className="font-mono-num font-semibold text-emerald-700">{child.recentFluencyWcpm ?? child.recentFluencyHistory![child.recentFluencyHistory!.length - 1].wcpm} WCPM</span> ·{' '}
                Latest accuracy: <span className="font-mono-num font-semibold text-sky-700">{child.recentFluencyHistory![child.recentFluencyHistory!.length - 1].accuracyPct}%</span>
              </p>
            </div>
            <span className="text-[11px] text-slate-500 font-mono-num">
              {child.recentFluencyHistory!.length} check{child.recentFluencyHistory!.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={child.recentFluencyHistory!.map((entry, idx) => ({
                  label: `#${idx + 1} ${new Date(entry.recordedAtIso).toLocaleDateString([], { month: 'short', day: 'numeric' })}`,
                  wcpm: entry.wcpm,
                  accuracyPct: entry.accuracyPct,
                  passageTitle: entry.passageTitle,
                }))}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                <YAxis yAxisId="left" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                <Bar yAxisId="left" dataKey="wcpm" name="WCPM" fill="#10B981" radius={[6, 6, 0, 0]} barSize={24} />
                <Line yAxisId="right" type="monotone" dataKey="accuracyPct" name="Accuracy %" stroke="#0284C7" strokeWidth={2.5} dot={{ r: 3.5, fill: '#0284C7' }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
}
