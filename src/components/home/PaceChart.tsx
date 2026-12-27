import { useState } from 'react';
import { useCurrency } from '../../hooks/useCurrency';
import type { Pace } from '../../lib/spending';

const HEIGHT = 180;

/** Rounds up to a tidy axis maximum that splits into two even steps. */
function niceMax(value: number): number {
  if (value <= 0) return 10;
  const unit = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 3, 4, 5, 6, 8, 10].find((s) => s * unit >= value) ?? 10) * unit;
}

/** Running total of this month against an earlier one, day by day. */
export function PaceChart({ pace, currentLabel, beforeLabel }: { pace: Pace; currentLabel: string; beforeLabel: string }) {
  const { format: fmt, formatInt } = useCurrency();
  const [hover, setHover] = useState<number | null>(null);
  const { days, current, before } = pace;

  const max = niceMax(Math.max(...current, ...(before ?? [])));
  const x = (i: number) => (i / (days - 1)) * 100;
  const y = (v: number) => (1 - v / max) * 100;
  const path = (values: number[]) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join('');
  const last = current.length - 1;

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - box.left) / box.width) * (days - 1));
    setHover(Math.min(Math.max(i, 0), days - 1));
  }

  const dot = (i: number, v: number, className: string) => (
    <span
      className={`absolute w-2.5 h-2.5 rounded-full ring-2 ring-white -translate-x-1/2 -translate-y-1/2 pointer-events-none ${className}`}
      style={{ left: `${x(i)}%`, top: `${y(v)}%` }}
    />
  );

  return (
    <figure>
      {/* Doubles as the readout while pointing at the chart, so nothing covers the lines */}
      <figcaption className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600 mb-3 tabular-nums">
        <span className="flex items-center gap-2">
          <span className="w-4 h-0.5 bg-indigo-600" />{currentLabel}
          {hover !== null && hover <= last && <strong className="text-gray-900">{fmt(current[hover])}</strong>}
        </span>
        {before && (
          <span className="flex items-center gap-2">
            <span className="w-4 h-0.5 bg-slate-400" />{beforeLabel}
            {hover !== null && <strong className="text-gray-900">{fmt(before[hover])}</strong>}
          </span>
        )}
        {hover !== null && <span className="ml-auto">by day {hover + 1}</span>}
      </figcaption>
      <div className="flex">
        <div className="relative w-12 shrink-0 text-xs text-gray-500 tabular-nums" style={{ height: HEIGHT }} aria-hidden="true">
          {[0, max / 2, max].map((t) => (
            <span key={t} className="absolute right-2 -translate-y-1/2" style={{ top: `${y(t)}%` }}>{formatInt(t)}</span>
          ))}
        </div>
        <div
          className="relative flex-1 touch-pan-y"
          style={{ height: HEIGHT }}
          role="img"
          aria-label={
            `Running total of flexible spending. ${currentLabel}: ${fmt(pace.spent)} by day ${pace.asOf}.` +
            (before ? ` ${beforeLabel}: ${fmt(pace.spentBefore)} by the same day.` : '')
          }
          onPointerMove={handleMove}
          onPointerDown={handleMove}
          onPointerLeave={() => setHover(null)}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
            {[0, max / 2, max].map((t) => (
              <line key={t} x1="0" x2="100" y1={y(t)} y2={y(t)} stroke="#e2e8f0" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
            {hover !== null && (
              <line x1={x(hover)} x2={x(hover)} y1="0" y2="100" stroke="#cbd5e1" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            )}
            {before && <path d={path(before)} fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
            <path d={path(current)} fill="none" stroke="#4f46e5" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {hover === null
            ? dot(last, current[last], 'bg-indigo-600')
            : <>
                {before && dot(hover, before[hover], 'bg-slate-400')}
                {hover <= last && dot(hover, current[hover], 'bg-indigo-600')}
              </>}
        </div>
      </div>
      <div className="relative ml-12 h-5 mt-1.5 text-xs text-gray-500" aria-hidden="true">
        {[1, 8, 15, 22, days].map((d) => (
          <span key={d} className={`absolute ${d === 1 ? '' : d === days ? '-translate-x-full' : '-translate-x-1/2'}`} style={{ left: `${x(d - 1)}%` }}>{d}</span>
        ))}
      </div>
    </figure>
  );
}
