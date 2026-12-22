"use client";

import { useState } from "react";
import type { ResultRow, Status } from "@/lib/types";

export interface ReviewRow extends ResultRow {
  approved: boolean;
  edited: boolean;
}

// Colour is never the only signal: every badge also has an icon and a word.
const STATUS_STYLE: Record<Status, { label: string; icon: string; badge: string; row: string }> = {
  supported: {
    label: "Supported",
    icon: "✓",
    badge: "bg-emerald-600 text-white",
    row: "border-l-emerald-600 bg-white",
  },
  partial: {
    label: "Partial",
    icon: "◐",
    badge: "bg-amber-400 text-amber-950",
    row: "border-l-amber-400 bg-white",
  },
  no_evidence: {
    label: "No evidence",
    icon: "✕",
    badge: "bg-red-600 text-white",
    row: "border-l-red-600 bg-red-50",
  },
};

function StatusBadge({ status }: { status: Status }) {
  const s = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${s.badge}`}>
      <span aria-hidden="true">{s.icon}</span>
      {s.label}
    </span>
  );
}

function Summary({ rows }: { rows: ReviewRow[] }) {
  const count = (s: Status) => rows.filter((r) => r.status === s).length;
  const items = [
    { label: "Supported", icon: "✓", value: count("supported"), cls: "border-emerald-600 text-emerald-700" },
    { label: "Partial", icon: "◐", value: count("partial"), cls: "border-amber-400 text-amber-700" },
    { label: "No evidence", icon: "✕", value: count("no_evidence"), cls: "border-red-600 text-red-700" },
    { label: "Legal review", icon: "§", value: rows.filter((r) => r.legal_review).length, cls: "border-purple-600 text-purple-700" },
    {
      label: "Approved",
      icon: "👤",
      value: `${rows.filter((r) => r.approved).length}/${rows.length}`,
      cls: "border-slate-400 text-slate-800",
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((i) => (
        <div key={i.label} className={`rounded-2xl border-t-8 bg-white p-5 shadow-sm ${i.cls}`}>
          <div className="text-5xl font-bold tabular-nums leading-none sm:text-6xl">{i.value}</div>
          <div className="mt-3 flex items-center gap-2 text-lg font-semibold">
            <span aria-hidden="true">{i.icon}</span>
            {i.label}
          </div>
        </div>
      ))}
    </div>
  );
}

function Row({ row, onChange }: { row: ReviewRow; onChange: (r: ReviewRow) => void }) {
  const [showQuote, setShowQuote] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(row.answer);
  const style = STATUS_STYLE[row.status];

  return (
    <tr className={`border-b border-l-8 border-b-slate-200 align-top ${style.row}`}>
      <td className="p-4 font-mono text-sm text-slate-500">{row.id}</td>
      <td className="p-4 text-base font-medium text-slate-900">{row.question}</td>
      <td className="p-4">
        <StatusBadge status={row.status} />
        {row.legal_review && (
          <span className="mt-2 flex w-fit items-center gap-1 whitespace-nowrap rounded-full border border-purple-300 bg-purple-50 px-3 py-0.5 text-xs font-semibold text-purple-800">
            <span aria-hidden="true">§</span> Legal review
          </span>
        )}
      </td>
      <td className="p-4 text-base text-slate-800">
        {editing ? (
          <div>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={4}
              className="w-full rounded border p-2"
              aria-label={`Edit answer for ${row.id}`}
            />
            <div className="mt-1 flex gap-2">
              <button
                type="button"
                className="rounded bg-black px-2 py-1 text-xs text-white"
                onClick={() => {
                  // Changing the words means it needs approving again.
                  onChange({ ...row, answer: draft, edited: draft !== row.answer || row.edited, approved: false });
                  setEditing(false);
                }}
              >
                Save
              </button>
              <button
                type="button"
                className="rounded border px-2 py-1 text-xs"
                onClick={() => {
                  setDraft(row.answer);
                  setEditing(false);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : row.answer ? (
          <p>
            {row.answer}
            {row.edited && <span className="ml-1 text-xs text-gray-500">(edited)</span>}
          </p>
        ) : (
          <p className="flex items-center gap-2 font-semibold text-red-700">
            <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-sm text-white">✕</span>
            No evidence found. We won&apos;t guess.
          </p>
        )}
        <p className="mt-1 text-sm text-slate-500">{row.reason}</p>
        {row.quote && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setShowQuote(!showQuote)}
              className="text-xs font-medium text-blue-700 hover:underline"
              aria-expanded={showQuote}
            >
              {showQuote ? "▾ Hide source" : `▸ Source: ${row.policy_name}`}
            </button>
            {showQuote && (
              <blockquote className="mt-1 border-l-2 border-gray-300 bg-gray-50 p-2 text-xs text-gray-700">
                “{row.quote}”
                <footer className="mt-1 text-gray-500">— {row.policy_name}</footer>
              </blockquote>
            )}
          </div>
        )}
      </td>
      <td className="p-4">
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              setDraft(row.answer);
              setEditing(true);
            }}
            disabled={editing}
            className="rounded border px-3 py-1 text-xs hover:bg-gray-100 disabled:opacity-40"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...row, approved: !row.approved })}
            disabled={editing || !row.answer}
            title={!row.answer ? "Write an answer before approving" : undefined}
            className={`whitespace-nowrap rounded px-3 py-1 text-xs disabled:opacity-40 ${
              row.approved ? "bg-green-600 text-white hover:bg-green-700" : "border border-green-600 text-green-700 hover:bg-green-50"
            }`}
          >
            {row.approved ? "✓ Approved" : "Approve"}
          </button>
        </div>
      </td>
    </tr>
  );
}

export function ResultsTable({ rows, onChange }: { rows: ReviewRow[]; onChange: (rows: ReviewRow[]) => void }) {
  return (
    <div>
      <Summary rows={rows} />
      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full border-collapse text-left">
          <thead className="bg-slate-100 text-sm uppercase tracking-wide text-slate-600">
            <tr>
              <th className="p-4">#</th>
              <th className="p-4">Question</th>
              <th className="p-4">Status</th>
              <th className="p-4">Answer &amp; evidence</th>
              <th className="p-4">Review</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Row key={r.id} row={r} onChange={(updated) => onChange(rows.map((x) => (x.id === r.id ? updated : x)))} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
