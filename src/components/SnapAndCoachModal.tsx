import { ChangeEvent, useState } from 'react';
import { Camera, CheckCircle2, Loader2, Sparkles, Upload, X } from 'lucide-react';
import { getAuthIdToken } from '../lib/firebase';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import {
  ChildProfile,
  CoachingLanguage,
  CoachPersonaId,
  CurriculumFramework,
  HomeworkScanResponse,
  VoiceIntonation,
} from '../types';

interface SnapAndCoachModalProps {
  child: ChildProfile;
  defaultSubject: string;
  coachingLanguage: CoachingLanguage;
  curriculumFramework: CurriculumFramework;
  coachName?: string;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  onClose: () => void;
  onApplyScanToStudio: (scan: HomeworkScanResponse) => void;
}

async function downscaleImageFileToBase64(
  file: File
): Promise<{ base64: string; mimeType: string; dataUrl: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = objectUrl;
    });

    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable to prepare photo.');
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
    return { base64, mimeType: 'image/jpeg', dataUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function SnapAndCoachModal({
  child,
  defaultSubject,
  coachingLanguage,
  curriculumFramework,
  coachName = 'Aunty Ada',
  coachPersona,
  voiceIntonation,
  onClose,
  onApplyScanToStudio,
}: SnapAndCoachModalProps) {
  const { handleBackdropClick } = useAccessibleDialog({ onClose });
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imagePayload, setImagePayload] = useState<{ base64: string; mimeType: string } | null>(
    null
  );
  const [questionNote, setQuestionNote] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<HomeworkScanResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setScanResult(null);
    try {
      const prepared = await downscaleImageFileToBase64(file);
      setPreviewUrl(prepared.dataUrl);
      setImagePayload({ base64: prepared.base64, mimeType: prepared.mimeType });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load worksheet photo.');
    }
  }

  async function handleRunScan() {
    if (!imagePayload) return;
    setScanning(true);
    setErrorMsg(null);
    try {
      const idToken = await getAuthIdToken();
      const res = await fetch('/api/tutor/homework-scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          childId: child.id,
          imageBase64: imagePayload.base64,
          mimeType: imagePayload.mimeType,
          subject: defaultSubject,
          questionNote: questionNote.trim() || undefined,
          coachingLanguage,
          curriculumFramework,
          coachPersona,
          voiceIntonation,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as HomeworkScanResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not inspect homework photo.');
      }
      setScanResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Homework scan failed.');
    } finally {
      setScanning(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="snap-coach-title"
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 shrink-0">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 id="snap-coach-title" className="font-display text-xl font-bold text-slate-900">
                Snap &amp; Coach Homework Helper
              </h2>
              <p className="text-xs text-slate-500">
                Upload a photo of a worksheet or handwritten steps. {coachName} checks work and asks a guiding first question — never giving away answers.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Snap and Coach"
            className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="block border-2 border-dashed border-slate-200 hover:border-sky-400 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-[#FAFBFD]">
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Selected homework page"
              className="max-h-56 mx-auto rounded-xl object-contain"
            />
          ) : (
            <div className="space-y-2 py-4">
              <Upload className="w-8 h-8 text-sky-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-800">
                Tap to take a photo or choose worksheet image
              </div>
              <p className="text-xs text-slate-500">JPEG, PNG, or WebP · resized safely on your device</p>
            </div>
          )}
        </label>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Optional note (e.g., &ldquo;Question 3&rdquo; or &ldquo;Check my working&rdquo;)
          </label>
          <input
            type="text"
            value={questionNote}
            onChange={(e) => setQuestionNote(e.target.value)}
            placeholder={`Which part would you like ${coachName} to look at?`}
            className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBFD] border border-slate-200 rounded-xl"
          />
        </div>

        {errorMsg && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs font-medium text-amber-900">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={!imagePayload || scanning}
            onClick={() => void handleRunScan()}
            className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            {scanning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{scanning ? 'Inspecting Worksheet...' : `Analyze with ${coachName}`}</span>
          </button>
        </div>

        {scanResult && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
            <div className="text-xs font-semibold text-emerald-800">
              {scanResult.detectedSubject} · {scanResult.detectedTopic}
            </div>
            <p className="text-sm text-slate-800">
              <strong className="font-semibold">What {coachName} noticed:</strong>{' '}
              {scanResult.studentWorkObservation}
            </p>
            <p className="text-sm text-emerald-950">{scanResult.gentleDiagnosis}</p>
            <div className="bg-white border border-emerald-200 rounded-xl p-3.5 space-y-1">
              <div className="text-xs font-semibold text-sky-700">First Guiding Question</div>
              <div className="font-display font-bold text-slate-900 text-base">
                {scanResult.firstSocraticQuestion}
              </div>
            </div>
            {scanResult.stepHints.length > 0 && (
              <ul className="text-xs text-slate-700 space-y-1 list-disc pl-4">
                {scanResult.stepHints.map((hint, idx) => (
                  <li key={idx}>{hint}</li>
                ))}
              </ul>
            )}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onApplyScanToStudio(scanResult);
                  onClose();
                }}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Coach Me Step-by-Step in Studio</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
