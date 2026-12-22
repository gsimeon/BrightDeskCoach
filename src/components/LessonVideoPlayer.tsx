import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getEffectiveTeacherSettings } from '../data/coachPersonas';
import { SceneMotionPreset, VideoLessonScene } from '../data/lessonMedia';
import {
  countCachedAudioItems,
  getOrFetchTeacherAudio,
  precacheTeacherAudioBatch,
} from '../lib/audioCache';
import { pickBrowserVoiceForTeacher, WavAudioPlayer } from '../lib/audioEngine';
import {
  CoachingLanguage,
  CoachPersonaId,
  LevelBand,
  ReadingSpeed,
  VoiceIntonation,
} from '../types';
import { InteractiveStageWidget } from './InteractiveStageWidgets';
import { StemDiagramVisual } from './StemDiagramVisual';

interface LessonVideoPlayerProps {
  title: string;
  scenes: VideoLessonScene[];
  coachingLanguage: CoachingLanguage;
  readingSpeed: ReadingSpeed;
  childId?: string;
  childName: string;
  sessionStarted: boolean;
  subject?: string;
  topic?: string;
  levelBand?: LevelBand;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  onStartCoachPractice: () => void;
  onVideoCompleted?: () => void;
}

const MOTION_ANIMATIONS: Record<SceneMotionPreset, string> = {
  'zoom-in': 'kb-zoom-in 7s cubic-bezier(0.16, 1, 0.3, 1) forwards',
  'pan-left': 'kb-pan-left 7s cubic-bezier(0.16, 1, 0.3, 1) forwards',
  'pan-right': 'kb-pan-right 7s cubic-bezier(0.16, 1, 0.3, 1) forwards',
  'gentle-rise': 'kb-gentle-rise 7s cubic-bezier(0.16, 1, 0.3, 1) forwards',
};

