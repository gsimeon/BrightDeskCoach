/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { CheckCircle2, HardDriveDownload, Loader2, RefreshCw, Trash2, WifiOff } from 'lucide-react';
import { getAuthIdToken } from '../lib/firebase';
import {
  flushOfflineAttempts,
  loadOfflinePacks,
  loadQueuedOfflineAttempts,
  OfflineLessonPack,
  removeOfflinePack,
} from '../lib/offlinePacks';

interface OfflinePackManagerProps {
  /** Incremented by parent when a new travel pack download finishes */
  refreshKey?: number;
}

export function OfflinePackManager({ refreshKey = 0 }: OfflinePackManagerProps) {
  const [packs, setPacks] = useState<OfflineLessonPack[]>(() => loadOfflinePacks());
  const [queuedCount, setQueuedCount] = useState<number>(() => loadQueuedOfflineAttempts().length);
  const [lastRefreshKey, setLastRefreshKey] = useState(refreshKey);
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Sync local snapshot when parent signals a new download
  if (refreshKey !== lastRefreshKey) {
    setLastRefreshKey(refreshKey);
    setPacks(loadOfflinePacks());
    setQueuedCount(loadQueuedOfflineAttempts().length);
  }

  function handleRemovePack(unitId: string, topic: string) {
    const updated = removeOfflinePack(unitId);
    setPacks(updated);
    setStatusMsg(`Removed "${topic}" from offline storage.`);
  }

  async function handleSyncNow() {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatusMsg('Still offline — reconnect to Wi-Fi or mobile data to sync.');
      return;
    }
    setSyncing(true);
    setStatusMsg(null);
    try {
      const idToken = await getAuthIdToken();
      const synced = await flushOfflineAttempts(idToken);
      const remaining = loadQueuedOfflineAttempts().length;
      setQueuedCount(remaining);
      if (synced > 0) {
        setStatusMsg(
          `Synced ${synced} offline quiz attempt${synced === 1 ? '' : 's'} to cloud.`
        );
      } else if (remaining === 0) {
        setStatusMsg('All offline quiz attempts are already synced.');
      } else {
        setStatusMsg(
          `${remaining} attempt${remaining === 1 ? '' : 's'} still waiting to sync — try again shortly.`
        );
      }
    } catch {
      setStatusMsg('Could not reach server to sync right now.');
    } finally {
      setSyncing(false);
    }
  }

  const isOnline = typeof navigator === 'undefined' || navigator.onLine;

  return (
    <section
      aria-label="Offline travel packs and sync queue"
      className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
            <HardDriveDownload className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h3 className="font-display text-base font-bold text-slate-900">
              Saved Offline Travel Packs
            </h3>
            <p className="text-xs text-slate-600">
              <span className="font-mono-num font-semibold text-slate-900">{packs.length}</span>{' '}
              saved lesson{packs.length === 1 ? '' : 's'} <span aria-hidden="true">·</span>{' '}
              <span className="font-mono-num font-semibold text-slate-900">{queuedCount}</span>{' '}
              quiz attempt{queuedCount === 1 ? '' : 's'} waiting to sync
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={syncing || queuedCount === 0 || !isOnline}
          onClick={() => void handleSyncNow()}
          className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            syncing || queuedCount === 0 || !isOnline
              ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
              : 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-900 cursor-pointer'
          }`}
        >
          {syncing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : !isOnline ? (
            <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
          )}
          <span>{queuedCount > 0 ? `Sync Now (${queuedCount})` : 'All Synced'}</span>
        </button>
      </div>

      {statusMsg && (
        <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2 flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>{statusMsg}</span>
        </p>
      )}

      {packs.length === 0 ? (
        <p className="text-xs text-slate-500 bg-[#FAFBFD] border border-slate-200/80 rounded-2xl px-4 py-3">
          No offline lessons saved yet. Use &ldquo;Download 3 Travel Lessons&rdquo; above before a trip or low-data afternoon.
        </p>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {packs.map((pack) => (
            <li
              key={pack.unitId}
              className="bg-[#FAFBFD] border border-slate-200 rounded-2xl p-3.5 flex items-start justify-between gap-3"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-semibold text-slate-900 truncate">{pack.topic}</div>
                <div className="text-[11px] text-slate-500 truncate">
                  {pack.subject} <span aria-hidden="true">·</span> {pack.levelLabel}
                </div>
                <div className="text-[10px] text-slate-400 font-mono-num">
                  {pack.questions.length} checks · Saved{' '}
                  {new Date(pack.savedAtIso).toLocaleDateString()}
                </div>
              </div>
              <button
                type="button"
                aria-label={`Remove ${pack.topic} from offline storage`}
                onClick={() => handleRemovePack(pack.unitId, pack.topic)}
                className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
