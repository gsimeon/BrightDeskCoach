import { useEffect, useRef, useState } from 'react';
import {
  Atom,
  Calculator,
  Check,
  Coins,
  Lightbulb,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { LevelBand } from '../types';

interface InteractiveStageWidgetProps {
  subject: string;
  topic: string;
  levelBand: LevelBand;
  compact?: boolean;
  onSpeak: (text: string) => void;
  onSubmitObservation?: (answerText: string) => void;
}

const COIN_DENOMINATIONS = [
  { value: 1, label: '₦1' },
  { value: 2, label: '₦2' },
  { value: 5, label: '₦5' },
  { value: 10, label: '₦10' },
];

function CountersTenFrameWidget({
  topic,
  compact = false,
  onSpeak,
  onSubmitObservation,
}: {
  topic: string;
  compact?: boolean;
  onSpeak: (text: string) => void;
  onSubmitObservation?: (text: string) => void;
}) {
  const lower = topic.toLowerCase();
  const initialMode = lower.includes('money') || lower.includes('coin')
    ? 'coins'
    : lower.includes('line') || lower.includes('skip')
      ? 'numberline'
      : 'tenframe';

  const [mode, setMode] = useState<'tenframe' | 'numberline' | 'coins'>(initialMode);
  const [count, setCount] = useState(3);
  const [target, setTarget] = useState(5);
  const [linePos, setLinePos] = useState(4);
  const [coinTray, setCoinTray] = useState<number[]>([5, 2]);

  const slots = Array.from({ length: 10 }, (_, i) => i < count);
  const coinTotal = coinTray.reduce((sum, v) => sum + v, 0);

  const handleSetCount = (next: number) => {
    const clamped = Math.max(0, Math.min(10, next));
    setCount(clamped);
    onSpeak(`${clamped} ${clamped === 1 ? 'apple' : 'apples'}`);
  };

  return (
    <div className={`bg-[#FAFBFD] border border-slate-200 rounded-2xl ${compact ? 'p-3.5 space-y-3' : 'p-5 space-y-4'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 gap-1">
          {(
            [
              { id: 'tenframe', label: 'Ten-Frame' },
              { id: 'numberline', label: 'Number Line' },
              { id: 'coins', label: 'Coin Tray' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                mode === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mode === 'tenframe' && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSetCount(count - 1)}
              aria-label="Remove one apple"
              className="min-h-[36px] min-w-[36px] rounded-xl bg-white border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-700 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleSetCount(count + 1)}
              aria-label="Add one apple"
              className="min-h-[36px] min-w-[36px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const nextTarget = target === 5 ? 7 : target === 7 ? 4 : 5;
                setTarget(nextTarget);
                setCount(0);
              }}
              className="min-h-[36px] px-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Goal: {target}
            </button>
          </div>
        )}
      </div>

      {mode === 'tenframe' && (
        <>
          <div className="grid grid-cols-5 gap-2 max-w-md">
            {slots.map((filled, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSetCount(filled && idx === count - 1 ? idx : idx + 1)}
                aria-label={`Ten-frame slot ${idx + 1} ${filled ? 'filled' : 'empty'}`}
                className={`aspect-square rounded-xl border-2 flex items-center justify-center text-sm font-display font-bold transition-all cursor-pointer ${
                  filled
                    ? 'bg-emerald-500 border-emerald-600 text-white shadow-xs'
                    : 'bg-white border-slate-200 text-slate-300 hover:border-sky-300'
                }`}
              >
                {filled ? idx + 1 : '·'}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <span className={`text-xs font-semibold ${count === target ? 'text-emerald-700' : 'text-slate-600'}`}>
              {count === target
                ? `Great! You built ${target} apples cleanly!`
                : `Currently ${count} of ${target} target apples.`}
            </span>
            {onSubmitObservation && (
              <button
                type="button"
                onClick={() => onSubmitObservation(`I counted ${count} apples on the ten-frame!`)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Share Count ({count})</span>
              </button>
            )}
          </div>
        </>
      )}

      {mode === 'numberline' && (
        <div className="space-y-3">
          <div className="text-xs text-slate-700 font-medium">
            Tap any number on the 0–10 number line to hop &amp; count: <strong className="font-mono-num text-sky-700">{linePos}</strong>
          </div>
          <div className="grid grid-cols-11 gap-1">
            {Array.from({ length: 11 }, (_, n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  setLinePos(n);
                  onSpeak(`${n}`);
                }}
                className={`min-h-[40px] rounded-xl border font-mono-num text-xs font-bold transition-all cursor-pointer ${
                  n === linePos
                    ? 'bg-sky-600 border-sky-700 text-white scale-105'
                    : n < linePos
                      ? 'bg-sky-50 border-sky-200 text-sky-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-sky-300'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(0, linePos - 1);
                  setLinePos(next);
                  onSpeak(`Hop back to ${next}`);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                -1 Hop
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(10, linePos + 2);
                  setLinePos(next);
                  onSpeak(`Jump plus 2 to ${next}`);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                +2 Jump
              </button>
            </div>
            {onSubmitObservation && (
              <button
                type="button"
                onClick={() => onSubmitObservation(`I landed on ${linePos} on the number line!`)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                Share {linePos}
              </button>
            )}
          </div>
        </div>
      )}

      {mode === 'coins' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-amber-600" />
              <span>Coin Tray Total: ₦{coinTotal}</span>
            </div>
            <button
              type="button"
              onClick={() => setCoinTray([])}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
            >
              Clear Tray
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {COIN_DENOMINATIONS.map((coin) => (
              <button
                key={coin.value}
                type="button"
                onClick={() => {
                  const nextTotal = coinTotal + coin.value;
                  setCoinTray((prev) => [...prev.slice(-9), coin.value]);
                  onSpeak(`Added ${coin.value} naira. Total is ${nextTotal}`);
                }}
                className="w-12 h-12 rounded-full bg-amber-100 border-2 border-amber-400 hover:bg-amber-200 font-mono-num text-xs font-bold text-amber-950 cursor-pointer shadow-xs"
              >
                +{coin.label}
              </button>
            ))}
          </div>
          <div className="min-h-[42px] rounded-xl bg-white border border-slate-200 px-3 py-2 flex flex-wrap items-center gap-1.5">
            {coinTray.length === 0 ? (
              <span className="text-xs text-slate-400">Tap coins above to place them in the tray.</span>
            ) : (
              coinTray.map((val, idx) => (
                <button
                  key={`${val}-${idx}`}
                  type="button"
                  onClick={() => setCoinTray((prev) => prev.filter((_, i) => i !== idx))}
                  title="Tap to remove coin"
                  className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 font-mono-num text-xs font-bold text-amber-900 cursor-pointer"
                >
                  ₦{val}
                </button>
              ))
            )}
          </div>
          {onSubmitObservation && coinTray.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onSubmitObservation(`My coin tray adds up to ₦${coinTotal}!`)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                Share Total (₦{coinTotal})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const PHONICS_WORDS = [
  { word: 'cat', phonemes: ['c', 'a', 't'] },
  { word: 'pen', phonemes: ['p', 'e', 'n'] },
  { word: 'sun', phonemes: ['s', 'u', 'n'] },
  { word: 'bed', phonemes: ['b', 'e', 'd'] },
  { word: 'pin', phonemes: ['p', 'i', 'n'] },
];

function PhonicsBlenderWidget({
  compact = false,
  onSpeak,
  onSubmitObservation,
}: {
  compact?: boolean;
  onSpeak: (text: string) => void;
  onSubmitObservation?: (answerText: string) => void;
}) {
  const [wordIdx, setWordIdx] = useState(0);
  const [tappedIdx, setTappedIdx] = useState<number[]>([]);
  const [activePhonemeIdx, setActivePhonemeIdx] = useState<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const active = PHONICS_WORDS[wordIdx];

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const handleTapPhoneme = (idx: number, letter: string) => {
    clearTimers();
    setActivePhonemeIdx(idx);
    setTappedIdx((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
    onSpeak(letter);
    const id = window.setTimeout(() => setActivePhonemeIdx(null), 650);
    timersRef.current.push(id);
  };

  const handleBlendSequence = () => {
    clearTimers();
    setTappedIdx([]);
    active.phonemes.forEach((phoneme, idx) => {
      const id = window.setTimeout(() => {
        setActivePhonemeIdx(idx);
        setTappedIdx((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
        onSpeak(phoneme);
      }, idx * 420);
      timersRef.current.push(id);
    });
    const finishId = window.setTimeout(() => {
      setActivePhonemeIdx(null);
      onSpeak(active.word);
    }, active.phonemes.length * 420 + 200);
    timersRef.current.push(finishId);
  };

  return (
    <div className={`bg-[#FAFBFD] border border-slate-200 rounded-2xl ${compact ? 'p-3.5 space-y-3' : 'p-5 space-y-4'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-sky-700">
            Interactive Sound-Blender Tiles
          </div>
          <p className="text-xs text-slate-600">
            Tap letters in order or click Blend to watch each phoneme light up as Coach Sunny sounds it out.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            clearTimers();
            setActivePhonemeIdx(null);
            setWordIdx((prev) => (prev + 1) % PHONICS_WORDS.length);
            setTappedIdx([]);
          }}
          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          Next Word
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {active.phonemes.map((letter, idx) => {
          const isCurrent = activePhonemeIdx === idx;
          const isLit = tappedIdx.includes(idx);
          return (
            <button
              key={`${active.word}-${idx}`}
              type="button"
              onClick={() => handleTapPhoneme(idx, letter)}
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 font-display text-2xl font-bold flex flex-col items-center justify-center transition-all cursor-pointer ${
                isCurrent
                  ? 'bg-amber-400 border-amber-500 text-slate-950 scale-110 shadow-md'
                  : isLit
                    ? 'bg-sky-600 border-sky-700 text-white'
                    : 'bg-white border-slate-200 text-slate-900 hover:border-sky-400'
              }`}
            >
              <span>{letter}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={handleBlendSequence}
          className="min-h-[56px] sm:min-h-[64px] px-4 sm:px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display text-base sm:text-lg font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Volume2 className="w-5 h-5" />
          <span>Blend: {active.word}</span>
        </button>
      </div>

      {onSubmitObservation && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => onSubmitObservation(`I blended the sounds to read "${active.word}".`)}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            Send Word Practice
          </button>
        </div>
      )}
    </div>
  );
}

function FractionBarWidget({
  compact = false,
  onSubmitObservation,
}: {
  compact?: boolean;
  onSubmitObservation?: (answerText: string) => void;
}) {
  const [numA, setNumA] = useState(1);
  const [denA, setDenA] = useState(2);
  const [numB, setNumB] = useState(2);
  const [denB, setDenB] = useState(4);

  const valA = numA / denA;
  const valB = numB / denB;
  const relation =
    Math.abs(valA - valB) < 0.0001
      ? `${numA}/${denA} is equivalent to ${numB}/${denB}`
      : valA > valB
        ? `${numA}/${denA} is greater than ${numB}/${denB}`
        : `${numA}/${denA} is less than ${numB}/${denB}`;

  return (
    <div className={`bg-[#FAFBFD] border border-slate-200 rounded-2xl ${compact ? 'p-3.5 space-y-3' : 'p-5 space-y-4'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-indigo-700">
            Interactive Fraction Bar Lab
          </div>
          <p className="text-sm font-semibold text-slate-900">{relation}</p>
        </div>
        {onSubmitObservation && (
          <button
            type="button"
            onClick={() => onSubmitObservation(relation)}
            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            Send Comparison
          </button>
        )}
      </div>

      <div className="space-y-3">
        {[
          {
            label: 'Bar A',
            num: numA,
            den: denA,
            setNum: setNumA,
            setDen: setDenA,
            color: 'bg-sky-500',
          },
          {
            label: 'Bar B',
            num: numB,
            den: denB,
            setNum: setNumB,
            setDen: setDenB,
            color: 'bg-emerald-500',
          },
        ].map((bar) => (
          <div key={bar.label} className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                {bar.label}:{' '}
                <span className="font-mono-num">
                  {bar.num}/{bar.den}
                </span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => bar.setNum(Math.max(0, bar.num - 1))}
                  className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-slate-700 cursor-pointer"
                >
                  - Part
                </button>
                <button
                  type="button"
                  onClick={() => bar.setNum(Math.min(bar.den, bar.num + 1))}
                  className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-slate-700 cursor-pointer"
                >
                  + Part
                </button>
                <select
                  aria-label={`${bar.label} denominator`}
                  value={bar.den}
                  onChange={(e) => {
                    const nextDen = Number(e.target.value);
                    bar.setDen(nextDen);
                    bar.setNum(Math.min(bar.num, nextDen));
                  }}
                  className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-slate-700"
                >
                  {[2, 3, 4, 5, 6, 8].map((d) => (
                    <option key={d} value={d}>
                      /{d} slices
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div
              className="grid gap-1 h-8"
              style={{ gridTemplateColumns: `repeat(${bar.den}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: bar.den }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => bar.setNum(idx + 1)}
                  className={`rounded-lg border transition-colors cursor-pointer ${
                    idx < bar.num
                      ? `${bar.color} border-transparent`
                      : 'bg-white border-slate-200 hover:border-sky-300'
                  }`}
                  aria-label={`${bar.label} slice ${idx + 1}`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AlgebraBalanceWidget({
  compact = false,
  onSubmitObservation,
}: {
  compact?: boolean;
  onSubmitObservation?: (answerText: string) => void;
}) {
  const [step, setStep] = useState<0 | 1 | 2>(0);

  const states = [
    { eq: '3x - 4 = 11', left: '3x - 4', right: '11', hint: 'Add 4 to BOTH pans to undo -4.' },
    { eq: '3x = 15', left: '3x', right: '15', hint: 'Divide BOTH sides by 3 to isolate x.' },
    { eq: 'x = 5', left: 'x', right: '5', hint: 'Balanced! Check: 3(5) - 4 = 11.' },
  ] as const;

  const active = states[step];

  return (
    <div className={`bg-[#FAFBFD] border border-slate-200 rounded-2xl ${compact ? 'p-3.5 space-y-3' : 'p-5 space-y-4'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-indigo-700">
            Equation Pan-Balance Explorer
          </div>
          <p className="text-sm font-semibold text-slate-900 font-mono-num">{active.eq}</p>
        </div>
        <button
          type="button"
          onClick={() => setStep(0)}
          className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>

      <div className="grid grid-cols-3 items-center gap-3 text-center">
        <div className="p-2.5 rounded-xl bg-white border border-slate-200 font-mono-num font-bold text-slate-900">
          {active.left}
        </div>
        <div className="text-xs font-bold text-emerald-700">= BALANCED =</div>
        <div className="p-2.5 rounded-xl bg-white border border-slate-200 font-mono-num font-bold text-slate-900">
          {active.right}
        </div>
      </div>

      <p className="text-xs text-slate-600 flex items-center gap-1.5">
        <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span>{active.hint}</span>
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={step !== 0}
          onClick={() => setStep(1)}
          className="px-3 py-1.5 rounded-xl bg-indigo-600 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold cursor-pointer"
        >
          Step 1: Add +4 to both sides
        </button>
        <button
          type="button"
          disabled={step !== 1}
          onClick={() => setStep(2)}
          className="px-3 py-1.5 rounded-xl bg-emerald-600 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold cursor-pointer"
        >
          Step 2: Divide both sides by 3
        </button>
        {step === 2 && onSubmitObservation && (
          <button
            type="button"
            onClick={() => onSubmitObservation('x = 5')}
            className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
          >
            Submit x = 5
          </button>
        )}
      </div>
    </div>
  );
}

function StemGraphWidget({
  subject,
  topic,
  compact = false,
}: {
  subject: string;
  topic: string;
  compact?: boolean;
}) {
  const combined = `${subject} ${topic}`.toLowerCase();
  const isCircuit = combined.includes('circuit') || combined.includes('electricity') || combined.includes('energy');
  const isQuadratic = combined.includes('quadratic') || combined.includes('parabola');
  const isParticles = combined.includes('matter') || combined.includes('particle') || combined.includes('heat') || combined.includes('solid');

  const [switchClosed, setSwitchClosed] = useState(true);
  const [accel, setAccel] = useState(3);
  const [timeSec, setTimeSec] = useState(4);
  const [vertexH, setVertexH] = useState(2);
  const [matterState, setMatterState] = useState<'solid' | 'liquid' | 'gas'>('solid');

  if (isParticles) {
    return (
      <div className={`bg-[#FAFBFD] border border-slate-200 rounded-2xl ${compact ? 'p-3.5 space-y-2.5' : 'p-5 space-y-3'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-indigo-700 inline-flex items-center gap-1.5">
            <Atom className="w-3.5 h-3.5" />
            <span>States of Matter Particle Chamber</span>
          </div>
          <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 gap-1">
            {(['solid', 'liquid', 'gas'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setMatterState(st)}
                className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  matterState === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
        <svg viewBox="0 0 360 120" className="w-full max-w-md mx-auto bg-white rounded-xl border border-slate-200">
          <rect x="70" y="12" width="220" height="96" rx="8" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="2" />
          {matterState === 'solid' &&
            [0, 1, 2].flatMap((row) =>
              [0, 1, 2, 3].map((col) => (
                <circle key={`${row}-${col}`} cx={135 + col * 28} cy={38 + row * 24} r="9" fill="#0284C7" />
              ))
            )}
          {matterState === 'liquid' &&
            [
              [100, 82],
              [126, 86],
              [154, 78],
              [182, 85],
              [210, 80],
              [238, 86],
              [262, 81],
              [118, 60],
              [148, 62],
              [176, 56],
              [206, 61],
              [236, 59],
            ].map(([cx, cy], idx) => (
              <circle key={idx} cx={cx} cy={cy} r="8.5" fill="#10B981" />
            ))}
          {matterState === 'gas' &&
            [
              [96, 30],
              [250, 32],
              [172, 46],
              [118, 82],
              [254, 86],
              [194, 90],
              [206, 26],
            ].map(([cx, cy], idx) => (
              <g key={idx}>
                <circle cx={cx} cy={cy} r="8" fill="#F59E0B" />
                <line x1={cx + 9} y1={cy - 3} x2={cx + 20} y2={cy - 9} stroke="#D97706" strokeWidth="1.5" />
              </g>
            ))}
        </svg>
        <p className="text-xs text-slate-600">
          {matterState === 'solid'
            ? 'Solid: particles packed in fixed positions; definite shape and volume.'
            : matterState === 'liquid'
              ? 'Liquid: particles stay close but slide freely to take the container’s shape.'
              : 'Gas: high thermal energy separates particles widely with easy compression.'}
        </p>
      </div>
    );
  }

  if (isCircuit) {
    return (
      <div className={`bg-[#FAFBFD] border border-slate-200 rounded-2xl ${compact ? 'p-3.5 space-y-3' : 'p-5 space-y-4'}`}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-indigo-700 inline-flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              Series Circuit Continuity Diagram
            </div>
            <p className="text-xs text-slate-600">
              Toggle the switch to test whether current flows through both series bulbs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSwitchClosed((s) => !s)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              switchClosed
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 text-slate-800'
            }`}
          >
            {switchClosed ? 'Switch Closed (ON)' : 'Switch Open (OFF)'}
          </button>
        </div>

        <svg viewBox="0 0 360 130" className="w-full max-w-md mx-auto">
          <rect
            x="40"
            y="25"
            width="280"
            height="80"
            rx="10"
            fill="none"
            stroke={switchClosed ? '#0284C7' : '#94A3B8'}
            strokeWidth="3"
          />
          <rect x="26" y="47" width="28" height="36" rx="6" fill="#0F172A" />
          <text x="40" y="69" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="bold">
            6V
          </text>
          <rect x="145" y="18" width="70" height="14" fill="#FAFBFD" />
          <circle cx="150" cy="25" r="4" fill="#0F172A" />
          <circle cx="210" cy="25" r="4" fill="#0F172A" />
          <line
            x1="150"
            y1="25"
            x2={switchClosed ? '210' : '202'}
            y2={switchClosed ? '25' : '6'}
            stroke="#0F172A"
            strokeWidth="3"
          />
          <circle
            cx="130"
            cy="105"
            r="14"
            fill={switchClosed ? '#FDE047' : '#FFFFFF'}
            stroke="#0F172A"
            strokeWidth="2.5"
          />
          <circle
            cx="230"
            cy="105"
            r="14"
            fill={switchClosed ? '#FDE047' : '#FFFFFF'}
            stroke="#0F172A"
            strokeWidth="2.5"
          />
          <text x="130" y="109" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#0F172A">
            B1
          </text>
          <text x="230" y="109" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#0F172A">
            B2
          </text>
        </svg>
      </div>
    );
  }

  if (isQuadratic) {
    const k = -1;
    const pts: string[] = [];
    for (let x = -2; x <= 6; x += 0.25) {
      const y = (x - vertexH) * (x - vertexH) + k;
      const sx = 60 + ((x + 2) / 8) * 240;
      const sy = 115 - ((y + 3) / 14) * 100;
      pts.push(`${sx.toFixed(1)},${Math.max(8, Math.min(125, sy)).toFixed(1)}`);
    }
    return (
      <div className={`bg-[#FAFBFD] border border-slate-200 rounded-2xl ${compact ? 'p-3.5 space-y-2.5' : 'p-5 space-y-3'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-indigo-700 inline-flex items-center gap-1.5">
            <Calculator className="w-3.5 h-3.5" />
            Quadratic Parabola: y = (x - {vertexH})² - 1
          </div>
          <label className="text-xs font-medium text-slate-700 flex items-center gap-2">
            <span>Vertex h: {vertexH}</span>
            <input
              type="range"
              min={0}
              max={4}
              step={1}
              value={vertexH}
              onChange={(e) => setVertexH(Number(e.target.value))}
            />
          </label>
        </div>
        <svg viewBox="0 0 360 130" className="w-full max-w-md mx-auto bg-white rounded-xl border border-slate-200">
          <line x1="20" y1="94" x2="340" y2="94" stroke="#CBD5E1" strokeWidth="1.5" />
          <line x1="120" y1="10" x2="120" y2="125" stroke="#CBD5E1" strokeWidth="1.5" />
          <polyline fill="none" stroke="#0284C7" strokeWidth="3" points={pts.join(' ')} />
          <circle
            cx={60 + ((vertexH + 2) / 8) * 240}
            cy={115 - ((-1 + 3) / 14) * 100}
            r="5"
            fill="#10B981"
          />
        </svg>
        <p className="text-xs text-slate-600 font-mono-num">
          Vertex = ({vertexH}, -1) · Real roots at x = {vertexH - 1} and x = {vertexH + 1}
        </p>
      </div>
    );
  }

  const finalV = accel * timeSec;
  const displacement = 0.5 * accel * timeSec * timeSec;
  const endX = 50 + (timeSec / 6) * 240;
  const endY = 110 - Math.min(90, (finalV / 24) * 90);

  return (
    <div className={`bg-[#FAFBFD] border border-slate-200 rounded-2xl ${compact ? 'p-3.5 space-y-2.5' : 'p-5 space-y-3'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-semibold text-indigo-700">
          Velocity–Time (v–t) Kinematics Explorer
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
          <label className="flex items-center gap-1.5">
            <span>a = {accel} m/s²</span>
            <input
              type="range"
              min={1}
              max={5}
              value={accel}
              onChange={(e) => setAccel(Number(e.target.value))}
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span>t = {timeSec} s</span>
            <input
              type="range"
              min={2}
              max={6}
              value={timeSec}
              onChange={(e) => setTimeSec(Number(e.target.value))}
            />
          </label>
        </div>
      </div>

      <svg viewBox="0 0 340 130" className="w-full max-w-md mx-auto bg-white rounded-xl border border-slate-200">
        <polygon points={`50,110 ${endX},110 ${endX},${endY}`} fill="#E0F2FE" />
        <line x1="50" y1="15" x2="50" y2="110" stroke="#64748B" strokeWidth="2" />
        <line x1="50" y1="110" x2="310" y2="110" stroke="#64748B" strokeWidth="2" />
        <line x1="50" y1="110" x2={endX} y2={endY} stroke="#0284C7" strokeWidth="3" />
        <circle cx={endX} cy={endY} r="4.5" fill="#0F172A" />
        <text x="15" y="25" fontSize="10" fill="#475569">v</text>
        <text x="305" y="123" fontSize="10" fill="#475569">t (s)</text>
      </svg>

      <div className="text-xs text-slate-700 font-mono-num flex flex-wrap gap-4">
        <span>Final velocity v = u + at = {finalV} m/s</span>
        <span>Shaded area (displacement s) = {displacement} m</span>
      </div>
    </div>
  );
}

export function InteractiveStageWidget({
  subject,
  topic,
  levelBand,
  compact = false,
  onSpeak,
  onSubmitObservation,
}: InteractiveStageWidgetProps) {
  const combined = `${subject} ${topic}`.toLowerCase();

  if (
    combined.includes('counting') ||
    combined.includes('addition') ||
    combined.includes('number') ||
    combined.includes('money')
  ) {
    return (
      <CountersTenFrameWidget
        topic={topic}
        compact={compact}
        onSpeak={onSpeak}
        onSubmitObservation={onSubmitObservation}
      />
    );
  }

  if (combined.includes('phonics') || combined.includes('alphabet') || combined.includes('sentence')) {
    return (
      <PhonicsBlenderWidget
        compact={compact}
        onSpeak={onSpeak}
        onSubmitObservation={onSubmitObservation}
      />
    );
  }

  if (combined.includes('fraction') || combined.includes('ratio')) {
    return <FractionBarWidget compact={compact} onSubmitObservation={onSubmitObservation} />;
  }

  if (combined.includes('algebra') || combined.includes('equation')) {
    return <AlgebraBalanceWidget compact={compact} onSubmitObservation={onSubmitObservation} />;
  }

  if (
    levelBand === 'jss' ||
    levelBand === 'sss' ||
    combined.includes('circuit') ||
    combined.includes('electricity') ||
    combined.includes('kinematics') ||
    combined.includes('quadratic') ||
    combined.includes('energy') ||
    combined.includes('matter') ||
    combined.includes('particle')
  ) {
    if (
      combined.includes('circuit') ||
      combined.includes('electricity') ||
      combined.includes('energy') ||
      combined.includes('kinematics') ||
      combined.includes('motion') ||
      combined.includes('quadratic') ||
      combined.includes('matter') ||
      combined.includes('particle')
    ) {
      return <StemGraphWidget subject={subject} topic={topic} compact={compact} />;
    }
  }

  if (compact) return null;

  return (
    <div className="bg-[#FAFBFD] border border-slate-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-slate-600">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
        <span>Use any answer card below, voice microphone, or Snap &amp; Coach to explore {topic}.</span>
      </div>
    </div>
  );
}
