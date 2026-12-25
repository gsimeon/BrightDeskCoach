import { FormEvent, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Compass,
  Download,
  Flame,
  Loader2,
  Mic,
  Plus,
  Shield,
  Sparkles,
  Star,
  UserPlus,
  Volume2,
} from 'lucide-react';
import { BADGE_CATALOG } from '../data/badges';
import {
  COACH_PERSONAS,
  COACH_PERSONA_LIST,
  VOICE_INTONATION_LIST,
  getEffectiveTeacherSettings,
} from '../data/coachPersonas';
import { AVATAR_PRESET_OPTIONS, formatClassLevel } from '../data/curriculum';
import {
  CURRICULUM_FRAMEWORK_OPTIONS,
  buildDailyQuestForChild,
  computeThreeTierProgress,
  decodeAssignedTopicEntry,
  LEVEL_PRESET_OPTIONS,
} from '../data/curriculumCatalog';
import { pickBrowserVoiceForTeacher } from '../lib/audioEngine';
import { CreateChildInput } from '../lib/firebase';
import { downloadThreeLessonsOffline } from '../lib/offlinePacks';
import { buildWeeklyParentReport, resolveChildReminderPref } from '../lib/weeklyReport';
import {
  ChildProfile,
  CoachingSession,
  CoachPersonaId,
  CurriculumFramework,
  CurriculumLabelMode,
  ReadingSpeed,
  SpeechMode,
  VisualSupportLevel,
  VoiceIntonation,
} from '../types';
import { BadgeAlbumModal } from './BadgeAlbumModal';
import { ChildAvatar } from './ChildAvatar';

interface FamilyLauncherProps {
  familyName: string;
  childrenList: ChildProfile[];
  sessions?: CoachingSession[];
  labelMode: CurriculumLabelMode;
  curriculumFramework?: CurriculumFramework;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  onChangeFamilyTeacherPrefs?: (
    coachPersona: CoachPersonaId,
    voiceIntonation: VoiceIntonation
  ) => void;
  onChangeLabelMode: (mode: CurriculumLabelMode) => void;
  onSelectChild: (child: ChildProfile) => void;
  onLaunchTarget?: (
    child: ChildProfile,
    target: { unitId?: string; subject: string; topic: string }
  ) => void;
  onCreateChild: (input: Omit<CreateChildInput, 'sortOrder'>) => Promise<void>;
  onLoadDemoChildren: () => Promise<void>;
  onOpenParentCorner: () => void;
}

