import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Film,
  Languages,
  Loader2,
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
import { formatClassLevel, getSubjectSuggestionsForChild } from '../data/curriculum';
import { resolveLessonMedia, topicHasVideoLesson } from '../data/lessonMedia';
import {
  CURRICULUM_CATALOG_VERSION,
  CURRICULUM_SOURCE,
  findCurriculumUnit,
  getCatalogUnitsForBand,
  inferLevelBandFromChild,
} from '../data/curriculumCatalog';
import {
  blobToBase64,
  float32ToBase64Pcm16,
  PcmStreamPlayer,
  WavAudioPlayer,
} from '../lib/audioEngine';
import { getAuthIdToken } from '../lib/firebase';
import { readSseStream } from '../lib/sseStream';
import {
  ChildProfile,
  CoachingLanguage,
  CoachingSession,
  CurriculumLabelMode,
  LevelBand,
  MasteryStatus,
  SpeechMode,
  StageCard,
  TutorTurnMessage,
  TutorTurnResponse,
} from '../types';
import { ChildAvatar } from './ChildAvatar';
import { LessonVideoPlayer } from './LessonVideoPlayer';

interface CoachingStudioProps {
  child: ChildProfile;
  labelMode: CurriculumLabelMode;
  childSessions?: CoachingSession[];
  onAwardBadges?: (childId: string, allBadgeIds: string[]) => Promise<void>;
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
  childSessions = [],
  onAwardBadges,
  onBackToLauncher,
  onSaveSession,
}: CoachingStudioProps) {
  const suggestions = getSubjectSuggestionsForChild(child);

  const normalizeSpeechMode = (mode?: SpeechMode): SpeechMode =>
    mode === 'live_conversation' ? 'live_conversation' : 'patient_turn';

  const [selectedSubject, setSelectedSubject] = useState(suggestions[0].subject);
  const [selectedTopic, setSelectedTopic] = useState(suggestions[0].topics[0]);
  const [customTopic, setCustomTopic] = useState('');
  const [speechMode, setSpeechMode] = useState<SpeechMode>(() =>
    normalizeSpeechMode(child.speechMode)
  );
  const [coachingLanguage, setCoachingLanguage] = useState<CoachingLanguage>('english');
  const [isMasteryCheck, setIsMasteryCheck] = useState(false);
  const [curatedQuestionIdx, setCuratedQuestionIdx] = useState(0);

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
    topicHasVideoLesson(suggestions[0].subject, suggestions[0].topics[0], 'english')
      ? 'video'
      : 'picture'
  );
  const [lessonImageFailed, setLessonImageFailed] = useState(false);

  const [stageCard, setStageCard] = useState<StageCard>({
    title: `Ready for ${child.name}`,
    promptDisplay: `Pick a topic above and tap "Start Lesson" to hear Coach Sunny!`,
    visualHint:
      child.speechMode === 'patient_turn'
        ? 'Take all the time you need—Coach Sunny will always wait patiently for you.'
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
  const liveProcessorRef = useRef<ScriptProcessorNode | null>(null);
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
  const childTurnsCountRef = useRef(0);
  const selectedSubjectRef = useRef(selectedSubject);
  const coachingLanguageRef = useRef(coachingLanguage);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  useEffect(() => {
    knownBadgesRef.current = Array.from(
      new Set([...(child.earnedBadges ?? []), ...knownBadgesRef.current])
    );
  }, [child.earnedBadges]);

  useEffect(() => {
    selectedSubjectRef.current = selectedSubject;
  }, [selectedSubject]);

  useEffect(() => {
    coachingLanguageRef.current = coachingLanguage;
  }, [coachingLanguage]);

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

  // Reset studio when switching child
  useEffect(() => {
    cleanupAllAudioAndSocket();
    const first = getSubjectSuggestionsForChild(child)[0];
    setSelectedSubject(first.subject);
    setSelectedTopic(first.topics[0]);
    setSpeechMode(normalizeSpeechMode(child.speechMode));
    setCoachingLanguage('english');
    setSessionStarted(false);
    setStudioState('idle');
    setMessages([]);
    setLiveCoachCaption('');
    setLiveChildCaption('');
    setStreamingCoachReply('');
    setUnlockedBadgesBanner([]);
    knownBadgesRef.current = child.earnedBadges ?? [];
    sessionStarsRef.current = 0;
    masteryPassedRef.current = 0;
    masteryTotalRef.current = 0;
    masteryScoreSumRef.current = 0;
    masteryReceiptsRef.current = [];
    activeCuratedQuestionRef.current = null;
    childTurnsCountRef.current = 0;
    setSessionStars(0);
    setMasteryPassed(0);
    setMasteryTotal(0);
    setIsMasteryCheck(false);
    setCuratedQuestionIdx(0);
    setSavedSummary(null);
    setErrorMsg(null);
    setLessonImageFailed(false);
    setStageViewMode(
      (child.age <= 7 || child.visualSupportLevel === 'high_visual') &&
        topicHasVideoLesson(first.subject, first.topics[0], 'english')
        ? 'video'
        : 'picture'
    );
    setStageCard({
      title: `Ready for ${child.name}`,
      promptDisplay: `Choose a topic above and tap "Start Lesson" to meet Coach Sunny!`,
      visualHint:
        child.speechMode === 'patient_turn'
          ? 'Zero-rush mode is on: Coach Sunny waits patiently until you tap Done Speaking.'
          : 'You can speak freely with Coach Sunny or tap helpful answer cards.',
      choices: [],
      stepLabel: 'Welcome Desk',
    });
  }, [child.id]);

  useEffect(() => {
    setLessonImageFailed(false);
    const hasVideo = topicHasVideoLesson(selectedSubject, selectedTopic, coachingLanguage);
    if (!hasVideo) {
      setStageViewMode('picture');
    } else if ((child.age <= 7 || child.visualSupportLevel === 'high_visual') && !sessionStarted) {
      setStageViewMode('video');
    }
  }, [selectedSubject, selectedTopic, coachingLanguage, child.age, child.visualSupportLevel]);

  function evaluateAndGrantBadges(options?: {
    isFinishing?: boolean;
    overrideStars?: number;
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
      },
    });

    if (newlyAwarded.length > 0) {
      const merged = Array.from(
        new Set([...knownBadgesRef.current, ...newlyAwarded.map((b) => b.id)])
      );
      knownBadgesRef.current = merged;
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
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang =
        lang === 'french' ? 'fr-FR' : lang === 'spanish' ? 'es-ES' : 'en-US';
      utterance.rate =
        readingSpeed === 'gentle' ? 0.85 : readingSpeed === 'brisk' ? 1.12 : 0.98;
      utterance.onend = () => onEnd?.();
      utterance.onerror = () => onEnd?.();
      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      return false;
    }
  }

  function cleanupAllAudioAndSocket() {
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
        throw new Error(errData.error || 'Coach Sunny could not respond right now.');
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
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setStreamingCoachReply('');
      setStudioState('idle');
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Coach Sunny.');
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
    } catch {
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

    if (lang === 'french') {
      const frenchGroup = suggestions.find((s) => s.subject === 'French Language');
      if (frenchGroup && selectedSubject !== 'French Language') {
        setSelectedSubject(frenchGroup.subject);
        setSelectedTopic(frenchGroup.topics[0]);
      }
    } else if (lang === 'spanish') {
      const spanishGroup = suggestions.find((s) => s.subject === 'Spanish Language');
      if (spanishGroup && selectedSubject !== 'Spanish Language') {
        setSelectedSubject(spanishGroup.subject);
        setSelectedTopic(spanishGroup.topics[0]);
      }
    } else if (
      selectedSubject === 'French Language' ||
      selectedSubject === 'Spanish Language'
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

    const curatedCtx = activeCuratedQuestionRef.current;
    if (curatedCtx) {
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
    setSessionStars(0);
    setMasteryPassed(0);
    setMasteryTotal(0);
    setCuratedQuestionIdx(0);
    setSessionStarted(false);
    setSavedSummary(null);
  }

  function handleLoadCuratedQuestion() {
    if (!activeCurriculumUnit || activeCurriculumUnit.assessmentQuestions.length === 0) return;
    const questions = activeCurriculumUnit.assessmentQuestions;
    const q = questions[curatedQuestionIdx % questions.length];
    activeCuratedQuestionRef.current = {
      unitId: activeCurriculumUnit.id,
      questionId: q.id,
    };
    setErrorMsg(null);
    setCuratedQuestionIdx((prev) => prev + 1);
    setIsMasteryCheck(true);
    setSessionStarted(true);
    setStageCard({
      title: `${activeCurriculumUnit.topic} (${activeCurriculumUnit.term})`,
      promptDisplay: q.prompt,
      visualHint: activeCurriculumUnit.lessonContent.overview,
      choices: q.choices,
      stepLabel: `Curated Mastery Check ${(curatedQuestionIdx % questions.length) + 1}/${questions.length}`,
    });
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
        completeData.highlightSummary || `${child.name} practiced ${selectedTopic} with Coach Sunny.`;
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
  const lessonMedia = resolveLessonMedia(selectedSubject, selectedTopic, coachingLanguage);
  const hasVideoLesson = Boolean(lessonMedia.videoScenes && lessonMedia.videoScenes.length > 0);

  function speakQuickPrompt(spokenText: string) {
    if (!spokenText.trim()) return;
    if (
      !speakWithBrowserFallback(spokenText, coachingLanguageRef.current, child.readingSpeed)
    ) {
      void speakTextWithCoachVoice(spokenText);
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
            label: 'Coach Sunny is speaking',
            color: 'text-sky-700 bg-sky-50 border-sky-200',
            icon: <Volume2 className="w-4 h-4" aria-hidden="true" />,
          }
        : studioState === 'thinking'
          ? {
              label: 'Coach Sunny is preparing...',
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

        <div className="flex flex-wrap items-center gap-3">
          {/* Curriculum Language Selector */}
          <div
            role="group"
            aria-label="Lesson language"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            <span className="pl-2 pr-1 text-slate-500 inline-flex items-center" aria-hidden="true">
              <Languages className="w-3.5 h-3.5" />
            </span>
            {(
              [
                { id: 'english', label: 'English' },
                { id: 'french', label: 'French' },
                { id: 'spanish', label: 'Spanish' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectLanguage(opt.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  coachingLanguage === opt.id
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
            disabled={savingSession || messages.length === 0}
            onClick={handleFinishAndSave}
            className={`px-4 py-2.5 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 ${
              messages.length === 0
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
                  if (group.subject === 'French Language') {
                    setCoachingLanguage('french');
                  } else if (group.subject === 'Spanish Language') {
                    setCoachingLanguage('spanish');
                  } else if (
                    coachingLanguage === 'french' ||
                    coachingLanguage === 'spanish'
                  ) {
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

          <form onSubmit={handleApplyCustomTopic} className="flex items-center gap-2">
            <input
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder="Or type any homework topic..."
              className="px-3 py-2 text-xs bg-[#FAFBFD] border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500 w-56"
            />
            <button
              type="submit"
              className="px-3 py-2 text-xs font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Set Topic
            </button>
          </form>
        </div>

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
            role="group"
            aria-label="Session focus mode"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            <button
              type="button"
              onClick={() => setIsMasteryCheck(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !isMasteryCheck
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Guided Practice
            </button>
            <button
              type="button"
              onClick={() => setIsMasteryCheck(true)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isMasteryCheck
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mastery Check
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
              </p>
              <p className="text-[11px] text-slate-500">
                {activeCurriculumUnit.nerdcReference} <span aria-hidden="true">·</span> v
                {CURRICULUM_CATALOG_VERSION}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeCurriculumUnit.assessmentQuestions.length > 0 && (
                <button
                  type="button"
                  onClick={handleLoadCuratedQuestion}
                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Load Curated Check Question
                </button>
              )}
              <span className="text-[11px] font-medium text-indigo-700">
                {isMasteryCheck
                  ? 'Assessment checks enabled'
                  : 'Effort stars active · Mastery Check ready'}
              </span>
            </div>
          </div>
        )}
      </section>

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
          <button
            type="button"
            onClick={() => setUnlockedBadgesBanner([])}
            className="text-xs font-semibold text-amber-900 underline cursor-pointer shrink-0 self-start sm:self-center"
          >
            Keep Going
          </button>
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

      {/* Two-Zone Adaptive Coaching Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Interactive Stage (7 columns ~ 60%) */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="flex items-center gap-4">
              <ChildAvatar avatarKey="coach" name="Coach Sunny" className="w-16 h-16" />
              <div className="space-y-1">
                <div className="text-xs font-medium text-slate-500">
                  {selectedSubject} <span aria-hidden="true">·</span> {selectedTopic}
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900">Coach Sunny</h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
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

          {/* Bold Picture-Book Illustration & Write-Up OR Video Lesson */}
          {stageViewMode === 'video' && hasVideoLesson && lessonMedia.videoScenes ? (
            <LessonVideoPlayer
              title={lessonMedia.videoTitle || selectedTopic}
              scenes={lessonMedia.videoScenes}
              coachingLanguage={coachingLanguage}
              readingSpeed={child.readingSpeed}
              childName={child.name}
              sessionStarted={sessionStarted}
              onStartCoachPractice={handleStartLesson}
            />
          ) : (
            <div className="space-y-5">
              <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-100">
                {lessonImageFailed ? (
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
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakQuickPrompt(`${lessonMedia.headline}. ${lessonMedia.writeUp}`)
                    }
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="w-4 h-4 text-sky-700" aria-hidden="true" />
                    <span>Hear Write-Up</span>
                  </button>
                </div>

                <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance leading-tight">
                  {lessonMedia.headline}
                </h3>

                <p className="text-base sm:text-lg text-slate-700 leading-relaxed">
                  {lessonMedia.writeUp}
                </p>

                {/* Tap-to-Hear Visual Word & Sound Cues for Pre-Readers */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {lessonMedia.pictureCues.map((cue) => (
                    <button
                      key={cue.word}
                      type="button"
                      onClick={() => speakQuickPrompt(cue.spokenText)}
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
              </div>
            </div>
          )}

          {/* Interactive Lesson Question & Tappable Answer Cards */}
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
                isHighVisual ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
              }`}
            >
              {stageCard.promptDisplay}
            </div>

            {stageCard.visualHint && (
              <p className="text-sm text-slate-600 leading-relaxed">{stageCard.visualHint}</p>
            )}

            {/* Tappable Visual Answer Cards with Individual Read-Aloud */}
            {stageCard.choices && stageCard.choices.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {stageCard.choices.map((choice) => (
                  <div
                    key={choice}
                    className="flex items-stretch rounded-2xl border border-slate-200 bg-[#FAFBFD] hover:border-sky-400 transition-colors overflow-hidden"
                  >
                    <button
                      type="button"
                      disabled={studioState === 'thinking'}
                      onClick={() => void handleStudentTextOrChoice(choice)}
                      className={`flex-1 text-left px-5 py-3.5 font-semibold text-slate-900 hover:bg-sky-50/50 transition-colors cursor-pointer ${
                        isHighVisual ? 'min-h-[60px] text-lg' : 'min-h-[52px] text-base'
                      }`}
                    >
                      {choice}
                    </button>
                    <button
                      type="button"
                      aria-label={`Hear choice ${choice}`}
                      onClick={() => speakQuickPrompt(choice)}
                      className="min-w-[48px] px-3 border-l border-slate-200 bg-white hover:bg-sky-50 text-sky-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Primary Voice Controls */}
          {errorMsg && (
            <div
              role="status"
              className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-2.5 text-xs font-medium"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {!sessionStarted ? (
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
                      ? `Start Live Voice with ${child.name}`
                      : `Start Lesson for ${child.name}`}
                </span>
              </button>
            ) : speechMode === 'patient_turn' ? (
              <>
                {studioState === 'listening' ? (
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
        </section>

        {/* Right Zone: Conversation Transcript & Backup Input (5 columns ~ 40%) */}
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
                  Coach Sunny is ready for {child.name}.
                </p>
                <p className="text-xs text-slate-500 leading-relaxed max-w-xs">
                  {child.speechMode === 'patient_turn'
                    ? `Patient Voice mode gives ${child.name} unlimited time to speak at a comfortable rhythm.`
                    : 'Tap Start Lesson to hear Coach Sunny greet and guide your session.'}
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
                        {isCoach ? 'Coach Sunny' : child.name}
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
                        {msg.text}
                      </div>
                    </div>
                  );
                })}
                {streamingCoachReply && (
                  <div className="flex flex-col items-start">
                    <div className="text-[11px] font-medium text-slate-500 mb-1 px-1">
                      Coach Sunny · Speaking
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
                      Coach Sunny · Live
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
      </div>
    </main>
  );
}
