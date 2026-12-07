import { ArrowRight, Mic, Sparkles, Star, Volume2 } from 'lucide-react';
import { formatClassLevel } from '../data/curriculum';
import { ChildProfile, CurriculumLabelMode } from '../types';
import { ChildAvatar } from './ChildAvatar';

interface FamilyLauncherProps {
  familyName: string;
  childrenList: ChildProfile[];
  labelMode: CurriculumLabelMode;
  onChangeLabelMode: (mode: CurriculumLabelMode) => void;
  onSelectChild: (child: ChildProfile) => void;
  onOpenParentCorner: () => void;
}

export function FamilyLauncher({
  familyName,
  childrenList,
  labelMode,
  onChangeLabelMode,
  onSelectChild,
  onOpenParentCorner,
}: FamilyLauncherProps) {
  return (
    <main className="max-w-7xl mx-auto px-6 py-10 space-y-10">
      {/* Studio Welcome Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-slate-200 rounded-3xl p-8">
        <div className="lg:col-span-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="text-xs font-medium text-sky-700 tracking-wide">
              {familyName} <span aria-hidden="true">·</span> Guided Voice &amp; Visual Studio
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance">
              Who is learning with Coach Sunny today?
            </h1>
            <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
              Coach Sunny knows each child by name, adapts his speaking pace and questions to their
              exact level, listens patiently when they answer out loud, and celebrates every step of
              growth.
            </p>
          </div>

          {/* Workspace Toolbar: Primary vs Grade Label Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-slate-500">Class labels:</span>
              <div
                role="group"
                aria-label="Class label format"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
              >
                <button
                  type="button"
                  onClick={() => onChangeLabelMode('dual')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    labelMode === 'dual'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Primary &amp; Grade
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLabelMode('primary')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    labelMode === 'primary'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Primary Only
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLabelMode('grade')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    labelMode === 'grade'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Grade Only
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenParentCorner}
              className="text-sm font-medium text-sky-700 hover:text-sky-800 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              Parent Corner &amp; Tuning
            </button>
          </div>
        </div>

        {/* Coach Sunny Portrait Card */}
        <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-center lg:items-start gap-5 bg-[#FAFBFD] border border-slate-200 rounded-2xl p-6">
          <ChildAvatar
            avatarKey="coach"
            name="Coach Sunny"
            className="w-24 h-24 sm:w-28 sm:h-28"
          />
          <div className="space-y-2 text-center sm:text-left">
            <h2 className="font-display text-lg font-semibold text-slate-900">Coach Sunny</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Friendly personal teacher for all five children — ready with patient voice guidance
              and read-aloud encouragement.
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                Audio Read-Aloud
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Mic className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                Voice Interactive
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Five Siblings Studio Grid */}
      <section aria-label="Children learning profiles" className="space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-slate-900">
            Select a Student Desk
          </h2>
          <span className="text-xs text-slate-500 font-mono-num">
            {childrenList.length} synced profiles
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {childrenList.map((child) => {
            const isPatientMode = child.speechMode === 'patient_turn';
            return (
              <article
                key={child.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6 hover:border-sky-300 transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-start gap-4">
                    <ChildAvatar
                      avatarKey={child.avatarKey}
                      name={child.name}
                      className="w-20 h-20"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="font-display text-xl font-bold text-slate-900 truncate">
                        {child.name}
                      </h3>
                      <p className="text-xs font-medium text-slate-600">
                        Age <span className="font-mono-num">{child.age}</span>{' '}
                        <span aria-hidden="true">·</span> {formatClassLevel(child, labelMode)}
                      </p>
                      <p className="text-xs text-sky-700 font-medium">{child.learningTrack}</p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {child.lastTopicSummary || child.parentGuidanceNote}
                  </p>
                </div>

                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <Star className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                      <span className="font-mono-num">{child.starsEarned}</span> stars
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{child.sessionsCompleted}</span> lessons
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <Sparkles className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                      {isPatientMode ? 'Patient Voice' : 'Live Voice'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectChild(child)}
                    className="w-full min-h-[48px] px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Start Lesson with {child.name}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
