import { Award, CheckCircle2, Lock, Sparkles, Star, Volume2, X } from 'lucide-react';
import { BADGE_CATALOG } from '../data/badges';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { ChildProfile } from '../types';

interface BadgeAlbumModalProps {
  child: ChildProfile;
  earnedBadgeIds?: string[];
  onSpeak?: (text: string) => void;
  onClose: () => void;
}

const BADGE_STICKER_SYMBOL: Record<string, string> = {
  french_explorer: '🥐',
  french_scholar: '🗼',
  spanish_explorer: '🌞',
  spanish_scholar: '🎸',
  bilingual_bridge: '🌉',
  heritage_polyglot: '🥁',
  fluency_reader: '📖',
  confident_speaker: '🎙️',
  first_lesson_spark: '💡',
  quiz_champion: '🏆',
  steady_streak: '🔥',
};

export function BadgeAlbumModal({
  child,
  earnedBadgeIds,
  onSpeak,
  onClose,
}: BadgeAlbumModalProps) {
  const { handleBackdropClick } = useAccessibleDialog({ onClose });
  const earnedSet = new Set(earnedBadgeIds ?? child.earnedBadges ?? []);
  const earnedCount = BADGE_CATALOG.filter((b) => earnedSet.has(b.id)).length;
  const pct = Math.round((earnedCount / Math.max(1, BADGE_CATALOG.length)) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${child.name}'s Collectible Badge Album`}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-3xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4 bg-[#FAFBFD]">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
              <Award className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-amber-800">
                Collectible Sticker &amp; Badge Album
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                {child.name}&apos;s Trophy Shelf
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-xs font-bold font-mono-num text-slate-900">
                {earnedCount} / {BADGE_CATALOG.length} Collected ({pct}%)
              </div>
              <div className="text-[11px] font-medium text-slate-500 inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" aria-hidden="true" />
                <span className="font-mono-num">{child.starsEarned ?? 0} total effort stars</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close badge album"
              className="w-10 h-10 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="px-6 pt-4 pb-2">
          <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Collectible Sticker Grid */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BADGE_CATALOG.map((badge) => {
            const unlocked = earnedSet.has(badge.id);
            const sticker = BADGE_STICKER_SYMBOL[badge.id] ?? '⭐';
            const cardTone = unlocked
              ? badge.tone === 'amber'
                ? 'bg-amber-50/70 border-amber-300'
                : badge.tone === 'emerald'
                  ? 'bg-emerald-50/70 border-emerald-300'
                  : 'bg-sky-50/70 border-sky-300'
              : 'bg-slate-50 border-slate-200 opacity-80';

            return (
              <div
                key={badge.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-transform ${cardTone}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`w-14 h-14 rounded-2xl border flex items-center justify-center text-3xl shrink-0 ${
                      unlocked
                        ? 'bg-white border-amber-200 shadow-xs'
                        : 'bg-slate-100 border-slate-200 grayscale'
                    }`}
                    aria-hidden="true"
                  >
                    {sticker}
                  </div>
                  {unlocked ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Collected</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      <span>Locked</span>
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {badge.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {unlocked ? badge.encouragement : badge.milestoneSummary}
                  </p>
                </div>

                {onSpeak && (
                  <button
                    type="button"
                    onClick={() =>
                      onSpeak(
                        unlocked
                          ? `${badge.title}! ${badge.encouragement}`
                          : `To unlock ${badge.title}: ${badge.milestoneSummary}`
                      )
                    }
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white hover:bg-sky-50 border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {unlocked ? (
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                    )}
                    <span>{unlocked ? 'Celebrate!' : 'How to Unlock'}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
