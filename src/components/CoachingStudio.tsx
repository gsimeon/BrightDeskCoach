import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Film,
  Languages,
  Lightbulb,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Play,
  Radio,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Star,
  Volume2,
} from 'lucide-react';
import { BadgeDefinition, evaluateNewlyUnlockedBadges } from '../data/badges';
import {
  COACH_PERSONAS,
  COACH_PERSONA_LIST,
  VOICE_INTONATION_LIST,
  getEffectiveTeacherSettings,
} from '../data/coachPersonas';
import { formatClassLevel, getSubjectSuggestionsForChild } from '../data/curriculum';
import { resolveLessonMedia, topicHasVideoLesson } from '../data/lessonMedia';
import {
  COACHING_LANGUAGE_OPTIONS,
  CURRICULUM_CATALOG,
  CURRICULUM_CATALOG_VERSION,
  CURRICULUM_SOURCE,
  findCurriculumUnit,
  formatFrameworkReference,
  getCatalogUnitsForBand,
  inferLevelBandFromChild,
  pickNextUnitQuestion,
  resolveStudioDeskMode,
} from '../data/curriculumCatalog';
import {
  buildMediaBundleAudioItems,
  getOrFetchTeacherAudio,
  precacheTeacherAudioBatch,
} from '../lib/audioCache';
import {
  blobToBase64,
  float32ToBase64Pcm16,
  PcmStreamPlayer,
  pickBrowserVoiceForTeacher,
  playBadgeUnlockChime,
  playCelebrationChime,
  playStepCompleteChime,
  WavAudioPlayer,
} from '../lib/audioEngine';
import { getAuthIdToken } from '../lib/firebase';
import {
  downloadThreeLessonsOffline,
  isUnitSavedOffline,
  queueOfflineAttempt,
  saveOfflinePackBundle,
} from '../lib/offlinePacks';
import { readSseStream } from '../lib/sseStream';
import { matchSpokenAnswerToChoice } from '../lib/voiceAnswerMatch';
import {
  ChildProfile,
  CoachingLanguage,
  CoachingSession,
  CoachPersonaId,
  CurriculumFramework,
  CurriculumLabelMode,
  HomeworkScanResponse,
  LevelBand,
  MasteryStatus,
  SpeechMode,
  StageCard,
  StudioDeskMode,
  TutorTurnMessage,
  TutorTurnResponse,
  VoiceIntonation,
} from '../types';
import { BadgeAlbumModal } from './BadgeAlbumModal';
import { ChildAvatar } from './ChildAvatar';
import { InteractiveLessonStage } from './InteractiveLessonStage';
import { InteractiveStageWidget } from './InteractiveStageWidgets';
import { LessonVideoPlayer } from './LessonVideoPlayer';
import { MasteryQuizPanel } from './MasteryQuizPanel';
import { MathText } from './MathText';
import { ReadAlongCoach } from './ReadAlongCoach';
import { SnapAndCoachModal } from './SnapAndCoachModal';
import { StemDiagramVisual } from './StemDiagramVisual';

function getChoiceVisualCue(choice: string, subject: string, topic: string): string {
  const c = choice.toLowerCase();
  const s = `${subject} ${topic}`.toLowerCase();
  if (c.includes('red') || c.includes('apple')) return '🍎';
  if (c.includes('yellow') || c.includes('banana') || c.includes('sun')) return '🍌';
  if (c.includes('blue') || c.includes('sky') || c.includes('water') || c.includes('rain')) return '💧';
  if (c.includes('green') || c.includes('leaf') || c.includes('plant') || c.includes('root')) return '🌱';
  if (c.includes('circle') || c.includes('round')) return '⚪';
  if (c.includes('square')) return '🟦';
  if (c.includes('star')) return '⭐';
  if (c.includes('triangle')) return '🔺';
  if (c.includes('cow') || c.includes('moo')) return '🐮';
  if (c.includes('duck') || c.includes('quack')) return '🦆';
  if (c.includes('lion') || c.includes('roar')) return '🦁';
  if (c.includes('cat')) return '🐱';
  if (c.includes('bed')) return '🛏️';
  if (c.includes('pen')) return '🖊️';
  if (s.includes('counting') || s.includes('number') || s.includes('math')) return '🔢';
  if (s.includes('french') || s.includes('spanish') || s.includes('yoruba') || s.includes('igbo') || s.includes('hausa') || s.includes('swahili') || s.includes('mandarin') || s.includes('arabic')) return '🌍';
  return '✨';
}

interface CoachingStudioProps {
  child: ChildProfile;
  labelMode: CurriculumLabelMode;
  curriculumFramework?: CurriculumFramework;
  familyCoachPersona?: CoachPersonaId;
  familyVoiceIntonation?: VoiceIntonation;
  childSessions?: CoachingSession[];
  initialLaunchTarget?: { unitId?: string; subject: string; topic: string } | null;
  onChangeChildTeacherPrefs?: (
    childId: string,
    coachPersona: CoachPersonaId,
    voiceIntonation: VoiceIntonation
  ) => Promise<void> | void;
  onAwardBadges?: (childId: string, allBadgeIds: string[]) => Promise<void>;
  onFluencyComplete?: (
    childId: string,
    wcpm: number,
    earnedFluencyBadge: boolean,
    accuracyPct?: number,
    passageTitle?: string
  ) => Promise<void>;
  onBackToLauncher: () => void;
  onSaveSession: (params: {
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
  }) => Promise<CoachingSession>;
}

type StudioState = 'idle' | 'speaking' | 'listening' | 'thinking' | 'live_connected';

