import { useEffect, useRef, useState } from 'react';
import { Award, BookOpen, CheckCircle2, HelpCircle, Loader2, Mic, Square, Volume2, X } from 'lucide-react';
import { READ_ALONG_PASSAGES } from '../data/readAlongPassages';
import { blobToBase64 } from '../lib/audioEngine';
import { getAuthIdToken } from '../lib/firebase';
import { ChildProfile, ReadAlongEvaluationResponse } from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface ReadAlongCoachProps {
  child: ChildProfile;
  coachName?: string;
  isNigerianIntonation?: boolean;
  onClose: () => void;
  onSpeakWord: (text: string) => void;
  onFluencyComplete: (
    wcpm: number,
    earnedFluencyBadge: boolean,
    accuracyPct: number,
    passageTitle: string
  ) => Promise<void> | void;
}

function normalizeToken(word: string): string {
  return word.replace(/[^a-zA-Z0-9\u00C0-\u024F\u0600-\u06FF\u4e00-\u9fff']/g, '').toLowerCase();
}

export function ReadAlongCoach({
  child,
  coachName = 'Aunty Ada',
  isNigerianIntonation = true,
  onClose,
  onSpeakWord,
  onFluencyComplete,
}: ReadAlongCoachProps) {
  const [selectedPassageId, setSelectedPassageId] = useState(
    READ_ALONG_PASSAGES.find((p) => p.levelBand === 'primary')?.id ?? READ_ALONG_PASSAGES[0].id
  );
  const [recording, setRecording] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [typedFallback, setTypedFallback] = useState('');
  const [showTypedFallback, setShowTypedFallback] = useState(false);
  const [result, setResult] = useState<ReadAlongEvaluationResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Real-time word-by-word highlighting & gentle hesitation tracker (honoring child.pauseToleranceMs)
  const [activeWordIdx, setActiveWordIdx] = useState<number>(0);
  const [hesitationHintIdx, setHesitationHintIdx] = useState<number | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const startTimeRef = useRef<number>(0);
  const lastWordProgressAtRef = useRef<number>(0);

  const passage =
    READ_ALONG_PASSAGES.find((p) => p.id === selectedPassageId) ?? READ_ALONG_PASSAGES[0];
  const words = passage.text.split(/\s+/);
  const pauseGraceMs = Math.max(1500, Math.min(6000, child.pauseToleranceMs || 2500));

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setElapsedSec(Math.max(1, Math.round((now - startTimeRef.current) / 1000)));
      // Offer a non-intrusive visual sound cue only after exceeding the child's pauseToleranceMs
      if (now - lastWordProgressAtRef.current >= pauseGraceMs) {
        setHesitationHintIdx((prev) => (prev === null ? activeWordIdx : prev));
      }
    }, 350);
    return () => window.clearInterval(id);
  }, [recording, pauseGraceMs, activeWordIdx]);

  useEffect(() => {
    return () => {
      try {
        speechRecRef.current?.stop();
      } catch {
        // ignore stop failures
      }
      if (streamRef.current) {
        for (const t of streamRef.current.getTracks()) t.stop();
      }
    };
  }, []);

  async function submitFluencyCheck(payload: {
    audioBase64?: string;
    mimeType?: string;
    spokenText?: string;
    durationSec: number;
  }) {
    setEvaluating(true);
    setErrorMsg(null);
    try {
      const idToken = await getAuthIdToken();
      const res = await fetch('/api/tutor/read-along', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          childId: child.id,
          targetText: passage.text,
          durationSec: Math.max(4, payload.durationSec),
          coachingLanguage: passage.language,
          ...(payload.spokenText
            ? { spokenText: payload.spokenText }
            : { audioBase64: payload.audioBase64, mimeType: payload.mimeType }),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as ReadAlongEvaluationResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not evaluate reading passage.');
      }
      setResult(data);
      setActiveWordIdx(words.length);
      setHesitationHintIdx(null);
      await onFluencyComplete(
        data.wcpm,
        data.earnedFluencyBadge,
        data.accuracyPct,
        passage.title
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to score reading fluency.');
    } finally {
      setEvaluating(false);
    }
  }

  function startLiveSpeechTracker() {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecCtor) return;

    try {
      const rec = new SpeechRecCtor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang =
        passage.language === 'french'
          ? 'fr-FR'
          : passage.language === 'spanish'
            ? 'es-ES'
            : isNigerianIntonation
              ? 'en-NG'
              : 'en-US';
      rec.onresult = (ev: SpeechRecognitionEventLike) => {
        let fullTranscript = '';
        for (let i = 0; i < ev.results.length; i++) {
          fullTranscript += ` ${ev.results[i]?.[0]?.transcript ?? ''}`;
        }
        const spokenTokens = fullTranscript
          .trim()
          .split(/\s+/)
          .map(normalizeToken)
          .filter(Boolean);
        if (spokenTokens.length === 0) return;

        // Walk forward through passage tokens as spoken tokens match
        let matchedCursor = 0;
        for (const spoken of spokenTokens) {
          for (let look = matchedCursor; look < Math.min(words.length, matchedCursor + 4); look++) {
            const target = normalizeToken(words[look]);
            if (target && (target === spoken || (spoken.length >= 2 && target.startsWith(spoken)))) {
              matchedCursor = look + 1;
              break;
            }
          }
        }
        const nextIdx = Math.min(words.length - 1, Math.max(matchedCursor, Math.min(words.length - 1, spokenTokens.length - 1)));
        setActiveWordIdx((prev) => {
          if (nextIdx > prev) {
            lastWordProgressAtRef.current = Date.now();
            setHesitationHintIdx(null);
            return nextIdx;
          }
          return prev;
        });
      };
      rec.onerror = () => {
        // Silent graceful fallback if browser recognizer isn't available
      };
      rec.start();
      speechRecRef.current = rec;
    } catch {
      // ignore SpeechRecognition unavailability
    }
  }

  async function handleStartRecording() {
    setErrorMsg(null);
    setResult(null);
    setActiveWordIdx(0);
    setHesitationHintIdx(null);
    lastWordProgressAtRef.current = Date.now();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        try {
          speechRecRef.current?.stop();
        } catch {
          // ignore stop issues
        }
        speechRecRef.current = null;
        for (const t of stream.getTracks()) t.stop();
        streamRef.current = null;
        const duration = Math.max(4, Math.round((Date.now() - startTimeRef.current) / 1000));
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 400) {
          setErrorMsg('No voice detected — try speaking closer to your mic or use text practice.');
          return;
        }
        const audioBase64 = await blobToBase64(blob);
        await submitFluencyCheck({
          audioBase64,
          mimeType: recorder.mimeType || 'audio/webm',
          durationSec: duration,
        });
      };

      startTimeRef.current = Date.now();
      setElapsedSec(1);
      mediaRecorderRef.current = recorder;
      recorder.start();
      startLiveSpeechTracker();
      setRecording(true);
    } catch {
      setShowTypedFallback(true);
      setErrorMsg('Microphone unavailable — you can still practice reading below or check microphone settings.');
    }
  }

  function handleStopRecording() {
    setRecording(false);
    try {
      speechRecRef.current?.stop();
    } catch {
      // ignore stop issues
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="read-along-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 id="read-along-title" className="font-display text-xl font-bold text-slate-900">
                Read Along With Me · Oral Fluency
              </h2>
              <p className="text-xs text-slate-500">
                Words highlight softly as {child.name} reads aloud. Respects {(pauseGraceMs / 1000).toFixed(1)}s pause tolerance before showing sound hints.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Read Along studio"
            className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {READ_ALONG_PASSAGES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedPassageId(item.id);
                setResult(null);
                setErrorMsg(null);
                setActiveWordIdx(0);
                setHesitationHintIdx(null);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                passage.id === item.id
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.title}
            </button>
          ))}
        </div>

        <div className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">{passage.levelLabel}</span>
            <button
              type="button"
              onClick={() => onSpeakWord(passage.text)}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-sky-50 text-sky-800 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Hear {coachName} Read First</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2 leading-loose">
            {words.map((word, idx) => {
              const clean = normalizeToken(word);
              const isTricky = result?.trickyWords.some(
                (t) => normalizeToken(t) === clean
              );
              const isCompletedWord = recording && idx < activeWordIdx;
              const isCurrentWord = recording && idx === activeWordIdx;
              const hasGentleCue = recording && hesitationHintIdx === idx;
              return (
                <button
                  key={`${word}-${idx}`}
                  type="button"
                  onClick={() => {
                    onSpeakWord(word);
                    if (recording) {
                      setActiveWordIdx(Math.min(words.length - 1, idx + 1));
                      lastWordProgressAtRef.current = Date.now();
                      setHesitationHintIdx(null);
                    }
                  }}
                  title="Tap to hear word"
                  className={`px-2 py-1 rounded-lg text-lg font-display font-medium transition-all cursor-pointer ${
                    isTricky
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : isCurrentWord
                        ? 'bg-sky-600 text-white shadow-xs scale-105'
                        : isCompletedWord
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'hover:bg-sky-100 text-slate-900'
                  }`}
                >
                  {word}
                  {hasGentleCue && ' ♪'}
                </button>
              );
            })}
          </div>

          {recording && hesitationHintIdx !== null && words[hesitationHintIdx] && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 text-xs text-sky-900">
              <div className="flex items-center gap-2 font-medium">
                <HelpCircle className="w-4 h-4 text-sky-600 shrink-0" />
                <span>
                  Take your time on &ldquo;{words[hesitationHintIdx]}&rdquo; — tap it if you&apos;d like {coachName} to sound it out gently!
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSpeakWord(words[hesitationHintIdx!])}
                className="px-2.5 py-1 rounded-lg bg-white border border-sky-200 font-semibold text-sky-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Model Sound</span>
              </button>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs font-medium text-amber-900">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {recording ? (
              <button
                type="button"
                onClick={handleStopRecording}
                className="min-h-[48px] px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-2xl inline-flex items-center gap-2 cursor-pointer"
              >
                <Square className="w-4 h-4" />
                <span>Done Reading ({elapsedSec}s)</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={evaluating}
                onClick={() => void handleStartRecording()}
                className="min-h-[48px] px-5 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 text-white text-sm font-semibold rounded-2xl inline-flex items-center gap-2 cursor-pointer"
              >
                {evaluating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
                <span>{evaluating ? 'Listening & Checking...' : 'Start Reading Out Loud'}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowTypedFallback((s) => !s)}
            className="text-xs font-semibold text-slate-600 underline cursor-pointer"
          >
            {showTypedFallback ? 'Hide Text Practice' : 'Practice Without Mic'}
          </button>
        </div>

        {showTypedFallback && (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Type or paste the passage words you read aloud to test fluency alignment:
            </label>
            <textarea
              rows={2}
              value={typedFallback}
              onChange={(e) => setTypedFallback(e.target.value)}
              placeholder={passage.text}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <button
              type="button"
              disabled={evaluating || !typedFallback.trim()}
              onClick={() =>
                void submitFluencyCheck({
                  spokenText: typedFallback.trim(),
                  durationSec: 18,
                })
              }
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 text-white text-xs font-semibold cursor-pointer"
            >
              Score Reading Check
            </button>
          </div>
        )}

        {result && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-emerald-900 font-display font-bold text-lg">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>{result.wcpm} WCPM · {result.accuracyPct}% Accuracy</span>
              </div>
              {result.earnedFluencyBadge && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                  <Award className="w-4 h-4 text-amber-600" />
                  Read-Along Fluency Badge Earned
                </span>
              )}
            </div>
            <p className="text-sm text-emerald-950">{result.coachFeedback}</p>
            {result.trickyWords.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-semibold text-slate-700">Tap to practice tricky words:</span>
                {result.trickyWords.map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => onSpeakWord(word)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-amber-900 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>{word}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
