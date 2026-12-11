import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Film,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SceneMotionPreset, VideoLessonScene } from '../data/lessonMedia';
import { CoachingLanguage, ReadingSpeed } from '../types';

interface LessonVideoPlayerProps {
  title: string;
  scenes: VideoLessonScene[];
  coachingLanguage: CoachingLanguage;
  readingSpeed: ReadingSpeed;
  childName: string;
  sessionStarted: boolean;
  onStartCoachPractice: () => void;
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
  childName,
  sessionStarted,
  onStartCoachPractice,
}: LessonVideoPlayerProps) {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasCompleted, setHasCompleted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [sceneElapsedMs, setSceneElapsedMs] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  const isPlayingRef = useRef(false);
  const isMutedRef = useRef(false);
  const speechFinishedRef = useRef(true);
  const sceneKey = scenes.map((s) => s.id).join('|');

  isPlayingRef.current = isPlaying;
  isMutedRef.current = isMuted;

  const currentScene = scenes[sceneIndex] ?? scenes[0];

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

  function stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speechSynthesis cancel issues
      }
    }
    speechFinishedRef.current = true;
  }

  function speakSceneNarration(scene: VideoLessonScene) {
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
      const utterance = new SpeechSynthesisUtterance(scene.narration);
      utterance.lang =
        coachingLanguage === 'french'
          ? 'fr-FR'
          : coachingLanguage === 'spanish'
            ? 'es-ES'
            : 'en-US';
      utterance.rate =
        readingSpeed === 'gentle' ? 0.85 : readingSpeed === 'brisk' ? 1.1 : 0.96;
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

  // Reset player whenever topic / scene list changes
  useEffect(() => {
    stopSpeech();
    setSceneIndex(0);
    setSceneElapsedMs(0);
    setIsPlaying(false);
    setHasCompleted(false);
    setImgFailed(false);
    return () => {
      stopSpeech();
    };
  }, [sceneKey]);

  // Trigger voice narration on scene start when actively playing
  useEffect(() => {
    setImgFailed(false);
    if (isPlaying && currentScene) {
      speakSceneNarration(currentScene);
    } else {
      stopSpeech();
    }
    return () => {
      stopSpeech();
    };
  }, [isPlaying, sceneIndex, currentScene?.id]);

  // Advance scene progress clock while playing
  useEffect(() => {
    if (!isPlaying || !currentScene) return;
    const tickMs = 100;
    const timer = window.setInterval(() => {
      setSceneElapsedMs((prev) => {
        const next = prev + tickMs;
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
  }, [isPlaying, sceneIndex, scenes.length, currentScene?.id, currentScene?.durationMs]);

  if (!currentScene) return null;

  const sceneProgressPct = Math.min(
    100,
    Math.round((sceneElapsedMs / Math.max(1, currentScene.durationMs)) * 100)
  );

  function handleTogglePlay() {
    if (hasCompleted) {
      setSceneIndex(0);
      setSceneElapsedMs(0);
      setHasCompleted(false);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  }

  function handleJumpToScene(idx: number) {
    const bounded = Math.max(0, Math.min(scenes.length - 1, idx));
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
      speakSceneNarration(currentScene);
    }
  }

  return (
    <div className="space-y-4">
      {/* 16:9 Animated Storyboard Video Viewport */}
      <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 select-none">
        {imgFailed ? (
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
        <div className="absolute inset-x-0 top-0 p-4 bg-gradient-to-b from-slate-950/75 via-slate-950/30 to-transparent flex items-center justify-between gap-4">
          <div className="text-xs font-medium text-white/95 flex items-center gap-2 min-w-0">
            <Film className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
            <span className="truncate font-semibold">{title}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num shrink-0">
              Scene {sceneIndex + 1} of {scenes.length}
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? 'Unmute video voiceover' : 'Mute video voiceover'}
            className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-slate-950/65 hover:bg-slate-950/85 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isMuted ? 'Muted' : 'Voice On'}</span>
          </button>
        </div>

        {/* Center Tap-to-Play Overlay When Paused */}
        {!isPlaying && (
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

        {/* Measured Bottom Contrast Scrim + Large Read-Along Write-Up */}
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent text-white space-y-1.5">
          <div className="text-xs font-semibold text-sky-300 tracking-wide">
            {currentScene.title} <span aria-hidden="true">·</span> {currentScene.focusLabel}
          </div>
          <p className="font-display text-lg sm:text-xl font-bold leading-snug text-white max-w-2xl text-balance">
            {currentScene.caption}
          </p>
        </div>
      </div>

      {/* Video Transport & Clickable Scene Timeline */}
      <div className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-4 space-y-3">
        {/* Scene Progress Segments */}
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${scenes.length}, minmax(0, 1fr))` }}>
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

        {/* Play / Pause / Skip / Ready Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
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
    </div>
  );
}
