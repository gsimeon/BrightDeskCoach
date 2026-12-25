/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FamilyLauncher } from './components/FamilyLauncher';
import { OfflineBanner } from './components/OfflineBanner';
import { ParentalConsentCard } from './components/ParentalConsentCard';
import { SignInLanding } from './components/SignInLanding';
import { AppView, StudioTopBar } from './components/StudioTopBar';

const CoachingStudio = lazy(() =>
  import('./components/CoachingStudio').then((m) => ({ default: m.CoachingStudio }))
);
const ParentCorner = lazy(() =>
  import('./components/ParentCorner').then((m) => ({ default: m.ParentCorner }))
);
import { computeKindStreakUpdate } from './data/curriculumCatalog';
import {
  auth,
  awardChildBadges,
  clearChildSessionHistory,
  createChildProfile,
  CreateChildInput,
  deleteChildProfile,
  ensureFamilyAndStarterChildren,
  getAuthIdToken,
  loadFamilySessions,
  saveCompletedCoachingSession,
  saveFamilyParentalConsent,
  saveFamilyParentPinHash,
  seedDemoChildrenForFamily,
  signInParentWithGoogle,
  signOutParent,
  testFirestoreConnection,
  updateChildAssignedTopics,
  updateChildFluencyProgress,
  updateChildReminderPrefs,
  updateChildTeacherPrefs,
  updateChildTuning,
  updateFamilyCurriculumMode,
  updateFamilyTeacherPrefs,
  withdrawFamilyParentalConsent,
} from './lib/firebase';
import { getEffectiveTeacherSettings } from './data/coachPersonas';
import { flushOfflineAttempts } from './lib/offlinePacks';
import {
  ChildProfile,
  CoachingLanguage,
  CoachingSession,
  CoachPersonaId,
  CurriculumFramework,
  CurriculumLabelMode,
  FamilyProfile,
  FluencyHistoryEntry,
  LevelBand,
  MasteryStatus,
  SpeechMode,
  VoiceIntonation,
} from './types';

function StudioApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [family, setFamily] = useState<FamilyProfile | null>(null);
  const [childrenList, setChildrenList] = useState<ChildProfile[]>([]);
  const [sessions, setSessions] = useState<CoachingSession[]>([]);
  const [activeChildId, setActiveChildId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<AppView>('launcher');
  const [launchTarget, setLaunchTarget] = useState<{
    unitId?: string;
    subject: string;
    topic: string;
  } | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeView, activeChildId]);

  useEffect(() => {
    void testFirestoreConnection();
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        setFamily(null);
        setChildrenList([]);
        setSessions([]);
        setActiveChildId(null);
        setLaunchTarget(null);
        setActiveView('launcher');
        return;
      }

      setLoadingWorkspace(true);
      setAuthError(null);
      try {
        const [{ family: loadedFamily, children: loadedChildren }, loadedSessions] =
          await Promise.all([
            ensureFamilyAndStarterChildren(currentUser),
            loadFamilySessions(currentUser.uid),
          ]);
        setFamily(loadedFamily);
        setChildrenList(loadedChildren);
        setSessions(loadedSessions);
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to sync family studio from cloud.'
        );
      } finally {
        setLoadingWorkspace(false);
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    async function tryFlushQueue() {
      if (cancelled || !navigator.onLine) return;
      try {
        const token = await getAuthIdToken();
        if (!cancelled) {
          await flushOfflineAttempts(token);
        }
      } catch {
        // Ignore transient offline sync flush failures
      }
    }

    void tryFlushQueue();
    const handleOnline = () => {
      void tryFlushQueue();
    };
    window.addEventListener('online', handleOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
    };
  }, [user]);

  async function handleSignIn() {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInParentWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in was cancelled.');
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    await signOutParent();
  }

  async function handleChangeLabelMode(mode: CurriculumLabelMode) {
    if (!user || !family) return;
    setFamily({ ...family, curriculumLabelMode: mode });
    await updateFamilyCurriculumMode(
      user.uid,
      family.displayName,
      mode,
      family.curriculumFramework
    );
  }

  async function handleSaveFamilyPrefs(
    displayName: string,
    mode: CurriculumLabelMode,
    curriculumFramework?: CurriculumFramework,
    coachPersona?: CoachPersonaId,
    voiceIntonation?: VoiceIntonation
  ) {
    if (!user || !family) return;
    const cleanName = displayName.trim() || family.displayName;
    const nextFramework = curriculumFramework ?? family.curriculumFramework ?? 'nerdc';
    const nextPersona = coachPersona ?? family.coachPersona;
    const nextIntonation = voiceIntonation ?? family.voiceIntonation;
    setFamily({
      ...family,
      displayName: cleanName,
      curriculumLabelMode: mode,
      curriculumFramework: nextFramework,
      ...(nextPersona ? { coachPersona: nextPersona } : {}),
      ...(nextIntonation ? { voiceIntonation: nextIntonation } : {}),
    });
    await updateFamilyCurriculumMode(
      user.uid,
      cleanName,
      mode,
      nextFramework,
      nextPersona,
      nextIntonation
    );
  }

  async function handleUpdateFamilyTeacherPrefs(
    coachPersona: CoachPersonaId,
    voiceIntonation: VoiceIntonation
  ) {
    if (!user || !family) return;
    setFamily({
      ...family,
      coachPersona,
      voiceIntonation,
    });
    await updateFamilyTeacherPrefs(user.uid, coachPersona, voiceIntonation);
  }

  async function handleUpdateChildTeacherPrefs(
    childId: string,
    coachPersona: CoachPersonaId,
    voiceIntonation: VoiceIntonation
  ) {
    if (!user) return;
    setChildrenList((prev) =>
      prev.map((c) => (c.id === childId ? { ...c, coachPersona, voiceIntonation } : c))
    );
    await updateChildTeacherPrefs(user.uid, childId, coachPersona, voiceIntonation);
  }

  async function handleSaveChildTuning(updatedChild: ChildProfile) {
    if (!user) return;
    await updateChildTuning(user.uid, updatedChild);
    setChildrenList((prev) =>
      prev.map((c) => (c.id === updatedChild.id ? updatedChild : c))
    );
  }

  async function handleAssignChildTopics(childId: string, assignedTopics: string[]) {
    if (!user) return;
    const cleaned = await updateChildAssignedTopics(user.uid, childId, assignedTopics);
    setChildrenList((prev) =>
      prev.map((c) => (c.id === childId ? { ...c, assignedTopics: cleaned } : c))
    );
  }

  async function handleSaveChildReminderPrefs(
    childId: string,
    pref: { enabled: boolean; timeHHMM: string }
  ) {
    if (!user) return;
    const saved = await updateChildReminderPrefs(user.uid, childId, pref);
    setChildrenList((prev) =>
      prev.map((c) =>
        c.id === childId
          ? {
              ...c,
              reminderEnabled: saved.enabled,
              reminderTimeHHMM: saved.timeHHMM,
            }
          : c
      )
    );
  }

  async function handleFluencyComplete(
    childId: string,
    wcpm: number,
    earnedFluencyBadge: boolean,
    accuracyPct = 90,
    passageTitle = 'Read-Along Story'
  ) {
    if (!user) return;
    const target = childrenList.find((c) => c.id === childId);
    const currentBadges = target?.earnedBadges ?? [];
    const nextBadges = earnedFluencyBadge
      ? Array.from(new Set([...currentBadges, 'fluency_reader']))
      : undefined;
    const prevHistory = target?.recentFluencyHistory ?? [];
    const nextEntry: FluencyHistoryEntry = {
      wcpm: Math.max(0, Math.round(wcpm)),
      accuracyPct: Math.max(0, Math.min(100, Math.round(accuracyPct))),
      passageTitle: passageTitle.slice(0, 80),
      recordedAtIso: new Date().toISOString(),
    };
    const nextHistory = [...prevHistory, nextEntry].slice(-12);

    await updateChildFluencyProgress(user.uid, childId, wcpm, nextBadges, nextHistory);
    setChildrenList((prev) =>
      prev.map((c) =>
        c.id === childId
          ? {
              ...c,
              recentFluencyWcpm: wcpm,
              recentFluencyHistory: nextHistory,
              ...(nextBadges ? { earnedBadges: nextBadges } : {}),
            }
          : c
      )
    );
  }

  async function handleAwardBadges(childId: string, allBadgeIds: string[]) {
    if (!user) return;
    const deduped = Array.from(new Set(allBadgeIds));
    setChildrenList((prev) =>
      prev.map((c) => (c.id === childId ? { ...c, earnedBadges: deduped } : c))
    );
    await awardChildBadges(user.uid, childId, deduped);
  }

  async function handleAcceptConsent() {
    if (!user || !family) return;
    const { acceptedAt, version, purpose } = await saveFamilyParentalConsent(user.uid);
    setFamily({
      ...family,
      consentAccepted: true,
      consentAcceptedAt: acceptedAt,
      consentStatus: 'accepted',
      consentVersion: version,
      consentPurpose: purpose,
      consentWithdrawnAt: '',
    });
  }

  async function handleWithdrawConsent() {
    if (!user || !family) return;
    const withdrawnAt = await withdrawFamilyParentalConsent(user.uid);
    setFamily({
      ...family,
      consentAccepted: false,
      consentStatus: 'withdrawn',
      consentWithdrawnAt: withdrawnAt,
    });
  }

  async function handleSaveParentPinHash(pinHash: string) {
    if (!user || !family) return;
    await saveFamilyParentPinHash(user.uid, pinHash);
    setFamily({
      ...family,
      parentPinHash: pinHash,
    });
  }

  async function handleClearChildHistory(childId: string) {
    if (!user) return;
    await clearChildSessionHistory(user.uid, childId);
    setSessions((prev) => prev.filter((s) => s.childId !== childId));
    setChildrenList((prev) =>
      prev.map((c) =>
        c.id === childId
          ? {
              ...c,
              lastTopicSummary: 'Cleared by parent — ready for a fresh start.',
              starsEarned: 0,
              sessionsCompleted: 0,
              earnedBadges: [],
            }
          : c
      )
    );
  }

  async function handleDeleteChildProfile(childId: string) {
    if (!user) return;
    await deleteChildProfile(user.uid, childId);
    setSessions((prev) => prev.filter((s) => s.childId !== childId));
    setChildrenList((prev) => prev.filter((c) => c.id !== childId));
    if (activeChildId === childId) {
      setActiveChildId(null);
      setLaunchTarget(null);
      if (activeView === 'studio') {
        setActiveView('launcher');
      }
    }
  }

  async function handleCreateChild(input: Omit<CreateChildInput, 'sortOrder'>) {
    if (!user) return;
    const created = await createChildProfile(user.uid, {
      ...input,
      sortOrder: childrenList.length,
    });
    setChildrenList((prev) => [...prev, created]);
  }

  async function handleLoadDemoChildren() {
    if (!user || !family) return;
    const demoChildren = await seedDemoChildrenForFamily(user.uid);
    setChildrenList((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      const additions = demoChildren.filter((d) => !existingIds.has(d.id));
      return [...prev, ...additions];
    });
    setFamily({ ...family, seededStarterProfiles: true });
  }

  async function handleSaveCompletedSession(params: {
    child: ChildProfile;
    subject: string;
    topic: string;
    coachingLanguage?: CoachingLanguage;
    mode: SpeechMode;
    turnsCount: number;
    starsAwarded: number;
    effortStars?: number;
    curriculumUnitId?: string;
    curriculumVersion?: string;
    curriculumSource?: string;
    levelBand?: LevelBand;
    masteryStatus?: MasteryStatus;
    masteryScore?: number;
    assessmentPassedCount?: number;
    assessmentTotalCount?: number;
    masteryAttestation?: string;
    highlightSummary: string;
    nextStepTip: string;
    earnedBadges?: string[];
  }): Promise<CoachingSession> {
    if (!user) {
      throw new Error('Parent account must be signed in to save progress.');
    }

    const saved = await saveCompletedCoachingSession({
      uid: user.uid,
      ...params,
    });
    const nextStreak = computeKindStreakUpdate(params.child);

    setSessions((prev) => [saved, ...prev]);
    setChildrenList((prev) =>
      prev.map((c) =>
        c.id === params.child.id
          ? {
              ...c,
              starsEarned: c.starsEarned + saved.starsAwarded,
              sessionsCompleted: c.sessionsCompleted + 1,
              lastTopicSummary: `${params.topic}: ${saved.highlightSummary}`,
              earnedBadges: params.earnedBadges ?? c.earnedBadges ?? [],
              streakDays: nextStreak.streakDays,
              streakFreezeRemaining: nextStreak.streakFreezeRemaining,
              lastPracticeDateIso: nextStreak.lastPracticeDateIso,
            }
          : c
      )
    );

    return saved;
  }

  const activeChild = childrenList.find((c) => c.id === activeChildId) ?? null;

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-slate-900">
      <div className="no-print">
        <StudioTopBar
          activeView={activeView}
          canOpenStudio={Boolean(activeChild)}
          isSignedIn={Boolean(user)}
          onNavigate={(view) => {
            if (view === 'studio' && !activeChild) return;
            setActiveView(view);
          }}
          onAuthAction={() => {
            if (user) {
              void handleSignOut();
            } else {
              void handleSignIn();
            }
          }}
        />
      </div>

      {!authReady || loadingWorkspace ? (
        <main className="max-w-3xl mx-auto px-6 py-24 flex flex-col items-center justify-center text-center gap-4">
          <Loader2 className="w-8 h-8 text-sky-600 animate-spin" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">
            Preparing your family&apos;s BrightDesk Studio...
          </p>
        </main>
      ) : !user || !family ? (
        <SignInLanding
          signingIn={signingIn}
          errorMsg={authError}
          onSignIn={() => void handleSignIn()}
        />
      ) : activeView === 'studio' && activeChild ? (
        family.consentAccepted === true ? (
          <Suspense
            fallback={
              <main className="max-w-3xl mx-auto px-6 py-24 flex flex-col items-center justify-center text-center gap-4">
                <Loader2 className="w-8 h-8 text-sky-600 animate-spin" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-600">
                  Opening {activeChild.name}&apos;s Coaching Desk...
                </p>
              </main>
            }
          >
            <CoachingStudio
              child={activeChild}
              labelMode={family.curriculumLabelMode}
              curriculumFramework={family.curriculumFramework ?? 'nerdc'}
              familyCoachPersona={family.coachPersona}
              familyVoiceIntonation={family.voiceIntonation}
              childSessions={sessions.filter((s) => s.childId === activeChild.id)}
              initialLaunchTarget={launchTarget}
              onChangeChildTeacherPrefs={handleUpdateChildTeacherPrefs}
              onAwardBadges={handleAwardBadges}
              onFluencyComplete={handleFluencyComplete}
              onBackToLauncher={() => {
                setLaunchTarget(null);
                setActiveView('launcher');
              }}
              onSaveSession={handleSaveCompletedSession}
            />
          </Suspense>
        ) : (
          <ParentalConsentCard
            child={activeChild}
            teacherName={getEffectiveTeacherSettings(family, activeChild).persona.displayName}
            onAcceptConsent={handleAcceptConsent}
            onBack={() => setActiveView('launcher')}
          />
        )
      ) : activeView === 'parent' ? (
        <Suspense
          fallback={
            <main className="max-w-3xl mx-auto px-6 py-24 flex flex-col items-center justify-center text-center gap-4">
              <Loader2 className="w-8 h-8 text-sky-600 animate-spin" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-600">
                Loading Parent Corner &amp; Tuning...
              </p>
            </main>
          }
        >
          <ParentCorner
            family={family}
            childrenList={childrenList}
            sessions={sessions}
            onSaveFamilyPrefs={handleSaveFamilyPrefs}
            onSaveChildTuning={handleSaveChildTuning}
            onAssignChildTopics={handleAssignChildTopics}
            onSaveChildReminderPrefs={handleSaveChildReminderPrefs}
            onAcceptConsent={handleAcceptConsent}
            onWithdrawConsent={handleWithdrawConsent}
            onSaveParentPinHash={handleSaveParentPinHash}
            onClearChildHistory={handleClearChildHistory}
            onDeleteChildProfile={handleDeleteChildProfile}
          />
        </Suspense>
      ) : (
        <FamilyLauncher
          familyName={family.displayName}
          childrenList={childrenList}
          sessions={sessions}
          labelMode={family.curriculumLabelMode}
          curriculumFramework={family.curriculumFramework ?? 'nerdc'}
          coachPersona={family.coachPersona}
          voiceIntonation={family.voiceIntonation}
          onChangeFamilyTeacherPrefs={(persona, intonation) =>
            void handleUpdateFamilyTeacherPrefs(persona, intonation)
          }
          onChangeLabelMode={(mode) => void handleChangeLabelMode(mode)}
          onSelectChild={(child) => {
            setLaunchTarget(null);
            setActiveChildId(child.id);
            setActiveView('studio');
          }}
          onLaunchTarget={(child, target) => {
            setLaunchTarget(target);
            setActiveChildId(child.id);
            setActiveView('studio');
          }}
          onCreateChild={handleCreateChild}
          onLoadDemoChildren={handleLoadDemoChildren}
          onOpenParentCorner={() => setActiveView('parent')}
        />
      )}
      <div className="no-print">
        <OfflineBanner />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioApp />
    </ErrorBoundary>
  );
}

