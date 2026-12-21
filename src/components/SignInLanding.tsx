import { useState } from 'react';
import { Mic, ShieldCheck, Sparkles, Volume2 } from 'lucide-react';
import {
  COACH_PERSONAS,
  COACH_PERSONA_LIST,
  VOICE_INTONATIONS,
} from '../data/coachPersonas';
import { DEMO_CHILDREN_SEED } from '../data/curriculum';
import { pickBrowserVoiceForTeacher } from '../lib/audioEngine';
import { CoachPersonaId } from '../types';
import { ChildAvatar } from './ChildAvatar';

interface SignInLandingProps {
  signingIn: boolean;
  errorMsg: string | null;
  onSignIn: () => void;
}

export function SignInLanding({ signingIn, errorMsg, onSignIn }: SignInLandingProps) {
  const [previewPersonaId, setPreviewPersonaId] = useState<CoachPersonaId>('aunty_ada');
  const activePersona = COACH_PERSONAS[previewPersonaId];
  const activeIntonation = VOICE_INTONATIONS[activePersona.defaultIntonation];

  function handlePreviewTeacherVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(activePersona.sampleGreeting);
      u.lang = activeIntonation.bcp47Locale;
      u.pitch = activePersona.voicePitch;
      u.rate = activePersona.voiceRateMultiplier * 0.96;
      const v = pickBrowserVoiceForTeacher({
        preferredLang: activeIntonation.bcp47Locale,
        isNigerian: activeIntonation.isNigerian,
        preferFemaleVoice: activePersona.preferFemaleVoice,
      });
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
    } catch {
      // ignore speech synthesis availability errors
    }
  }

  return (
    <main className="max-w-7xl mx-auto px-6 py-12 space-y-12">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-8 sm:p-10 flex flex-col justify-between space-y-8">
          <div className="space-y-4">
            <div className="text-xs font-semibold text-sky-700 tracking-wide">
              Personal AI Family Tutor <span aria-hidden="true">·</span> Nigerian &amp; Global Teachers <span aria-hidden="true">·</span> Nursery to SSS
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-tight text-balance">
              Choose your family&apos;s teacher and voice intonation.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Learn in our Nigerian Version with Aunty Ada, Uncle Tunde, and Malam Musa—speaking in
              authentic Nigerian classroom cadence, Yoruba, Igbo, and Hausa alongside WAEC, BECE,
              and global curricula—or switch to Coach Sunny anytime.
            </p>
          </div>

          <div className="space-y-4">
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignIn}
              className="min-h-[54px] px-7 py-3.5 bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white text-base font-semibold rounded-2xl inline-flex items-center justify-center gap-3 transition-colors cursor-pointer"
            >
              <span>{signingIn ? 'Opening Family Studio...' : 'Sign In with Google to Start'}</span>
            </button>

            {errorMsg && (
              <p className="text-sm font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
                {errorMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-500 pt-2">
              <span className="inline-flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                Patient &amp; Live Voice
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                Nigerian &amp; Global Intonations
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                Parent-Controlled Onboarding
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {COACH_PERSONA_LIST.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPreviewPersonaId(p.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    previewPersonaId === p.id
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-[#FAFBFD] border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {p.displayName}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4">
              <ChildAvatar
                avatarKey={activePersona.avatarKey}
                name={activePersona.displayName}
                className="w-24 h-24"
              />
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {activePersona.displayName}
                  </h2>
                  <span
                    className={`text-[11px] font-semibold ${
                      activePersona.isNigerianVersion ? 'text-emerald-700' : 'text-sky-700'
                    }`}
                  >
                    {activePersona.regionLabel}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-500">
                  {activeIntonation.label}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {activePersona.description}
                </p>
                <button
                  type="button"
                  onClick={handlePreviewTeacherVoice}
                  className="mt-1 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                  <span>Preview {activePersona.displayName}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
              Example Learning Tracks (Add Your Own Children After Sign-In)
            </div>
            <div className="space-y-2.5">
              {DEMO_CHILDREN_SEED.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 last:border-b-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ChildAvatar avatarKey={c.avatarKey} name={c.name} className="w-9 h-9" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {c.learningTrack}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {c.primaryLevel} · {c.gradeLevel}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-sky-700 whitespace-nowrap shrink-0">
                    {c.speechMode === 'patient_turn' ? 'Patient Voice' : 'Live Voice'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
