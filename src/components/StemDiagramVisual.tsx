import { useState } from 'react';
import { StemDiagramKind } from '../data/lessonMedia';

interface StemDiagramVisualProps {
  kind: StemDiagramKind;
  compact?: boolean;
}

export function StemDiagramVisual({ kind, compact = false }: StemDiagramVisualProps) {
  const [particleState, setParticleState] = useState<'solid' | 'liquid' | 'gas'>('solid');
  const [circuitClosed, setCircuitClosed] = useState(true);

  if (kind === 'circuit') {
    return (
      <div className="w-full h-full bg-slate-950 text-white rounded-xl p-3 sm:p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-sky-300">Series Circuit Diagram</span>
          <button
            type="button"
            onClick={() => setCircuitClosed((prev) => !prev)}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
              circuitClosed ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-200'
            }`}
          >
            {circuitClosed ? 'Switch Closed (Flowing)' : 'Switch Open (Broken)'}
          </button>
        </div>
        <svg viewBox="0 0 360 150" className={`w-full mx-auto ${compact ? 'max-h-[155px]' : 'max-h-[220px]'}`}>
          <rect
            x="44"
            y="26"
            width="272"
            height="94"
            rx="12"
            fill="none"
            stroke={circuitClosed ? '#38BDF8' : '#64748B'}
            strokeWidth="3.5"
          />
          <rect x="26" y="54" width="36" height="40" rx="6" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
          <text x="44" y="78" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontWeight="bold">
            6V
          </text>
          <rect x="144" y="18" width="72" height="16" fill="#020617" />
          <circle cx="150" cy="26" r="4.5" fill="#F8FAFC" />
          <circle cx="210" cy="26" r="4.5" fill="#F8FAFC" />
          <line
            x1="150"
            y1="26"
            x2={circuitClosed ? '210' : '202'}
            y2={circuitClosed ? '26' : '7'}
            stroke="#FBBF24"
            strokeWidth="3.5"
          />
          {[
            { cx: 132, label: 'L1' },
            { cx: 232, label: 'L2' },
          ].map((bulb) => (
            <g key={bulb.label}>
              <circle
                cx={bulb.cx}
                cy="120"
                r="16"
                fill={circuitClosed ? '#FDE047' : '#1E293B'}
                stroke="#F8FAFC"
                strokeWidth="2.5"
              />
              <text
                x={bulb.cx}
                y="124"
                textAnchor="middle"
                fontSize="10"
                fontWeight="bold"
                fill={circuitClosed ? '#0F172A' : '#CBD5E1'}
              >
                {bulb.label}
              </text>
            </g>
          ))}
        </svg>
        <p className="text-[11px] text-slate-300 text-center">
          {circuitClosed
            ? 'One closed loop: identical current passes through both L1 and L2.'
            : 'Open circuit: breaking one point stops current flow everywhere.'}
        </p>
      </div>
    );
  }

  if (kind === 'particles') {
    return (
      <div className="w-full h-full bg-slate-950 text-white rounded-xl p-3 sm:p-4 flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-amber-300">Particle Arrangement Model</span>
          <div className="flex items-center gap-1">
            {(['solid', 'liquid', 'gas'] as const).map((state) => (
              <button
                key={state}
                type="button"
                onClick={() => setParticleState(state)}
                className={`px-2 py-0.5 rounded-md capitalize font-semibold cursor-pointer ${
                  particleState === state
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {state}
              </button>
            ))}
          </div>
        </div>
        <svg viewBox="0 0 360 140" className={`w-full mx-auto ${compact ? 'max-h-[150px]' : 'max-h-[210px]'}`}>
          <rect x="65" y="14" width="230" height="112" rx="10" fill="#0F172A" stroke="#475569" strokeWidth="2.5" />
          {particleState === 'solid' &&
            [0, 1, 2].flatMap((row) =>
              [0, 1, 2, 3].map((col) => (
                <circle
                  key={`s-${row}-${col}`}
                  cx={135 + col * 30}
                  cy={52 + row * 28}
                  r="11"
                  fill="#38BDF8"
                  stroke="#BAE6FD"
                  strokeWidth="1.5"
                />
              ))
            )}
          {particleState === 'liquid' &&
            [
              [105, 98],
              [136, 102],
              [166, 94],
              [196, 103],
              [228, 97],
              [254, 102],
              [120, 74],
              [152, 76],
              [184, 71],
              [216, 75],
              [245, 76],
            ].map(([cx, cy], idx) => (
              <circle
                key={`l-${idx}`}
                cx={cx}
                cy={cy}
                r="10"
                fill="#34D399"
                stroke="#A7F3D0"
                strokeWidth="1.5"
              />
            ))}
          {particleState === 'gas' &&
            [
              [96, 36],
              [242, 40],
              [165, 58],
              [118, 95],
              [255, 100],
              [198, 105],
              [206, 30],
            ].map(([cx, cy], idx) => (
              <g key={`g-${idx}`}>
                <circle cx={cx} cy={cy} r="9" fill="#FBBF24" />
                <line x1={cx + 10} y1={cy - 4} x2={cx + 22} y2={cy - 10} stroke="#FDE68A" strokeWidth="1.5" />
              </g>
            ))}
        </svg>
        <p className="text-[11px] text-slate-300 text-center">
          {particleState === 'solid'
            ? 'Solid: tightly packed regular lattice; particles vibrate in place.'
            : particleState === 'liquid'
              ? 'Liquid: touching but free to slide past one another.'
              : 'Gas: widely spaced fast-moving particles filling the entire container.'}
        </p>
      </div>
    );
  }

  if (kind === 'quadratic') {
    const pts: string[] = [];
    for (let x = -2; x <= 6; x += 0.25) {
      const y = (x - 2) * (x - 2) - 1;
      const sx = 60 + ((x + 2) / 8) * 240;
      const sy = 122 - ((y + 2) / 14) * 102;
      pts.push(`${sx.toFixed(1)},${Math.max(10, Math.min(132, sy)).toFixed(1)}`);
    }
    return (
      <div className="w-full h-full bg-slate-950 text-white rounded-xl p-3 sm:p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-sky-300">Parabola Vertex &amp; Roots</span>
          <span className="font-mono-num text-emerald-300">y = (x - 2)² - 1</span>
        </div>
        <svg viewBox="0 0 360 140" className={`w-full mx-auto ${compact ? 'max-h-[155px]' : 'max-h-[215px]'}`}>
          <line x1="25" y1="108" x2="335" y2="108" stroke="#64748B" strokeWidth="1.5" />
          <line x1="120" y1="12" x2="120" y2="132" stroke="#64748B" strokeWidth="1.5" />
          <polyline fill="none" stroke="#38BDF8" strokeWidth="3" points={pts.join(' ')} />
          <circle cx="180" cy="115" r="5" fill="#10B981" />
          <circle cx="150" cy="108" r="4" fill="#FBBF24" />
          <circle cx="210" cy="108" r="4" fill="#FBBF24" />
          <text x="180" y="132" textAnchor="middle" fill="#6EE7B7" fontSize="10">
            Vertex (2, -1)
          </text>
        </svg>
        <p className="text-[11px] text-slate-300 text-center">
          Minimum occurs at vertex (2, -1); roots cross x-axis at x = 1 and x = 3.
        </p>
      </div>
    );
  }

  if (kind === 'kinematics') {
    return (
      <div className="w-full h-full bg-slate-950 text-white rounded-xl p-3 sm:p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-sky-300">Velocity–Time (v–t) Graph</span>
          <span className="font-mono-num text-amber-300">s = ½(u + v)t</span>
        </div>
        <svg viewBox="0 0 360 140" className={`w-full mx-auto ${compact ? 'max-h-[155px]' : 'max-h-[215px]'}`}>
          <polygon points="56,114 276,114 276,30" fill="#0C4A6E" />
          <line x1="56" y1="18" x2="56" y2="114" stroke="#94A3B8" strokeWidth="2" />
          <line x1="56" y1="114" x2="320" y2="114" stroke="#94A3B8" strokeWidth="2" />
          <line x1="56" y1="114" x2="276" y2="30" stroke="#38BDF8" strokeWidth="3" />
          <text x="18" y="30" fill="#CBD5E1" fontSize="10">v (m/s)</text>
          <text x="292" y="130" fill="#CBD5E1" fontSize="10">t (s)</text>
          <text x="185" y="92" fill="#BAE6FD" fontSize="10">Area = Displacement s</text>
        </svg>
        <p className="text-[11px] text-slate-300 text-center">
          Gradient gives acceleration a; shaded triangle area gives total distance travelled.
        </p>
      </div>
    );
  }

  if (kind === 'balance') {
    return (
      <div className="w-full h-full bg-slate-950 text-white rounded-xl p-3 sm:p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-sky-300">Algebra Balance Scale</span>
          <span className="font-mono-num text-emerald-300">3x - 4 = 11 → x = 5</span>
        </div>
        <svg viewBox="0 0 360 140" className={`w-full mx-auto ${compact ? 'max-h-[155px]' : 'max-h-[215px]'}`}>
          <polygon points="180,68 164,120 196,120" fill="#475569" />
          <line x1="68" y1="68" x2="292" y2="68" stroke="#38BDF8" strokeWidth="4" />
          <rect x="44" y="34" width="90" height="32" rx="8" fill="#1E293B" stroke="#38BDF8" strokeWidth="2" />
          <rect x="226" y="34" width="90" height="32" rx="8" fill="#1E293B" stroke="#34D399" strokeWidth="2" />
          <text x="89" y="54" textAnchor="middle" fill="#F8FAFC" fontSize="12" fontWeight="bold">
            3x - 4
          </text>
          <text x="271" y="54" textAnchor="middle" fill="#F8FAFC" fontSize="12" fontWeight="bold">
            11
          </text>
        </svg>
        <p className="text-[11px] text-slate-300 text-center">
          Keep both sides equal: add +4 to both pans, then divide by 3.
        </p>
      </div>
    );
  }

  // fractions
  return (
    <div className="w-full h-full bg-slate-950 text-white rounded-xl p-3 sm:p-4 flex flex-col justify-between">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-sky-300">Fraction Equivalence Model</span>
        <span className="font-mono-num text-emerald-300">1/2 = 2/4 = 3/6</span>
      </div>
      <svg viewBox="0 0 360 140" className={`w-full mx-auto ${compact ? 'max-h-[155px]' : 'max-h-[215px]'}`}>
        {[
          { y: 20, parts: 2, shaded: 1, color: '#38BDF8', label: '1/2' },
          { y: 58, parts: 4, shaded: 2, color: '#34D399', label: '2/4' },
          { y: 96, parts: 6, shaded: 3, color: '#FBBF24', label: '3/6' },
        ].map((row) => {
          const w = 240 / row.parts;
          return (
            <g key={row.label}>
              <text x="28" y={row.y + 18} fill="#E2E8F0" fontSize="11" fontWeight="bold">
                {row.label}
              </text>
              {Array.from({ length: row.parts }, (_, i) => (
                <rect
                  key={i}
                  x={66 + i * w}
                  y={row.y}
                  width={w - 3}
                  height="26"
                  rx="4"
                  fill={i < row.shaded ? row.color : '#1E293B'}
                  stroke="#475569"
                  strokeWidth="1.5"
                />
              ))}
            </g>
          );
        })}
      </svg>
      <p className="text-[11px] text-slate-300 text-center">
        Multiplying numerator and denominator by the same factor covers the same bar length.
      </p>
    </div>
  );
}
