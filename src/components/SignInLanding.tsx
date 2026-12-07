import { Mic, ShieldCheck, Sparkles, Volume2 } from 'lucide-react';
import { STARTER_CHILDREN_SEED } from '../data/curriculum';
import { ChildAvatar } from './ChildAvatar';

interface SignInLandingProps {
  signingIn: boolean;
  errorMsg: string | null;
  onSignIn: () => void;
}

export function SignInLanding({ signingIn, errorMsg, onSignIn }: SignInLandingProps) {
  return (
    <main className="max-w-7xl mx-auto px-6 py-12 space-y-12">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-8 sm:p-10 flex flex-col justify-between space-y-8">
          <div className="space-y-4">
            <div className="text-xs font-semibold text-sky-700 tracking-wide">
              Personal AI Family Tutor <span aria-hidden="true">·</span> Nursery 1 to Primary 4 / Grade 4
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-tight text-balance">
              One warm coach, tailored to all five of your children.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Coach Sunny greets each child by name, speaks aloud clearly, listens with unlimited
              patience for slower speakers, and grows with every sibling from Nursery 1 through
              secondary school readiness.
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
                Natural Read-Aloud
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                Cloud Synced Progress
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-8 flex flex-col justify-between gap-6">
          <div className="flex items-center gap-4">
            <ChildAvatar avatarKey="coach" name="Coach Sunny" className="w-24 h-24" />
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-slate-900">Meet Coach Sunny</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Patient, encouraging, and ready with Primary &amp; Grade level lessons.
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
              Pre-configured Sibling Profiles Included
            </div>
            <div className="space-y-2.5">
              {STARTER_CHILDREN_SEED.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 last:border-b-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ChildAvatar avatarKey={c.avatarKey} name={c.name} className="w-9 h-9" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{c.name}</div>
                      <div className="text-xs text-slate-500 truncate">
                        Age <span className="font-mono-num">{c.age}</span> · {c.primaryLevel} ·{' '}
                        {c.gradeLevel}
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