export function FamilyLauncher({
  familyName,
  childrenList,
  sessions = [],
  labelMode,
  curriculumFramework = 'nerdc',
  coachPersona,
  voiceIntonation,
  onChangeFamilyTeacherPrefs,
  onChangeLabelMode,
  onSelectChild,
  onLaunchTarget,
  onCreateChild,
  onLoadDemoChildren,
  onOpenParentCorner,
}: FamilyLauncherProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [creatingChild, setCreatingChild] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [downloadingTravelPack, setDownloadingTravelPack] = useState(false);
  const [travelPackNote, setTravelPackNote] = useState<string | null>(null);
  const [albumChild, setAlbumChild] = useState<ChildProfile | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [nameDraft, setNameDraft] = useState('');
  const [ageDraft, setAgeDraft] = useState(7);
  const [presetValue, setPresetValue] = useState('Primary 2|Grade 2');
  const [trackDraft, setTrackDraft] = useState('Core Fluency & Discovery');
  const [speechModeDraft, setSpeechModeDraft] = useState<SpeechMode>('patient_turn');
  const [readingSpeedDraft, setReadingSpeedDraft] = useState<ReadingSpeed>('gentle');
  const [visualSupportDraft, setVisualSupportDraft] =
    useState<VisualSupportLevel>('high_visual');
  const [avatarDraft, setAvatarDraft] = useState<string>(AVATAR_PRESET_OPTIONS[0].key);
  const [childTeacherDraft, setChildTeacherDraft] = useState<CoachPersonaId | ''>('');
  const [childIntonationDraft, setChildIntonationDraft] = useState<VoiceIntonation | ''>('');
  const [guidanceDraft, setGuidanceDraft] = useState('');

  const { persona: activeTeacher, intonation: activeIntonation } =
    getEffectiveTeacherSettings({ coachPersona, voiceIntonation });

  function handlePreviewActiveTeacherVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(activeTeacher.sampleGreeting);
      utterance.lang = activeIntonation.bcp47Locale;
      utterance.pitch = activeTeacher.voicePitch;
      utterance.rate = activeTeacher.voiceRateMultiplier * 0.96;
      const v = pickBrowserVoiceForTeacher({
        preferredLang: activeIntonation.bcp47Locale,
        isNigerian: activeIntonation.isNigerian,
        preferFemaleVoice: activeTeacher.preferFemaleVoice,
      });
      if (v) utterance.voice = v;
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore speech synthesis availability errors
    }
  }

  const activeFrameworkOption =
    CURRICULUM_FRAMEWORK_OPTIONS.find((f) => f.id === curriculumFramework) ??
    CURRICULUM_FRAMEWORK_OPTIONS[0];

  function handleLaunchTopic(
    child: ChildProfile,
    target: { unitId?: string; subject: string; topic: string }
  ) {
    if (onLaunchTarget) {
      onLaunchTarget(child, target);
    } else {
      onSelectChild(child);
    }
  }

  async function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanName = nameDraft.trim();
    if (!cleanName) {
      setFormError('Please enter your child’s first name or nickname.');
      return;
    }

    const [primaryLevel, gradeLevel] = presetValue.split('|');
    setCreatingChild(true);
    setFormError(null);
    try {
      await onCreateChild({
        name: cleanName,
        age: ageDraft,
        primaryLevel: primaryLevel || 'Primary 1',
        gradeLevel: gradeLevel || 'Grade 1',
        learningTrack: trackDraft.trim() || `${primaryLevel || 'Primary'} Core Path`,
        speechMode: speechModeDraft,
        readingSpeed: readingSpeedDraft,
        visualSupportLevel: visualSupportDraft,
        avatarKey: avatarDraft,
        ...(childTeacherDraft ? { coachPersona: childTeacherDraft } : {}),
        ...(childIntonationDraft ? { voiceIntonation: childIntonationDraft } : {}),
        parentGuidanceNote: guidanceDraft.trim(),
      });
      setNameDraft('');
      setGuidanceDraft('');
      setChildTeacherDraft('');
      setChildIntonationDraft('');
      setShowAddForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save learner profile.');
    } finally {
      setCreatingChild(false);
    }
  }

  async function handleDemoSeedClick() {
    setLoadingDemo(true);
    setFormError(null);
    try {
      await onLoadDemoChildren();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to load sample profiles.');
    } finally {
      setLoadingDemo(false);
    }
  }

  const isOnboardingEmpty = childrenList.length === 0;
  const shouldRenderCreateForm = isOnboardingEmpty || showAddForm;

  return (
    <main className="max-w-7xl mx-auto px-6 py-10 space-y-10">
      {/* Studio Welcome Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-slate-200 rounded-3xl p-8">
        <div className="lg:col-span-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="text-xs font-medium text-sky-700 tracking-wide">
              {familyName} <span aria-hidden="true">·</span> {activeFrameworkOption.shortLabel}{' '}
              <span aria-hidden="true">·</span> Guided Voice &amp; Visual Studio
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance">
              {isOnboardingEmpty
                ? 'Welcome — set up your family learning desk'
                : `Who is learning with ${activeTeacher.displayName} today?`}
            </h1>
            <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
              {activeTeacher.displayName} ({activeIntonation.shortLabel}) adapts speaking pace,
              visual support, and curriculum level to each learner profile you create, listens
              patiently when they answer out loud, and tracks effort alongside verified mastery.
            </p>
          </div>

          {/* Workspace Toolbar: Primary vs Grade Label Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-slate-500">Class labels:</span>
              <div
                role="group"
                aria-label="Class label format"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
              >
                <button
                  type="button"
                  onClick={() => onChangeLabelMode('dual')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    labelMode === 'dual'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Primary &amp; Grade
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLabelMode('primary')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    labelMode === 'primary'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Primary Only
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLabelMode('grade')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    labelMode === 'grade'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Grade Only
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {childrenList.length > 0 && (
                <button
                  type="button"
                  disabled={downloadingTravelPack}
                  onClick={async () => {
                    setDownloadingTravelPack(true);
                    try {
                      let totalLessons = 0;
                      for (const ch of childrenList) {
                        const res = await downloadThreeLessonsOffline(
                          ch,
                          sessions.filter((s) => s.childId === ch.id)
                        );
                        totalLessons += res.savedUnits.length;
                      }
                      setTravelPackNote(
                        `Saved ${totalLessons} offline travel lessons and media assets across ${childrenList.length} learner${childrenList.length === 1 ? '' : 's'}.`
                      );
                    } finally {
                      setDownloadingTravelPack(false);
                    }
                  }}
                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {downloadingTravelPack ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  )}
                  <span>Download 3 Lessons for Offline Travel</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenParentCorner}
                className="text-sm font-medium text-sky-700 hover:text-sky-800 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
              >
                Parent Corner &amp; Tuning
              </button>
            </div>
          </div>
          {travelPackNote && (
            <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2">
              {travelPackNote}
            </p>
          )}
        </div>

        {/* Active Teacher & Voice Intonation Switcher Card */}
        <div className="lg:col-span-4 flex flex-col justify-between gap-4 bg-[#FAFBFD] border border-slate-200 rounded-2xl p-6">
          <div className="flex items-start gap-4">
            <ChildAvatar
              avatarKey={activeTeacher.avatarKey}
              name={activeTeacher.displayName}
              className="w-20 h-20 shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  {activeTeacher.displayName}
                </h2>
                <span
                  className={`text-[11px] font-semibold ${
                    activeTeacher.isNigerianVersion ? 'text-emerald-700' : 'text-sky-700'
                  }`}
                >
                  {activeTeacher.regionLabel}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {activeTeacher.description}
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-200/80">
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Choose Teacher
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {COACH_PERSONA_LIST.map((p) => {
                  const selected = p.id === activeTeacher.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        onChangeFamilyTeacherPrefs?.(p.id, p.defaultIntonation)
                      }
                      className={`px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-slate-200 text-slate-800 hover:border-sky-300'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{p.displayName}</div>
                      <div
                        className={`text-[10px] truncate ${
                          selected ? 'text-emerald-100' : 'text-slate-500'
                        }`}
                      >
                        {p.isNigerianVersion ? 'Nigerian' : 'Global'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[160px] space-y-1">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Voice Intonation
                </label>
                <select
                  aria-label="Family voice intonation"
                  value={activeIntonation.id}
                  onChange={(e) =>
                    onChangeFamilyTeacherPrefs?.(
                      activeTeacher.id,
                      e.target.value as VoiceIntonation
                    )
                  }
                  className="w-full min-h-[38px] px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-sky-500"
                >
                  {VOICE_INTONATION_LIST.map((inton) => (
                    <option key={inton.id} value={inton.id}>
                      {inton.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handlePreviewActiveTeacherVoice}
                className="min-h-[38px] px-3 py-1.5 bg-white hover:bg-sky-50 border border-slate-200 text-sky-800 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                <span>Preview Voice</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Parent Onboarding & Add Learner Form */}
      {shouldRenderCreateForm && (
        <section
          aria-label="Create learner profile"
          className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 shrink-0">
                <UserPlus className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  {isOnboardingEmpty ? 'Add Your First Learner' : 'Add Another Learner'}
                </h2>
                <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
                  Create a dedicated desk with your child&apos;s class level and comfortable pacing.
                  Store learning accommodations only — never medical or clinical records.
                </p>
              </div>
            </div>

            {!isOnboardingEmpty && (
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          <form onSubmit={handleCreateSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-4 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Learner Name or Nickname
                </label>
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="e.g. Chidi or Maya"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Age</label>
                <input
                  type="number"
                  min={2}
                  max={18}
                  value={ageDraft}
                  onChange={(e) => setAgeDraft(Number(e.target.value) || 6)}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm font-mono-num focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="sm:col-span-3 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Class Level</label>
                <select
                  value={presetValue}
                  onChange={(e) => setPresetValue(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-sky-500"
                >
                  {LEVEL_PRESET_OPTIONS.map((opt) => (
                    <option key={opt.label} value={`${opt.primaryLevel}|${opt.gradeLevel}`}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Learning Goal</label>
                <input
                  type="text"
                  maxLength={80}
                  value={trackDraft}
                  onChange={(e) => setTrackDraft(e.target.value)}
                  placeholder="e.g. Core Fluency"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Voice Mode</label>
                <select
                  value={speechModeDraft}
                  onChange={(e) => setSpeechModeDraft(e.target.value as SpeechMode)}
                  className="w-full min-h-[44px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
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
                  value={readingSpeedDraft}
                  onChange={(e) => setReadingSpeedDraft(e.target.value as ReadingSpeed)}
                  className="w-full min-h-[44px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                >
                  <option value="gentle">Gentle &amp; Unhurried</option>
                  <option value="steady">Steady</option>
                  <option value="brisk">Brisk</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Visual Support</label>
                <select
                  value={visualSupportDraft}
                  onChange={(e) => setVisualSupportDraft(e.target.value as VisualSupportLevel)}
                  className="w-full min-h-[44px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                >
                  <option value="high_visual">Large Cards &amp; Visuals</option>
                  <option value="balanced">Balanced</option>
                  <option value="study_desk">Study Desk</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Studio Portrait</label>
                <select
                  value={avatarDraft}
                  onChange={(e) => setAvatarDraft(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                >
                  {AVATAR_PRESET_OPTIONS.map((a) => (
                    <option key={a.key} value={a.key}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Preferred Teacher (Optional)
                </label>
                <select
                  value={childTeacherDraft}
                  onChange={(e) => {
                    const next = e.target.value as CoachPersonaId | '';
                    setChildTeacherDraft(next);
                    if (next && !childIntonationDraft) {
                      setChildIntonationDraft(COACH_PERSONAS[next].defaultIntonation);
                    }
                  }}
                  className="w-full min-h-[44px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                >
                  <option value="">Family Default ({activeTeacher.displayName})</option>
                  {COACH_PERSONA_LIST.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.displayName} ({p.regionLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Voice Intonation (Optional)
                </label>
                <select
                  value={childIntonationDraft}
                  onChange={(e) =>
                    setChildIntonationDraft(e.target.value as VoiceIntonation | '')
                  }
                  className="w-full min-h-[44px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                >
                  <option value="">Family Default ({activeIntonation.shortLabel})</option>
                  {VOICE_INTONATION_LIST.map((inton) => (
                    <option key={inton.id} value={inton.id}>
                      {inton.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Optional Learning Accommodations Note (non-medical)
              </label>
              <input
                type="text"
                maxLength={500}
                value={guidanceDraft}
                onChange={(e) => setGuidanceDraft(e.target.value)}
                placeholder="e.g. Allow extra thinking time, short explanations, and visual answer choices."
                className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-sky-500"
              />
            </div>

            {formError && (
              <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <button
                type="submit"
                disabled={creatingChild || loadingDemo}
                className="min-h-[48px] px-6 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {creatingChild ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="w-4 h-4" aria-hidden="true" />
                )}
                <span>Create Learner Profile</span>
              </button>

              {isOnboardingEmpty && (
                <button
                  type="button"
                  disabled={loadingDemo || creatingChild}
                  onClick={() => void handleDemoSeedClick()}
                  className="min-h-[44px] px-4 py-2 bg-[#FAFBFD] hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  {loadingDemo && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  <span>Load Sample Demo Profiles (Optional)</span>
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      {/* Family Student Desks Grid */}
      {childrenList.length > 0 && (
        <section aria-label="Children learning profiles" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                Select a Student Desk
              </h2>
              <span className="text-xs text-slate-500 font-mono-num">
                {childrenList.length} {childrenList.length === 1 ? 'profile' : 'profiles'}
              </span>
            </div>

            {!showAddForm && (
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="min-h-[40px] px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 text-sky-600" aria-hidden="true" />
                <span>Add Learner</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {childrenList.map((child) => {
              const isPatientMode = child.speechMode === 'patient_turn';
              const tier = computeThreeTierProgress(child, sessions);
              const questSteps = buildDailyQuestForChild(child, sessions);
              const reminderPref = resolveChildReminderPref(child);
              const weeklyReport = reminderPref.enabled
                ? buildWeeklyParentReport(child, sessions)
                : null;
              const topReminder = weeklyReport?.reminders[0];
              const decodedAssigned = (child.assignedTopics ?? [])
                .map((entry) => decodeAssignedTopicEntry(entry))
                .filter((item): item is NonNullable<typeof item> => Boolean(item));

              return (
                <article
                  key={child.id}
                  className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5 hover:border-sky-300 transition-colors"
                >
                  <div className="space-y-4">
                    <div className="flex items-start gap-4">
                      <ChildAvatar
                        avatarKey={child.avatarKey}
                        name={child.name}
                        className="w-20 h-20"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="font-display text-xl font-bold text-slate-900 truncate">
                          {child.name}
                        </h3>
                        <p className="text-xs font-medium text-slate-600">
                          Age <span className="font-mono-num">{child.age}</span>{' '}
                          <span aria-hidden="true">·</span> {formatClassLevel(child, labelMode)}
                        </p>
                        <p className="text-xs text-sky-700 font-medium">{child.learningTrack}</p>
                      </div>
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                      {child.lastTopicSummary || child.parentGuidanceNote}
                    </p>

                    {/* Parent Assigned Today Shortcuts (Gold Star Priority) */}
                    {decodedAssigned.length > 0 && (
                      <div className="bg-amber-50/60 border border-amber-200/80 rounded-xl px-3.5 py-2.5 space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" aria-hidden="true" />
                          <span>Assigned for Today</span>
                        </div>
                        <div className="space-y-1.5">
                          {decodedAssigned.map((target) => (
                            <button
                              key={`${child.id}_${target.subject}_${target.topic}`}
                              type="button"
                              onClick={() => handleLaunchTopic(child, target)}
                              className="w-full text-left bg-white hover:bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 truncate">
                                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" aria-hidden="true" />
                                <span className="truncate">{target.topic}</span>
                              </span>
                              <span className="text-[11px] text-amber-800 font-medium shrink-0">
                                {target.subject}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Daily 5-Min Adventure (All 3 Steps: Review, New Lesson, Mastery Check) */}
                    {questSteps.length > 0 && (
                      <div className="bg-[#FAFBFD] border border-slate-200 rounded-xl px-3.5 py-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-800">
                            <Compass className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                            Daily 5-Min Adventure
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono-num">
                            {questSteps.length} steps
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {questSteps.map((step, stepIdx) => (
                            <button
                              key={step.id}
                              type="button"
                              onClick={() =>
                                handleLaunchTopic(child, {
                                  unitId: step.unit.id,
                                  subject: step.unit.subject,
                                  topic: step.unit.topic,
                                })
                              }
                              className="w-full text-left bg-white hover:border-sky-300 border border-slate-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  {stepIdx + 1}. {step.unit.topic}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {step.badgeLabel} <span aria-hidden="true">·</span>{' '}
                                  {step.unit.subject}
                                </div>
                              </div>
                              <ArrowRight className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3.5 pt-4 border-t border-slate-100">
                    <div className="grid grid-cols-3 gap-2 text-center bg-[#FAFBFD] border border-slate-100 rounded-xl p-2.5">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Participation
                        </div>
                        <div className="text-xs font-bold font-mono-num text-slate-900 mt-0.5">
                          {tier.participationSessions}{' '}
                          {tier.participationSessions === 1 ? 'lesson' : 'lessons'}
                        </div>
                      </div>
                      <div className="border-x border-slate-200 px-1">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Understanding
                        </div>
                        <div className="text-xs font-bold font-mono-num text-indigo-700 mt-0.5">
                          {tier.understandingUnits}/{tier.totalBandUnits} units
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Mastery
                        </div>
                        <div className="text-xs font-bold font-mono-num text-emerald-700 mt-0.5">
                          {tier.masteredUnits}/{tier.totalBandUnits} units
                        </div>
                      </div>
                    </div>

                    {/* Kind Streak & Fluency Telemetry */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <Flame className="w-3.5 h-3.5 text-orange-500" aria-hidden="true" />
                        <span className="font-mono-num">{child.streakDays ?? 0}</span>d kind streak
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <Shield className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                        <span className="font-mono-num">{child.streakFreezeRemaining ?? 2}</span> rest shields
                      </span>
                      {typeof child.recentFluencyWcpm === 'number' && child.recentFluencyWcpm > 0 && (
                        <span className="font-mono-num text-emerald-700 font-semibold">
                          {child.recentFluencyWcpm} WCPM
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <Star className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                        <span className="font-mono-num">{tier.effortStars}</span> effort stars
                      </span>
                      <button
                        type="button"
                        onClick={() => setAlbumChild(child)}
                        className="inline-flex items-center gap-1 text-amber-800 hover:text-amber-950 font-semibold cursor-pointer"
                      >
                        <Award className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                        <span className="font-mono-num">
                          {(child.earnedBadges ?? []).length}/{BADGE_CATALOG.length} badges
                        </span>
                      </button>
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <Sparkles className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                        {isPatientMode ? 'Patient Voice' : 'Live Voice'}
                      </span>
                    </div>

                    {topReminder && (
                      <button
                        type="button"
                        onClick={() =>
                          handleLaunchTopic(child, {
                            unitId: topReminder.unitId,
                            subject: topReminder.subject,
                            topic: topReminder.topic,
                          })
                        }
                        className={`w-full text-left rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          topReminder.severity === 'overdue'
                            ? 'bg-amber-50/80 border-amber-200 hover:border-amber-300'
                            : 'bg-sky-50/70 border-sky-200 hover:border-sky-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Bell
                            className={`w-3.5 h-3.5 shrink-0 ${
                              topReminder.severity === 'overdue'
                                ? 'text-amber-700'
                                : 'text-sky-700'
                            }`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-slate-900 truncate">
                              {topReminder.title}
                            </div>
                            <div className="text-[10px] text-slate-600 truncate">
                              Tap to practice now ({topReminder.subject})
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectChild(child)}
                      className="w-full min-h-[48px] px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>Start Lesson with {child.name}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {albumChild && (
        <BadgeAlbumModal
          child={albumChild}
          earnedBadgeIds={albumChild.earnedBadges ?? []}
          onClose={() => setAlbumChild(null)}
        />
      )}
    </main>
  );
}
