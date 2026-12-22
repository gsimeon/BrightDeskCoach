import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Loader2,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { getAuthIdToken } from '../lib/firebase';
import { queueOfflineAttempt } from '../lib/offlinePacks';
import { useVoiceRecorder } from '../lib/useVoiceRecorder';
import { matchSpokenAnswerToChoice } from '../lib/voiceAnswerMatch';
import {
  ChildProfile,
  CoachingLanguage,
  CurriculumAssessmentQuestion,
  CurriculumUnit,
  MasteryStatus,
  StudioDeskMode,
} from '../types';
import { MathText } from './MathText';

interface QuizAnswerRecord {
  question: CurriculumAssessmentQuestion;
  submittedAnswer: string;
  correct: boolean;
  score: number;
  explanation: string;
  offlineQueued: boolean;
}

interface MasteryQuizPanelProps {
  child: ChildProfile;
  unit: CurriculumUnit;
  teacherName: string;
  deskMode: StudioDeskMode;
  coachingLanguage?: CoachingLanguage;
  defaultTimed?: boolean;
  onSpeak: (text: string) => void;
  onQuestionGraded: (result: {
    questionId: string;
    receiptToken?: string;
    passed: boolean;
    score: number;
  }) => void;
  onSaveProgressToProfile: () => Promise<void> | void;
  onPracticeWeakQuestions?: (weakPrompts: string[]) => void;
  onClose: () => void;
}

function formatTimerClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function MasteryQuizPanel({
  child,
  unit,
  teacherName,
  deskMode,
  coachingLanguage = 'english',
  defaultTimed = true,
  onSpeak,
  onQuestionGraded,
  onSaveProgressToProfile,
  onPracticeWeakQuestions,
  onClose,
}: MasteryQuizPanelProps) {
  const quizQuestions = useMemo(
    () => unit.assessmentQuestions.slice(0, 5),
    [unit.assessmentQuestions]
  );
  const recommendedDurationSec = Math.max(90, quizQuestions.length * 45);

  const [timedMode, setTimedMode] = useState(defaultTimed);
  const [secondsLeft, setSecondsLeft] = useState<number>(recommendedDurationSec);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [records, setRecords] = useState<Record<string, QuizAnswerRecord>>({});
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [timeExpired, setTimeExpired] = useState(false);
  const [savingToProfile, setSavingToProfile] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [spokenBanner, setSpokenBanner] = useState<string | null>(null);

  const timerActiveRef = useRef(true);
  timerActiveRef.current = !quizCompleted;

  useEffect(() => {
    if (quizCompleted) return;
    const id = window.setInterval(() => {
      if (!timerActiveRef.current) return;
      setElapsedSec((prev) => prev + 1);
      if (timedMode) {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            setTimeExpired(true);
            setQuizCompleted(true);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [timedMode, quizCompleted]);

  const currentQuestion = quizQuestions[currentIdx];
  const currentRecord = currentQuestion ? records[currentQuestion.id] : undefined;

  const {
    recording: voiceRecording,
    transcribing: voiceTranscribing,
    voiceError,
    setVoiceError,
    startRecording: startVoiceAnswer,
    stopRecording: stopVoiceAnswer,
  } = useVoiceRecorder({
    childId: child.id,
    childName: child.name,
    subject: unit.subject,
    topic: unit.topic,
    coachingLanguage,
    onTranscript: async (spoken) => {
      if (!currentQuestion || currentRecord) return;
      const match = matchSpokenAnswerToChoice(spoken, currentQuestion.choices);
      if (match) {
        setSpokenBanner(`Heard "${spoken}" → Selected "${match.matchedChoice}"`);
        await handleSelectAnswer(match.matchedChoice);
      } else {
        setSpokenBanner(
          `Heard "${spoken}". Say one of the answer choices (or "Option A / B / C / D") or tap a card below.`
        );
      }
    },
  });

  async function handleSelectAnswer(choice: string) {
    if (!currentQuestion || submitting || currentRecord) return;
    setErrorMsg(null);
    setVoiceError(null);
    setSubmitting(true);

    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const { attempt } = queueOfflineAttempt({
          childId: child.id,
          unitId: unit.id,
          question: currentQuestion,
          submittedAnswer: choice,
        });
        const rec: QuizAnswerRecord = {
          question: currentQuestion,
          submittedAnswer: choice,
          correct: attempt.correct,
          score: attempt.correct ? 100 : 35,
          explanation: currentQuestion.explanation,
          offlineQueued: true,
        };
        setRecords((prev) => ({ ...prev, [currentQuestion.id]: rec }));
        onQuestionGraded({
          questionId: currentQuestion.id,
          passed: attempt.correct,
          score: rec.score,
        });
        return;
      }

      const idToken = await getAuthIdToken();
      const res = await fetch('/api/tutor/assess', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          childId: child.id,
          unitId: unit.id,
          questionId: currentQuestion.id,
          submittedAnswer: choice,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        masteryCheck?: {
          assessed: boolean;
          objectiveMet: boolean;
          score: number;
          evidenceNote?: string;
          receiptToken?: string;
        };
      };

      if (!res.ok || !data.masteryCheck?.assessed) {
        throw new Error(data.error || 'Could not grade this question.');
      }

      const passed = Boolean(data.masteryCheck.objectiveMet);
      const score = Number(data.masteryCheck.score) || (passed ? 100 : 0);
      const rec: QuizAnswerRecord = {
        question: currentQuestion,
        submittedAnswer: choice,
        correct: passed,
        score,
        explanation: currentQuestion.explanation,
        offlineQueued: false,
      };
      setRecords((prev) => ({ ...prev, [currentQuestion.id]: rec }));
      onQuestionGraded({
        questionId: currentQuestion.id,
        receiptToken: data.masteryCheck.receiptToken,
        passed,
        score,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit answer.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleNextOrFinish() {
    if (currentIdx + 1 < quizQuestions.length) {
      setCurrentIdx((idx) => idx + 1);
      setErrorMsg(null);
      setSpokenBanner(null);
      setVoiceError(null);
    } else {
      setQuizCompleted(true);
    }
  }

  function handleRetake() {
    setRecords({});
    setCurrentIdx(0);
    setQuizCompleted(false);
    setTimeExpired(false);
    setSecondsLeft(recommendedDurationSec);
    setElapsedSec(0);
    setErrorMsg(null);
    setSpokenBanner(null);
    setVoiceError(null);
  }

  const answeredList = quizQuestions.map((q) => records[q.id]).filter(Boolean);
  const correctCount = answeredList.filter((r) => r.correct).length;
  const totalCount = quizQuestions.length;
  const overallPct =
    totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const masteryTier: { status: MasteryStatus; label: string; colorClass: string } =
    overallPct >= 80
      ? {
          status: 'mastered',
          label: 'Mastered',
          colorClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
        }
      : overallPct >= 60
        ? {
            status: 'proficient',
            label: 'Proficient',
            colorClass: 'bg-sky-50 text-sky-900 border-sky-200',
          }
        : {
            status: 'developing',
            label: 'Developing',
            colorClass: 'bg-amber-50 text-amber-900 border-amber-200',
          };

  const weakPrompts = quizQuestions
    .filter((q) => {
      const rec = records[q.id];
      return !rec || !rec.correct;
    })
    .map((q) => q.prompt);

  if (quizQuestions.length === 0) return null;

  return (
    <div className="bg-[#FAFBFD] border border-indigo-200 rounded-2xl p-5 sm:p-6 space-y-5">
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-indigo-700">
            Timed Mastery Quiz Set <span aria-hidden="true">·</span> {unit.subject}{' '}
            <span aria-hidden="true">·</span> {totalCount} Questions
          </div>
          <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900">
            {unit.topic}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!quizCompleted && (
            <button
              type="button"
              onClick={() => setTimedMode((t) => !t)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                timedMode
                  ? secondsLeft <= 20
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-mono-num">
                {timedMode ? `Time Left ${formatTimerClock(secondsLeft)}` : 'Untimed Mode'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close quiz panel"
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Exit Quiz</span>
          </button>
        </div>
      </div>

      {/* Question Step Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {quizQuestions.map((q, idx) => {
            const rec = records[q.id];
            const isActive = !quizCompleted && idx === currentIdx;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  if (!quizCompleted) setCurrentIdx(idx);
                }}
                aria-label={`Question ${idx + 1}`}
                className={`min-w-[40px] h-9 px-2.5 rounded-xl border text-xs font-bold font-mono-num transition-colors inline-flex items-center justify-center gap-1 cursor-pointer ${
                  rec
                    ? rec.correct
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-amber-50 border-amber-300 text-amber-800'
                    : isActive
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                <span>{idx + 1}</span>
                {rec && <span aria-hidden="true">{rec.correct ? '✓' : '↺'}</span>}
              </button>
            );
          })}
        </div>

        <span className="text-xs font-medium text-slate-600 font-mono-num">
          {answeredList.length}/{totalCount} answered <span aria-hidden="true">·</span>{' '}
          {formatTimerClock(elapsedSec)} elapsed
        </span>
      </div>

      {!quizCompleted && currentQuestion ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-sky-700">
              Question {currentIdx + 1} of {totalCount}
            </span>
            <button
              type="button"
              onClick={() =>
                onSpeak(
                  `${currentQuestion.prompt}. Your choices are: ${currentQuestion.choices.join(', or ')}.`
                )
              }
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
              <span>Read Question Aloud</span>
            </button>
          </div>

          <div
            className={`font-display font-bold text-slate-900 leading-snug text-balance ${
              deskMode === 'play_desk' ? 'text-2xl' : 'text-lg sm:text-xl'
            }`}
          >
            <MathText text={currentQuestion.prompt} />
          </div>

          {!currentRecord && (
            <div className="bg-[#FAFBFD] border border-sky-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-sky-900">
                  Answer by Voice or Tap a Card
                </div>
                <p className="text-[11px] text-slate-600">
                  {child.name} can speak the answer out loud (for example &ldquo;four&rdquo; or &ldquo;option B&rdquo;) or tap a choice below.
                </p>
              </div>
              {voiceRecording ? (
                <button
                  type="button"
                  onClick={stopVoiceAnswer}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
                >
                  <Square className="w-4 h-4" aria-hidden="true" />
                  <span>Done Speaking</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting || voiceTranscribing}
                  onClick={() => {
                    setSpokenBanner(null);
                    void startVoiceAnswer();
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
                >
                  {voiceTranscribing ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {voiceTranscribing
                      ? 'Checking voice answer...'
                      : `Speak Answer (${child.name})`}
                  </span>
                </button>
              )}
            </div>
          )}

          {spokenBanner && (
            <p className="text-xs font-medium text-sky-900 bg-sky-50 border border-sky-200 rounded-xl px-3.5 py-2">
              {spokenBanner}
            </p>
          )}

          {voiceError && (
            <p className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
              {voiceError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQuestion.choices.map((choice) => {
              const isSelected = currentRecord?.submittedAnswer === choice;
              const isExpected =
                currentRecord &&
                choice.trim().toLowerCase() ===
                  currentQuestion.expectedAnswer.trim().toLowerCase();
              return (
                <div
                  key={choice}
                  className={`flex items-stretch rounded-2xl border transition-colors overflow-hidden ${
                    currentRecord
                      ? isExpected
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                        : isSelected
                          ? 'bg-amber-50 border-amber-400 text-amber-950'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      : 'bg-[#FAFBFD] border-slate-200 hover:border-sky-400'
                  }`}
                >
                  <button
                    type="button"
                    disabled={submitting || Boolean(currentRecord)}
                    onClick={() => void handleSelectAnswer(choice)}
                    className={`flex-1 text-left px-4 py-3 font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                      deskMode === 'play_desk' ? 'min-h-[60px] text-base' : 'min-h-[50px] text-sm'
                    }`}
                  >
                    <MathText text={choice} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hear choice ${choice}`}
                    onClick={() => onSpeak(choice)}
                    className="min-w-[46px] px-2.5 border-l border-slate-200 bg-white hover:bg-sky-50 text-sky-700 flex items-center justify-center cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>

          {submitting && (
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-700">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Checking answer with {teacherName}...</span>
            </div>
          )}

          {errorMsg && (
            <p className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          {currentRecord && (
            <div className="space-y-3 pt-1">
              <div
                className={`rounded-xl border px-4 py-3 text-xs sm:text-sm space-y-1 ${
                  currentRecord.correct
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    {currentRecord.correct ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <RotateCcw className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    )}
                    <span>
                      {currentRecord.correct
                        ? `Well done, ${child.name}!`
                        : `Good try — expected answer: ${currentQuestion.expectedAnswer}`}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onSpeak(currentRecord.explanation)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hear Note</span>
                  </button>
                </div>
                <p className="text-slate-700 leading-relaxed">
                  <MathText text={currentRecord.explanation} />
                </p>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleNextOrFinish}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>
                    {currentIdx + 1 < quizQuestions.length
                      ? 'Next Question'
                      : 'View Score Breakdown'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {!currentRecord && answeredList.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setQuizCompleted(true)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer"
              >
                Finish Quiz &amp; View Score Breakdown
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Score Breakdown Screen */
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-500">
                {timeExpired ? 'Timer Finished' : 'Quiz Complete'}{' '}
                <span aria-hidden="true">·</span> Time: {formatTimerClock(elapsedSec)}
              </div>
              <h4 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 font-mono-num">
                {overallPct}% · {correctCount}/{totalCount} Correct
              </h4>
            </div>

            <div
              className={`px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 ${masteryTier.colorClass}`}
            >
              <Award className="w-4 h-4" aria-hidden="true" />
              <span>Tier: {masteryTier.label}</span>
            </div>
          </div>

          {/* Per-question expandable review cards */}
          <div className="space-y-2.5">
            {quizQuestions.map((q, idx) => {
              const rec = records[q.id];
              const isCorrect = Boolean(rec?.correct);
              return (
                <div
                  key={q.id}
                  className={`rounded-xl border p-3.5 space-y-1.5 ${
                    rec
                      ? isCorrect
                        ? 'bg-emerald-50/40 border-emerald-200'
                        : 'bg-amber-50/50 border-amber-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                      {rec ? (
                        isCorrect ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                        ) : (
                          <RotateCcw className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                        )
                      ) : (
                        <Clock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        Q{idx + 1}: {rec ? (isCorrect ? 'Correct' : 'Needs Review') : 'Unanswered'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onSpeak(`${q.prompt}. Explanation: ${q.explanation}`)}
                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-sky-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3" aria-hidden="true" />
                      <span>Hear Explanation</span>
                    </button>
                  </div>

                  <p className="text-sm font-semibold text-slate-900">
                    <MathText text={q.prompt} />
                  </p>
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <div>
                      Your answer:{' '}
                      <span className="font-semibold text-slate-800">
                        {rec ? rec.submittedAnswer : '—'}
                      </span>{' '}
                      <span aria-hidden="true">·</span> Expected:{' '}
                      <span className="font-semibold text-emerald-800">{q.expectedAnswer}</span>
                    </div>
                    <p className="text-slate-600">
                      <MathText text={q.explanation} />
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Score Breakdown Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingToProfile}
                onClick={async () => {
                  setSavingToProfile(true);
                  try {
                    await onSaveProgressToProfile();
                  } finally {
                    setSavingToProfile(false);
                  }
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                {savingToProfile ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                )}
                <span>Save Verified Mastery to {child.name}&apos;s Profile</span>
              </button>

              <button
                type="button"
                onClick={handleRetake}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retake Quiz Set</span>
              </button>
            </div>

            {weakPrompts.length > 0 && onPracticeWeakQuestions && (
              <button
                type="button"
                onClick={() => onPracticeWeakQuestions(weakPrompts)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                <span>Practice Missed Topics with {teacherName}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
