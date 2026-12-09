import { PWAInstallButton } from './PWAInstallButton';

export type AppView = 'launcher' | 'studio' | 'parent';

interface StudioTopBarProps {
  activeView: AppView;
  canOpenStudio: boolean;
  isSignedIn: boolean;
  onNavigate: (view: AppView) => void;
  onAuthAction: () => void;
}

export function StudioTopBar({
  activeView,
  canOpenStudio,
  isSignedIn,
  onNavigate,
  onAuthAction,
}: StudioTopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#FAFBFD]/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('launcher')}
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer hover:text-sky-700 transition-colors"
        >
          BrightDesk Coach
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        {isSignedIn ? (
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => onNavigate('launcher')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'launcher'
                  ? 'border-sky-600 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              Family Studio
            </button>
            <button
              type="button"
              disabled={!canOpenStudio}
              onClick={() => canOpenStudio && onNavigate('studio')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                !canOpenStudio
                  ? 'border-transparent text-slate-300 cursor-not-allowed'
                  : activeView === 'studio'
                    ? 'border-sky-600 text-slate-900 font-semibold cursor-pointer'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300 cursor-pointer'
              }`}
            >
              Coaching Desk
            </button>
            <button
              type="button"
              onClick={() => onNavigate('parent')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'parent'
                  ? 'border-sky-600 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              Parent Corner
            </button>
          </nav>
        ) : (
          <div className="hidden md:block" />
        )}

        {/* Zone 3: Install & primary action */}
        <div className="shrink-0 flex items-center gap-2.5">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onAuthAction}
            className={`px-4 py-2 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isSignedIn
                ? 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                : 'bg-sky-600 text-white hover:bg-sky-700'
            }`}
          >
            {isSignedIn ? 'Sign Out' : 'Sign In'}
          </button>
        </div>
      </div>

      {/* Mobile compact navigation */}
      {isSignedIn && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-100 px-6 py-2 flex items-center gap-6 overflow-x-auto text-xs font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onNavigate('launcher')}
            className={`whitespace-nowrap shrink-0 py-1 ${
              activeView === 'launcher' ? 'text-sky-700 font-semibold' : 'text-slate-600'
            }`}
          >
            Family Studio
          </button>
          <button
            type="button"
            disabled={!canOpenStudio}
            onClick={() => canOpenStudio && onNavigate('studio')}
            className={`whitespace-nowrap shrink-0 py-1 ${
              !canOpenStudio
                ? 'text-slate-300'
                : activeView === 'studio'
                  ? 'text-sky-700 font-semibold'
                  : 'text-slate-600'
            }`}
          >
            Coaching Desk
          </button>
          <button
            type="button"
            onClick={() => onNavigate('parent')}
            className={`whitespace-nowrap shrink-0 py-1 ${
              activeView === 'parent' ? 'text-sky-700 font-semibold' : 'text-slate-600'
            }`}
          >
            Parent Corner
          </button>
        </nav>
      )}
    </header>
  );
}
