import React from 'react';

interface MathTextProps {
  text: string;
  className?: string;
}

const SYMBOL_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\\times/g, '×'],
  [/\\div/g, '÷'],
  [/\\pm/g, '±'],
  [/\\cdot/g, '·'],
  [/\\neq/g, '≠'],
  [/\\leq?/g, '≤'],
  [/\\geq?/g, '≥'],
  [/\\approx/g, '≈'],
  [/\\rightarrow|\\to/g, '→'],
  [/\\pi/g, 'π'],
  [/\\theta/g, 'θ'],
  [/\\alpha/g, 'α'],
  [/\\beta/g, 'β'],
  [/\\Delta/g, 'Δ'],
  [/\\degree|\^\\circ/g, '°'],
];

function replaceMathSymbols(raw: string): string {
  let out = raw;
  for (const [pattern, glyph] of SYMBOL_REPLACEMENTS) {
    out = out.replace(pattern, glyph);
  }
  return out;
}

function readBracedGroup(input: string, startIdx: number): { content: string; nextIdx: number } | null {
  if (input[startIdx] !== '{') return null;
  let depth = 0;
  let content = '';
  for (let i = startIdx; i < input.length; i++) {
    const ch = input[i];
    if (ch === '{') {
      if (depth > 0) content += ch;
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return { content, nextIdx: i + 1 };
      }
      content += ch;
    } else {
      content += ch;
    }
  }
  return null;
}

function renderLatexExpr(expr: string, keyPrefix: string): React.ReactNode[] {
  const normalized = replaceMathSymbols(expr.trim());
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let buf = '';
  let tokenIdx = 0;

  const flushBuf = () => {
    if (buf) {
      nodes.push(<span key={`${keyPrefix}-t-${tokenIdx++}`}>{buf}</span>);
      buf = '';
    }
  };

  while (i < normalized.length) {
    if (normalized.startsWith('\\frac', i)) {
      const first = readBracedGroup(normalized, i + 5);
      const second = first ? readBracedGroup(normalized, first.nextIdx) : null;
      if (first && second) {
        flushBuf();
        nodes.push(
          <span
            key={`${keyPrefix}-f-${tokenIdx++}`}
            className="inline-flex flex-col items-center align-middle mx-1 leading-none font-mono-num"
          >
            <span className="border-b border-current px-1 pb-0.5 text-[0.88em]">
              {renderLatexExpr(first.content, `${keyPrefix}-fn-${tokenIdx}`)}
            </span>
            <span className="px-1 pt-0.5 text-[0.88em]">
              {renderLatexExpr(second.content, `${keyPrefix}-fd-${tokenIdx}`)}
            </span>
          </span>
        );
        i = second.nextIdx;
        continue;
      }
    }

    if (normalized.startsWith('\\sqrt', i)) {
      const inner = readBracedGroup(normalized, i + 5);
      if (inner) {
        flushBuf();
        nodes.push(
          <span key={`${keyPrefix}-sq-${tokenIdx++}`} className="inline-flex items-center font-mono-num">
            <span>√</span>
            <span className="border-t border-current px-0.5 leading-tight">
              {renderLatexExpr(inner.content, `${keyPrefix}-sqi-${tokenIdx}`)}
            </span>
          </span>
        );
        i = inner.nextIdx;
        continue;
      }
    }

    if (normalized[i] === '^' && i + 1 < normalized.length) {
      flushBuf();
      const braced = readBracedGroup(normalized, i + 1);
      if (braced) {
        nodes.push(
          <sup key={`${keyPrefix}-sup-${tokenIdx++}`} className="text-[0.75em] font-mono-num leading-none">
            {renderLatexExpr(braced.content, `${keyPrefix}-supi-${tokenIdx}`)}
          </sup>
        );
        i = braced.nextIdx;
        continue;
      }
      const nextChar = normalized[i + 1];
      nodes.push(
        <sup key={`${keyPrefix}-sup-${tokenIdx++}`} className="text-[0.75em] font-mono-num leading-none">
          {nextChar}
        </sup>
      );
      i += 2;
      continue;
    }

    if (normalized[i] === '_' && i + 1 < normalized.length) {
      flushBuf();
      const braced = readBracedGroup(normalized, i + 1);
      if (braced) {
        nodes.push(
          <sub key={`${keyPrefix}-sub-${tokenIdx++}`} className="text-[0.75em] font-mono-num leading-none">
            {renderLatexExpr(braced.content, `${keyPrefix}-subi-${tokenIdx}`)}
          </sub>
        );
        i = braced.nextIdx;
        continue;
      }
      const nextChar = normalized[i + 1];
      nodes.push(
        <sub key={`${keyPrefix}-sub-${tokenIdx++}`} className="text-[0.75em] font-mono-num leading-none">
          {nextChar}
        </sub>
      );
      i += 2;
      continue;
    }

    buf += normalized[i];
    i++;
  }

  flushBuf();
  return nodes;
}

function renderInlinePlainMath(segment: string, keyPrefix: string): React.ReactNode[] {
  const cleaned = replaceMathSymbols(segment);
  // Render simple inline fractions like 3/4, exponents like x^2 or m/s^2, and subscripts safely
  const tokenRegex = /(\\[a-zA-Z]+\{[^}]*\}(?:\{[^}]*\})?|\w+\^(?:\{[^}]+\}|[\w-]+)|\w+_(?:\{[^}]+\}|[\w-]+))/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let idx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      parts.push(<span key={`${keyPrefix}-p-${idx++}`}>{cleaned.slice(lastIndex, match.index)}</span>);
    }
    parts.push(
      <span key={`${keyPrefix}-m-${idx++}`} className="font-mono-num">
        {renderLatexExpr(match[0], `${keyPrefix}-mi-${idx}`)}
      </span>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < cleaned.length) {
    parts.push(<span key={`${keyPrefix}-end-${idx++}`}>{cleaned.slice(lastIndex)}</span>);
  }
  return parts;
}

export function MathText({ text, className = '' }: MathTextProps) {
  if (!text) return null;

  // Split around $$...$$ block math and $...$ inline math
  const segments = text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+\$)/g);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (!seg) return null;
        if (seg.startsWith('$$') && seg.endsWith('$$') && seg.length > 4) {
          const inner = seg.slice(2, -2);
          return (
            <span
              key={`blk-${idx}`}
              className="block my-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono-num text-center"
            >
              {renderLatexExpr(inner, `blk-${idx}`)}
            </span>
          );
        }
        if (seg.startsWith('$') && seg.endsWith('$') && seg.length > 2) {
          const inner = seg.slice(1, -1);
          return (
            <span
              key={`inl-${idx}`}
              className="inline-block px-1 py-0.5 rounded bg-slate-100/80 font-mono-num text-slate-900"
            >
              {renderLatexExpr(inner, `inl-${idx}`)}
            </span>
          );
        }
        return <React.Fragment key={`txt-${idx}`}>{renderInlinePlainMath(seg, `txt-${idx}`)}</React.Fragment>;
      })}
    </span>
  );
}
