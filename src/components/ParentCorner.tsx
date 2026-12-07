import { FormEvent, useState } from 'react';
import { Award, Check, Lock, Save, Star } from 'lucide-react';
import { BADGE_CATALOG } from '../data/badges';
import { formatClassLevel } from '../data/curriculum';
import {
  ChildProfile,
  CoachingSession,
  CurriculumLabelMode,
  FamilyProfile,
  ReadingSpeed,
  SpeechMode,
  VisualSupportLevel,
} from '../types';
import { ChildAvatar } from './ChildAvatar';
import { ChildProgressChart } from './ChildProgressChart';

interface ParentCornerProps {
  family: FamilyProfile;
  childrenList: ChildProfile[];
  sessions: CoachingSession[];
  onSaveFamilyPrefs: (displayName: string, mode: CurriculumLabelMode) => Promise<void>;
  onSaveChildTuning: (updatedChild: ChildProfile) => Promise<void>;
}

export function ParentCorner({
  family,
  childrenList,
  sessions,
  onSaveFamilyPrefs,
  onSaveChildTuning,
}: ParentCornerProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [gateInput, setGateInput] = useState('');
  const [gateError, setGateError] = useState('');

  const [familyNameDraft, setFamilyNameDraft] = useState(family.displayName);
  const [labelModeDraft, setLabelModeDraft] = useState<CurriculumLabelMode>(
    family.curriculumLabelMode
  );
  const [savingFamily, setSavingFamily] = useState(false);
  const [familySavedFlag, setFamilySavedFlag] = useState(false);

  const [selectedChildId, setSelectedChildId] = useState(childrenList[0]?.id ?? 'paracleta');
  const activeChild =
    childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0];

  const [childDraft, setChildDraft] = useState<ChildProfile | null>(activeChild ?? null);
  const [savingChild, setSavingChild] = useState(false);
  const [childSavedFlag, setChildSavedFlag] = useState(false);

  function selectChildTab(child: ChildProfile) {
    setSelectedChildId(child.id);
    setChildDraft({ ...child });
    setChildSavedFlag(false);
  }

  function handleUnlock(e: FormEvent) {
    e.preventDefault();
    if (gateInput.trim() === '23') {
      setUnlocked(true);
      setGateError('');
      if (activeChild) setChildDraft({ ...activeChild });
    } else {
      setGateError('Please enter the sum of 14 + 9 to open parent controls.');
    }
  }

  async function handleFamilySubmit(e: FormEvent) {
    e.preventDefault();
    setSavingFamily(true);
    setFamilySavedFlag(false);
    try {
      await onSaveFamilyPrefs(familyNameDraft, labelModeDraft);
      setFamilySavedFlag(true);
    } finally {
      setSavingFamily(false);
    }
  }

  async function handleChildSubmit(e: FormEvent) {
    e.preventDefault();
    if (!childDraft) return;
    setSavingChild(true);
    setChildSavedFlag(false);
    try {
      await onSaveChildTuning(childDraft);
      setChildSavedFlag(true);
    } finally {
      setSavingChild(false);
    }
  }

  if (!unlocked) {
    return (
      <main className="max-w-xl mx-auto px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 space-y-6">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-slate-900">Parent Corner</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              A quick parent check keeps your children&apos;s settings safe. What is{' '}
              <span className="font-mono-num font-semibold text-slate-900">14 + 9</span>?
            </p>
          </div>
          <form onSubmit={handleUnlock} className="space-y-4">
            <input
              type="text"
              inputMode="numeric"
              value={gateInput}
              onChange={(e) => setGateInput(e.target.value)}
              placeholder="Enter answer"
              className="w-full min-h-[48px] px-4 py-2.5 bg-[#FAFBFD] border border-slate-200 rounded-xl text-base font-mono-num focus:outline-none focus:border-sky-500"
            />
            {gateError && <p className="text-xs font-medium text-amber-700">{gateError}</p>}
            <button
              type="submit"
              className="w-full min-h-[48px] px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Open Parent Corner
            </button>
          </form>
        </div>
      </main>
    );
  }

  const childSessions = sessions.filter((s) => s.childId === activeChild?.id);

  return (
    <main className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      {/* Family Settings */}
      <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Parent Corner &amp; Coaching Controls
          </h1>
          <p className="text-sm text-slate-600">
            Customize class labels, monitor lesson progress, and tune Coach Sunny&apos;s pacing for
            each child.
          </p>
        </div>

        <form
          onSubmit={handleFamilySubmit}
          className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-4 border-t border-slate-100"
        >
          <div className="md:col-span-5 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Family Studio Name
            </label>
            <input
              type="text"
              maxLength={80}
              value={familyNameDraft}
              onChange={(e) => setFamilyNameDraft(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Class Label Display
            </label>
            <select
              value={labelModeDraft}
              onChange={(e) => setLabelModeDraft(e.target.value as CurriculumLabelMode)}
              className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-sky-500"
            >
              <option value="dual">Primary &amp; Grade Together</option>
              <option value="primary">Primary / Nursery Only</option>
              <option value="grade">Grade / Pre-K Only</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={savingFamily}
              className="w-full min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {familySavedFlag ? (
                <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{familySavedFlag ? 'Saved' : 'Save Studio'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Child Selector Tabs + Tuning & Progress */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          {childrenList.map((child) => (
            <button
              key={child.id}
              type="button"
              onClick={() => selectChildTab(child)}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                activeChild?.id === child.id
                  ? 'bg-sky-600 border-sky-600 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              {child.name} ({child.age})
            </button>
          ))}
        </div>

        {activeChild && childDraft && (
          <div className="space-y-6">
            {/* Milestone Badges Profile Card */}
            <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                    <Award className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      {activeChild.name}&apos;s Language &amp; Milestone Badges
                    </h3>
                    <p className="text-xs text-slate-500">
                      Earned automatically in the Coaching Studio as {activeChild.name} builds
                      language fluency.
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-slate-700 font-mono-num">
                  {(activeChild.earnedBadges ?? []).length} / {BADGE_CATALOG.length} unlocked
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {BADGE_CATALOG.map((badge) => {
                  const isEarned = (activeChild.earnedBadges ?? []).includes(badge.id);
                  const emblemClasses = isEarned
                    ? badge.tone === 'amber'
                      ? 'bg-amber-50 border-amber-200 text-amber-700'
                      : badge.tone === 'emerald'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-sky-50 border-sky-200 text-sky-700'
                    : 'bg-slate-100 border-slate-200 text-slate-400';

                  return (
                    <div
                      key={badge.id}
                      className={`rounded-2xl border p-4 flex items-start gap-3.5 transition-colors ${
                        isEarned
                          ? 'bg-[#FAFBFD] border-slate-200'
                          : 'bg-white border-slate-100 opacity-75'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${emblemClasses}`}
                      >
                        <Award className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-display font-bold text-slate-900 truncate">
                            {badge.title}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span
                            className={`font-semibold whitespace-nowrap shrink-0 ${
                              isEarned ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {isEarned ? 'Unlocked' : 'In progress'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {badge.milestoneSummary}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Recharts Progress & Language Growth Visualization */}
            <ChildProgressChart child={activeChild} sessions={sessions} />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Tuning Form */}
            <form
              onSubmit={handleChildSubmit}
              className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-5"
            >
              <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
                <ChildAvatar
                  avatarKey={activeChild.avatarKey}
                  name={activeChild.name}
                  className="w-16 h-16"
                />
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {activeChild.name}&apos;s Learning &amp; Voice Tuning
                  </h2>
                  <p className="text-xs text-slate-500">
                    {formatClassLevel(activeChild, labelModeDraft)} <span aria-hidden="true">·</span>{' '}
                    <span className="font-mono-num">{activeChild.starsEarned}</span> stars{' '}
                    <span aria-hidden="true">·</span>{' '}
                    <span className="font-mono-num">{activeChild.sessionsCompleted}</span> sessions
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Primary Level</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={childDraft.primaryLevel}
                    onChange={(e) =>
                      setChildDraft({ ...childDraft, primaryLevel: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Grade Level</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={childDraft.gradeLevel}
                    onChange={(e) => setChildDraft({ ...childDraft, gradeLevel: e.target.value })}
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Age</label>
                  <input
                    type="number"
                    min={2}
                    max={18}
                    value={childDraft.age}
                    onChange={(e) =>
                      setChildDraft({ ...childDraft, age: Number(e.target.value) || 3 })
                    }
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Voice Mode</label>
                  <select
                    value={childDraft.speechMode}
                    onChange={(e) =>
                      setChildDraft({ ...childDraft, speechMode: e.target.value as SpeechMode })
                    }
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                  >
                    <option value="patient_turn">Patient Voice (Unlimited Time)</option>
                    <option value="live_conversation">Live Voice Stream</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Coach Speaking Pace
                  </label>
                  <select
                    value={childDraft.readingSpeed}
                    onChange={(e) =>
                      setChildDraft({
                        ...childDraft,
                        readingSpeed: e.target.value as ReadingSpeed,
                      })
                    }
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                  >
                    <option value="gentle">Gentle &amp; Unhurried</option>
                    <option value="steady">Steady</option>
                    <option value="brisk">Brisk</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Visual Support
                  </label>
                  <select
                    value={childDraft.visualSupportLevel}
                    onChange={(e) =>
                      setChildDraft({
                        ...childDraft,
                        visualSupportLevel: e.target.value as VisualSupportLevel,
                      })
                    }
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                  >
                    <option value="high_visual">Large Cards &amp; Visuals</option>
                    <option value="balanced">Balanced</option>
                    <option value="study_desk">Study Desk</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Parent Guidance Note for Coach Sunny
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={childDraft.parentGuidanceNote}
                  onChange={(e) =>
                    setChildDraft({ ...childDraft, parentGuidanceNote: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm leading-relaxed focus:outline-none focus:border-sky-500"
                />
              </div>

              <button
                type="submit"
                disabled={savingChild}
                className="min-h-[46px] px-6 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {childSavedFlag ? (
                  <Check className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Save className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {childSavedFlag
                    ? `Saved ${activeChild.name}'s Settings`
                    : `Save ${activeChild.name}'s Tuning`}
                </span>
              </button>
            </form>

            {/* Session History & Insights */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Recent Sessions ({activeChild.name})
                </h3>
                <span className="text-xs text-slate-500 font-mono-num">
                  {childSessions.length} saved
                </span>
              </div>

              {childSessions.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  No completed sessions saved for {activeChild.name} yet.
                </p>
              ) : (
                <div className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
                  {childSessions.map((sess) => (
                    <div
                      key={sess.id}
                      className="pb-4 border-b border-slate-100 last:border-b-0 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-800">{sess.topic}</span>
                        <span className="inline-flex items-center gap-1 font-mono-num text-slate-700 shrink-0">
                          <Star className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                          +{sess.starsAwarded}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {sess.subject} <span aria-hidden="true">·</span>{' '}
                        {sess.mode === 'patient_turn' ? 'Patient Voice' : 'Live Voice'}
                      </p>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {sess.highlightSummary}
                      </p>
                      <p className="text-xs font-medium text-sky-700">
                        Coach tip: {sess.nextStepTip}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          </div>
        )}
      </section>
    </main>
  );
}
