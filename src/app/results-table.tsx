"use client";

import { useState } from "react";
import type { ResultRow, Status } from "@/lib/types";

export interface ReviewRow extends ResultRow {
  approved: boolean;
  edited: boolean;
}

const STATUS_STYLE: Record<Status, { label: string; badge: string; row: string }> = {
  supported: { label: "Supported", badge: "bg-green-100 text-green-800 border-green-300", row: "border-l-green-500" },
  partial: { label: "Partial", badge: "bg-amber-100 text-amber-800 border-amber-300", row: "border-l-amber-500" },
  no_evidence: { label: "No evidence", badge: "bg-red-100 text-red-800 border-red-300", row: "border-l-red-500" },
};

function Summary({ rows }: { rows: ReviewRow[] }) {
  const count = (s: Status) => rows.filter((r) => r.status === s).length;
  const items = [
    { label: "Supported", value: count("supported"), cls: "bg-green-50 text-green-800" },
    { label: "Partial", value: count("partial"), cls: "bg-amber-50 text-amber-800" },
    { label: "No evidence", value: count("no_evidence"), cls: "bg-red-50 text-red-800" },
    { label: "Legal review", value: rows.filter((r) => r.legal_review).length, cls: "bg-purple-50 text-purple-800" },
    { label: "Approved", value: `${rows.filter((r) => r.approved).length} / ${rows.length}`, cls: "bg-gray-50 text-gray-800" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {items.map((i) => (
        <div key={i.label} className={`rounded-lg p-3 ${i.cls}`}>
          <div className="text-2xl font-bold">{i.value}</div>
          <div className="text-sm">{i.label}</div>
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
    <tr className={`border-b border-l-4 align-top ${style.row}`}>
      <td className="p-3 font-mono text-xs text-gray-500">{row.id}</td>
      <td className="p-3 text-sm">{row.question}</td>
      <td className="p-3">
        <span className={`inline-block whitespace-nowrap rounded border px-2 py-0.5 text-xs font-semibold ${style.badge}`}>
          {style.label}
        </span>
        {row.legal_review && (
          <span className="mt-1 block w-fit whitespace-nowrap rounded border border-purple-300 bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-800">
            Legal review
          </span>
        )}
      </td>
      <td className="p-3 text-sm">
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
          <p className="italic text-gray-500">No answer: not supported by the policies.</p>
        )}
        <p className="mt-1 text-xs text-gray-500">{row.reason}</p>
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
      <td className="p-3">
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
      <div className="mt-4 overflow-x-auto rounded-lg border">
        <table className="w-full border-collapse text-left">
          <thead className="bg-gray-100 text-xs uppercase text-gray-600">
            <tr>
              <th className="p-3">#</th>
              <th className="p-3">Question</th>
              <th className="p-3">Status</th>
              <th className="p-3">Answer &amp; evidence</th>
              <th className="p-3">Review</th>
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
