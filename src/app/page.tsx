"use client";

import { useState } from "react";
import type { AnalyzeResponse } from "@/lib/types";
import { ResultsTable, type ReviewRow } from "./results-table";

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyzeResponse | null>(null);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [questionnaire, setQuestionnaire] = useState<File | null>(null);
  const [policyFiles, setPolicyFiles] = useState<File[]>([]);

  async function run(form: FormData) {
    setLoading(true);
    setError(null);
    setData(null);
    setRows([]);
    try {
      const res = await fetch("/api/analyze", { method: "POST", body: form });
      const json = await res.json().catch(() => ({ error: "The server sent an unreadable reply." }));
      if (!res.ok) throw new Error(json.error ?? "Something went wrong.");
      const result = json as AnalyzeResponse;
      setData(result);
      setRows(result.results.map((r) => ({ ...r, approved: false, edited: false })));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const [exporting, setExporting] = useState(false);

  async function exportXlsx() {
    setExporting(true);
    setError(null);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows, savedExample: data?.source === "saved_example" }),
      });
      if (!res.ok) throw new Error("The export failed. Please try again.");
      const blob = await res.blob();
      const name =
        res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "prooffirst-answers.xlsx";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The export failed.");
    } finally {
      setExporting(false);
    }
  }

  function runSample() {
    const form = new FormData();
    form.append("mode", "sample");
    run(form);
  }

  function runUpload() {
    if (!questionnaire || policyFiles.length === 0) {
      setError("Choose a questionnaire and at least one policy file.");
      return;
    }
    const form = new FormData();
    form.append("questionnaire", questionnaire);
    policyFiles.forEach((f) => form.append("policies", f));
    run(form);
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-bold">ProofFirst</h1>
      <p className="mt-2 text-gray-600">
        Drafts security questionnaire answers from your policies and refuses to
        answer without evidence.
      </p>

      <section className="mt-8 rounded-lg border p-6">
        <h2 className="text-lg font-semibold">Quick start</h2>
        <p className="mt-1 text-sm text-gray-600">
          4 policies and 15 questions for a fictional startup, Larkspur Analytics.
        </p>
        <button
          type="button"
          onClick={runSample}
          disabled={loading}
          className="mt-3 rounded bg-black px-4 py-2 text-white hover:bg-gray-800 disabled:opacity-50"
        >
          Try the sample
        </button>
      </section>

      <section className="mt-6 rounded-lg border p-6">
        <h2 className="text-lg font-semibold">Or upload your own</h2>
        <label className="mt-3 block text-sm font-medium">
          Questionnaire (.xlsx or .csv, with a &quot;Question&quot; column)
          <input
            type="file"
            accept=".xlsx,.csv"
            onChange={(e) => setQuestionnaire(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm"
          />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Policies (.txt or .md, one or more)
          <input
            type="file"
            accept=".txt,.md"
            multiple
            onChange={(e) => setPolicyFiles(Array.from(e.target.files ?? []))}
            className="mt-1 block w-full text-sm"
          />
        </label>
        <button
          type="button"
          onClick={runUpload}
          disabled={loading}
          className="mt-4 rounded border border-black px-4 py-2 hover:bg-gray-100 disabled:opacity-50"
        >
          Draft answers
        </button>
      </section>

      {loading && <p className="mt-6 text-gray-700">Drafting answers… this can take a minute.</p>}
      {error && <p className="mt-6 rounded bg-red-50 p-3 text-red-800">{error}</p>}

      {data && (
        <section className="mt-8">
          {data.source === "saved_example" && (
            <div className="mb-4 rounded-lg border-2 border-amber-400 bg-amber-50 p-4 text-amber-900">
              <p className="font-bold">SAVED EXAMPLE: not a live result</p>
              <p className="text-sm">
                {data.notice} This is a stored run of the sample
                {data.savedAt ? ` from ${data.savedAt}` : ""}.
              </p>
            </div>
          )}
          {data.source === "live" && data.notice && (
            <p className="mb-4 rounded bg-amber-50 p-3 text-amber-900">{data.notice}</p>
          )}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Results</h2>
            <div className="flex items-center gap-3">
              <span className="text-xs text-gray-500">Unapproved rows export as &quot;NEEDS REVIEW&quot;.</span>
              <button
                type="button"
                onClick={exportXlsx}
                disabled={exporting}
                className="rounded bg-blue-700 px-4 py-2 text-sm text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {exporting ? "Preparing…" : "Download .xlsx"}
              </button>
            </div>
          </div>
          <ResultsTable rows={rows} onChange={setRows} />
        </section>
      )}
    </main>
  );
}
