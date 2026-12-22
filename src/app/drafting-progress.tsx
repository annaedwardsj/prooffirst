"use client";

import { useEffect, useState } from "react";

const STEPS = [
  { label: "Reading your policies", from: 0 },
  { label: "Drafting answers in small batches", from: 2 },
  { label: "Checking every quote against its source", from: 6 },
];

/**
 * The server returns all answers at once, so this shows the real steps and elapsed time
 * with an estimated bar that slows down as it nears the end (it never claims 100%).
 */
export function DraftingProgress() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setSeconds((Date.now() - started) / 1000), 250);
    return () => clearInterval(timer);
  }, []);

  const estimate = Math.round(92 * (1 - Math.exp(-seconds / 7)));
  const current = STEPS.reduce((idx, s, i) => (seconds >= s.from ? i : idx), 0);

  return (
    <div role="status" aria-live="polite" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-lg font-semibold text-slate-900">Drafting answers…</p>
        <p className="text-sm tabular-nums text-slate-500">{Math.floor(seconds)}s</p>
      </div>

      <div className="relative mt-4 h-3 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        <div className="h-full rounded-full bg-emerald-600 transition-[width] duration-300" style={{ width: `${estimate}%` }} />
        <div className="pf-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent" />
      </div>
      <p className="mt-1 text-xs text-slate-500">Estimated. Usually under 10 seconds for the sample.</p>

      <ol className="mt-5 space-y-2">
        {STEPS.map((s, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={s.label} className="flex items-center gap-3 text-sm">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  done ? "bg-emerald-600 text-white" : active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-400"
                }`}
                aria-hidden="true"
              >
                {done ? "✓" : i + 1}
              </span>
              <span className={done ? "text-slate-500" : active ? "font-medium text-slate-900" : "text-slate-400"}>
                {s.label}
                {active && "…"}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
