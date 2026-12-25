import { FormEvent, useState } from 'react';
import {
  Award,
  Bell,
  CalendarPlus,
  Check,
  Copy,
  Download,
  KeyRound,
  Loader2,
  Lock,
  Printer,
  Save,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import {
  COACH_PERSONAS,
  COACH_PERSONA_LIST,
  VOICE_INTONATION_LIST,
  getEffectiveTeacherSettings,
} from '../data/coachPersonas';
import { BADGE_CATALOG } from '../data/badges';
import { formatClassLevel } from '../data/curriculum';
import {
  CURRICULUM_CATALOG,
  CURRICULUM_CATALOG_VERSION,
  CURRICULUM_FRAMEWORK_OPTIONS,
  CURRICULUM_SOURCE,
  LEVEL_PRESET_OPTIONS,
  computeChildMasteryProgress,
  computeThreeTierProgress,
  decodeAssignedTopicEntry,
  encodeAssignedTopicEntry,
  formatFrameworkReference,
  getRecommendedNextUnits,
  inferLevelBandFromChild,
} from '../data/curriculumCatalog';
import {
  hashParentPin,
  reauthenticateParentWithGoogle,
  verifyParentPin,
} from '../lib/firebase';
import { downloadThreeLessonsOffline } from '../lib/offlinePacks';
import {
  buildStudyReminderIcs,
  buildWeeklyParentReport,
  ChildReminderPref,
  formatWeeklyReportText,
  resolveChildReminderPref,
  saveChildReminderPref,
} from '../lib/weeklyReport';
import {
  ChildProfile,
  CoachingSession,
  CoachPersonaId,
  CurriculumFramework,
  CurriculumLabelMode,
  FamilyProfile,
  ReadingSpeed,
  SpeechMode,
  VisualSupportLevel,
  VoiceIntonation,
} from '../types';
import { BadgeAlbumModal } from './BadgeAlbumModal';
import { ChildAvatar } from './ChildAvatar';
import { ChildProgressChart } from './ChildProgressChart';
import { OfflinePackManager } from './OfflinePackManager';

interface ParentCornerProps {
  family: FamilyProfile;
  childrenList: ChildProfile[];
  sessions: CoachingSession[];
  onSaveFamilyPrefs: (
    displayName: string,
    mode: CurriculumLabelMode,
    curriculumFramework?: CurriculumFramework,
    coachPersona?: CoachPersonaId,
    voiceIntonation?: VoiceIntonation
  ) => Promise<void>;
  onSaveChildTuning: (updatedChild: ChildProfile) => Promise<void>;
  onAssignChildTopics?: (childId: string, assignedTopics: string[]) => Promise<void>;
  onSaveChildReminderPrefs?: (
    childId: string,
    pref: { enabled: boolean; timeHHMM: string }
  ) => Promise<void>;
  onAcceptConsent: () => Promise<void>;
  onWithdrawConsent: () => Promise<void>;
  onSaveParentPinHash: (pinHash: string) => Promise<void>;
  onClearChildHistory: (childId: string) => Promise<void>;
  onDeleteChildProfile: (childId: string) => Promise<void>;
}

const MAX_PIN_ATTEMPTS = 5;
const PIN_LOCKOUT_MS = 60_000;

export function ParentCorner({
  family,
  childrenList,
  sessions,
  onSaveFamilyPrefs,
  onSaveChildTuning,
  onAssignChildTopics,
  onSaveChildReminderPrefs,
  onAcceptConsent,
  onWithdrawConsent,
  onSaveParentPinHash,
  onClearChildHistory,
  onDeleteChildProfile,
}: ParentCornerProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [reauthing, setReauthing] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [failedPinAttempts, setFailedPinAttempts] = useState(0);
  const [pinLockedUntil, setPinLockedUntil] = useState<number>(0);
  const [gateError, setGateError] = useState('');

  const [familyNameDraft, setFamilyNameDraft] = useState(family.displayName);
  const [labelModeDraft, setLabelModeDraft] = useState<CurriculumLabelMode>(
    family.curriculumLabelMode
  );
  const [frameworkDraft, setFrameworkDraft] = useState<CurriculumFramework>(
    family.curriculumFramework ?? 'nerdc'
  );
  const initialTeacher = getEffectiveTeacherSettings(family);
  const [familyTeacherDraft, setFamilyTeacherDraft] = useState<CoachPersonaId>(
    initialTeacher.persona.id
  );
  const [familyIntonationDraft, setFamilyIntonationDraft] = useState<VoiceIntonation>(
    initialTeacher.intonation.id
  );
  const [savingFamily, setSavingFamily] = useState(false);
  const [familySavedFlag, setFamilySavedFlag] = useState(false);
  const [savingAssignUnitId, setSavingAssignUnitId] = useState<string | null>(null);
  const [assignNotice, setAssignNotice] = useState<string | null>(null);
  const [customHomeworkSubject, setCustomHomeworkSubject] = useState('');
  const [customHomeworkTopic, setCustomHomeworkTopic] = useState('');
  const [downloadingTravelPack, setDownloadingTravelPack] = useState(false);
  const [travelPackNote, setTravelPackNote] = useState<string | null>(null);

  const [newPinDraft, setNewPinDraft] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [pinMessage, setPinMessage] = useState<string | null>(null);
  const [recordingConsent, setRecordingConsent] = useState(false);
  const [confirmWithdrawConsent, setConfirmWithdrawConsent] = useState(false);
  const [withdrawingConsent, setWithdrawingConsent] = useState(false);
  const [confirmClearChildId, setConfirmClearChildId] = useState<string | null>(null);
  const [clearingChild, setClearingChild] = useState(false);
  const [confirmDeleteChildId, setConfirmDeleteChildId] = useState<string | null>(null);
  const [deletingChild, setDeletingChild] = useState(false);
  const [privacyNotice, setPrivacyNotice] = useState<string | null>(null);

  const [selectedChildId, setSelectedChildId] = useState(childrenList[0]?.id ?? '');
  const activeChild =
    childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0];

  const [childDraft, setChildDraft] = useState<ChildProfile | null>(activeChild ?? null);
  const [savingChild, setSavingChild] = useState(false);
  const [childSavedFlag, setChildSavedFlag] = useState(false);
  const [copiedReportChildId, setCopiedReportChildId] = useState<string | null>(null);
  const [fallbackBriefText, setFallbackBriefText] = useState<string | null>(null);
  const [offlinePackRefreshKey, setOfflinePackRefreshKey] = useState(0);
  const [showBadgeAlbumModal, setShowBadgeAlbumModal] = useState(false);
  const [reminderPref, setReminderPref] = useState<ChildReminderPref>(() =>
    activeChild ? resolveChildReminderPref(activeChild) : { enabled: true, timeHHMM: '16:30' }
  );

  function selectChildTab(child: ChildProfile) {
    setSelectedChildId(child.id);
    setChildDraft({ ...child });
    setChildSavedFlag(false);
    setCopiedReportChildId(null);
    setFallbackBriefText(null);
    setReminderPref(resolveChildReminderPref(child));
    setConfirmClearChildId(null);
    setConfirmDeleteChildId(null);
  }

  async function handleGoogleReauth() {
    setReauthing(true);
    setGateError('');
    try {
      await reauthenticateParentWithGoogle();
      setUnlocked(true);
      setFailedPinAttempts(0);
      setPinLockedUntil(0);
      if (activeChild) setChildDraft({ ...activeChild });
    } catch (err) {
      setGateError(
        err instanceof Error
          ? err.message
          : 'Google verification did not complete. Please try again.'
      );
    } finally {
      setReauthing(false);
    }
  }

  async function handlePinUnlock(e: FormEvent) {
    e.preventDefault();
    if (!family.parentPinHash) return;

    const now = Date.now();
    if (pinLockedUntil > now) {
      const secs = Math.ceil((pinLockedUntil - now) / 1000);
      setGateError(`Too many attempts. Please wait ${secs}s or verify with Google.`);
      return;
    }

    const cleanPin = pinInput.trim();
    if (!/^\d{4,6}$/.test(cleanPin)) {
      setGateError('Enter your 4 to 6 digit Parent PIN.');
      return;
    }

    setVerifyingPin(true);
    setGateError('');
    try {
      const ok = await verifyParentPin(cleanPin, family.parentPinHash);
      if (ok) {
        setUnlocked(true);
        setPinInput('');
        setFailedPinAttempts(0);
        setPinLockedUntil(0);
        if (activeChild) setChildDraft({ ...activeChild });
      } else {
        const nextAttempts = failedPinAttempts + 1;
        setFailedPinAttempts(nextAttempts);
        if (nextAttempts >= MAX_PIN_ATTEMPTS) {
          setPinLockedUntil(Date.now() + PIN_LOCKOUT_MS);
          setFailedPinAttempts(0);
          setGateError(
            'PIN paused for 60 seconds after 5 incorrect attempts. You can still verify with Google.'
          );
        } else {
          setGateError(
            `Incorrect PIN (${MAX_PIN_ATTEMPTS - nextAttempts} attempts left).`
          );
        }
      }
    } finally {
      setVerifyingPin(false);
    }
  }

  async function handleSavePin(e: FormEvent) {
    e.preventDefault();
    const clean = newPinDraft.trim();
    if (!/^\d{4,6}$/.test(clean)) {
      setPinMessage('Parent PIN must be 4 to 6 digits.');
      return;
    }
    setSavingPin(true);
    setPinMessage(null);
    try {
      const hashed = await hashParentPin(clean);
      await onSaveParentPinHash(hashed);
      setNewPinDraft('');
      setPinMessage('Parent Quick PIN saved securely.');
    } catch (err) {
      setPinMessage(err instanceof Error ? err.message : 'Unable to save PIN.');
    } finally {
      setSavingPin(false);
    }
  }

  async function handleRemovePin() {
    setSavingPin(true);
    setPinMessage(null);
    try {
      await onSaveParentPinHash('');
      setPinMessage('Parent Quick PIN removed. Google verification remains active.');
    } catch (err) {
      setPinMessage(err instanceof Error ? err.message : 'Unable to clear PIN.');
    } finally {
      setSavingPin(false);
    }
  }

  async function handleGrantConsent() {
    setRecordingConsent(true);
    setPrivacyNotice(null);
    try {
      await onAcceptConsent();
      setConfirmWithdrawConsent(false);
      setPrivacyNotice('Parental consent recorded for your family studio.');
    } catch (err) {
      setPrivacyNotice(err instanceof Error ? err.message : 'Unable to save consent.');
    } finally {
      setRecordingConsent(false);
    }
  }

  async function handleConfirmWithdrawConsent() {
    setWithdrawingConsent(true);
    setPrivacyNotice(null);
    try {
      await onWithdrawConsent();
      setConfirmWithdrawConsent(false);
      setPrivacyNotice(
        'Parental AI consent withdrawn. Voice and AI coaching sessions are now paused until consent is accepted again.'
      );
    } catch (err) {
      setPrivacyNotice(err instanceof Error ? err.message : 'Unable to withdraw consent.');
    } finally {
      setWithdrawingConsent(false);
    }
  }

  function handleExportFamilyData() {
    const safeFamily = {
      ownerId: family.ownerId,
      displayName: family.displayName,
      email: family.email,
      curriculumLabelMode: family.curriculumLabelMode,
      consentAccepted: Boolean(family.consentAccepted),
      consentAcceptedAt: family.consentAcceptedAt ?? null,
    };
    const payload = {
      exportedAt: new Date().toISOString(),
      family: safeFamily,
      children: childrenList,
      sessions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `brightdesk-family-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setPrivacyNotice('Family learning records exported as JSON.');
  }

  async function handleConfirmClearChild(child: ChildProfile) {
    setClearingChild(true);
    setPrivacyNotice(null);
    try {
      await onClearChildHistory(child.id);
      setConfirmClearChildId(null);
      if (childDraft?.id === child.id) {
        setChildDraft({
          ...childDraft,
          lastTopicSummary: 'Cleared by parent — ready for a fresh start.',
          starsEarned: 0,
          sessionsCompleted: 0,
          earnedBadges: [],
        });
      }
      setPrivacyNotice(`Cleared saved session history, stars, and badges for ${child.name}.`);
    } catch (err) {
      setPrivacyNotice(err instanceof Error ? err.message : 'Unable to clear child history.');
    } finally {
      setClearingChild(false);
    }
  }

  async function handleConfirmDeleteChild(child: ChildProfile) {
    setDeletingChild(true);
    setPrivacyNotice(null);
    try {
      await onDeleteChildProfile(child.id);
      const remaining = childrenList.filter((c) => c.id !== child.id);
      const nextChild = remaining[0] ?? null;
      setSelectedChildId(nextChild?.id ?? '');
      setChildDraft(nextChild ? { ...nextChild } : null);
      setConfirmDeleteChildId(null);
      setConfirmClearChildId(null);
      setPrivacyNotice(`Deleted ${child.name}'s learner profile and saved session records.`);
    } catch (err) {
      setPrivacyNotice(
        err instanceof Error ? err.message : 'Unable to delete learner profile.'
      );
    } finally {
      setDeletingChild(false);
    }
  }

  async function handleFamilySubmit(e: FormEvent) {
    e.preventDefault();
    setSavingFamily(true);
    setFamilySavedFlag(false);
    try {
      await onSaveFamilyPrefs(
        familyNameDraft,
        labelModeDraft,
        frameworkDraft,
        familyTeacherDraft,
        familyIntonationDraft
      );
      setFamilySavedFlag(true);
    } finally {
      setSavingFamily(false);
    }
  }

  async function handleToggleAssignUnit(
    child: ChildProfile,
    entry: string,
    unitId: string,
    alreadyAssigned: boolean
  ) {
    if (!onAssignChildTopics) return;
    setSavingAssignUnitId(unitId);
    setAssignNotice(null);
    const existing = child.assignedTopics ?? [];
    let next: string[];
    if (alreadyAssigned) {
      next = existing.filter((item) => {
        const decoded = decodeAssignedTopicEntry(item);
        return decoded?.unitId !== unitId && item !== entry;
      });
    } else {
      if (existing.length >= 5) {
        setAssignNotice('Up to 5 topics can be assigned at once. Remove one to add another.');
        setSavingAssignUnitId(null);
        return;
      }
      next = [...existing, entry];
    }
    try {
      await onAssignChildTopics(child.id, next);
    } catch (err) {
      setAssignNotice(
        err instanceof Error ? err.message : 'Unable to update Today’s Plan assignment.'
      );
    } finally {
      setSavingAssignUnitId(null);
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
    const hasQuickPin = Boolean(family.parentPinHash);

    return (
      <main className="max-w-xl mx-auto px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 space-y-6">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Parent Verification Required
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Verify your parent Google account{hasQuickPin ? ' or enter your Parent Quick PIN' : ''}{' '}
              to manage child accommodations, privacy controls, and progress records.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleGoogleReauth()}
            disabled={reauthing}
            className="w-full min-h-[48px] px-5 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {reauthing ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Verify with Google Account</span>
          </button>

          {hasQuickPin && (
            <form onSubmit={handlePinUnlock} className="space-y-3 pt-4 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-700">
                Or unlock with your 4–6 digit Parent Quick PIN
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="off"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="flex-1 min-h-[48px] px-4 py-2.5 bg-[#FAFBFD] border border-slate-200 rounded-xl text-base font-mono-num tracking-widest focus:outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  disabled={verifyingPin}
                  className="min-h-[48px] px-5 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  {verifyingPin ? 'Checking...' : 'Unlock'}
                </button>
              </div>
            </form>
          )}

          {gateError && (
            <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
              {gateError}
            </p>
          )}
        </div>
      </main>
    );
  }

  const childSessions = sessions.filter((s) => s.childId === activeChild?.id);
  const activeProgressList = activeChild
    ? computeChildMasteryProgress(activeChild, sessions)
    : [];
  const activeFrameworkOpt =
    CURRICULUM_FRAMEWORK_OPTIONS.find((f) => f.id === frameworkDraft) ??
    CURRICULUM_FRAMEWORK_OPTIONS[0];

  const firstAssignedDecoded = activeChild?.assignedTopics?.[0]
    ? decodeAssignedTopicEntry(activeChild.assignedTopics[0])
    : null;
  const printableUnit =
    (firstAssignedDecoded?.unitId
      ? CURRICULUM_CATALOG.find((u) => u.id === firstAssignedDecoded.unitId)
      : undefined) ?? activeProgressList[0]?.unit;

  return (
    <main className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="no-print space-y-8">
      {/* Family Settings */}
      <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Parent Corner &amp; Coaching Controls
          </h1>
          <p className="text-sm text-slate-600">
            Customize global curriculum standards, Nigerian or international teachers, voice
            intonation, class labels, and pacing for each child.
          </p>
        </div>

        <form
          onSubmit={handleFamilySubmit}
          className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-4 border-t border-slate-100"
        >
          <div className="md:col-span-4 space-y-1.5">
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

          <div className="md:col-span-4 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Global Curriculum Alignment
            </label>
            <select
              value={frameworkDraft}
              onChange={(e) => setFrameworkDraft(e.target.value as CurriculumFramework)}
              className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-sky-500"
            >
              {CURRICULUM_FRAMEWORK_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Default Studio Teacher
            </label>
            <select
              value={familyTeacherDraft}
              onChange={(e) => {
                const next = e.target.value as CoachPersonaId;
                setFamilyTeacherDraft(next);
                setFamilyIntonationDraft(COACH_PERSONAS[next].defaultIntonation);
              }}
              className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-sky-500"
            >
              {COACH_PERSONA_LIST.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName} · {p.regionLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Default Voice Intonation
            </label>
            <select
              value={familyIntonationDraft}
              onChange={(e) => setFamilyIntonationDraft(e.target.value as VoiceIntonation)}
              className="w-full min-h-[44px] px-3.5 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-sky-500"
            >
              {VOICE_INTONATION_LIST.map((inton) => (
                <option key={inton.id} value={inton.id}>
                  {inton.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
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

      {/* Parent Security, Privacy & Data Controls */}
      <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Parent Security, Privacy &amp; Data Controls
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
              Voice clips are processed transiently with Google Gemini and are never saved. Only
              short lesson summaries, stars, and educational accommodations are stored in your
              parent-owned Firebase studio.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportFamilyData}
              className="min-h-[40px] px-4 py-2 bg-[#FAFBFD] hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Export Family Data (JSON)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-slate-100">
          {/* Parental Consent + Clear Child History */}
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-800">
                  Parental AI Coaching Consent
                </span>
                <span
                  className={`text-xs font-semibold ${
                    family.consentAccepted ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {family.consentAccepted
                    ? 'Accepted'
                    : family.consentStatus === 'withdrawn'
                      ? 'Withdrawn'
                      : 'Not yet accepted'}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {family.consentAccepted && family.consentAcceptedAt
                  ? `Accepted on ${new Date(family.consentAcceptedAt).toLocaleDateString()} (Version ${family.consentVersion ?? '2026-12-v1'} · ${family.consentPurpose ?? 'ai_voice_and_tutoring'}).`
                  : family.consentStatus === 'withdrawn' && family.consentWithdrawnAt
                    ? `Withdrawn on ${new Date(family.consentWithdrawnAt).toLocaleDateString()}. AI tutoring and voice sessions are blocked until you re-accept consent.`
                    : 'Consent is required before any child starts a live or voice coaching session.'}
              </p>
              {!family.consentAccepted ? (
                <button
                  type="button"
                  onClick={() => void handleGrantConsent()}
                  disabled={recordingConsent}
                  className="min-h-[38px] px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  {recordingConsent && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  <span>
                    {family.consentStatus === 'withdrawn'
                      ? 'Re-accept Parental Consent'
                      : 'Give Parental Consent'}
                  </span>
                </button>
              ) : confirmWithdrawConsent ? (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={withdrawingConsent}
                    onClick={() => void handleConfirmWithdrawConsent()}
                    className="min-h-[36px] px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {withdrawingConsent && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    )}
                    <span>Confirm Withdraw Consent</span>
                  </button>
                  <button
                    type="button"
                    disabled={withdrawingConsent}
                    onClick={() => setConfirmWithdrawConsent(false)}
                    className="min-h-[36px] px-3 py-1.5 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmWithdrawConsent(true)}
                  className="min-h-[36px] px-3.5 py-1.5 bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-amber-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Withdraw AI Consent
                </button>
              )}
            </div>

            {activeChild && (
              <div className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-4 space-y-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-800">
                    Manage {activeChild.name}&apos;s Saved Records
                  </p>
                  <p className="text-xs text-slate-500">
                    Reset session logs and stars while keeping the profile, or permanently delete{' '}
                    {activeChild.name}&apos;s learner profile and history.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {confirmClearChildId === activeChild.id ? (
                    <>
                      <button
                        type="button"
                        disabled={clearingChild || deletingChild}
                        onClick={() => void handleConfirmClearChild(activeChild)}
                        className="min-h-[38px] px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {clearingChild && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        )}
                        <span>Confirm Reset History</span>
                      </button>
                      <button
                        type="button"
                        disabled={clearingChild}
                        onClick={() => setConfirmClearChildId(null)}
                        className="min-h-[38px] px-3.5 py-1.5 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={deletingChild}
                      onClick={() => {
                        setConfirmDeleteChildId(null);
                        setConfirmClearChildId(activeChild.id);
                      }}
                      className="min-h-[38px] px-4 py-1.5 bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-amber-800 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Clear {activeChild.name}&apos;s History</span>
                    </button>
                  )}

                  {confirmDeleteChildId === activeChild.id ? (
                    <>
                      <button
                        type="button"
                        disabled={deletingChild || clearingChild}
                        onClick={() => void handleConfirmDeleteChild(activeChild)}
                        className="min-h-[38px] px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {deletingChild && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        )}
                        <span>Confirm Delete Profile</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingChild}
                        onClick={() => setConfirmDeleteChildId(null)}
                        className="min-h-[38px] px-3.5 py-1.5 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={clearingChild}
                      onClick={() => {
                        setConfirmClearChildId(null);
                        setConfirmDeleteChildId(activeChild.id);
                      }}
                      className="min-h-[38px] px-4 py-1.5 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-rose-700 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete {activeChild.name}&apos;s Profile</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Optional Parent Quick PIN */}
          <form
            onSubmit={handleSavePin}
            className="lg:col-span-6 bg-[#FAFBFD] border border-slate-200 rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-sky-700" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-slate-800">
                Optional Parent Quick PIN (4–6 digits)
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {family.parentPinHash
                ? 'A salted Parent Quick PIN is active alongside Google re-authentication.'
                : 'Set an optional 4–6 digit PIN for fast parent verification on this family device.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoComplete="new-password"
                value={newPinDraft}
                onChange={(e) => setNewPinDraft(e.target.value.replace(/\D/g, ''))}
                placeholder="New 4–6 digit PIN"
                className="flex-1 min-w-[160px] min-h-[42px] px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm font-mono-num focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={savingPin}
                className="min-h-[42px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {family.parentPinHash ? 'Update PIN' : 'Set PIN'}
              </button>
              {family.parentPinHash && (
                <button
                  type="button"
                  disabled={savingPin}
                  onClick={() => void handleRemovePin()}
                  className="min-h-[42px] px-3.5 py-2 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Clear PIN
                </button>
              )}
            </div>
            {pinMessage && <p className="text-xs font-medium text-sky-700">{pinMessage}</p>}
          </form>
        </div>

        {privacyNotice && (
          <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
            {privacyNotice}
          </p>
        )}
      </section>

      {/* Child Selector Tabs + Tuning & Progress */}
      <section className="space-y-6">
        {childrenList.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              No Learner Profiles Added Yet
            </h2>
            <p className="text-sm text-slate-600 max-w-lg mx-auto">
              Switch to the Family Launcher tab to add your first learner or optionally load sample
              demo profiles. Progress charts, badges, and pacing controls will appear here once a
              learner is created.
            </p>
          </div>
        ) : (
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
        )}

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
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-slate-700 font-mono-num">
                    {(activeChild.earnedBadges ?? []).length} / {BADGE_CATALOG.length} unlocked
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowBadgeAlbumModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    <span>Open Sticker Album</span>
                  </button>
                </div>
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

            {/* Actionable Weekly Family Digest, Reminders & Printable Practice Sheet */}
            {(() => {
              const tier = computeThreeTierProgress(activeChild, sessions);
              const report = buildWeeklyParentReport(activeChild, sessions);

              const handleCopyWeeklyBrief = async () => {
                const brief = formatWeeklyReportText(activeChild, report, family.displayName);
                try {
                  if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(brief);
                    setFallbackBriefText(null);
                    setCopiedReportChildId(activeChild.id);
                    window.setTimeout(() => setCopiedReportChildId(null), 2600);
                    return;
                  }
                } catch {
                  // Fall through to selectable text fallback below
                }
                setFallbackBriefText(brief);
              };

              const handleShareWeeklyBrief = async () => {
                const brief = formatWeeklyReportText(activeChild, report, family.displayName);
                if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                  try {
                    await navigator.share({
                      title: `${activeChild.name}'s BrightDesk Weekly Report`,
                      text: brief,
                    });
                    return;
                  } catch {
                    // User dismissed or share unavailable; fall back to copy
                  }
                }
                await handleCopyWeeklyBrief();
              };

              const canNativeShare =
                typeof navigator !== 'undefined' && typeof navigator.share === 'function';

              const handleDownloadIcs = () => {
                const ics = buildStudyReminderIcs(activeChild, reminderPref.timeHHMM);
                const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `brightdesk-reminder-${activeChild.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
              };

              return (
                <>
                  <section
                    aria-label="Weekly family digest and homework reminders"
                    className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                          Actionable Weekly Parent Report <span aria-hidden="true">·</span> {activeFrameworkOpt.shortLabel}
                        </div>
                        <h3 className="font-display text-lg font-bold text-slate-900">
                          {activeChild.name}&apos;s 7-Day Learning Brief &amp; Home Action Plan
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          <span className="font-mono-num font-semibold text-slate-900">
                            {report.weeklySessionsCount}
                          </span>{' '}
                          sessions across{' '}
                          <span className="font-mono-num font-semibold text-slate-900">
                            {report.activeDaysCount}/7
                          </span>{' '}
                          days <span aria-hidden="true">·</span>{' '}
                          <span className="font-mono-num font-semibold text-slate-900">
                            {report.weeklyStars}
                          </span>{' '}
                          effort stars <span aria-hidden="true">·</span>{' '}
                          <span className="font-mono-num font-semibold text-slate-900">
                            {activeChild.streakDays ?? 0}
                          </span>
                          -day kind streak ({activeChild.streakFreezeRemaining ?? 2} rest shields)
                          {report.averageVerifiedScorePct !== null
                            ? ` · ${report.averageVerifiedScorePct}% verified quiz avg`
                            : ''}
                          {typeof activeChild.recentFluencyWcpm === 'number' &&
                          activeChild.recentFluencyWcpm > 0
                            ? ` · ${activeChild.recentFluencyWcpm} WCPM reading speed`
                            : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleCopyWeeklyBrief()}
                          className="min-h-[42px] px-3.5 py-2 bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                        >
                          {copiedReportChildId === activeChild.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                          )}
                          <span>
                            {copiedReportChildId === activeChild.id
                              ? 'Brief Copied!'
                              : 'Copy WhatsApp / Email Brief'}
                          </span>
                        </button>

                        {canNativeShare && (
                          <button
                            type="button"
                            onClick={() => void handleShareWeeklyBrief()}
                            className="min-h-[42px] px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                          >
                            <Share2 className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                            <span>Share</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={downloadingTravelPack}
                          onClick={async () => {
                            setDownloadingTravelPack(true);
                            try {
                              const res = await downloadThreeLessonsOffline(activeChild, sessions);
                              setOfflinePackRefreshKey((k) => k + 1);
                              setTravelPackNote(
                                `Downloaded ${res.savedUnits.length} lessons and ${res.cachedAssetCount} visual assets for ${activeChild.name}'s offline travel.`
                              );
                            } finally {
                              setDownloadingTravelPack(false);
                            }
                          }}
                          className="min-h-[42px] px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                        >
                          {downloadingTravelPack ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          )}
                          <span>Download 3 Travel Lessons</span>
                        </button>

                        {printableUnit && (
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="min-h-[42px] px-3.5 py-2 bg-[#FAFBFD] hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                          >
                            <Printer className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                            <span>Print Practice Sheet</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 7-Day Activity Strip */}
                    <div className="grid grid-cols-7 gap-2">
                      {report.dailyActivity.map((day) => (
                        <div
                          key={day.dateIso}
                          className={`rounded-2xl border px-2 py-2.5 text-center space-y-1 ${
                            day.active
                              ? 'bg-emerald-50/80 border-emerald-200'
                              : 'bg-[#FAFBFD] border-slate-200/80'
                          }`}
                        >
                          <div className="text-[11px] font-semibold text-slate-600">
                            {day.dayShort}
                          </div>
                          <div
                            className={`text-sm font-bold font-mono-num ${
                              day.active ? 'text-emerald-800' : 'text-slate-400'
                            }`}
                          >
                            {day.sessionsCount > 0 ? `${day.sessionsCount}x` : '—'}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* 3 Actionable Coaching Takeaways */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-emerald-50/50 border border-emerald-200/80 rounded-2xl p-4 space-y-1">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                          Strength Observed
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {report.strengthTakeaway}
                        </p>
                      </div>
                      <div className="bg-amber-50/50 border border-amber-200/80 rounded-2xl p-4 space-y-1">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                          Gentle Support Focus
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {report.supportTakeaway}
                        </p>
                      </div>
                      <div className="bg-sky-50/50 border border-sky-200/80 rounded-2xl p-4 space-y-1">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-800 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                          <span>Tonight&apos;s Home Action</span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {report.homeActionTip}
                        </p>
                      </div>
                    </div>

                    {/* Homework Reminders & Daily Study Schedule */}
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Bell className="w-4 h-4 text-amber-600" aria-hidden="true" />
                          <h4 className="font-display text-sm font-bold text-slate-900">
                            Homework &amp; Study Reminders for {activeChild.name}
                          </h4>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={reminderPref.enabled}
                              onChange={(e) => {
                                const next = { ...reminderPref, enabled: e.target.checked };
                                setReminderPref(next);
                                saveChildReminderPref(activeChild.id, next);
                                void onSaveChildReminderPrefs?.(activeChild.id, next);
                              }}
                              className="rounded border-slate-300 text-sky-600"
                            />
                            <span>Launcher reminder alerts</span>
                          </label>

                          <input
                            type="time"
                            aria-label="Daily study reminder time"
                            value={reminderPref.timeHHMM}
                            onChange={(e) => {
                              const next = { ...reminderPref, timeHHMM: e.target.value || '16:30' };
                              setReminderPref(next);
                              saveChildReminderPref(activeChild.id, next);
                              void onSaveChildReminderPrefs?.(activeChild.id, next);
                            }}
                            className="min-h-[36px] px-2.5 py-1 bg-[#FAFBFD] border border-slate-200 rounded-xl text-xs font-mono-num text-slate-800"
                          />

                          <button
                            type="button"
                            onClick={handleDownloadIcs}
                            className="min-h-[36px] px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <CalendarPlus className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                            <span>Add Calendar Reminder (.ics)</span>
                          </button>
                        </div>
                      </div>

                      {report.reminders.length === 0 ? (
                        <p className="text-xs text-emerald-800 bg-emerald-50/70 border border-emerald-200 rounded-xl px-4 py-2.5">
                          All caught up! {activeChild.name} has no overdue assigned homework or stale review topics right now.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {report.reminders.map((rem) => (
                            <div
                              key={rem.id}
                              className={`rounded-2xl border p-3.5 space-y-1 ${
                                rem.severity === 'overdue'
                                  ? 'bg-amber-50/70 border-amber-200'
                                  : 'bg-[#FAFBFD] border-slate-200'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-slate-900">{rem.title}</span>
                                <span
                                  className={`font-semibold whitespace-nowrap shrink-0 ${
                                    rem.severity === 'overdue' ? 'text-amber-800' : 'text-sky-700'
                                  }`}
                                >
                                  {rem.severity === 'overdue' ? 'Action Needed' : 'Due Today'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 leading-relaxed">{rem.detail}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    {fallbackBriefText && (
                      <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-amber-900">
                            Clipboard access was blocked — select and copy this brief manually:
                          </span>
                          <button
                            type="button"
                            onClick={() => setFallbackBriefText(null)}
                            className="text-xs font-semibold text-amber-800 underline cursor-pointer"
                          >
                            Dismiss
                          </button>
                        </div>
                        <textarea
                          readOnly
                          rows={6}
                          value={fallbackBriefText}
                          onFocus={(e) => e.currentTarget.select()}
                          className="w-full p-3 bg-white border border-amber-200 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:border-sky-500"
                        />
                      </div>
                    )}
                  </section>

                  {travelPackNote && (
                    <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
                      {travelPackNote}
                    </p>
                  )}

                  <OfflinePackManager refreshKey={offlinePackRefreshKey} />

                  <section
                    aria-label="Three-tier progress summary"
                    className="grid grid-cols-1 md:grid-cols-3 gap-4"
                  >
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
                      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        1 · Participation
                      </div>
                      <div className="font-display text-2xl font-bold font-mono-num text-slate-900">
                        {tier.participationSessions} sessions · {tier.effortStars} stars
                      </div>
                      <p className="text-xs text-slate-600">
                        Celebrates effort and showing up — never conflated with mastery.
                      </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
                      <div className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                        2 · Understanding
                      </div>
                      <div className="font-display text-2xl font-bold font-mono-num text-indigo-700">
                        {tier.understandingUnits} / {tier.totalBandUnits} units
                      </div>
                      <p className="text-xs text-slate-600">
                        Units reaching Proficient or higher on Mastery Checks.
                      </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
                      <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                        3 · Mastery
                      </div>
                      <div className="font-display text-2xl font-bold font-mono-num text-emerald-700">
                        {tier.masteredUnits} / {tier.totalBandUnits} units
                      </div>
                      <p className="text-xs text-slate-600">
                        Units consistently mastered across multiple verified checks.
                      </p>
                    </div>
                  </section>
                </>
              );
            })()}

            {/* Recharts Progress & Language Growth Visualization */}
            <ChildProgressChart child={activeChild} sessions={sessions} />

            {/* Curriculum Mastery & Assessment-Based Recommendations */}
            <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    Curriculum Mastery, Today&apos;s Plan &amp; Next Recommendations ({activeChild.name})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Band: <span className="font-semibold text-slate-700 uppercase">{inferLevelBandFromChild(activeChild)}</span>{' '}
                    <span aria-hidden="true">·</span> {activeFrameworkOpt.shortLabel}{' '}
                    <span aria-hidden="true">·</span> Version {CURRICULUM_CATALOG_VERSION}{' '}
                    <span aria-hidden="true">·</span> {CURRICULUM_SOURCE}
                  </p>
                </div>
                <span className="text-xs text-slate-600">
                  Assign up to 5 priority units for {activeChild.name}&apos;s launcher playlist.
                </span>
              </div>

              {assignNotice && (
                <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
                  {assignNotice}
                </p>
              )}

              {onAssignChildTopics && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const cleanTopic = customHomeworkTopic.trim();
                    if (!cleanTopic) return;
                    const cleanSubj = customHomeworkSubject.trim() || 'Weekly Homework';
                    const encoded = `custom|${cleanSubj.slice(0, 40)}|${cleanTopic.slice(0, 60)}`;
                    const existing = activeChild.assignedTopics ?? [];
                    if (existing.length >= 5) {
                      setAssignNotice('Up to 5 topics can be assigned at once. Remove one below first.');
                      return;
                    }
                    setSavingAssignUnitId('__custom_hw__');
                    setAssignNotice(null);
                    try {
                      await onAssignChildTopics(activeChild.id, [...existing, encoded]);
                      setCustomHomeworkSubject('');
                      setCustomHomeworkTopic('');
                    } finally {
                      setSavingAssignUnitId(null);
                    }
                  }}
                  className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-end gap-3"
                >
                  <div className="flex-1 space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Assign Teacher&apos;s Weekly Homework Topic
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={customHomeworkTopic}
                      onChange={(e) => setCustomHomeworkTopic(e.target.value)}
                      placeholder="e.g. Equivalent Fractions Worksheet or Long Vowel /ai/"
                      className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div className="sm:w-44 space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">Subject</label>
                    <input
                      type="text"
                      maxLength={40}
                      value={customHomeworkSubject}
                      onChange={(e) => setCustomHomeworkSubject(e.target.value)}
                      placeholder="e.g. Mathematics"
                      className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingAssignUnitId === '__custom_hw__' || !customHomeworkTopic.trim()}
                    className="min-h-[40px] px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 text-white text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {savingAssignUnitId === '__custom_hw__' ? 'Adding...' : 'Assign with Gold Star'}
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Curriculum Units &amp; Mastery Status
                  </h4>
                  <div className="space-y-2.5">
                    {activeProgressList.map((item) => {
                      const statusLabel =
                        item.status === 'mastered'
                          ? 'Mastered'
                          : item.status === 'proficient'
                            ? 'Proficient'
                            : item.status === 'developing'
                              ? 'Developing'
                              : item.practiceSessions > 0
                                ? 'Practiced (Not Assessed)'
                                : 'Not Started';
                      const statusTone =
                        item.status === 'mastered'
                          ? 'text-emerald-700'
                          : item.status === 'proficient'
                            ? 'text-indigo-700'
                            : item.status === 'developing'
                              ? 'text-amber-700'
                              : 'text-slate-500';
                      const encodedEntry = encodeAssignedTopicEntry(item.unit);
                      const isAssigned = (activeChild.assignedTopics ?? []).some((raw) => {
                        const decoded = decodeAssignedTopicEntry(raw);
                        return decoded?.unitId === item.unit.id || raw === encodedEntry;
                      });
                      const isToggling = savingAssignUnitId === item.unit.id;

                      return (
                        <div
                          key={item.unit.id}
                          className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="text-sm font-semibold text-slate-900">
                              {item.unit.topic}
                            </div>
                            <div className="text-xs text-slate-500">
                              {item.unit.subject} <span aria-hidden="true">·</span>{' '}
                              {item.unit.term} <span aria-hidden="true">·</span>{' '}
                              {item.unit.objectives[0]}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {formatFrameworkReference(item.unit, frameworkDraft)}
                            </div>
                          </div>
                          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                            <div className="text-right space-y-0.5">
                              <div className={`text-xs font-semibold ${statusTone}`}>
                                {statusLabel}
                              </div>
                              <div className="text-[11px] font-mono-num text-slate-500">
                                {item.assessedSessions > 0
                                  ? `Best check: ${item.bestScore}%`
                                  : `${item.practiceSessions} practice session${item.practiceSessions === 1 ? '' : 's'}`}
                              </div>
                            </div>
                            {onAssignChildTopics && (
                              <button
                                type="button"
                                disabled={isToggling}
                                onClick={() =>
                                  void handleToggleAssignUnit(
                                    activeChild,
                                    encodedEntry,
                                    item.unit.id,
                                    isAssigned
                                  )
                                }
                                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                                  isAssigned
                                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-sky-300'
                                }`}
                              >
                                {isToggling
                                  ? 'Saving...'
                                  : isAssigned
                                    ? 'Assigned ✓'
                                    : 'Assign Today'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Recommended Next Focus
                  </h4>
                  <div className="space-y-2.5">
                    {getRecommendedNextUnits(activeChild, sessions).map((rec) => (
                      <div
                        key={rec.unit.id}
                        className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-4 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-sky-700">
                            {rec.unit.subject}
                          </span>
                          <span className="text-[11px] text-slate-500">{rec.unit.levelLabel}</span>
                        </div>
                        <div className="text-sm font-bold text-slate-900">{rec.unit.topic}</div>
                        <p className="text-xs text-slate-600 leading-relaxed">{rec.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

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
                    <span className="font-mono-num">{activeChild.starsEarned}</span> effort stars{' '}
                    <span aria-hidden="true">·</span>{' '}
                    <span className="font-mono-num">{activeChild.sessionsCompleted}</span> sessions
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Quick Progression Preset (Nursery, Primary, JSS &amp; SSS)
                </label>
                <select
                  value={`${childDraft.primaryLevel}|${childDraft.gradeLevel}`}
                  onChange={(e) => {
                    const [pLevel, gLevel] = e.target.value.split('|');
                    if (pLevel && gLevel) {
                      setChildDraft({ ...childDraft, primaryLevel: pLevel, gradeLevel: gLevel });
                    }
                  }}
                  className="w-full min-h-[42px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                >
                  <option value={`${childDraft.primaryLevel}|${childDraft.gradeLevel}`}>
                    Current: {childDraft.primaryLevel} · {childDraft.gradeLevel}
                  </option>
                  {LEVEL_PRESET_OPTIONS.map((opt) => (
                    <option key={opt.label} value={`${opt.primaryLevel}|${opt.gradeLevel}`}>
                      {opt.label}
                    </option>
                  ))}
                </select>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Teacher Persona for {activeChild.name}
                  </label>
                  <select
                    value={childDraft.coachPersona ?? ''}
                    onChange={(e) => {
                      const val = e.target.value as CoachPersonaId | '';
                      setChildDraft({
                        ...childDraft,
                        coachPersona: val || undefined,
                        ...(val && !childDraft.voiceIntonation
                          ? { voiceIntonation: COACH_PERSONAS[val].defaultIntonation }
                          : {}),
                      });
                    }}
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                  >
                    <option value="">
                      Use Family Default ({COACH_PERSONAS[familyTeacherDraft].displayName})
                    </option>
                    {COACH_PERSONA_LIST.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.displayName} ({p.regionLabel})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Voice Intonation for {activeChild.name}
                  </label>
                  <select
                    value={childDraft.voiceIntonation ?? ''}
                    onChange={(e) => {
                      const val = e.target.value as VoiceIntonation | '';
                      setChildDraft({
                        ...childDraft,
                        voiceIntonation: val || undefined,
                      });
                    }}
                    className="w-full min-h-[42px] px-3 py-2 bg-[#FAFBFD] border border-slate-200 rounded-xl text-sm"
                  >
                    <option value="">
                      Use Family Default (
                      {VOICE_INTONATION_LIST.find((v) => v.id === familyIntonationDraft)?.shortLabel ??
                        'Nigerian Warm'}
                      )
                    </option>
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
                  Parent Guidance Note for{' '}
                  {getEffectiveTeacherSettings(
                    { coachPersona: familyTeacherDraft, voiceIntonation: familyIntonationDraft },
                    childDraft
                  ).persona.displayName}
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
      </div>

      {/* Printable Offline Practice Worksheet (visible only on window.print()) */}
      {activeChild && printableUnit && (
        <section className="print-only space-y-6 p-6 bg-white text-slate-900">
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                BrightDesk Coach · Offline Printable Practice Sheet
              </div>
              <h2 className="font-display text-2xl font-bold">
                {printableUnit.subject}: {printableUnit.topic}
              </h2>
              <p className="text-xs text-slate-600">
                Learner: {activeChild.name} ({formatClassLevel(activeChild, labelModeDraft)}){' '}
                <span aria-hidden="true">·</span> {formatFrameworkReference(printableUnit, frameworkDraft)}
              </p>
            </div>
            <div className="text-right text-xs text-slate-600">
              <div>Family: {family.displayName}</div>
              <div>Date: ____________________</div>
            </div>
          </div>

          <div className="border border-slate-300 rounded-xl p-4 space-y-2">
            <h3 className="text-sm font-bold">Mini Lesson Guide</h3>
            <p className="text-xs leading-relaxed text-slate-700">
              {printableUnit.lessonContent.overview}
            </p>
            <div className="pt-1 space-y-1">
              <div className="text-xs font-semibold text-slate-800">Key Examples:</div>
              <ul className="list-disc pl-5 text-xs text-slate-700 space-y-0.5">
                {printableUnit.lessonContent.keyExamples.map((ex, i) => (
                  <li key={i}>{ex}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-bold">Practice Questions (Circle or Write Your Answer)</h3>
            <ol className="space-y-4 list-decimal pl-5">
              {printableUnit.assessmentQuestions.map((q) => (
                <li key={q.id} className="text-xs space-y-1.5">
                  <div className="font-semibold text-slate-900">{q.prompt}</div>
                  {q.choices && q.choices.length > 0 && (
                    <div className="flex flex-wrap gap-4 pt-1 text-slate-700">
                      {q.choices.map((c, ci) => (
                        <span key={ci}>
                          ({String.fromCharCode(65 + ci)}) {c}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>

          {inferLevelBandFromChild(activeChild) === 'nursery' && (
            <div className="border-2 border-dashed border-slate-400 rounded-xl p-4 space-y-3">
              <div className="text-sm font-bold text-slate-900">
                Nursery Coloring &amp; Tracing Corner
              </div>
              <p className="text-xs text-slate-700">
                Trace the dotted letters and numbers slowly, then color inside the big circle and star!
              </p>
              <div className="flex items-center justify-between gap-6 py-2">
                <div className="font-display text-3xl tracking-[0.35em] font-bold text-slate-300 border-b border-dotted border-slate-400 pb-1">
                  A B C · 1 2 3
                </div>
                <svg viewBox="0 0 180 70" className="w-44 h-16 shrink-0">
                  <circle cx="42" cy="35" r="26" fill="none" stroke="#334155" strokeWidth="2.5" strokeDasharray="4 3" />
                  <polygon points="128,8 135,26 154,26 139,38 145,56 128,45 111,56 117,38 102,26 121,26" fill="none" stroke="#334155" strokeWidth="2.5" strokeDasharray="4 3" />
                </svg>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-300 text-[11px] text-slate-600 space-y-1">
            <div className="font-semibold text-slate-800">Parent Answer Key &amp; Coaching Notes:</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {printableUnit.assessmentQuestions.map((q, idx) => (
                <span key={q.id}>
                  Q{idx + 1}: {q.expectedAnswer}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}
      {showBadgeAlbumModal && activeChild && (
        <BadgeAlbumModal
          child={activeChild}
          earnedBadgeIds={activeChild.earnedBadges ?? []}
          onClose={() => setShowBadgeAlbumModal(false)}
        />
      )}
    </main>
  );
}
