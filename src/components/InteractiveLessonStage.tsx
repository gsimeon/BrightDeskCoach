import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Loader2,
  Mic,
  Square,
  Volume2,
} from 'lucide-react';
import { LessonMediaBundle } from '../data/lessonMedia';
import { useVoiceRecorder } from '../lib/useVoiceRecorder';
import {
  ChildProfile,
  CoachingLanguage,
  CurriculumUnit,
  StudioDeskMode,
} from '../types';

interface InteractiveLessonStageProps {
  child: ChildProfile;
  subject: string;
  topic: string;
  teacherName: string;
  coachingLanguage: CoachingLanguage;
  deskMode: StudioDeskMode;
  unit?: CurriculumUnit;
  lessonMedia: LessonMediaBundle;
  learningCompleted: boolean;
  onSpeakText: (text: string) => void;
  onSendVoicePractice: (spokenText: string) => Promise<void> | void;
  onStepProgress?: (completedSteps: number, totalSteps: number) => void;
  onLessonCompleted: () => void;
  onLaunchQuiz?: () => void;
}

export function InteractiveLessonStage({
  child,
  subject,
  topic,
  teacherName,
  coachingLanguage,
  deskMode,
  unit,
  lessonMedia,
  learningCompleted,
  onSpeakText,
  onSendVoicePractice,
  onStepProgress,
  onLessonCompleted,
  onLaunchQuiz,
}: InteractiveLessonStageProps) {
  const teachingSteps =
    unit && unit.lessonContent.guidedSteps.length > 0
      ? unit.lessonContent.guidedSteps
      : [
          lessonMedia.writeUp,
          ...lessonMedia.pictureCues.slice(0, 2).map((c) => `${c.word}: ${c.spokenText}`),
        ];

  const vocabularyItems: string[] =
    unit && unit.lessonContent.keyExamples.length > 0
      ? unit.lessonContent.keyExamples
      : lessonMedia.pictureCues.map((c) => c.word);

  const [stepIdx, setStepIdx] = useState(0);
  const [visitedSteps, setVisitedSteps] = useState<number[]>([0]);
  const [practicedWords, setPracticedWords] = useState<string[]>([]);
  const [lastSpokenPractice, setLastSpokenPractice] = useState<string | null>(null);

  const unitKey = `${unit?.id ?? 'custom'}:${subject}:${topic}`;

  useEffect(() => {
    setStepIdx(0);
    setVisitedSteps([0]);
    setPracticedWords([]);
    setLastSpokenPractice(null);
  }, [unitKey]);

  const currentStepText = teachingSteps[stepIdx] ?? lessonMedia.writeUp;

  const {
    recording,
    transcribing,
    voiceError,
    startRecording,
    stopRecording,
  } = useVoiceRecorder({
    childId: child.id,
    childName: child.name,
    subject,
    topic,
    coachingLanguage,
    onTranscript: async (spoken) => {
      setLastSpokenPractice(spoken);
      if (!visitedSteps.includes(stepIdx)) {
        const updated = [...visitedSteps, stepIdx];
        setVisitedSteps(updated);
        onStepProgress?.(updated.length, teachingSteps.length);
      }
      await onSendVoicePractice(spoken);
    },
  });

  function handleSelectStep(nextIndex: number) {
    const bounded = Math.max(0, Math.min(teachingSteps.length - 1, nextIndex));
    setStepIdx(bounded);
    if (!visitedSteps.includes(bounded)) {
      const updated = [...visitedSteps, bounded];
      setVisitedSteps(updated);
      onStepProgress?.(updated.length, teachingSteps.length);
      if (updated.length >= teachingSteps.length) {
        onLessonCompleted();
      }
    }
  }

  function handleNextOrFinishStep() {
    if (stepIdx + 1 < teachingSteps.length) {
      const next = stepIdx + 1;
      handleSelectStep(next);
      const nextText = teachingSteps[next];
      if (nextText) {
        onSpeakText(`Step ${next + 1}. ${nextText}`);
      }
    } else {
      onLessonCompleted();
      onSpeakText(
        `Awesome job learning ${topic}, ${child.name}! Whenever you feel ready, let us try Quiz Time.`
      );
    }
  }

  return (
    <div className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header & Step Progress */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-sky-700 inline-flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Interactive Lesson · Step {stepIdx + 1} of {teachingSteps.length}
            </span>
          </div>
          <h4 className="font-display text-base sm:text-lg font-bold text-slate-900">
            {unit ? unit.topic : lessonMedia.headline}
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {teachingSteps.map((_, idx) => {
            const done = visitedSteps.includes(idx);
            const active = idx === stepIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSelectStep(idx)}
                aria-label={`Lesson step ${idx + 1}`}
                className={`min-w-[36px] h-9 px-2.5 rounded-xl border text-xs font-bold font-mono-num transition-colors inline-flex items-center justify-center gap-1 cursor-pointer ${
                  active
                    ? 'bg-sky-600 border-sky-600 text-white'
                    : done
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                <span>{idx + 1}</span>
                {done && !active && <CheckCircle2 className="w-3 h-3 text-emerald-600" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Overview on Step 1 */}
      {stepIdx === 0 && unit?.lessonContent.overview && (
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {unit.lessonContent.overview}
        </p>
      )}

      {/* Active Teaching Concept Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500">
            Concept {stepIdx + 1} of {teachingSteps.length}
          </span>
          <button
            type="button"
            onClick={() => onSpeakText(currentStepText)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
            <span>Listen to {teacherName}</span>
          </button>
        </div>

        <p
          className={`font-display font-semibold text-slate-900 leading-snug ${
            deskMode === 'play_desk' ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'
          }`}
        >
          {currentStepText}
        </p>

        {/* Tap-to-Hear Key Words */}
        {vocabularyItems.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-500">
              Tap a word to hear {teacherName} say it clearly:
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {vocabularyItems.map((word) => {
                const heard = practicedWords.includes(word);
                return (
                  <button
                    key={word}
                    type="button"
                    onClick={() => {
                      if (!practicedWords.includes(word)) {
                        setPracticedWords((prev) => [...prev, word]);
                      }
                      onSpeakText(word);
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      heard
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-[#FAFBFD] hover:bg-sky-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5 text-sky-700 shrink-0" aria-hidden="true" />
                    <span>{word}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Voice Practice Inside the Lesson */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {recording ? (
              <button
                type="button"
                onClick={stopRecording}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Square className="w-4 h-4" aria-hidden="true" />
                <span>Done Speaking</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={transcribing}
                onClick={() => void startRecording()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {transcribing ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Mic className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {transcribing
                    ? `Listening to ${child.name}...`
                    : `Say What You Learned (${child.name})`}
                </span>
              </button>
            )}

            {lastSpokenPractice && (
              <span className="text-xs font-medium text-emerald-800">
                Heard: &ldquo;{lastSpokenPractice}&rdquo;
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => handleSelectStep(stepIdx - 1)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
            )}

            {stepIdx + 1 < teachingSteps.length ? (
              <button
                type="button"
                onClick={handleNextOrFinishStep}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Next Step</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : !learningCompleted ? (
              <button
                type="button"
                onClick={handleNextOrFinishStep}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Finish Lesson &amp; Unlock Quiz</span>
              </button>
            ) : onLaunchQuiz ? (
              <button
                type="button"
                onClick={onLaunchQuiz}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Ready — Open Quiz Time</span>
              </button>
            ) : null}
          </div>
        </div>

        {voiceError && (
          <p className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
            {voiceError}
          </p>
        )}
      </div>
    </div>
  );
}