function formatSeconds(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function LessonVideoPlayer({
  title,
  scenes,
  coachingLanguage,
  readingSpeed,
  childId,
  childName,
  sessionStarted,
  subject,
  topic,
  levelBand = 'primary',
  coachPersona,
  voiceIntonation,
  onStartCoachPractice,
  onVideoCompleted,
}: LessonVideoPlayerProps) {
  const { persona: activeTeacher, intonation: activeIntonation } =
    getEffectiveTeacherSettings({ coachPersona, voiceIntonation });
  const [sceneIndex, setSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasCompleted, setHasCompleted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [sceneElapsedMs, setSceneElapsedMs] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const [showHandsOnLab, setShowHandsOnLab] = useState(false);

  // Pause & Point interactive checkpoint state
  const [activePauseSceneId, setActivePauseSceneId] = useState<string | null>(null);
  const [answeredPauseIds, setAnsweredPauseIds] = useState<string[]>([]);
  const [pauseFeedback, setPauseFeedback] = useState<{
    correct: boolean;
    message: string;
  } | null>(null);

  // Natural Teacher Audio Pre-Cache State
  const [loadingNaturalVoice, setLoadingNaturalVoice] = useState(false);
  const [precachingAll, setPrecachingAll] = useState(false);
  const [cachedCount, setCachedCount] = useState(0);
  const [precacheNote, setPrecacheNote] = useState<string | null>(null);

  const isPlayingRef = useRef(false);
  const isMutedRef = useRef(false);
  const speechFinishedRef = useRef(true);
  const wavPlayerRef = useRef<WavAudioPlayer | null>(null);
  const precacheAbortRef = useRef<AbortController | null>(null);
  const sceneKey = scenes.map((s) => s.id).join('|');

  isPlayingRef.current = isPlaying;
  isMutedRef.current = isMuted;

  const currentScene = scenes[sceneIndex] ?? scenes[0];

  const cacheableItems = useMemo(
    () =>
      scenes.flatMap((sc) => {
        const list = [{ id: sc.id, text: sc.narration }];
        if (sc.pauseQuestion?.prompt) {
          list.push({ id: `${sc.id}:pause`, text: sc.pauseQuestion.prompt });
        }
        return list;
      }),
    [scenes]
  );

  const totalDurationMs = useMemo(
    () => scenes.reduce((sum, sc) => sum + sc.durationMs, 0),
    [scenes]
  );

  const elapsedTotalMs = useMemo(() => {
    let prior = 0;
    for (let i = 0; i < sceneIndex; i += 1) {
      prior += scenes[i]?.durationMs ?? 0;
    }
    return Math.min(totalDurationMs, prior + sceneElapsedMs);
  }, [scenes, sceneIndex, sceneElapsedMs, totalDurationMs]);

  useEffect(() => {
    wavPlayerRef.current = new WavAudioPlayer();
    return () => {
      precacheAbortRef.current?.abort();
      wavPlayerRef.current?.stop();
    };
  }, []);

  // Measure cached scene audio count whenever scene list or teacher voice changes
  useEffect(() => {
    let cancelled = false;
    setPrecacheNote(null);
    void countCachedAudioItems({
      items: cacheableItems,
      readingSpeed,
      coachPersona: activeTeacher.id,
      voiceIntonation: activeIntonation.id,
      coachingLanguage,
    }).then((count) => {
      if (!cancelled) setCachedCount(count);
    });
    return () => {
      cancelled = true;
    };
  }, [
    cacheableItems,
    readingSpeed,
    activeTeacher.id,
    activeIntonation.id,
    coachingLanguage,
  ]);

  function stopSpeech() {
    wavPlayerRef.current?.stop();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speechSynthesis cancel issues
      }
    }
    speechFinishedRef.current = true;
  }

  function speakTextBrowser(text: string) {
    stopSpeech();
    if (
      isMutedRef.current ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      speechFinishedRef.current = true;
      return;
    }

    try {
      speechFinishedRef.current = false;
      const utterance = new SpeechSynthesisUtterance(text);
      const preferredLang =
        coachingLanguage === 'french'
          ? 'fr-FR'
          : coachingLanguage === 'spanish'
            ? 'es-ES'
            : coachingLanguage === 'mandarin'
              ? 'zh-CN'
              : coachingLanguage === 'swahili'
                ? 'sw-KE'
                : coachingLanguage === 'arabic'
                  ? 'ar-SA'
                  : activeIntonation.bcp47Locale;
      utterance.lang = preferredLang;
      const baseRate =
        readingSpeed === 'gentle' ? 0.85 : readingSpeed === 'brisk' ? 1.1 : 0.96;
      utterance.rate = Math.min(1.3, Math.max(0.75, baseRate * activeTeacher.voiceRateMultiplier));
      utterance.pitch = activeTeacher.voicePitch;
      const matchedVoice = pickBrowserVoiceForTeacher({
        preferredLang,
        isNigerian: activeIntonation.isNigerian,
        preferFemaleVoice: activeTeacher.preferFemaleVoice,
      });
      if (matchedVoice) utterance.voice = matchedVoice;
      utterance.onend = () => {
        speechFinishedRef.current = true;
      };
      utterance.onerror = () => {
        speechFinishedRef.current = true;
      };
      window.speechSynthesis.speak(utterance);
    } catch {
      speechFinishedRef.current = true;
    }
  }

  async function narrateItemWithCache(itemId: string, fallbackText: string) {
    if (isMutedRef.current) {
      speechFinishedRef.current = true;
      return;
    }

    const res = await getOrFetchTeacherAudio({
      itemId,
      text: fallbackText,
      readingSpeed,
      coachPersona: activeTeacher.id,
      voiceIntonation: activeIntonation.id,
      coachingLanguage,
      childId,
    });

    if (res.audioBase64 && wavPlayerRef.current) {
      if (!res.fromCache) {
        setCachedCount((c) => Math.min(cacheableItems.length, c + 1));
      }
      speechFinishedRef.current = false;
      await wavPlayerRef.current.playBase64Wav(res.audioBase64);
      speechFinishedRef.current = true;
      return;
    }

    speakTextBrowser(fallbackText);
  }

  async function handlePlayNaturalSceneVoice() {
    if (!currentScene || loadingNaturalVoice) return;
    stopSpeech();
    setLoadingNaturalVoice(true);
    try {
      await narrateItemWithCache(currentScene.id, currentScene.narration);
    } finally {
      setLoadingNaturalVoice(false);
    }
  }

  async function handlePrecacheVideoAudio() {
    if (precachingAll) {
      precacheAbortRef.current?.abort();
      setPrecachingAll(false);
      return;
    }
    const controller = new AbortController();
    precacheAbortRef.current = controller;
    setPrecachingAll(true);
    setPrecacheNote(null);

    try {
      const result = await precacheTeacherAudioBatch({
        items: cacheableItems,
        readingSpeed,
        coachPersona: activeTeacher.id,
        voiceIntonation: activeIntonation.id,
        coachingLanguage,
        childId,
        signal: controller.signal,
        onProgress: (prog) => {
          setCachedCount(prog.alreadyCached + prog.newlyCached);
        },
      });
      const totalCached = result.alreadyCached + result.newlyCached;
      setCachedCount(totalCached);
      if (result.skippedDueToLimit) {
        setPrecacheNote(
          `Cached ${totalCached}/${result.total} clips. Cloud voice paused briefly to protect quota — tap again in a few seconds for the rest.`
        );
      } else {
        setPrecacheNote(
          `${totalCached}/${result.total} natural voice clips in ${activeTeacher.displayName} (${activeIntonation.shortLabel}) are ready for instant offline playback.`
        );
      }
    } finally {
      setPrecachingAll(false);
    }
  }

  // Reset player whenever topic / scene list changes
  useEffect(() => {
    stopSpeech();
    setSceneIndex(0);
    setSceneElapsedMs(0);
    setIsPlaying(false);
    setHasCompleted(false);
    setImgFailed(false);
    setActivePauseSceneId(null);
    setAnsweredPauseIds([]);
    setPauseFeedback(null);
    return () => {
      stopSpeech();
    };
  }, [sceneKey]);

  useEffect(() => {
    if (hasCompleted) {
      onVideoCompleted?.();
    }
  }, [hasCompleted, onVideoCompleted]);

  // Trigger voice narration on scene start when actively playing
  useEffect(() => {
    setImgFailed(false);
    if (isPlaying && currentScene && activePauseSceneId !== currentScene.id) {
      void narrateItemWithCache(currentScene.id, currentScene.narration);
    } else if (!isPlaying && activePauseSceneId !== currentScene?.id) {
      stopSpeech();
    }
    return () => {
      stopSpeech();
    };
  }, [isPlaying, sceneIndex, currentScene?.id]);

  // Advance scene progress clock while playing and trigger Pause & Point checkpoints
  useEffect(() => {
    if (!isPlaying || !currentScene) return;
    const tickMs = 100;
    const timer = window.setInterval(() => {
      setSceneElapsedMs((prev) => {
        const next = prev + tickMs;

        if (
          currentScene.pauseQuestion &&
          !answeredPauseIds.includes(currentScene.id) &&
          next >= currentScene.durationMs * 0.72
        ) {
          setIsPlaying(false);
          setActivePauseSceneId(currentScene.id);
          setPauseFeedback(null);
          void narrateItemWithCache(
            `${currentScene.id}:pause`,
            currentScene.pauseQuestion.prompt
          );
          return next;
        }

        const durationReady = next >= currentScene.durationMs;
        if (durationReady && (speechFinishedRef.current || next >= currentScene.durationMs + 4000)) {
          if (sceneIndex + 1 < scenes.length) {
            setSceneIndex((idx) => idx + 1);
            return 0;
          }
          setIsPlaying(false);
          setHasCompleted(true);
          return currentScene.durationMs;
        }
        return Math.min(next, currentScene.durationMs);
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [
    isPlaying,
    sceneIndex,
    scenes.length,
    currentScene?.id,
    currentScene?.durationMs,
    answeredPauseIds,
  ]);

  if (!currentScene) return null;

  const sceneProgressPct = Math.min(
    100,
    Math.round((sceneElapsedMs / Math.max(1, currentScene.durationMs)) * 100)
  );

  function handleAnswerPauseQuestion(choice: string) {
    if (!currentScene?.pauseQuestion) return;
    const isCorrect =
      choice.trim().toLowerCase() ===
      currentScene.pauseQuestion.expectedChoice.trim().toLowerCase();

    if (isCorrect) {
      setPauseFeedback({
        correct: true,
        message: `Spot on, ${childName}! ${currentScene.pauseQuestion.explanation}`,
      });
      speakTextBrowser(`Spot on! ${currentScene.pauseQuestion.explanation}`);
      setAnsweredPauseIds((prev) =>
        prev.includes(currentScene.id) ? prev : [...prev, currentScene.id]
      );
      window.setTimeout(() => {
        setActivePauseSceneId(null);
        setPauseFeedback(null);
        setIsPlaying(true);
      }, 1400);
    } else {
      setPauseFeedback({
        correct: false,
        message: `Almost! Hint: ${currentScene.pauseQuestion.explanation}`,
      });
      speakTextBrowser(currentScene.pauseQuestion.explanation);
    }
  }

  function handleTogglePlay() {
    if (activePauseSceneId) return;
    if (hasCompleted) {
      setSceneIndex(0);
      setSceneElapsedMs(0);
      setHasCompleted(false);
      setAnsweredPauseIds([]);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  }

  function handleJumpToScene(idx: number) {
    const bounded = Math.max(0, Math.min(scenes.length - 1, idx));
    setActivePauseSceneId(null);
    setPauseFeedback(null);
    setHasCompleted(false);
    setSceneIndex(bounded);
    setSceneElapsedMs(0);
  }

  function handleToggleMute() {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    isMutedRef.current = nextMuted;
    if (nextMuted) {
      stopSpeech();
    } else if (isPlayingRef.current && currentScene) {
      void narrateItemWithCache(currentScene.id, currentScene.narration);
    }
  }

  const pauseOverlayActive =
    activePauseSceneId === currentScene.id && Boolean(currentScene.pauseQuestion);

  return (
    <div className="space-y-4">
      {/* 16:9 Animated Storyboard or STEM Diagram Video Viewport */}
      <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 select-none">
        {currentScene.diagramKind ? (
          <div className="w-full h-full pt-12 pb-20 px-4 bg-slate-950 flex items-center justify-center">
            <StemDiagramVisual kind={currentScene.diagramKind} compact />
          </div>
        ) : imgFailed ? (
          <div className="w-full h-full bg-gradient-to-br from-sky-900 via-slate-900 to-amber-900 flex flex-col items-center justify-center p-6 text-center text-white">
            <Film className="w-10 h-10 text-sky-300 mb-3" aria-hidden="true" />
            <div className="font-display text-2xl font-bold">{currentScene.focusLabel}</div>
            <p className="text-sm text-slate-200 mt-1 max-w-md">{currentScene.title}</p>
          </div>
        ) : (
          <img
            key={`${currentScene.id}-${isPlaying ? 'play' : 'pause'}`}
            src={currentScene.imageUrl}
            alt={currentScene.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            style={{
              objectPosition: currentScene.objectPosition || '50% 50%',
              animation: isPlaying ? MOTION_ANIMATIONS[currentScene.motionPreset] : undefined,
            }}
            className="w-full h-full object-cover will-change-transform"
          />
        )}

        {/* Top Bar Scrim + Quiet Metadata */}
        <div className="absolute inset-x-0 top-0 p-4 bg-gradient-to-b from-slate-950/75 via-slate-950/30 to-transparent flex items-center justify-between gap-3">
          <div className="text-xs font-medium text-white/95 flex items-center gap-2 min-w-0">
            <Film className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
            <span className="truncate font-semibold">{title}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num shrink-0">
              Scene {sceneIndex + 1} of {scenes.length}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loadingNaturalVoice}
              onClick={() => void handlePlayNaturalSceneVoice()}
              className="min-h-[38px] px-3 rounded-xl bg-sky-600/85 hover:bg-sky-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {loadingNaturalVoice ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Hear {activeTeacher.displayName}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Unmute video voiceover' : 'Mute video voiceover'}
              className="min-w-[44px] min-h-[38px] px-3 rounded-xl bg-slate-950/65 hover:bg-slate-950/85 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{isMuted ? 'Muted' : 'Voice On'}</span>
            </button>
          </div>
        </div>

        {/* Interactive Pause & Point Checkpoint Overlay */}
        {pauseOverlayActive && currentScene.pauseQuestion && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 z-20">
            <div className="bg-white rounded-2xl p-5 max-w-md w-full space-y-4 text-slate-900 shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-sky-700">
                  Pause &amp; Point Check
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void narrateItemWithCache(
                      `${currentScene.id}:pause`,
                      currentScene.pauseQuestion!.prompt
                    )
                  }
                  className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hear Question</span>
                </button>
              </div>
              <p className="font-display font-bold text-lg text-slate-900 leading-snug">
                {currentScene.pauseQuestion.prompt}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {currentScene.pauseQuestion.choices.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => handleAnswerPauseQuestion(choice)}
                    className="min-h-[48px] px-3 py-2 rounded-xl border border-slate-200 bg-[#FAFBFD] hover:border-sky-500 hover:bg-sky-50 font-semibold text-sm text-slate-900 transition-colors cursor-pointer"
                  >
                    {choice}
                  </button>
                ))}
              </div>
              {pauseFeedback && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 ${
                    pauseFeedback.correct
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                      : 'bg-amber-50 text-amber-900 border border-amber-200'
                  }`}
                >
                  {pauseFeedback.correct && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  )}
                  <span>{pauseFeedback.message}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Center Tap-to-Play Overlay When Paused (and not inside Pause & Point check) */}
        {!isPlaying && !pauseOverlayActive && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/25">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="min-h-[56px] px-6 py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white font-display font-bold text-base sm:text-lg shadow-lg inline-flex items-center gap-3 transition-transform active:scale-95 cursor-pointer"
            >
              {hasCompleted ? (
                <>
                  <RotateCcw className="w-5 h-5" aria-hidden="true" />
                  <span>Replay Video Lesson</span>
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                  <span>
                    {sceneIndex === 0 && sceneElapsedMs === 0
                      ? 'Watch Video Lesson'
                      : 'Resume Video'}
                  </span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Measured Bottom Contrast Scrim + Large Read-Along Write-Up + Local Subtitle */}
        {!pauseOverlayActive && (
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent text-white space-y-1.5">
            <div className="text-xs font-semibold text-sky-300 tracking-wide">
              {currentScene.title} <span aria-hidden="true">·</span> {currentScene.focusLabel}
            </div>
            <p className="font-display text-lg sm:text-xl font-bold leading-snug text-white max-w-2xl text-balance">
              {currentScene.caption}
            </p>
            {currentScene.localSubtitle && (
              <p className="text-xs sm:text-sm font-semibold text-emerald-300">
                {currentScene.localSubtitle}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Video Transport & Clickable Scene Timeline + Pre-Cache Teacher Audio Bar */}
      <div className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-4 space-y-3">
        {/* Scene Progress Segments */}
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${scenes.length}, minmax(0, 1fr))` }}
        >
          {scenes.map((sc, idx) => {
            const fillPct =
              idx < sceneIndex ? 100 : idx === sceneIndex ? sceneProgressPct : 0;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => handleJumpToScene(idx)}
                aria-label={`Jump to scene ${idx + 1}: ${sc.title}`}
                className="group text-left space-y-1.5 cursor-pointer py-1"
              >
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      idx === sceneIndex ? 'bg-sky-600' : 'bg-sky-400'
                    }`}
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
                <div
                  className={`text-[11px] truncate ${
                    idx === sceneIndex
                      ? 'font-semibold text-slate-900'
                      : 'text-slate-500 group-hover:text-slate-700'
                  }`}
                >
                  {idx + 1}. {sc.title}
                </div>
              </button>
            );
          })}
        </div>

        {/* Play / Pause / Skip / Pre-Cache Audio / Hands-On Lab Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>{hasCompleted ? 'Replay' : 'Play'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleJumpToScene(sceneIndex - 1)}
              disabled={sceneIndex === 0}
              aria-label="Previous scene"
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-700 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <SkipBack className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleJumpToScene(sceneIndex + 1)}
              disabled={sceneIndex >= scenes.length - 1}
              aria-label="Next scene"
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-700 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4" aria-hidden="true" />
            </button>

            <span className="text-xs text-slate-600 font-mono-num pl-1">
              {formatSeconds(elapsedTotalMs)} / {formatSeconds(totalDurationMs)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handlePrecacheVideoAudio()}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                cachedCount >= cacheableItems.length && cacheableItems.length > 0
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-sky-50'
              }`}
            >
              {precachingAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-700" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              )}
              <span className="font-mono-num">
                {precachingAll
                  ? `Caching ${cachedCount}/${cacheableItems.length}...`
                  : `Cache ${activeTeacher.displayName} Audio (${cachedCount}/${cacheableItems.length})`}
              </span>
            </button>

            {subject && topic && (
              <button
                type="button"
                onClick={() => setShowHandsOnLab((prev) => !prev)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  showHandsOnLab
                    ? 'bg-sky-50 border-sky-300 text-sky-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{showHandsOnLab ? 'Hide Lab' : 'Hands-On Lab'}</span>
              </button>
            )}

            {!sessionStarted && (
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setIsPlaying(false);
                  onStartCoachPractice();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Practice with {childName}</span>
              </button>
            )}
          </div>
        </div>

        {precacheNote && (
          <p className="text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2">
            {precacheNote}
          </p>
        )}

        {showHandsOnLab && subject && topic && (
          <div className="pt-1">
            <InteractiveStageWidget
              subject={subject}
              topic={topic}
              levelBand={levelBand}
              compact
              onSpeak={speakTextBrowser}
            />
          </div>
        )}
      </div>
    </div>
  );
}
