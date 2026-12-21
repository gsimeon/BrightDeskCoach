import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { ChildProfile } from '../types';

interface ParentalConsentCardProps {
  child: ChildProfile;
  teacherName?: string;
  onAcceptConsent: () => Promise<void>;
  onBack: () => void;
}

export function ParentalConsentCard({
  child,
  teacherName = 'Aunty Ada',
  onAcceptConsent,
  onBack,
}: ParentalConsentCardProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleAccept() {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onAcceptConsent();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save parental consent.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="max-w-2xl mx-auto px-6 py-12">
      <div className="bg-white border border-slate-200 rounded-3xl p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 shrink-0">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              Parent Consent &amp; Child Privacy Notice
            </p>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Before {child.name} starts with {teacherName}
            </h1>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          BrightDesk Coach uses Google Gemini to power live voice conversations, speech
          transcription, and gentle read-aloud lessons (Consent policy version{' '}
          <span className="font-mono-num font-semibold text-slate-800">2026-12-v1</span>). As the
          signed-in parent or guardian, please confirm how your family&apos;s data is handled:
        </p>

        <ul className="space-y-3 bg-[#FAFBFD] border border-slate-200 rounded-2xl p-5 text-sm text-slate-700">
          <li className="flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Only lesson context &amp; pacing preferences</strong> (first name, age, class
              level, subject, and educational accommodations) are shared during a session — never
              medical records.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Raw audio is never stored.</strong> Voice clips and streams are processed
              transiently in real time for coaching and transcription and are not saved to your
              account.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>You stay in control.</strong> Saved session cards only store short progress
              summaries, stars, and badges, and you can export or clear a child&apos;s history
              anytime in Parent Corner.
            </span>
          </li>
        </ul>

        {errorMsg && (
          <p className="text-sm font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
            {errorMsg}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onBack}
            disabled={submitting}
            className="min-h-[46px] px-5 py-2.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Family Studio</span>
          </button>

          <button
            type="button"
            onClick={() => void handleAccept()}
            disabled={submitting}
            className="min-h-[46px] px-6 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>I Consent &amp; Start Coaching</span>
          </button>
        </div>
      </div>
    </main>
  );
}