export function CoachingStudio({
  child,
  labelMode,
  curriculumFramework = 'nerdc',
  familyCoachPersona,
  familyVoiceIntonation,
  childSessions = [],
  initialLaunchTarget = null,
  onChangeChildTeacherPrefs,
  onAwardBadges,
  onFluencyComplete,
  onBackToLauncher,
  onSaveSession,
}: CoachingStudioProps) {
  const suggestions = getSubjectSuggestionsForChild(child);

  const normalizeSpeechMode = (mode?: SpeechMode): SpeechMode =>
    mode === 'live_conversation' ? 'live_conversation' : 'patient_turn';

  const [selectedSubject, setSelectedSubject] = useState(
    initialLaunchTarget?.subject || suggestions[0].subject
  );
  const [selectedTopic, setSelectedTopic] = useState(
    initialLaunchTarget?.topic || suggestions[0].topics[0]
  );
  const [customTopic, setCustomTopic] = useState('');
  const [speechMode, setSpeechMode] = useState<SpeechMode>(() =>
    normalizeSpeechMode(child.speechMode)
  );
  const [coachingLanguage, setCoachingLanguage] = useState<CoachingLanguage>('english');
  const [deskMode, setDeskMode] = useState<StudioDeskMode>(() => resolveStudioDeskMode(child));
  const [showPlayTranscript, setShowPlayTranscript] = useState(false);
  const [isMasteryCheck, setIsMasteryCheck] = useState(false);
  const [curatedQuestionIdx, setCuratedQuestionIdx] = useState(0);
  const [timedCheckEnabled, setTimedCheckEnabled] = useState(false);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number | null>(null);
  const [examScratchpad, setExamScratchpad] = useState('');
  const [essayDraft, setEssayDraft] = useState('');
  const [showExamHints, setShowExamHints] = useState(false);
  const [showEssayRubric, setShowEssayRubric] = useState(false);
  const [showSnapModal, setShowSnapModal] = useState(false);
  const [showReadAlongModal, setShowReadAlongModal] = useState(false);
  const [showBadgeAlbum, setShowBadgeAlbum] = useState(false);
  const [showMasteryQuizPanel, setShowMasteryQuizPanel] = useState(false);
  const [activeStudioStage, setActiveStudioStage] = useState<'story' | 'practice' | 'quiz'>('story');
  const [autoMicEnabled, setAutoMicEnabled] = useState<boolean>(
    () => normalizeSpeechMode(child.speechMode) === 'patient_turn'
  );
  const [autoStopOnPause, setAutoStopOnPause] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [knownBadgeIds, setKnownBadgeIds] = useState<string[]>(() => child.earnedBadges ?? []);
  const [resumePoint, setResumePoint] = useState<{
    subject: string;
    topic: string;
    stage: 'story' | 'practice' | 'quiz';
    savedAtIso: string;
  } | null>(() => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      const raw = window.localStorage.getItem(`brightdesk_resume_v1_${child.id}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as {
        subject?: string;
        topic?: string;
        stage?: 'story' | 'practice' | 'quiz';
        savedAtIso?: string;
      };
      if (
        parsed?.subject &&
        parsed?.topic &&
        (parsed.stage === 'story' || parsed.stage === 'practice' || parsed.stage === 'quiz')
      ) {
        return {
          subject: parsed.subject,
          topic: parsed.topic,
          stage: parsed.stage,
          savedAtIso: parsed.savedAtIso ?? new Date().toISOString(),
        };
      }
      return null;
    } catch {
      return null;
    }
  });
  const [celebrationBannerMsg, setCelebrationBannerMsg] = useState<string | null>(null);
  const [learningCompleted, setLearningCompleted] = useState(false);
  const [quizGateNotice, setQuizGateNotice] = useState<string | null>(null);
  const [precachingPictureAudio, setPrecachingPictureAudio] = useState(false);
  const [pictureCacheStatus, setPictureCacheStatus] = useState<string | null>(null);
  const [offlinePackStatusMsg, setOfflinePackStatusMsg] = useState<string | null>(null);
  const [downloadingTravelPack, setDownloadingTravelPack] = useState(false);
  const [showTeacherPicker, setShowTeacherPicker] = useState(false);

  const initialTeacher = getEffectiveTeacherSettings(
    { coachPersona: familyCoachPersona, voiceIntonation: familyVoiceIntonation },
    child
  );
  const [selectedPersonaId, setSelectedPersonaId] = useState<CoachPersonaId>(
    initialTeacher.persona.id
  );
  const [selectedIntonationId, setSelectedIntonationId] = useState<VoiceIntonation>(
    initialTeacher.intonation.id
  );
  const { persona: activeTeacher, intonation: activeIntonation } =
    getEffectiveTeacherSettings(
      { coachPersona: selectedPersonaId, voiceIntonation: selectedIntonationId },
      null
    );

  const [sessionStarted, setSessionStarted] = useState(false);
  const [studioState, setStudioState] = useState<StudioState>('idle');
  const [messages, setMessages] = useState<TutorTurnMessage[]>([]);
  const [sessionStars, setSessionStars] = useState(0);
  const [masteryPassed, setMasteryPassed] = useState(0);
  const [masteryTotal, setMasteryTotal] = useState(0);
  const [textDraft, setTextDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [savingSession, setSavingSession] = useState(false);
  const [savedSummary, setSavedSummary] = useState<CoachingSession | null>(null);
  const [stageViewMode, setStageViewMode] = useState<'picture' | 'video'>(() =>
    (child.age <= 7 || child.visualSupportLevel === 'high_visual') &&
    topicHasVideoLesson(
      initialLaunchTarget?.subject || suggestions[0].subject,
      initialLaunchTarget?.topic || suggestions[0].topics[0],
      'english'
    )
      ? 'video'
      : 'picture'
  );
  const [lessonImageFailed, setLessonImageFailed] = useState(false);

  const [stageCard, setStageCard] = useState<StageCard>({
    title: `Ready for ${child.name}`,
    promptDisplay: `Pick a topic above and tap "Start Lesson" to hear ${initialTeacher.persona.displayName}!`,
    visualHint:
      child.speechMode === 'patient_turn'
        ? `Take all the time you need — ${initialTeacher.persona.displayName} will always wait patiently for you.`
        : 'You can answer out loud with your voice or tap any answer card.',
    choices: [],
    stepLabel: 'Welcome Desk',
  });

  // Audio & WebSocket refs (avoid stale closures in audio callbacks)
  const wavPlayerRef = useRef<WavAudioPlayer | null>(null);
  const pcmPlayerRef = useRef<PcmStreamPlayer | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const micStreamRef = useRef<MediaStream | null>(null);
  const liveWsRef = useRef<WebSocket | null>(null);
  const liveInputCtxRef = useRef<AudioContext | null>(null);
  const liveProcessorRef = useRef<AudioNode | null>(null);
  const micAnalyserCtxRef = useRef<AudioContext | null>(null);
  const micMeterRafRef = useRef<number | null>(null);
  const micMutedRef = useRef(false);
  const liveCoachBufferRef = useRef('');
  const liveChildBufferRef = useRef('');
  const [liveCoachCaption, setLiveCoachCaption] = useState('');
  const [liveChildCaption, setLiveChildCaption] = useState('');
  const [streamingCoachReply, setStreamingCoachReply] = useState('');
  const [unlockedBadgesBanner, setUnlockedBadgesBanner] = useState<BadgeDefinition[]>([]);
  const activeAbortRef = useRef<AbortController | null>(null);
  const transcriptContainerRef = useRef<HTMLDivElement | null>(null);
  const knownBadgesRef = useRef<string[]>(child.earnedBadges ?? []);
  const sessionStarsRef = useRef(0);
  const masteryPassedRef = useRef(0);
  const masteryTotalRef = useRef(0);
  const masteryScoreSumRef = useRef(0);
  const masteryReceiptsRef = useRef<string[]>([]);
  const activeCuratedQuestionRef = useRef<{ unitId: string; questionId: string } | null>(null);
  const seenCuratedIdsRef = useRef<string[]>([]);
  const childTurnsCountRef = useRef(0);
  const selectedSubjectRef = useRef(selectedSubject);
  const selectedTopicRef = useRef(selectedTopic);
  const coachingLanguageRef = useRef(coachingLanguage);
  const activeTeacherRef = useRef(activeTeacher);
  const activeIntonationRef = useRef(activeIntonation);
  const stageChoicesRef = useRef<string[]>(stageCard.choices ?? []);
  const autoMicEnabledRef = useRef(autoMicEnabled);
  const activeStudioStageRef = useRef(activeStudioStage);
  const speechModeRef = useRef(speechMode);
  const pendingAutoMicAfterSpeechRef = useRef(false);
  const autoMicTimerRef = useRef<number | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);

  const showSnapModalRef = useRef(showSnapModal);
  const showReadAlongModalRef = useRef(showReadAlongModal);
  const showBadgeAlbumRef = useRef(showBadgeAlbum);
  const autoStopOnPauseRef = useRef(autoStopOnPause);
  const pauseToleranceMsRef = useRef(child.pauseToleranceMs ?? 2800);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  useEffect(() => {
    const merged = Array.from(
      new Set([...(child.earnedBadges ?? []), ...knownBadgesRef.current])
    );
    knownBadgesRef.current = merged;
    setKnownBadgeIds(merged);
  }, [child.earnedBadges]);

  useEffect(() => {
    showSnapModalRef.current = showSnapModal;
    showReadAlongModalRef.current = showReadAlongModal;
    showBadgeAlbumRef.current = showBadgeAlbum;
  }, [showSnapModal, showReadAlongModal, showBadgeAlbum]);

  useEffect(() => {
    autoStopOnPauseRef.current = autoStopOnPause;
  }, [autoStopOnPause]);

  useEffect(() => {
    pauseToleranceMsRef.current = child.pauseToleranceMs ?? 2800;
  }, [child.pauseToleranceMs]);

  useEffect(() => {
    if (!sessionStarted && activeStudioStage === 'story') return;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const nextResume = {
          subject: selectedSubject,
          topic: selectedTopic,
          stage: activeStudioStage,
          savedAtIso: new Date().toISOString(),
        };
        window.localStorage.setItem(
          `brightdesk_resume_v1_${child.id}`,
          JSON.stringify(nextResume)
        );
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [child.id, selectedSubject, selectedTopic, activeStudioStage, sessionStarted]);

  useEffect(() => {
    selectedSubjectRef.current = selectedSubject;
    selectedTopicRef.current = selectedTopic;
  }, [selectedSubject, selectedTopic]);

  useEffect(() => {
    stageChoicesRef.current = stageCard.choices ?? [];
  }, [stageCard.choices]);

  useEffect(() => {
    coachingLanguageRef.current = coachingLanguage;
  }, [coachingLanguage]);

  useEffect(() => {
    activeTeacherRef.current = activeTeacher;
    activeIntonationRef.current = activeIntonation;
  }, [activeTeacher, activeIntonation]);

  useEffect(() => {
    autoMicEnabledRef.current = autoMicEnabled;
  }, [autoMicEnabled]);

  useEffect(() => {
    activeStudioStageRef.current = activeStudioStage;
  }, [activeStudioStage]);

  useEffect(() => {
    speechModeRef.current = speechMode;
  }, [speechMode]);

  useEffect(() => {
    if (
      messages.length === 0 &&
      !liveCoachCaption &&
      !liveChildCaption &&
      !streamingCoachReply
    ) {
      return;
    }
    const container = transcriptContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, liveCoachCaption, liveChildCaption, streamingCoachReply]);

  useEffect(() => {
    wavPlayerRef.current = new WavAudioPlayer();
    pcmPlayerRef.current = new PcmStreamPlayer();
    return () => {
      cleanupAllAudioAndSocket();
    };
  }, []);

  // Optional countdown timer for Exam Desk timed mastery checks
  useEffect(() => {
    if (timerSecondsLeft === null || timerSecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setTimerSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerSecondsLeft]);

  // Reset studio when switching child
  useEffect(() => {
    cleanupAllAudioAndSocket();
    const first = getSubjectSuggestionsForChild(child)[0];
    const startSubject = initialLaunchTarget?.subject || first.subject;
    const startTopic = initialLaunchTarget?.topic || first.topics[0];
    const matchedOpt = COACHING_LANGUAGE_OPTIONS.find(
      (opt) => opt.id !== 'english' && opt.subjectName === startSubject
    );
    setSelectedSubject(startSubject);
    setSelectedTopic(startTopic);
    setSpeechMode(normalizeSpeechMode(child.speechMode));
    setCoachingLanguage(matchedOpt?.id ?? 'english');
    setDeskMode(resolveStudioDeskMode(child));
    setShowPlayTranscript(false);
    setSessionStarted(false);
    setStudioState('idle');
    setMessages([]);
    setLiveCoachCaption('');
    setLiveChildCaption('');
    setStreamingCoachReply('');
    setUnlockedBadgesBanner([]);
    const nextBadges = child.earnedBadges ?? [];
    knownBadgesRef.current = nextBadges;
    setKnownBadgeIds(nextBadges);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(`brightdesk_resume_v1_${child.id}`);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            subject?: string;
            topic?: string;
            stage?: 'story' | 'practice' | 'quiz';
            savedAtIso?: string;
          };
          if (
            parsed?.subject &&
            parsed?.topic &&
            (parsed.stage === 'story' || parsed.stage === 'practice' || parsed.stage === 'quiz')
          ) {
            setResumePoint({
              subject: parsed.subject,
              topic: parsed.topic,
              stage: parsed.stage,
              savedAtIso: parsed.savedAtIso ?? new Date().toISOString(),
            });
          } else {
            setResumePoint(null);
          }
        } else {
          setResumePoint(null);
        }
      }
    } catch {
      setResumePoint(null);
    }
    sessionStarsRef.current = 0;
    masteryPassedRef.current = 0;
    masteryTotalRef.current = 0;
    masteryScoreSumRef.current = 0;
    masteryReceiptsRef.current = [];
    activeCuratedQuestionRef.current = null;
    seenCuratedIdsRef.current = [];
    childTurnsCountRef.current = 0;
    setSessionStars(0);
    setMasteryPassed(0);
    setMasteryTotal(0);
    setIsMasteryCheck(false);
    setCuratedQuestionIdx(0);
    setTimerSecondsLeft(null);
    setExamScratchpad('');
    setShowExamHints(false);
    setShowEssayRubric(false);
    setShowMasteryQuizPanel(false);
    setActiveStudioStage('story');
    setAutoMicEnabled(normalizeSpeechMode(child.speechMode) === 'patient_turn');
    setCelebrationBannerMsg(null);
    setLearningCompleted(false);
    setQuizGateNotice(null);
    setPictureCacheStatus(null);
    setOfflinePackStatusMsg(null);
    const nextTeacher = getEffectiveTeacherSettings(
      { coachPersona: familyCoachPersona, voiceIntonation: familyVoiceIntonation },
      child
    );
    setSelectedPersonaId(nextTeacher.persona.id);
    setSelectedIntonationId(nextTeacher.intonation.id);
    setShowTeacherPicker(false);
    setSavedSummary(null);
    setErrorMsg(null);
    setLessonImageFailed(false);
    setStageViewMode(
      (child.age <= 7 || child.visualSupportLevel === 'high_visual') &&
        topicHasVideoLesson(startSubject, startTopic, matchedOpt?.id ?? 'english')
        ? 'video'
        : 'picture'
    );
    setStageCard({
      title: `Ready for ${child.name}`,
      promptDisplay: `Explore the interactive lesson steps above, or tap "Start Lesson" to hear ${nextTeacher.persona.displayName} teach first!`,
      visualHint:
        child.speechMode === 'patient_turn'
          ? `Zero-rush mode is on: ${nextTeacher.persona.displayName} teaches step-by-step and waits patiently until you tap Done Speaking.`
          : `${nextTeacher.persona.displayName} will teach the lesson with you before Quiz Time unlocks.`,
      choices: [],
      stepLabel: '1. Learn Together',
    });
  }, [child.id, initialLaunchTarget?.subject, initialLaunchTarget?.topic]);

  useEffect(() => {
    setLessonImageFailed(false);
    setLearningCompleted(false);
    setQuizGateNotice(null);
    setShowMasteryQuizPanel(false);
    setActiveStudioStage('story');
    setIsMasteryCheck(false);
    const hasVideo = topicHasVideoLesson(selectedSubject, selectedTopic, coachingLanguage);
    if (!hasVideo) {
      setStageViewMode('picture');
    } else if ((child.age <= 7 || child.visualSupportLevel === 'high_visual') && !sessionStarted) {
      setStageViewMode('video');
    }
  }, [selectedSubject, selectedTopic, coachingLanguage, child.age, child.visualSupportLevel]);

  function triggerCelebrationBanner(message: string, chimeType: 'step' | 'celebrate' = 'step') {
    if (chimeType === 'celebrate') {
      playCelebrationChime();
    } else {
      playStepCompleteChime();
    }
    if (celebrationTimerRef.current !== null) {
      window.clearTimeout(celebrationTimerRef.current);
    }
    setCelebrationBannerMsg(message);
    celebrationTimerRef.current = window.setTimeout(() => {
      setCelebrationBannerMsg(null);
      celebrationTimerRef.current = null;
    }, 4500);
  }

  function evaluateAndGrantBadges(options?: {
    isFinishing?: boolean;
    overrideStars?: number;
    completedLessonStep?: boolean;
    quizMastered?: boolean;
  }): string[] {
    const newlyAwarded = evaluateNewlyUnlockedBadges({
      existingBadgeIds: knownBadgesRef.current,
      childSessions,
      currentSession: {
        subject: selectedSubjectRef.current,
        coachingLanguage: coachingLanguageRef.current,
        turnsInSession: childTurnsCountRef.current,
        starsInSession: options?.overrideStars ?? sessionStarsRef.current,
        isFinishing: options?.isFinishing,
        completedLessonStep: options?.completedLessonStep,
        quizMastered: options?.quizMastered ?? masteryPassedRef.current > 0,
        streakDays: child.streakDays,
      },
    });

    if (newlyAwarded.length > 0) {
      playBadgeUnlockChime();
      const merged = Array.from(
        new Set([...knownBadgesRef.current, ...newlyAwarded.map((b) => b.id)])
      );
      knownBadgesRef.current = merged;
      setKnownBadgeIds(merged);
      setUnlockedBadgesBanner((prev) => {
        const seen = new Set(prev.map((b) => b.id));
        const next = [...prev];
        for (const item of newlyAwarded) {
          if (!seen.has(item.id)) next.push(item);
        }
        return next;
      });
      if (!options?.isFinishing) {
        void onAwardBadges?.(child.id, merged);
      }
    }

    return knownBadgesRef.current;
  }

  function handleSwitchTeacherInStudio(
    nextPersonaId: CoachPersonaId,
    nextIntonationId: VoiceIntonation
  ) {
    if (liveWsRef.current) {
      stopLiveVoiceSession();
      setSessionStarted(false);
    }
    setSelectedPersonaId(nextPersonaId);
    setSelectedIntonationId(nextIntonationId);
    const nextTeacher = COACH_PERSONAS[nextPersonaId];
    if (!sessionStarted) {
      setStageCard((prev) => ({
        ...prev,
        promptDisplay: `Pick a topic above and tap "Start Lesson" to hear ${nextTeacher.displayName}!`,
        visualHint:
          speechMode === 'patient_turn'
            ? `Take all the time you need — ${nextTeacher.displayName} will always wait patiently for you.`
            : `You can speak freely with ${nextTeacher.displayName} or tap helpful answer cards.`,
      }));
    }
    void onChangeChildTeacherPrefs?.(child.id, nextPersonaId, nextIntonationId);
  }

  function speakWithBrowserFallback(
    text: string,
    lang: CoachingLanguage,
    readingSpeed: ChildProfile['readingSpeed'],
    onEnd?: () => void
  ): boolean {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      return false;
    }
    const clean = text.trim();
    if (!clean) return false;

    try {
      window.speechSynthesis.cancel();
      const teacher = activeTeacherRef.current;
      const intonation = activeIntonationRef.current;
      const utterance = new SpeechSynthesisUtterance(clean);
      const preferredLang =
        lang === 'french'
          ? 'fr-FR'
          : lang === 'spanish'
            ? 'es-ES'
            : lang === 'mandarin'
              ? 'zh-CN'
              : lang === 'swahili'
                ? 'sw-KE'
                : lang === 'arabic'
                  ? 'ar-SA'
                  : intonation.bcp47Locale;
      utterance.lang = preferredLang;
      const baseRate =
        readingSpeed === 'gentle' ? 0.85 : readingSpeed === 'brisk' ? 1.12 : 0.98;
      utterance.rate = Math.min(1.3, Math.max(0.75, baseRate * teacher.voiceRateMultiplier));
      utterance.pitch = teacher.voicePitch;
      const matchedVoice = pickBrowserVoiceForTeacher({
        preferredLang,
        isNigerian: intonation.isNigerian,
        preferFemaleVoice: teacher.preferFemaleVoice,
      });
      if (matchedVoice) utterance.voice = matchedVoice;
      utterance.onend = () => onEnd?.();
      utterance.onerror = () => onEnd?.();
      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      return false;
    }
  }

  function clearAutoMicTimer() {
    pendingAutoMicAfterSpeechRef.current = false;
    if (autoMicTimerRef.current !== null) {
      window.clearTimeout(autoMicTimerRef.current);
      autoMicTimerRef.current = null;
    }
  }

  function scheduleAutoOpenMicIfEligible() {
    if (
      !autoMicEnabledRef.current ||
      speechModeRef.current !== 'patient_turn' ||
      activeStudioStageRef.current !== 'practice' ||
      showSnapModalRef.current ||
      showReadAlongModalRef.current ||
      showBadgeAlbumRef.current
    ) {
      return;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      return;
    }
    if (autoMicTimerRef.current !== null) {
      window.clearTimeout(autoMicTimerRef.current);
    }
    autoMicTimerRef.current = window.setTimeout(() => {
      autoMicTimerRef.current = null;
      if (
        autoMicEnabledRef.current &&
        speechModeRef.current === 'patient_turn' &&
        activeStudioStageRef.current === 'practice' &&
        !showSnapModalRef.current &&
        !showReadAlongModalRef.current &&
        !showBadgeAlbumRef.current &&
        (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive')
      ) {
        void startPatientRecording();
      }
    }, 380);
  }

  function stopMicMeter() {
    if (micMeterRafRef.current !== null) {
      cancelAnimationFrame(micMeterRafRef.current);
      micMeterRafRef.current = null;
    }
    if (micAnalyserCtxRef.current && micAnalyserCtxRef.current.state !== 'closed') {
      void micAnalyserCtxRef.current.close().catch(() => {});
      micAnalyserCtxRef.current = null;
    }
    setMicLevel(0);
  }

  function cleanupAllAudioAndSocket() {
    clearAutoMicTimer();
    if (celebrationTimerRef.current !== null) {
      window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = null;
    }
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speechSynthesis cancel errors
      }
    }
    wavPlayerRef.current?.stop();
    pcmPlayerRef.current?.close();
    pcmPlayerRef.current = new PcmStreamPlayer();
    liveCoachBufferRef.current = '';
    liveChildBufferRef.current = '';
    setStreamingCoachReply('');

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    stopMicMeter();

    if (liveProcessorRef.current) {
      try {
        liveProcessorRef.current.disconnect();
      } catch {
        // ignore
      }
      liveProcessorRef.current = null;
    }

    if (liveInputCtxRef.current && liveInputCtxRef.current.state !== 'closed') {
      void liveInputCtxRef.current.close();
      liveInputCtxRef.current = null;
    }

    if (micStreamRef.current) {
      for (const track of micStreamRef.current.getTracks()) {
        track.stop();
      }
      micStreamRef.current = null;
    }

    if (liveWsRef.current) {
      try {
        liveWsRef.current.close();
      } catch {
        // ignore
      }
      liveWsRef.current = null;
    }
  }

  async function speakTextWithCoachVoice(text: string) {
    if (!text.trim()) return;
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    pcmPlayerRef.current?.resetTurn();
    pcmPlayerRef.current?.setOnDrain(() => {
      setStudioState((prev) => (prev === 'speaking' ? 'idle' : prev));
    });
    setStudioState('speaking');
    setErrorMsg(null);

    let receivedAudio = false;
    let usedBrowserFallback = false;

    try {
      const idToken = await getAuthIdToken();
      const res = await fetch('/api/tutor/speak-stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          childId: child.id,
          text,
          readingSpeed: child.readingSpeed,
          coachPersona: activeTeacherRef.current.id,
          voiceIntonation: activeIntonationRef.current.id,
          coachingLanguage: coachingLanguageRef.current,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (
          res.status === 429 &&
          speakWithBrowserFallback(text, coachingLanguageRef.current, child.readingSpeed, () => {
            setStudioState((prev) => (prev === 'speaking' ? 'idle' : prev));
          })
        ) {
          return;
        }
        throw new Error(data.error || 'Could not generate voice audio.');
      }

      await readSseStream(res, (eventName, payload) => {
        if (eventName === 'audio' && typeof payload.data === 'string') {
          receivedAudio = true;
          try {
            pcmPlayerRef.current?.enqueueBase64Pcm24k(payload.data);
          } catch {
            // ignore client audio decode glitches so UI recovers cleanly
          }
        } else if (eventName === 'ttsWarning') {
          if (
            !receivedAudio &&
            payload.fallbackToBrowserVoice &&
            speakWithBrowserFallback(text, coachingLanguageRef.current, child.readingSpeed, () => {
              setStudioState((prev) => (prev === 'speaking' ? 'idle' : prev));
            })
          ) {
            usedBrowserFallback = true;
          } else if (!usedBrowserFallback && typeof payload.message === 'string') {
            setErrorMsg(payload.message);
          }
        } else if (eventName === 'error' && typeof payload.error === 'string') {
          throw new Error(payload.error);
        }
      });

      if (receivedAudio) {
        pcmPlayerRef.current?.markStreamEnded();
      } else if (!usedBrowserFallback) {
        setStudioState('idle');
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      if (
        speakWithBrowserFallback(text, coachingLanguageRef.current, child.readingSpeed, () => {
          setStudioState((prev) => (prev === 'speaking' ? 'idle' : prev));
        })
      ) {
        return;
      }
      setStudioState('idle');
      setErrorMsg(err instanceof Error ? err.message : 'Audio read-aloud paused.');
    }
  }

  async function runPatientTurn(
    studentInput?: string,
    audioPayload?: { audioBase64: string; mimeType: string },
    overrideMasteryCheck?: boolean
  ) {
    setErrorMsg(null);
    setStreamingCoachReply('');
    setStudioState('thinking');
    clearAutoMicTimer();

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    pendingAutoMicAfterSpeechRef.current =
      autoMicEnabledRef.current &&
      speechModeRef.current === 'patient_turn' &&
      activeStudioStageRef.current === 'practice';

    pcmPlayerRef.current?.resetTurn();
    pcmPlayerRef.current?.setOnDrain(() => {
      setStudioState((prev) => (prev === 'speaking' ? 'idle' : prev));
      if (pendingAutoMicAfterSpeechRef.current) {
        pendingAutoMicAfterSpeechRef.current = false;
        scheduleAutoOpenMicIfEligible();
      }
    });

    let nextMessages = [...messages];
    if (studentInput) {
      childTurnsCountRef.current += 1;
      const childEntry: TutorTurnMessage = {
        id: `m_${Date.now()}_c`,
        speaker: 'child',
        text: studentInput,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      nextMessages = [...nextMessages, childEntry];
      setMessages(nextMessages);
    }

    try {
      const idToken = await getAuthIdToken();
      const childLevelBand = inferLevelBandFromChild(child);
      const activeUnit = findCurriculumUnit(selectedSubject, selectedTopic, childLevelBand);
      const effectiveMasteryCheck =
        overrideMasteryCheck !== undefined ? overrideMasteryCheck : isMasteryCheck;
      const res = await fetch('/api/tutor/respond-stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          childId: child.id,
          speechMode,
          subject: selectedSubject,
          topic: selectedTopic,
          coachingLanguage,
          curriculumFramework,
          coachPersona: activeTeacherRef.current.id,
          voiceIntonation: activeIntonationRef.current.id,
          curriculumUnit: activeUnit,
          unitId: activeUnit?.id,
          isMasteryCheck: effectiveMasteryCheck,
          history: nextMessages,
          studentInput,
          audioBase64: audioPayload?.audioBase64,
          mimeType: audioPayload?.mimeType,
          stepNumber: Math.floor(nextMessages.length / 2) + 1,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          errData.error || `${activeTeacherRef.current.displayName} could not respond right now.`
        );
      }

      let receivedTurn = false;
      let receivedAudio = false;
      let turnCoachReply = '';
      let streamingTextBuffer = '';
      let ttsFallbackRequested = false;
      let ttsWarningMessage: string | null = null;
      let usedBrowserFallback = false;

      const tryBrowserFallback = () => {
        if (receivedAudio || usedBrowserFallback) return;
        const replyToSpeak = (turnCoachReply || streamingTextBuffer).trim();
        if (!replyToSpeak) return;
        usedBrowserFallback = speakWithBrowserFallback(
          replyToSpeak,
          coachingLanguageRef.current,
          child.readingSpeed,
          () => {
            setStudioState((prev) => (prev === 'speaking' ? 'idle' : prev));
            if (pendingAutoMicAfterSpeechRef.current) {
              pendingAutoMicAfterSpeechRef.current = false;
              scheduleAutoOpenMicIfEligible();
            }
          }
        );
      };

      await readSseStream(res, (eventName, payload) => {
        if (eventName === 'transcript' && typeof payload.text === 'string') {
          childTurnsCountRef.current += 1;
          const childEntry: TutorTurnMessage = {
            id: `m_${Date.now()}_v`,
            speaker: 'child',
            text: payload.text,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          };
          setMessages((prev) => [...prev, childEntry]);
        } else if (eventName === 'replyDelta' && typeof payload.delta === 'string') {
          streamingTextBuffer += payload.delta;
          setStreamingCoachReply((prev) => prev + payload.delta);
          setSessionStarted(true);
          setStudioState('speaking');
        } else if (eventName === 'turn') {
          receivedTurn = true;
          setStreamingCoachReply('');
          const data = payload as unknown as TutorTurnResponse;
          turnCoachReply = data.coachReply || streamingTextBuffer;
          if (data.stageCard) {
            setStageCard(data.stageCard);
          }
          if (data.earnedStar) {
            sessionStarsRef.current += 1;
            setSessionStars(sessionStarsRef.current);
          }
          if (data.masteryCheck?.assessed) {
            if (data.masteryCheck.receiptToken) {
              masteryReceiptsRef.current.push(data.masteryCheck.receiptToken);
            }
            masteryTotalRef.current += 1;
            masteryScoreSumRef.current += data.masteryCheck.score;
            if (data.masteryCheck.objectiveMet) {
              masteryPassedRef.current += 1;
            }
            setMasteryTotal(masteryTotalRef.current);
            setMasteryPassed(masteryPassedRef.current);
          }

          const coachEntry: TutorTurnMessage = {
            id: `m_${Date.now()}_t`,
            speaker: 'coach',
            text: data.coachReply,
            feedbackTone: data.feedbackTone,
            feedbackLabel: data.feedbackLabel,
            masteryCheck: data.masteryCheck,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          };
          setMessages((prev) => [...prev, coachEntry]);
          setSessionStarted(true);
          if (childTurnsCountRef.current >= 2) {
            setLearningCompleted(true);
          }
          setStudioState('speaking');
          evaluateAndGrantBadges();
          if (ttsFallbackRequested) {
            tryBrowserFallback();
          }
        } else if (eventName === 'audio' && typeof payload.data === 'string') {
          receivedAudio = true;
          setStudioState('speaking');
          try {
            pcmPlayerRef.current?.enqueueBase64Pcm24k(payload.data);
          } catch {
            // keep text lesson flowing even if browser audio playback is blocked
          }
        } else if (eventName === 'ttsWarning') {
          ttsFallbackRequested = Boolean(payload.fallbackToBrowserVoice);
          ttsWarningMessage =
            typeof payload.message === 'string' ? payload.message : null;
          if (ttsFallbackRequested) {
            tryBrowserFallback();
          }
          if (!usedBrowserFallback && !ttsFallbackRequested && ttsWarningMessage) {
            setErrorMsg(ttsWarningMessage);
          }
        } else if (eventName === 'error' && typeof payload.error === 'string') {
          throw new Error(payload.error);
        }
      });

      if (receivedAudio) {
        pcmPlayerRef.current?.markStreamEnded();
      } else if (!usedBrowserFallback) {
        if (ttsFallbackRequested && ttsWarningMessage) {
          setErrorMsg(ttsWarningMessage);
        }
        setStudioState('idle');
        if (receivedTurn && pendingAutoMicAfterSpeechRef.current) {
          pendingAutoMicAfterSpeechRef.current = false;
          scheduleAutoOpenMicIfEligible();
        }
      }
    } catch (err) {
      pendingAutoMicAfterSpeechRef.current = false;
      if ((err as Error)?.name === 'AbortError') return;
      setStreamingCoachReply('');
      setStudioState('idle');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : `Unable to reach ${activeTeacherRef.current.displayName}.`
      );
    }
  }

  async function startPatientRecording() {
    setErrorMsg(null);
    wavPlayerRef.current?.stop();
    pcmPlayerRef.current?.interrupt();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stopMicMeter();
        for (const track of stream.getTracks()) {
          track.stop();
        }
        micStreamRef.current = null;

        const recordedType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(recordedChunksRef.current, {
          type: recordedType,
        });

        if (blob.size < 400) {
          setStudioState('idle');
          setErrorMsg('We did not catch any sound — try speaking a little closer or tap a card.');
          return;
        }

        setStudioState('thinking');
        try {
          const base64 = await blobToBase64(blob);

          // If learner is answering a Single Socratic Check, transcribe & match to choices
          if (activeCuratedQuestionRef.current) {
            const idToken = await getAuthIdToken();
            const transcribeRes = await fetch('/api/tutor/transcribe', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
              },
              body: JSON.stringify({
                childId: child.id,
                childName: child.name,
                subject: selectedSubjectRef.current,
                topic: selectedTopicRef.current,
                coachingLanguage: coachingLanguageRef.current,
                audioBase64: base64,
                mimeType: recordedType,
              }),
            });
            const tData = (await transcribeRes.json().catch(() => ({}))) as {
              text?: string;
              error?: string;
            };
            const spoken = (tData.text ?? '').trim();
            if (!transcribeRes.ok || !spoken) {
              setStudioState('idle');
              setErrorMsg(
                tData.error || 'We did not catch any words — try speaking clearly or tap a card.'
              );
              return;
            }
            const matched = matchSpokenAnswerToChoice(spoken, stageChoicesRef.current);
            await handleStudentTextOrChoice(matched?.matchedChoice || spoken);
            return;
          }

          await runPatientTurn(undefined, {
            audioBase64: base64,
            mimeType: recordedType,
          });
        } catch (err) {
          setStudioState('idle');
          setErrorMsg(err instanceof Error ? err.message : 'Audio upload failed.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setStudioState('listening');

      // Live microphone volume meter & optional pause-respecting Auto-Stop
      try {
        const meterCtx = new AudioContext();
        micAnalyserCtxRef.current = meterCtx;
        const meterSource = meterCtx.createMediaStreamSource(stream);
        const analyser = meterCtx.createAnalyser();
        analyser.fftSize = 256;
        meterSource.connect(analyser);
        const bins = new Uint8Array(analyser.frequencyBinCount);
        let speechDetected = false;
        let silenceStartedAt: number | null = null;
        const speechThreshold = 14;

        const tickMeter = () => {
          if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') {
            stopMicMeter();
            return;
          }
          analyser.getByteTimeDomainData(bins);
          let sumSq = 0;
          for (let i = 0; i < bins.length; i++) {
            const centered = (bins[i] - 128) / 128;
            sumSq += centered * centered;
          }
          const rms = Math.sqrt(sumSq / bins.length);
          const level = Math.min(100, Math.round(rms * 380));
          setMicLevel(level);

          if (autoStopOnPauseRef.current) {
            if (level >= speechThreshold) {
              speechDetected = true;
              silenceStartedAt = null;
            } else if (speechDetected) {
              const now = performance.now();
              if (silenceStartedAt === null) {
                silenceStartedAt = now;
              } else if (now - silenceStartedAt >= pauseToleranceMsRef.current) {
                stopPatientRecording();
                return;
              }
            }
          }

          micMeterRafRef.current = requestAnimationFrame(tickMeter);
        };
        micMeterRafRef.current = requestAnimationFrame(tickMeter);
      } catch {
        // Ignore AudioContext availability issues; recording still works
      }
    } catch {
      stopMicMeter();
      setStudioState('idle');
      setErrorMsg(
        'Microphone access was blocked. Allow microphone permission or tap/type an answer below.'
      );
    }
  }

  function stopPatientRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  }

  async function startLiveVoiceSession() {
    setErrorMsg(null);
    cleanupAllAudioAndSocket();
    setStudioState('thinking');

    try {
      const idToken = await getAuthIdToken();
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Microphone access is unavailable here. Switch to Patient Voice or type your answer below.'
        );
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live`);
      liveWsRef.current = ws;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      liveInputCtxRef.current = inputCtx;
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume().catch(() => {
          // ignore autoplay restriction
        });
      }
      const source = inputCtx.createMediaStreamSource(stream);
      let captureAttached = false;
      if (inputCtx.audioWorklet) {
        try {
          await inputCtx.audioWorklet.addModule('/pcm-capture-processor.js');
          const workletNode = new AudioWorkletNode(inputCtx, 'pcm-capture-processor');
          workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
            if (micMutedRef.current) return;
            if (liveWsRef.current?.readyState !== WebSocket.OPEN) return;
            const floatData = event.data;
            if (!floatData || floatData.length === 0) return;
            const base64 = float32ToBase64Pcm16(floatData);
            liveWsRef.current.send(JSON.stringify({ type: 'audio', data: base64 }));
          };
          source.connect(workletNode);
          liveProcessorRef.current = workletNode;
          captureAttached = true;
        } catch {
          // Fall back to ScriptProcessorNode below if AudioWorklet cannot load
        }
      }

      if (!captureAttached) {
        const processor = inputCtx.createScriptProcessor(2048, 1, 1);
        liveProcessorRef.current = processor;
        source.connect(processor);
        processor.connect(inputCtx.destination);
        processor.onaudioprocess = (e) => {
          if (micMutedRef.current) return;
          if (liveWsRef.current?.readyState !== WebSocket.OPEN) return;
          const floatData = e.inputBuffer.getChannelData(0);
          const base64 = float32ToBase64Pcm16(floatData);
          liveWsRef.current.send(JSON.stringify({ type: 'audio', data: base64 }));
        };
      }

      let receivedReady = false;
      let receivedWsError = false;

      ws.onopen = () => {
        const band = inferLevelBandFromChild(child);
        const unit = findCurriculumUnit(selectedSubject, selectedTopic, band);
        ws.send(
          JSON.stringify({
            type: 'init',
            idToken,
            childId: child.id,
            subject: selectedSubject,
            topic: selectedTopic,
            coachingLanguage,
            curriculumFramework,
            coachPersona: activeTeacherRef.current.id,
            voiceIntonation: activeIntonationRef.current.id,
            curriculumUnit: unit,
            isMasteryCheck,
          })
        );
      };

      ws.onmessage = (event) => {
        let msg: {
          type: string;
          data?: string;
          text?: string;
          message?: string;
          stageCard?: StageCard;
        };
        try {
          msg = JSON.parse(event.data) as typeof msg;
        } catch {
          return;
        }

        if (msg.type === 'ready') {
          receivedReady = true;
          setSessionStarted(true);
          setStudioState('live_connected');
        } else if (msg.type === 'audio' && msg.data) {
          setStudioState('speaking');
          try {
            pcmPlayerRef.current?.enqueueBase64Pcm24k(msg.data);
          } catch {
            // keep live transcript active even if playback is blocked
          }
        } else if (msg.type === 'inputTranscript' && msg.text) {
          liveChildBufferRef.current += msg.text;
          setLiveChildCaption(liveChildBufferRef.current);
        } else if (msg.type === 'outputTranscript' && msg.text) {
          liveCoachBufferRef.current += msg.text;
          setLiveCoachCaption(liveCoachBufferRef.current);
        } else if (msg.type === 'stageCard' && msg.stageCard) {
          setStageCard({
            title: msg.stageCard.title || selectedTopic,
            promptDisplay: msg.stageCard.promptDisplay || '',
            visualHint: msg.stageCard.visualHint || '',
            choices: Array.isArray(msg.stageCard.choices) ? msg.stageCard.choices : [],
            stepLabel: msg.stageCard.stepLabel || 'Live Practice',
          });
        } else if (msg.type === 'interrupted') {
          pcmPlayerRef.current?.interrupt();
          setStudioState('live_connected');
        } else if (msg.type === 'turnComplete') {
          const childText = liveChildBufferRef.current.trim();
          const coachText = liveCoachBufferRef.current.trim();
          liveChildBufferRef.current = '';
          liveCoachBufferRef.current = '';
          setLiveChildCaption('');
          setLiveCoachCaption('');

          const additions: TutorTurnMessage[] = [];
          const nowLabel = new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });
          if (childText) {
            childTurnsCountRef.current += 1;
            sessionStarsRef.current += 1;
            additions.push({
              id: `lc_${Date.now()}`,
              speaker: 'child',
              text: childText,
              timestamp: nowLabel,
            });
            setSessionStars(sessionStarsRef.current);
          }
          if (coachText) {
            additions.push({
              id: `lt_${Date.now() + 1}`,
              speaker: 'coach',
              text: coachText,
              feedbackTone: 'encourage',
              feedbackLabel: 'Live Voice Coach',
              timestamp: nowLabel,
            });
          }
          if (additions.length > 0) {
            setMessages((prev) => [...prev, ...additions]);
          }
          evaluateAndGrantBadges();
          setStudioState('live_connected');
        } else if (msg.type === 'error') {
          receivedWsError = true;
          setErrorMsg(msg.message || 'Live voice connection encountered an issue.');
          setStudioState('idle');
        } else if (msg.type === 'closed') {
          setStudioState('idle');
        }
      };

      ws.onerror = () => {
        receivedWsError = true;
        setErrorMsg(
          'Could not establish live voice stream. Switching to Patient Voice works anytime!'
        );
        setStudioState('idle');
      };

      ws.onclose = () => {
        if (!receivedReady && !receivedWsError) {
          setErrorMsg(
            'Live voice connection closed before starting. You can switch to Patient Voice or try again.'
          );
        }
        setStudioState((prev) => (prev === 'thinking' || prev === 'live_connected' ? 'idle' : prev));
      };
    } catch (err) {
      cleanupAllAudioAndSocket();
      setStudioState('idle');
      const rawMsg = err instanceof Error ? err.message : '';
      const isPermissionOrMicErr =
        (err as { name?: string })?.name === 'NotAllowedError' ||
        (err as { name?: string })?.name === 'NotFoundError' ||
        (err as { name?: string })?.name === 'NotReadableError';
      setErrorMsg(
        isPermissionOrMicErr || !rawMsg
          ? 'Microphone access is needed for live voice. You can also switch to Patient Voice or tap answer cards.'
          : rawMsg
      );
    }
  }

  function stopLiveVoiceSession() {
    cleanupAllAudioAndSocket();
    setStudioState('idle');
  }

  function handleSelectLanguage(lang: CoachingLanguage) {
    if (liveWsRef.current) {
      stopLiveVoiceSession();
      setSessionStarted(false);
    }
    setCoachingLanguage(lang);
    setSavedSummary(null);

    if (lang !== 'english') {
      const langOpt = COACHING_LANGUAGE_OPTIONS.find((opt) => opt.id === lang);
      const langGroup = langOpt
        ? suggestions.find((s) => s.subject === langOpt.subjectName)
        : undefined;
      if (langGroup && selectedSubject !== langGroup.subject) {
        setSelectedSubject(langGroup.subject);
        setSelectedTopic(langGroup.topics[0]);
      }
    } else if (
      COACHING_LANGUAGE_OPTIONS.some(
        (opt) => opt.id !== 'english' && opt.subjectName === selectedSubject
      )
    ) {
      setSelectedSubject(suggestions[0].subject);
      setSelectedTopic(suggestions[0].topics[0]);
    }
  }

  function handleStartLesson() {
    setSavedSummary(null);
    if (speechMode === 'live_conversation') {
      void startLiveVoiceSession();
    } else {
      void runPatientTurn();
    }
  }

  async function handleStudentTextOrChoice(answerText: string) {
    const clean = answerText.trim();
    if (!clean) return;
    setTextDraft('');
    setErrorMsg(null);
    setTimerSecondsLeft(null);

    const curatedCtx = activeCuratedQuestionRef.current;
    if (curatedCtx) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const unit = CURRICULUM_CATALOG.find((u) => u.id === curatedCtx.unitId);
        const question = unit?.assessmentQuestions.find((q) => q.id === curatedCtx.questionId);
        if (question) {
          const { attempt, localFeedback } = queueOfflineAttempt({
            childId: child.id,
            unitId: curatedCtx.unitId,
            question,
            submittedAnswer: clean,
          });
          activeCuratedQuestionRef.current = null;
          masteryTotalRef.current += 1;
          if (attempt.correct) masteryPassedRef.current += 1;
          setMasteryTotal(masteryTotalRef.current);
          setMasteryPassed(masteryPassedRef.current);
          setMessages((prev) => [
            ...prev,
            {
              id: `off_c_${Date.now()}`,
              speaker: 'child',
              text: clean,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
            {
              id: `off_t_${Date.now() + 1}`,
              speaker: 'coach',
              text: localFeedback,
              feedbackTone: attempt.correct ? 'celebrate' : 'guide',
              feedbackLabel: 'Offline Practice Check',
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ]);
          setOfflinePackStatusMsg('Offline answer queued — will sync automatically when online.');
          return;
        }
      }

      setStudioState('thinking');
      try {
        const idToken = await getAuthIdToken();
        const assessRes = await fetch('/api/tutor/assess', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            childId: child.id,
            unitId: curatedCtx.unitId,
            questionId: curatedCtx.questionId,
            submittedAnswer: clean,
          }),
        });

        const assessData = (await assessRes.json().catch(() => ({}))) as {
          error?: string;
          masteryCheck?: {
            assessed: boolean;
            objectiveMet: boolean;
            score: number;
            receiptToken?: string;
          };
        };

        if (!assessRes.ok || !assessData.masteryCheck?.assessed) {
          throw new Error(assessData.error || 'Could not verify mastery check answer.');
        }

        activeCuratedQuestionRef.current = null;
        if (assessData.masteryCheck.receiptToken) {
          masteryReceiptsRef.current.push(assessData.masteryCheck.receiptToken);
        }
        masteryTotalRef.current += 1;
        masteryScoreSumRef.current += assessData.masteryCheck.score;
        if (assessData.masteryCheck.objectiveMet) {
          masteryPassedRef.current += 1;
        }
        setMasteryTotal(masteryTotalRef.current);
        setMasteryPassed(masteryPassedRef.current);
      } catch (err) {
        setStudioState('idle');
        setErrorMsg(err instanceof Error ? err.message : 'Unable to grade mastery check.');
        return;
      }
    }

    if (
      speechMode === 'live_conversation' &&
      liveWsRef.current?.readyState === WebSocket.OPEN
    ) {
      childTurnsCountRef.current += 1;
      sessionStarsRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `mc_${Date.now()}`,
          speaker: 'child',
          text: clean,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setSessionStars(sessionStarsRef.current);
      evaluateAndGrantBadges();
      liveWsRef.current.send(JSON.stringify({ type: 'text', text: clean }));
      return;
    }

    await runPatientTurn(clean, undefined, curatedCtx ? false : undefined);
  }

  function handleTextSubmit(e: FormEvent) {
    e.preventDefault();
    void handleStudentTextOrChoice(textDraft);
  }

  function handleApplyCustomTopic(e: FormEvent) {
    e.preventDefault();
    if (!customTopic.trim()) return;
    setSelectedTopic(customTopic.trim());
    setCustomTopic('');
    setMessages([]);
    childTurnsCountRef.current = 0;
    sessionStarsRef.current = 0;
    masteryPassedRef.current = 0;
    masteryTotalRef.current = 0;
    masteryScoreSumRef.current = 0;
    masteryReceiptsRef.current = [];
    activeCuratedQuestionRef.current = null;
    seenCuratedIdsRef.current = [];
    setSessionStars(0);
    setMasteryPassed(0);
    setMasteryTotal(0);
    setCuratedQuestionIdx(0);
    setTimerSecondsLeft(null);
    setShowMasteryQuizPanel(false);
    setPictureCacheStatus(null);
    setSessionStarted(false);
    setSavedSummary(null);
  }

  function switchToStage(targetStage: 'story' | 'practice' | 'quiz', bypassGate = false) {
    clearAutoMicTimer();
    if (targetStage === 'quiz') {
      if (!bypassGate && !learningCompleted) {
        setQuizGateNotice(
          `Let ${activeTeacher.displayName} teach first! Finish the Story & Concept steps (or talk together for 2 turns) to unlock Quiz Time.`
        );
        return;
      }
      setQuizGateNotice(null);
      setIsMasteryCheck(true);
      setActiveStudioStage('quiz');
      if (activeCurriculumUnit && activeCurriculumUnit.assessmentQuestions.length > 0) {
        setShowMasteryQuizPanel(true);
      }
      return;
    }

    setQuizGateNotice(null);
    if (targetStage === 'practice') {
      setLearningCompleted(true);
      setIsMasteryCheck(false);
      setShowMasteryQuizPanel(false);
      setActiveStudioStage('practice');
      triggerCelebrationBanner(
        `Awesome job exploring the story! Now practice with ${activeTeacher.displayName}.`,
        'step'
      );
      evaluateAndGrantBadges({ completedLessonStep: true });
      if (!sessionStarted) {
        handleStartLesson();
      }
      return;
    }

    setIsMasteryCheck(false);
    setShowMasteryQuizPanel(false);
    setActiveStudioStage('story');
  }

  function handleAttemptQuizAction(action: () => void) {
    if (!learningCompleted) {
      setQuizGateNotice(
        `Let ${activeTeacher.displayName} teach first! Finish the interactive lesson steps (or chat for 2 turns) to unlock Quiz Time.`
      );
      return;
    }
    setQuizGateNotice(null);
    action();
  }

  function handleLoadCuratedQuestion(bypassLearningGate = false) {
    if (!activeCurriculumUnit || activeCurriculumUnit.assessmentQuestions.length === 0) return;
    if (!bypassLearningGate && !learningCompleted) {
      setQuizGateNotice(
        `Let ${activeTeacher.displayName} teach first! Complete the interactive lesson steps or talk together before starting Quiz Time.`
      );
      return;
    }
    setQuizGateNotice(null);
    const questions = activeCurriculumUnit.assessmentQuestions;
    const q = pickNextUnitQuestion(activeCurriculumUnit, seenCuratedIdsRef.current) ?? questions[0];
    if (!seenCuratedIdsRef.current.includes(q.id)) {
      seenCuratedIdsRef.current.push(q.id);
    } else if (seenCuratedIdsRef.current.length >= questions.length) {
      seenCuratedIdsRef.current = [q.id];
    }
    activeCuratedQuestionRef.current = {
      unitId: activeCurriculumUnit.id,
      questionId: q.id,
    };
    setErrorMsg(null);
    setCuratedQuestionIdx((prev) => prev + 1);
    setIsMasteryCheck(true);
    setShowMasteryQuizPanel(false);
    setActiveStudioStage('quiz');
    setSessionStarted(true);
    if (deskMode === 'exam_desk' && timedCheckEnabled) {
      setTimerSecondsLeft(60);
    }
    setStageCard({
      title: `${activeCurriculumUnit.topic} (${activeCurriculumUnit.term})`,
      promptDisplay: q.prompt,
      visualHint: activeCurriculumUnit.lessonContent.overview,
      choices: q.choices,
      stepLabel: `Mastery Check ${(curatedQuestionIdx % questions.length) + 1}/${questions.length}`,
    });
  }

  function handleApplyHomeworkScan(scan: HomeworkScanResponse) {
    setSelectedSubject(scan.detectedSubject || selectedSubject);
    setSelectedTopic(scan.detectedTopic || selectedTopic);
    setSessionStarted(true);
    setSavedSummary(null);
    setErrorMsg(null);
    setStageCard({
      title: `Homework Coach · ${scan.detectedTopic}`,
      promptDisplay: scan.firstSocraticQuestion,
      visualHint: scan.gentleDiagnosis,
      choices: scan.visualChoices.length > 0 ? scan.visualChoices : [],
      stepLabel: 'Snap & Coach',
    });
    const coachText = `${scan.studentWorkObservation} ${scan.gentleDiagnosis} ${scan.firstSocraticQuestion}`.trim();
    setMessages((prev) => [
      ...prev,
      {
        id: `scan_${Date.now()}`,
        speaker: 'coach',
        text: coachText,
        feedbackTone: 'guide',
        feedbackLabel: 'Snap & Coach',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    speakQuickPrompt(scan.firstSocraticQuestion);
  }

  function handleTakeABreath() {
    cleanupAllAudioAndSocket();
    setStudioState('idle');
    setErrorMsg(null);
    setStageCard((prev) => ({
      title: 'Calm Break · Zero Penalty',
      promptDisplay: `Take a quiet breath, ${child.name}. Whenever you are ready, we can continue or skip to another topic.`,
      visualHint:
        'Your effort stars and progress are completely safe. Tap any choice, speak, or switch subjects anytime.',
      choices: prev.choices,
      stepLabel: 'Pause & Breathe',
    }));
  }

  async function handleFinishAndSave() {
    cleanupAllAudioAndSocket();
    setStudioState('idle');
    setSavingSession(true);
    setErrorMsg(null);

    try {
      const idToken = await getAuthIdToken();
      const levelBand = inferLevelBandFromChild(child);
      const matchedUnit = findCurriculumUnit(selectedSubject, selectedTopic, levelBand);

      const completeRes = await fetch('/api/tutor/sessions/complete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          childId: child.id,
          subject: selectedSubject,
          topic: selectedTopic,
          unitId: matchedUnit?.id,
          receiptTokens: masteryReceiptsRef.current,
          transcript: messages,
          effortStars: Math.max(1, sessionStars),
          coachPersona: activeTeacherRef.current.id,
        }),
      });

      const completeData = (await completeRes.json().catch(() => ({}))) as {
        error?: string;
        highlightSummary?: string;
        nextStepTip?: string;
        starsAwarded?: number;
        mastery?: {
          masteryStatus: MasteryStatus;
          masteryScore?: number;
          assessmentPassedCount: number;
          assessmentTotalCount: number;
          curriculumUnitId?: string;
          curriculumVersion: string;
          curriculumSource: string;
          masteryAttestation?: string;
        };
      };

      if (!completeRes.ok || !completeData.mastery) {
        throw new Error(
          completeData.error || 'Could not verify session assessment results on server.'
        );
      }

      const highlightSummary =
        completeData.highlightSummary ||
        `${child.name} practiced ${selectedTopic} with ${activeTeacherRef.current.displayName}.`;
      const nextStepTip =
        completeData.nextStepTip || `Continue exploring ${selectedSubject} next session.`;
      const starsAwarded = Math.max(sessionStars, completeData.starsAwarded || 1);

      const finalBadgeIds = evaluateAndGrantBadges({
        isFinishing: true,
        overrideStars: starsAwarded,
      });

      const saved = await onSaveSession({
        child,
        subject: selectedSubject,
        topic: selectedTopic,
        coachingLanguage,
        mode: speechMode,
        turnsCount: messages.length,
        starsAwarded,
        effortStars: sessionStars,
        curriculumUnitId: completeData.mastery.curriculumUnitId ?? matchedUnit?.id,
        curriculumVersion: completeData.mastery.curriculumVersion ?? CURRICULUM_CATALOG_VERSION,
        curriculumSource: completeData.mastery.curriculumSource ?? CURRICULUM_SOURCE,
        levelBand,
        masteryStatus: completeData.mastery.masteryStatus,
        ...(typeof completeData.mastery.masteryScore === 'number'
          ? { masteryScore: completeData.mastery.masteryScore }
          : {}),
        assessmentPassedCount: completeData.mastery.assessmentPassedCount,
        assessmentTotalCount: completeData.mastery.assessmentTotalCount,
        ...(completeData.mastery.masteryAttestation
          ? { masteryAttestation: completeData.mastery.masteryAttestation }
          : {}),
        highlightSummary,
        nextStepTip,
        earnedBadges: finalBadgeIds,
      });

      setSavedSummary(saved);
      triggerCelebrationBanner(
        `Hooray, ${child.name}! Lesson saved with +${starsAwarded} stars!`,
        'celebrate'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save session progress.');
    } finally {
      setSavingSession(false);
    }
  }

  const latestCoachMessage = [...messages].reverse().find((m) => m.speaker === 'coach');
  const isHighVisual = child.visualSupportLevel === 'high_visual';
  const childLevelBand = inferLevelBandFromChild(child);
  const activeCurriculumUnit = findCurriculumUnit(selectedSubject, selectedTopic, childLevelBand);
  const bandCatalogUnits = getCatalogUnitsForBand(childLevelBand);
  const currentSubjectTopics =
    suggestions.find((s) => s.subject === selectedSubject)?.topics ??
    bandCatalogUnits.filter((u) => u.subject === selectedSubject).map((u) => u.topic);
  const resolvedTopics =
    currentSubjectTopics.length > 0 ? currentSubjectTopics : suggestions[0].topics;
  const lessonMedia = resolveLessonMedia(
    selectedSubject,
    selectedTopic,
    coachingLanguage,
    activeTeacher.displayName
  );
  const hasVideoLesson = Boolean(lessonMedia.videoScenes && lessonMedia.videoScenes.length > 0);

  function speakQuickPrompt(spokenText: string) {
    if (!spokenText.trim()) return;
    if (
      !speakWithBrowserFallback(spokenText, coachingLanguageRef.current, child.readingSpeed)
    ) {
      void speakTextWithCoachVoice(spokenText);
    }
  }

  async function speakMediaCueWithCache(itemId: string, spokenText: string) {
    if (!spokenText.trim()) return;
    wavPlayerRef.current?.stop();
    const cached = await getOrFetchTeacherAudio({
      itemId,
      text: spokenText,
      readingSpeed: child.readingSpeed,
      coachPersona: activeTeacher.id,
      voiceIntonation: activeIntonation.id,
      coachingLanguage,
      childId: child.id,
    });
    if (cached.audioBase64 && wavPlayerRef.current) {
      await wavPlayerRef.current.playBase64Wav(cached.audioBase64);
      return;
    }
    speakQuickPrompt(spokenText);
  }

  async function handlePrecachePictureAndBilingualAudio() {
    if (precachingPictureAudio) return;
    setPrecachingPictureAudio(true);
    setPictureCacheStatus(null);
    try {
      const items = buildMediaBundleAudioItems(lessonMedia);
      const prog = await precacheTeacherAudioBatch({
        items,
        readingSpeed: child.readingSpeed,
        coachPersona: activeTeacher.id,
        voiceIntonation: activeIntonation.id,
        coachingLanguage,
        childId: child.id,
      });
      const cached = prog.alreadyCached + prog.newlyCached;
      setPictureCacheStatus(
        prog.skippedDueToLimit
          ? `Cached ${cached}/${prog.total} clips. Cloud voice paused briefly to protect quota.`
          : `Saved ${cached}/${prog.total} story & flashcard clips in ${activeTeacher.displayName}'s voice.`
      );
    } finally {
      setPrecachingPictureAudio(false);
    }
  }

  const stateBadge =
    studioState === 'listening'
      ? {
          label:
            speechMode === 'patient_turn'
              ? 'Listening patiently — tap Done when finished'
              : 'Microphone listening',
          color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
          icon: <Mic className="w-4 h-4" aria-hidden="true" />,
        }
      : studioState === 'speaking'
        ? {
            label: `${activeTeacher.displayName} is speaking`,
            color: 'text-sky-700 bg-sky-50 border-sky-200',
            icon: <Volume2 className="w-4 h-4" aria-hidden="true" />,
          }
        : studioState === 'thinking'
          ? {
              label: `${activeTeacher.displayName} is preparing...`,
              color: 'text-amber-700 bg-amber-50 border-amber-200',
              icon: <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />,
            }
          : studioState === 'live_connected'
            ? {
                label: micMuted ? 'Live connected (mic muted)' : 'Live voice connected — speak anytime',
                color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
                icon: <Radio className="w-4 h-4" aria-hidden="true" />,
              }
            : {
                label: sessionStarted ? 'Ready for your answer' : 'Studio desk ready',
                color: 'text-slate-700 bg-slate-50 border-slate-200',
                icon: <Sparkles className="w-4 h-4 text-sky-600" aria-hidden="true" />,
              };

  return (
    <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      {/* Student Studio Header Bar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              cleanupAllAudioAndSocket();
              onBackToLauncher();
            }}
            className="w-11 h-11 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
            aria-label="Back to Family Studio"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <ChildAvatar avatarKey={child.avatarKey} name={child.name} className="w-14 h-14" />

          <div className="min-w-0 space-y-0.5">
            <h1 className="font-display text-2xl font-bold text-slate-900 truncate">
              {child.name}&apos;s Coaching Desk
            </h1>
            <p className="text-xs font-medium text-slate-600">
              Age <span className="font-mono-num">{child.age}</span>{' '}
              <span aria-hidden="true">·</span> {formatClassLevel(child, labelMode)}{' '}
              <span aria-hidden="true">·</span> {child.learningTrack}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Curriculum Language Selector (8 languages) */}
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 rounded-xl text-xs font-medium text-slate-700">
            <Languages className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <select
              aria-label="Lesson language"
              value={coachingLanguage}
              onChange={(e) => handleSelectLanguage(e.target.value as CoachingLanguage)}
              className="bg-transparent font-semibold text-slate-800 focus:outline-none cursor-pointer"
            >
              {COACHING_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} ({opt.nativeGreeting})
                </option>
              ))}
            </select>
          </label>

          {/* Morphing Desk Selector */}
          <div
            role="group"
            aria-label="Studio desk mode"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            {(
              [
                { id: 'play_desk', label: 'Play' },
                { id: 'focus_desk', label: 'Focus' },
                { id: 'exam_desk', label: 'Exam' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDeskMode(opt.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  deskMode === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Voice Mode Selector */}
          <div
            role="group"
            aria-label="Voice mode"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            <button
              type="button"
              onClick={() => {
                stopLiveVoiceSession();
                setSpeechMode('patient_turn');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                speechMode === 'patient_turn'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Patient Voice
            </button>
            <button
              type="button"
              onClick={() => {
                cleanupAllAudioAndSocket();
                setStudioState('idle');
                setSpeechMode('live_conversation');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                speechMode === 'live_conversation'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Live Voice
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowBadgeAlbum(true)}
            className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Award className="w-4 h-4 text-amber-600" aria-hidden="true" />
            <span>Badge Album ({knownBadgeIds.length})</span>
          </button>

          <button
            type="button"
            disabled={savingSession || (messages.length === 0 && masteryTotal === 0)}
            onClick={handleFinishAndSave}
            className={`px-4 py-2.5 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 ${
              messages.length === 0 && masteryTotal === 0
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
            }`}
          >
            {savingSession ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Save &amp; Finish</span>
          </button>
        </div>
      </section>

      {/* Topic Selector Strip */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {suggestions.map((group) => (
              <button
                key={group.subject}
                type="button"
                onClick={() => {
                  setSelectedSubject(group.subject);
                  setSelectedTopic(group.topics[0]);
                  setSavedSummary(null);
                  const langOpt = COACHING_LANGUAGE_OPTIONS.find(
                    (opt) => opt.id !== 'english' && opt.subjectName === group.subject
                  );
                  if (langOpt) {
                    setCoachingLanguage(langOpt.id);
                  } else if (coachingLanguage !== 'english') {
                    setCoachingLanguage('english');
                  }
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedSubject === group.subject
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {group.subject}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSnapModal(true)}
              className="px-3 py-2 text-xs font-semibold bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
              <span>Snap &amp; Coach</span>
            </button>

            <button
              type="button"
              onClick={() => setShowReadAlongModal(true)}
              className="px-3 py-2 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>Read Along</span>
            </button>

            <form onSubmit={handleApplyCustomTopic} className="flex items-center gap-2">
              <input
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="Or type any homework topic..."
                className="px-3 py-2 text-xs bg-[#FAFBFD] border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500 w-48"
              />
              <button
                type="submit"
                className="px-3 py-2 text-xs font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Set Topic
              </button>
            </form>
          </div>
        </div>

        {resumePoint &&
          !sessionStarted &&
          (resumePoint.topic !== selectedTopic || resumePoint.stage !== activeStudioStage) && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-sky-50/70 border border-sky-200 rounded-xl px-3.5 py-2 text-xs">
              <span className="text-sky-900 font-medium">
                Last time, {child.name} left off on{' '}
                <strong className="font-semibold">{resumePoint.topic}</strong> (
                {resumePoint.stage === 'quiz'
                  ? 'Quiz'
                  : resumePoint.stage === 'practice'
                    ? 'Practice'
                    : 'Story'}
                ).
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSubject(resumePoint.subject);
                    setSelectedTopic(resumePoint.topic);
                    if (resumePoint.stage === 'quiz') {
                      setLearningCompleted(true);
                    }
                    setActiveStudioStage(resumePoint.stage);
                    setResumePoint(null);
                  }}
                  className="px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResumePoint(null);
                    try {
                      window.localStorage.removeItem(`brightdesk_resume_v1_${child.id}`);
                    } catch {
                      // ignore
                    }
                  }}
                  className="text-sky-800 hover:underline font-medium cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 mr-1">Lesson focus:</span>
            {resolvedTopics.map((topic) => {
              const isVideoTopic = topicHasVideoLesson(
                selectedSubject,
                topic,
                coachingLanguage
              );
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => {
                    setSelectedTopic(topic);
                    setSavedSummary(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                    selectedTopic === topic
                      ? 'border-sky-600 bg-sky-50 text-sky-900 font-semibold'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {isVideoTopic && (
                    <Film className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
                  )}
                  <span>{topic}</span>
                </button>
              );
            })}
          </div>

          <div
            role="tablist"
            aria-label="Focused Coaching Stages"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeStudioStage === 'story'}
              onClick={() => switchToStage('story')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                activeStudioStage === 'story'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>1 · Story &amp; Concept</span>
              {learningCompleted && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeStudioStage === 'practice'}
              onClick={() => switchToStage('practice')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeStudioStage === 'practice'
                  ? 'bg-white text-sky-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              2 · Practice &amp; Voice Lab
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeStudioStage === 'quiz'}
              onClick={() => switchToStage('quiz')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                activeStudioStage === 'quiz'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : learningCompleted
                    ? 'text-indigo-800 hover:text-indigo-950'
                    : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {!learningCompleted && <Lock className="w-3 h-3" aria-hidden="true" />}
              <span>3 · Quiz Time</span>
            </button>
          </div>
        </div>

        {activeCurriculumUnit && (
          <div className="bg-[#FAFBFD] border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="font-semibold text-slate-800">
                Objective: {activeCurriculumUnit.objectives[0]}
              </div>
              <p className="text-slate-500">
                {activeCurriculumUnit.levelLabel} <span aria-hidden="true">·</span>{' '}
                {activeCurriculumUnit.term} <span aria-hidden="true">·</span>{' '}
                {activeCurriculumUnit.subtopics.slice(0, 2).join(' · ')}
                {activeCurriculumUnit.examTags && activeCurriculumUnit.examTags.length > 0 && (
                  <>
                    {' '}
                    <span aria-hidden="true">·</span>{' '}
                    <span className="font-semibold text-indigo-700">
                      {activeCurriculumUnit.examTags.join(' / ')}
                    </span>
                  </>
                )}
              </p>
              <p className="text-[11px] text-slate-500">
                {formatFrameworkReference(activeCurriculumUnit, curriculumFramework)}{' '}
                <span aria-hidden="true">·</span> v{CURRICULUM_CATALOG_VERSION}
              </p>
              {offlinePackStatusMsg && (
                <p className="text-[11px] font-semibold text-emerald-700">
                  {offlinePackStatusMsg}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  saveOfflinePackBundle(activeCurriculumUnit);
                  setOfflinePackStatusMsg(
                    `"${activeCurriculumUnit.topic}" saved offline for travel or low-data practice.`
                  );
                }}
                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>
                  {isUnitSavedOffline(activeCurriculumUnit.id)
                    ? 'Saved Offline'
                    : 'Save Offline Pack'}
                </span>
              </button>

              <button
                type="button"
                disabled={downloadingTravelPack}
                onClick={async () => {
                  setDownloadingTravelPack(true);
                  try {
                    const result = await downloadThreeLessonsOffline(child, childSessions);
                    setOfflinePackStatusMsg(
                      `Saved ${result.savedUnits.length} travel lessons + ${result.cachedAssetCount} visual assets for offline flight/car practice.`
                    );
                  } finally {
                    setDownloadingTravelPack(false);
                  }
                }}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
              >
                {downloadingTravelPack ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                )}
                <span>Download 3 Travel Lessons</span>
              </button>

              {activeCurriculumUnit.assessmentQuestions.length > 0 && learningCompleted && (
                <button
                  type="button"
                  onClick={() => handleLoadCuratedQuestion()}
                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Single Voice Check ({activeCurriculumUnit.assessmentQuestions.length} pool)
                </button>
              )}
              {deskMode === 'play_desk' && activeStudioStage !== 'story' && (
                <button
                  type="button"
                  onClick={() => setShowPlayTranscript((s) => !s)}
                  className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 text-xs font-medium rounded-lg cursor-pointer"
                >
                  {showPlayTranscript ? 'Hide Parent Transcript' : 'Parent Dialogue View'}
                </button>
              )}
            </div>
          </div>
        )}

        {quizGateNotice && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
            <span className="font-medium">{quizGateNotice}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setQuizGateNotice(null);
                  switchToStage('practice');
                }}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold cursor-pointer"
              >
                Practice with {activeTeacher.displayName} First
              </button>
              <button
                type="button"
                onClick={() => {
                  setLearningCompleted(true);
                  setQuizGateNotice(null);
                  switchToStage('quiz', true);
                }}
                className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100/60 cursor-pointer"
              >
                Unlock Quiz (Parent)
              </button>
            </div>
          </div>
        )}
      </section>

      {celebrationBannerMsg && (
        <section
          role="status"
          className="bg-gradient-to-r from-emerald-50 via-sky-50 to-amber-50 border border-emerald-200 rounded-2xl px-5 py-3.5 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-amber-500 shrink-0" aria-hidden="true" />
            <span className="font-display font-bold text-sm sm:text-base text-slate-900">
              {celebrationBannerMsg}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCelebrationBannerMsg(null)}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer shrink-0"
          >
            Nice!
          </button>
        </section>
      )}

      {unlockedBadgesBanner.length > 0 && (
        <section className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-white border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
              <Award className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-semibold text-amber-800">
                Milestone Badge Unlocked for {child.name}
              </div>
              <div className="font-display text-lg font-bold text-slate-900">
                {unlockedBadgesBanner.map((b) => b.title).join(' · ')}
              </div>
              <p className="text-sm text-amber-950">
                {unlockedBadgesBanner[unlockedBadgesBanner.length - 1].encouragement}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
            <button
              type="button"
              onClick={() => setShowBadgeAlbum(true)}
              className="px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs font-semibold text-amber-900 hover:bg-amber-100/60 cursor-pointer"
            >
              Open Album
            </button>
            <button
              type="button"
              onClick={() => setUnlockedBadgesBanner([])}
              className="text-xs font-semibold text-amber-900 underline cursor-pointer"
            >
              Keep Going
            </button>
          </div>
        </section>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-5 py-3.5 text-sm flex items-center justify-between gap-4"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {savedSummary && (
        <section className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold text-emerald-950">
              Lesson Saved for {child.name}!
            </h2>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 font-mono-num">
              <Star className="w-4 h-4 text-amber-500" aria-hidden="true" />
              +{savedSummary.starsAwarded} stars
            </span>
          </div>
          <p className="text-sm text-emerald-900 leading-relaxed">
            {savedSummary.highlightSummary}
          </p>
          <p className="text-xs font-medium text-emerald-800">
            Next step: {savedSummary.nextStepTip}
          </p>
        </section>
      )}

      {/* Morphing Coaching Workspace (One Focused Stage at a Time) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Full-width in Stage 1 or Play Desk, 7 cols in Stage 2/3 */}
        <section
          className={`${
            activeStudioStage === 'story' || (deskMode === 'play_desk' && !showPlayTranscript)
              ? 'lg:col-span-12'
              : 'lg:col-span-7'
          } bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="flex items-center gap-4">
              <ChildAvatar
                avatarKey={activeTeacher.avatarKey}
                name={activeTeacher.displayName}
                className="w-16 h-16"
              />
              <div className="space-y-1">
                <div className="text-xs font-medium text-slate-500">
                  {selectedSubject} <span aria-hidden="true">·</span> {selectedTopic}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    {activeTeacher.displayName}
                  </h2>
                  <span
                    className={`text-xs font-semibold ${
                      activeTeacher.isNigerianVersion ? 'text-emerald-700' : 'text-sky-700'
                    }`}
                  >
                    {activeIntonation.shortLabel}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowTeacherPicker((prev) => !prev)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  showTeacherPicker
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-[#FAFBFD] border-slate-200 text-slate-700 hover:border-sky-300'
                }`}
              >
                {showTeacherPicker ? 'Hide Teacher Picker' : 'Switch Teacher / Voice'}
              </button>

              {hasVideoLesson && (
                <div
                  role="group"
                  aria-label="Lesson media format"
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
                >
                  <button
                    type="button"
                    onClick={() => setStageViewMode('picture')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                      stageViewMode === 'picture'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Picture Story</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStageViewMode('video')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                      stageViewMode === 'video'
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Video Lesson</span>
                  </button>
                </div>
              )}

              <div
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold ${stateBadge.color}`}
              >
                {stateBadge.icon}
                <span>{stateBadge.label}</span>
              </div>
            </div>
          </div>

          {showTeacherPicker && (
            <div className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-800">
                  Teacher &amp; Intonation for {child.name}
                </div>
                <span className="text-[11px] font-medium text-emerald-700">
                  {activeTeacher.regionLabel} · {activeIntonation.label}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {COACH_PERSONA_LIST.map((p) => {
                  const selected = p.id === activeTeacher.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSwitchTeacherInStudio(p.id, p.defaultIntonation)}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                        selected
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-slate-200 text-slate-800 hover:border-sky-300'
                      }`}
                    >
                      <ChildAvatar
                        avatarKey={p.avatarKey}
                        name={p.displayName}
                        className="w-9 h-9 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{p.displayName}</div>
                        <div
                          className={`text-[10px] truncate ${
                            selected ? 'text-emerald-100' : 'text-slate-500'
                          }`}
                        >
                          {p.isNigerianVersion ? 'Nigerian' : 'Global'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <label className="text-xs font-semibold text-slate-700 shrink-0">
                  Voice Intonation:
                </label>
                <select
                  aria-label="In-studio voice intonation"
                  value={activeIntonation.id}
                  onChange={(e) =>
                    handleSwitchTeacherInStudio(
                      activeTeacher.id,
                      e.target.value as VoiceIntonation
                    )
                  }
                  className="flex-1 min-w-[210px] min-h-[38px] px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800"
                >
                  {VOICE_INTONATION_LIST.map((inton) => (
                    <option key={inton.id} value={inton.id}>
                      {inton.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => speakQuickPrompt(activeTeacher.sampleGreeting)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-sky-50 border border-slate-200 text-sky-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                  <span>Preview {activeTeacher.displayName}</span>
                </button>
              </div>
            </div>
          )}

          {/* STAGE 1: Focused Story & Concept */}
          {activeStudioStage === 'story' && (
            <div className="space-y-6">
              {stageViewMode === 'video' && hasVideoLesson && lessonMedia.videoScenes ? (
                <LessonVideoPlayer
                  title={lessonMedia.videoTitle || selectedTopic}
                  scenes={lessonMedia.videoScenes}
                  coachingLanguage={coachingLanguage}
                  readingSpeed={child.readingSpeed}
                  childId={child.id}
                  childName={child.name}
                  sessionStarted={sessionStarted}
                  subject={selectedSubject}
                  topic={selectedTopic}
                  levelBand={childLevelBand}
                  coachPersona={activeTeacher.id}
                  voiceIntonation={activeIntonation.id}
                  onStartCoachPractice={() => switchToStage('practice')}
                  onVideoCompleted={() => {
                    setLearningCompleted(true);
                    triggerCelebrationBanner(
                      `Great watching, ${child.name}! Ready to practice with ${activeTeacher.displayName}?`,
                      'step'
                    );
                  }}
                />
              ) : (
                <div className="space-y-5">
                  <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-100">
                    {lessonMedia.diagramKind ? (
                      <StemDiagramVisual kind={lessonMedia.diagramKind} />
                    ) : lessonImageFailed ? (
                      <div className="w-full h-full bg-gradient-to-br from-sky-100 via-amber-50 to-emerald-100 flex flex-col items-center justify-center p-6 text-center">
                        <BookOpen className="w-10 h-10 text-sky-700 mb-2" aria-hidden="true" />
                        <div className="font-display text-2xl font-bold text-slate-900">
                          {lessonMedia.headline}
                        </div>
                      </div>
                    ) : (
                      <img
                        src={lessonMedia.imageUrl}
                        alt={lessonMedia.imageAlt}
                        referrerPolicy="no-referrer"
                        onError={() => setLessonImageFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs font-medium text-slate-500">
                        Picture Lesson <span aria-hidden="true">·</span> {selectedSubject}
                        {lessonMedia.localSceneTag && (
                          <>
                            {' '}
                            <span aria-hidden="true">·</span>{' '}
                            <span className="text-emerald-700 font-semibold">
                              {lessonMedia.localSceneTag}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={precachingPictureAudio}
                          onClick={() => void handlePrecachePictureAndBilingualAudio()}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {precachingPictureAudio ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          )}
                          <span>Cache Story Voice</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void speakMediaCueWithCache(
                              `writeup:${lessonMedia.key}`,
                              `${lessonMedia.headline}. ${lessonMedia.writeUp}`
                            )
                          }
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Volume2 className="w-4 h-4 text-sky-700" aria-hidden="true" />
                          <span>Hear {activeTeacher.displayName}</span>
                        </button>
                      </div>
                    </div>

                    {pictureCacheStatus && (
                      <p className="text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2">
                        {pictureCacheStatus}
                      </p>
                    )}

                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance leading-tight">
                      {lessonMedia.headline}
                    </h3>

                    <p className="text-base sm:text-lg text-slate-700 leading-relaxed">
                      {lessonMedia.writeUp}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      {lessonMedia.pictureCues.map((cue) => (
                        <button
                          key={cue.word}
                          type="button"
                          onClick={() =>
                            void speakMediaCueWithCache(
                              `cue:${lessonMedia.key}:${cue.word}`,
                              cue.spokenText
                            )
                          }
                          className="min-h-[56px] px-4 py-3 rounded-2xl bg-[#FAFBFD] hover:bg-sky-50/70 border border-slate-200 hover:border-sky-300 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              aria-hidden="true"
                              style={{ backgroundColor: cue.accentColor }}
                              className="w-9 h-9 rounded-xl text-white font-display font-bold text-sm flex items-center justify-center shrink-0"
                            >
                              {cue.symbol}
                            </span>
                            <span className="font-display font-bold text-slate-900 text-sm truncate">
                              {cue.word}
                            </span>
                          </div>
                          <Volume2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                        </button>
                      ))}
                    </div>

                    {lessonMedia.bilingualCards && lessonMedia.bilingualCards.length > 0 && (
                      <div className="pt-2 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-800">
                          <span>Bilingual Audio Cards · Tap any card to hear pronunciation</span>
                          <button
                            type="button"
                            onClick={() => setShowReadAlongModal(true)}
                            className="text-sky-700 hover:text-sky-800 underline cursor-pointer"
                          >
                            Open Bilingual Read-Along Story
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {lessonMedia.bilingualCards.map((card) => (
                            <button
                              key={card.id}
                              type="button"
                              onClick={() =>
                                void speakMediaCueWithCache(
                                  `card:${card.id}`,
                                  card.spokenPhrase
                                )
                              }
                              className="bg-white hover:bg-emerald-50/60 border border-slate-200 hover:border-emerald-300 rounded-2xl p-3.5 text-left space-y-1 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className="text-sm font-display font-bold"
                                  style={{ color: card.accentColor }}
                                >
                                  {card.localText}
                                </span>
                                <Volume2 className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                              </div>
                              <div className="text-xs font-semibold text-slate-900">
                                {card.englishText}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500">
                                /{card.phoneticGuide}/
                              </div>
                              {card.culturalNote && (
                                <p className="text-[11px] text-slate-600 leading-snug pt-0.5">
                                  {card.culturalNote}
                                </p>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <InteractiveLessonStage
                child={child}
                subject={selectedSubject}
                topic={selectedTopic}
                teacherName={activeTeacher.displayName}
                coachingLanguage={coachingLanguage}
                deskMode={deskMode}
                unit={activeCurriculumUnit}
                lessonMedia={lessonMedia}
                learningCompleted={learningCompleted}
                onSpeakText={(text) =>
                  void speakMediaCueWithCache(
                    `lesson:${selectedSubject}:${selectedTopic}:${text.slice(0, 24)}`,
                    text
                  )
                }
                onSendVoicePractice={async (spokenText) => {
                  await runPatientTurn(spokenText, undefined, false);
                }}
                onLessonCompleted={() => {
                  setLearningCompleted(true);
                  setQuizGateNotice(null);
                  triggerCelebrationBanner(
                    `Nice work finishing the lesson steps, ${child.name}!`,
                    'step'
                  );
                  evaluateAndGrantBadges({ completedLessonStep: true });
                }}
                onLaunchQuiz={
                  activeCurriculumUnit && activeCurriculumUnit.assessmentQuestions.length > 0
                    ? () => switchToStage('quiz', true)
                    : undefined
                }
              />

              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Step 1 of 3 <span aria-hidden="true">·</span> Explore the story &amp; interactive concept, then move to Voice Practice.
                </p>
                <button
                  type="button"
                  onClick={() => switchToStage('practice')}
                  className="min-h-[48px] px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold rounded-2xl inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Next: Practice with {activeTeacher.displayName}</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* STAGE 3: Focused Quiz Time */}
          {activeStudioStage === 'quiz' && (
            <div className="space-y-6">
              {showMasteryQuizPanel && activeCurriculumUnit && activeCurriculumUnit.assessmentQuestions.length > 0 ? (
                <MasteryQuizPanel
                  child={child}
                  unit={activeCurriculumUnit}
                  teacherName={activeTeacher.displayName}
                  deskMode={deskMode}
                  coachingLanguage={coachingLanguage}
                  defaultTimed={deskMode === 'exam_desk' || timedCheckEnabled}
                  onSpeak={(text) => speakQuickPrompt(text)}
                  onQuestionGraded={({ receiptToken, passed, score }) => {
                    if (receiptToken) {
                      masteryReceiptsRef.current.push(receiptToken);
                    }
                    masteryTotalRef.current += 1;
                    masteryScoreSumRef.current += score;
                    if (passed) {
                      masteryPassedRef.current += 1;
                      triggerCelebrationBanner(
                        `Spot on, ${child.name}! +1 Mastery star earned.`,
                        'celebrate'
                      );
                    } else {
                      playStepCompleteChime();
                    }
                    sessionStarsRef.current += 1;
                    setMasteryTotal(masteryTotalRef.current);
                    setMasteryPassed(masteryPassedRef.current);
                    setSessionStars(sessionStarsRef.current);
                    setSessionStarted(true);
                    evaluateAndGrantBadges({ quizMastered: passed });
                  }}
                  onSaveProgressToProfile={handleFinishAndSave}
                  onPracticeWeakQuestions={(weakPrompts) => {
                    setShowMasteryQuizPanel(false);
                    setIsMasteryCheck(false);
                    setActiveStudioStage('practice');
                    void runPatientTurn(
                      `Please help me gently practice these quiz ideas step by step: ${weakPrompts.slice(0, 2).join(' | ')}`,
                      undefined,
                      false
                    );
                  }}
                  onClose={() => {
                    setShowMasteryQuizPanel(false);
                    setActiveStudioStage('practice');
                  }}
                />
              ) : (
                <div className="space-y-4">
                  <div className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">Single Voice Mastery Check</span>{' '}
                      <span aria-hidden="true">·</span> Answer by voice or tap a choice card below.
                    </div>
                    {activeCurriculumUnit && activeCurriculumUnit.assessmentQuestions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowMasteryQuizPanel(true)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Open Timed Quiz Set
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STAGE 2: Interactive Manipulative Lab (Shown in Practice) */}
          {activeStudioStage === 'practice' && (
            <InteractiveStageWidget
              subject={selectedSubject}
              topic={selectedTopic}
              levelBand={childLevelBand}
              onSpeak={speakQuickPrompt}
              onSubmitObservation={(obsText) => void handleStudentTextOrChoice(obsText)}
            />
          )}

          {/* Exam Desk Tools (Scratchpad, Step Hints, Essay Rubric, Timed Check Toggle) */}
          {activeStudioStage === 'practice' && deskMode === 'exam_desk' && (
            <div className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  Exam Desk Tools
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowExamHints((h) => !h)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                    <span>{showExamHints ? 'Hide Hints' : 'Step Hints'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEssayRubric((r) => !r)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-sky-600" />
                    <span>Rubric</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !timedCheckEnabled;
                      setTimedCheckEnabled(next);
                      setTimerSecondsLeft(next && isMasteryCheck ? 60 : null);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      timedCheckEnabled
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {timerSecondsLeft !== null
                        ? `${timerSecondsLeft}s remaining`
                        : timedCheckEnabled
                          ? 'Timed 60s ON'
                          : 'Untimed Mode'}
                    </span>
                  </button>
                </div>
              </div>

              {showExamHints && activeCurriculumUnit && (
                <div className="bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-700 space-y-1">
                  <div className="font-semibold text-slate-900">Guided Step Strategy:</div>
                  <ol className="list-decimal pl-4 space-y-0.5">
                    {activeCurriculumUnit.lessonContent.guidedSteps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}

              {showEssayRubric && (
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700 space-y-2.5">
                  <div className="font-semibold text-slate-900">
                    WAEC / IGCSE / SAT Essay Rubric Feedback (Thesis · Evidence · Rebuttal):
                  </div>
                  <p className="text-slate-600">
                    Draft an intro or argument paragraph below — {activeTeacher.displayName} will score thesis clarity, textual/numeric evidence, and rebuttal depth without rewriting it for you.
                  </p>
                  <textarea
                    rows={3}
                    value={essayDraft}
                    onChange={(e) => setEssayDraft(e.target.value)}
                    placeholder="Write your thesis and supporting paragraph here..."
                    className="w-full px-3 py-2 text-xs bg-[#FAFBFD] border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={studioState === 'thinking' || !essayDraft.trim()}
                      onClick={() => {
                        const text = essayDraft.trim();
                        if (!text) return;
                        void handleStudentTextOrChoice(
                          `[Essay Rubric Check - Evaluate Thesis, Evidence & Rebuttal]: ${text}`
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white font-semibold cursor-pointer"
                    >
                      Get Rubric Coaching
                    </button>
                  </div>
                </div>
              )}

              <textarea
                rows={2}
                value={examScratchpad}
                onChange={(e) => setExamScratchpad(e.target.value)}
                placeholder="Formula & working scratchpad (supports LaTeX like \\frac{3x}{4} or x^2)..."
                className="w-full px-3 py-2 text-xs font-mono-num bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500"
              />
              {examScratchpad.trim() && (
                <div className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900">
                  <span className="text-[11px] font-semibold text-slate-500 mr-2">Formula preview:</span>
                  <MathText text={examScratchpad} />
                </div>
              )}
            </div>
          )}

          {/* Interactive Lesson Question & Tappable Answer Cards (Stage 2, or Stage 3 Single Voice Check) */}
          {(activeStudioStage === 'practice' || (activeStudioStage === 'quiz' && !showMasteryQuizPanel)) && (
          <div
            aria-live="polite"
            className="pt-6 border-t border-slate-100 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <div>
                <span className="font-semibold text-sky-700">{stageCard.stepLabel}</span>
                <span aria-hidden="true"> · </span>
                <span className="font-medium text-slate-600">{stageCard.title}</span>
              </div>

              {(sessionStarted || stageCard.choices.length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    const choicesScript =
                      stageCard.choices.length > 0
                        ? ` Your choices are: ${stageCard.choices.join(', or ')}.`
                        : '';
                    speakQuickPrompt(`${stageCard.promptDisplay}${choicesScript}`);
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Volume2 className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                  <span>Read Question Aloud</span>
                </button>
              )}
            </div>

            <div
              className={`font-display font-bold text-slate-900 leading-snug text-balance ${
                isHighVisual || deskMode === 'play_desk' ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
              }`}
            >
              <MathText text={stageCard.promptDisplay} />
            </div>

            {stageCard.visualHint && (
              <p className="text-sm text-slate-600 leading-relaxed">
                <MathText text={stageCard.visualHint} />
              </p>
            )}

            {/* Tappable Visual Answer Cards (Play Desk shows large emoji/picture tiles) */}
            {stageCard.choices && stageCard.choices.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {stageCard.choices.map((choice) => (
                  <div
                    key={choice}
                    className={`flex items-stretch rounded-2xl border transition-colors overflow-hidden ${
                      deskMode === 'play_desk'
                        ? 'border-sky-200 bg-sky-50/40 hover:border-sky-400 shadow-xs'
                        : 'border-slate-200 bg-[#FAFBFD] hover:border-sky-400'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={studioState === 'thinking'}
                      onClick={() => void handleStudentTextOrChoice(choice)}
                      className={`flex-1 text-left px-4 sm:px-5 py-3.5 font-semibold text-slate-900 hover:bg-sky-50/50 transition-colors cursor-pointer inline-flex items-center gap-3 ${
                        deskMode === 'play_desk' || isHighVisual
                          ? 'min-h-[68px] text-lg'
                          : 'min-h-[52px] text-base'
                      }`}
                    >
                      {deskMode === 'play_desk' && (
                        <span
                          aria-hidden="true"
                          className="w-11 h-11 rounded-xl bg-white border border-sky-200 flex items-center justify-center text-2xl shrink-0"
                        >
                          {getChoiceVisualCue(choice, selectedSubject, selectedTopic)}
                        </span>
                      )}
                      <span>
                        <MathText text={choice} />
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Hear choice ${choice}`}
                      onClick={() => speakQuickPrompt(choice)}
                      className="min-w-[50px] px-3 border-l border-slate-200 bg-white hover:bg-sky-50 text-sky-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          )}

          {/* Primary Voice Controls (Stage 2 or Stage 3 Single Voice Check) */}
          {errorMsg && (
            <div
              role="status"
              className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-2.5 text-xs font-medium"
            >
              {errorMsg}
            </div>
          )}

          {(activeStudioStage === 'practice' || (activeStudioStage === 'quiz' && !showMasteryQuizPanel)) && (
          <>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {!sessionStarted ? (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={studioState === 'thinking'}
                  onClick={handleStartLesson}
                  className="min-h-[54px] px-6 py-3 bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 disabled:cursor-wait text-white text-base font-semibold rounded-2xl inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  {studioState === 'thinking' ? (
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Play className="w-5 h-5" aria-hidden="true" />
                  )}
                  <span>
                    {studioState === 'thinking'
                      ? speechMode === 'live_conversation'
                        ? `Connecting Live Voice for ${child.name}...`
                        : `Starting Lesson for ${child.name}...`
                      : speechMode === 'live_conversation'
                        ? `Start Live Voice Lesson`
                        : `Hear ${activeTeacher.displayName} Teach`}
                  </span>
                </button>

                {speechMode === 'patient_turn' && (
                  studioState === 'listening' ? (
                    <button
                      type="button"
                      onClick={stopPatientRecording}
                      className="min-h-[54px] px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-base font-semibold rounded-2xl inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Square className="w-5 h-5" aria-hidden="true" />
                      <span>Done Speaking</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={studioState === 'thinking'}
                      onClick={() => void startPatientRecording()}
                      className="min-h-[54px] px-5 py-3 bg-white hover:bg-sky-50 border border-sky-300 text-sky-900 text-base font-semibold rounded-2xl inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Mic className="w-5 h-5 text-sky-600" aria-hidden="true" />
                      <span>Talk to {activeTeacher.displayName} Now</span>
                    </button>
                  )
                )}
              </div>
            ) : speechMode === 'patient_turn' ? (
              <>
                {deskMode === 'play_desk' ? (
                  studioState === 'listening' ? (
                    <button
                      type="button"
                      onClick={stopPatientRecording}
                      className="w-24 h-24 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg ring-4 ring-emerald-200 flex flex-col items-center justify-center gap-1 font-display font-bold text-xs transition-transform active:scale-95 cursor-pointer"
                    >
                      <Square className="w-7 h-7" aria-hidden="true" />
                      <span>Done</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={studioState === 'thinking'}
                      onClick={() => void startPatientRecording()}
                      className="w-24 h-24 rounded-full bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white shadow-lg ring-4 ring-sky-200 flex flex-col items-center justify-center gap-1 font-display font-bold text-xs transition-transform active:scale-95 cursor-pointer"
                    >
                      <Mic className="w-8 h-8" aria-hidden="true" />
                      <span>Tap to Talk</span>
                    </button>
                  )
                ) : studioState === 'listening' ? (
                  <button
                    type="button"
                    onClick={stopPatientRecording}
                    className="min-h-[54px] px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-base font-semibold rounded-2xl inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Square className="w-5 h-5" aria-hidden="true" />
                    <span>Tap When Done Speaking</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={studioState === 'thinking'}
                    onClick={() => void startPatientRecording()}
                    className="min-h-[54px] px-6 py-3 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-base font-semibold rounded-2xl inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Mic className="w-5 h-5" aria-hidden="true" />
                    <span>Tap to Speak Answer</span>
                  </button>
                )}

                {latestCoachMessage && (
                  <button
                    type="button"
                    onClick={() => void speakTextWithCoachVoice(latestCoachMessage.text)}
                    className="min-h-[54px] px-4 py-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-2xl inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Read Aloud Again</span>
                  </button>
                )}

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer px-2 py-1">
                  <input
                    type="checkbox"
                    checked={autoStopOnPause}
                    onChange={(e) => setAutoStopOnPause(e.target.checked)}
                    className="rounded border-slate-300 text-sky-600"
                  />
                  <span>
                    Auto-stop after {((child.pauseToleranceMs ?? 2800) / 1000).toFixed(1)}s pause
                  </span>
                </label>

                {studioState === 'listening' && (
                  <div
                    className="w-full max-w-xs flex items-center gap-2.5 text-[11px] font-medium text-emerald-800"
                    aria-label="Live microphone input level"
                  >
                    <Mic className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                    <div className="flex-1 h-2 bg-emerald-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-75"
                        style={{ width: `${Math.max(4, micLevel)}%` }}
                      />
                    </div>
                    <span className="font-mono-num w-8 text-right">{micLevel}%</span>
                  </div>
                )}
              </>
            ) : (
              <>
                {studioState === 'live_connected' || studioState === 'speaking' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setMicMuted((m) => !m)}
                      className={`min-h-[54px] px-5 py-3 text-sm font-semibold rounded-2xl inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                        micMuted
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      {micMuted ? (
                        <MicOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Mic className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                      )}
                      <span>{micMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={stopLiveVoiceSession}
                      className="min-h-[54px] px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-2xl inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Square className="w-4 h-4" aria-hidden="true" />
                      <span>Pause Live Voice</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void startLiveVoiceSession()}
                    className="min-h-[54px] px-6 py-3 bg-sky-600 hover:bg-sky-700 text-white text-base font-semibold rounded-2xl inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Radio className="w-5 h-5" aria-hidden="true" />
                    <span>Reconnect Live Voice</span>
                  </button>
                )}
              </>
            )}

            {speechMode === 'patient_turn' && (
              <button
                type="button"
                onClick={() => {
                  const next = !autoMicEnabled;
                  setAutoMicEnabled(next);
                  if (!next) {
                    clearAutoMicTimer();
                  }
                }}
                title="Automatically open microphone when the teacher finishes speaking"
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  autoMicEnabled
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Mic className={`w-3.5 h-3.5 ${autoMicEnabled ? 'text-emerald-600' : 'text-slate-400'}`} aria-hidden="true" />
                <span>{autoMicEnabled ? 'Auto-Listen ON' : 'Auto-Listen OFF'}</span>
              </button>
            )}

            {sessionStarted && (
              <button
                type="button"
                onClick={handleTakeABreath}
                className="min-h-[54px] px-4 py-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-2xl transition-colors cursor-pointer"
              >
                Skip / Take a Breath
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => switchToStage(activeStudioStage === 'quiz' ? 'practice' : 'story')}
              className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>{activeStudioStage === 'quiz' ? 'Back to Practice' : 'Back to Story'}</span>
            </button>

            {activeStudioStage === 'practice' && (
              <button
                type="button"
                onClick={() => switchToStage('quiz')}
                className={`min-h-[44px] px-5 py-2 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  learningCompleted
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    : 'bg-slate-100 border border-slate-200 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {!learningCompleted && <Lock className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>Next: Quiz Time</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
          </>
          )}

          {activeStudioStage === 'quiz' && showMasteryQuizPanel && (
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => switchToStage('practice')}
                className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to Practice</span>
              </button>
              <button
                type="button"
                onClick={() => setShowBadgeAlbum(true)}
                className="min-h-[44px] px-4 py-2 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Award className="w-4 h-4 text-amber-600" aria-hidden="true" />
                <span>View Badge Album</span>
              </button>
            </div>
          )}
        </section>

        {/* Right Zone: Conversation Transcript & Backup Input (shown in Practice & Quiz, hidden in Story and Play Desk unless Parent toggles view) */}
        {activeStudioStage !== 'story' && (deskMode !== 'play_desk' || showPlayTranscript) && (
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-6 flex flex-col justify-between min-h-[520px] max-h-[680px]">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Coach &amp; {child.name} Dialogue
            </h3>
            <div className="flex items-center gap-3 text-xs font-semibold font-mono-num">
              <span className="inline-flex items-center gap-1 text-slate-700" title="Effort stars celebrate participation">
                <Star className="w-4 h-4 text-amber-500" aria-hidden="true" />
                {sessionStars} effort
              </span>
              {masteryTotal > 0 && (
                <span className="text-indigo-700" title="Verified mastery checks passed">
                  {masteryPassed}/{masteryTotal} mastery
                </span>
              )}
            </div>
          </div>

          <div
            ref={transcriptContainerRef}
            aria-live="polite"
            className="flex-1 overflow-y-auto py-4 space-y-4 pr-1"
          >
            {messages.length === 0 &&
            !liveChildCaption &&
            !liveCoachCaption &&
            !streamingCoachReply ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 py-12 space-y-2">
                <p className="text-sm font-medium text-slate-700">
                  {activeTeacher.displayName} is ready for {child.name}.
                </p>
                <p className="text-xs text-slate-500 leading-relaxed max-w-xs">
                  {child.speechMode === 'patient_turn'
                    ? `Patient Voice mode gives ${child.name} unlimited time to speak at a comfortable rhythm.`
                    : `Tap Start Lesson to hear ${activeTeacher.displayName} greet and guide your session.`}
                </p>
              </div>
            ) : (
              <>
                {messages.map((msg) => {
                  const isCoach = msg.speaker === 'coach';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isCoach ? 'items-start' : 'items-end'}`}
                    >
                      <div className="text-[11px] font-medium text-slate-500 mb-1 px-1">
                        {isCoach ? activeTeacher.displayName : child.name}
                        {msg.feedbackLabel ? ` · ${msg.feedbackLabel}` : ''}
                        {' · '}
                        <span className="font-mono-num">{msg.timestamp}</span>
                      </div>
                      <div
                        className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          isCoach
                            ? 'bg-[#FAFBFD] border border-slate-200 text-slate-800'
                            : 'bg-sky-600 text-white'
                        }`}
                      >
                        <MathText text={msg.text} />
                      </div>
                    </div>
                  );
                })}
                {streamingCoachReply && (
                  <div className="flex flex-col items-start">
                    <div className="text-[11px] font-medium text-slate-500 mb-1 px-1">
                      {activeTeacher.displayName} · Speaking
                    </div>
                    <div className="max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed bg-[#FAFBFD] border border-slate-200 text-slate-800">
                      {streamingCoachReply}
                    </div>
                  </div>
                )}
                {liveChildCaption && (
                  <div className="flex flex-col items-end">
                    <div className="text-[11px] font-medium text-slate-500 mb-1 px-1">
                      {child.name} · Speaking now
                    </div>
                    <div className="max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed bg-sky-500 text-white">
                      {liveChildCaption}
                    </div>
                  </div>
                )}
                {liveCoachCaption && (
                  <div className="flex flex-col items-start">
                    <div className="text-[11px] font-medium text-slate-500 mb-1 px-1">
                      {activeTeacher.displayName} · Live
                    </div>
                    <div className="max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed bg-[#FAFBFD] border border-slate-200 text-slate-800">
                      {liveCoachCaption}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Calm text / keyboard backup */}
          <form
            onSubmit={handleTextSubmit}
            className="pt-4 border-t border-slate-100 flex items-center gap-2"
          >
            <input
              type="text"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              disabled={studioState === 'thinking'}
              placeholder={`Or type ${child.name}'s answer...`}
              className="flex-1 min-h-[44px] px-4 py-2 text-sm bg-[#FAFBFD] border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={studioState === 'thinking' || !textDraft.trim()}
              className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              aria-label="Send written answer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
        )}
      </div>

      {showSnapModal && (
        <SnapAndCoachModal
          child={child}
          defaultSubject={selectedSubject}
          coachingLanguage={coachingLanguage}
          curriculumFramework={curriculumFramework}
          coachName={activeTeacher.displayName}
          coachPersona={activeTeacher.id}
          voiceIntonation={activeIntonation.id}
          onClose={() => setShowSnapModal(false)}
          onApplyScanToStudio={handleApplyHomeworkScan}
        />
      )}

      {showReadAlongModal && (
        <ReadAlongCoach
          child={child}
          coachName={activeTeacher.displayName}
          coachPersona={activeTeacher.id}
          voiceIntonation={activeIntonation.id}
          isNigerianIntonation={activeIntonation.isNigerian}
          onClose={() => setShowReadAlongModal(false)}
          onSpeakWord={(word) => speakQuickPrompt(word)}
          onFluencyComplete={async (wcpm, earnedBadge, accuracyPct, passageTitle) => {
            if (onFluencyComplete) {
              await onFluencyComplete(child.id, wcpm, earnedBadge, accuracyPct, passageTitle);
            }
          }}
        />
      )}

      {showBadgeAlbum && (
        <BadgeAlbumModal
          child={child}
          earnedBadgeIds={knownBadgeIds}
          onClose={() => setShowBadgeAlbum(false)}
          onSpeak={(text) => speakQuickPrompt(text)}
        />
      )}
    </main>
  );
}
