"use client";

import { useEffect, useRef, useState } from "react";
import type { AnalyzeResponse } from "@/lib/types";
import { DraftingProgress } from "./drafting-progress";
import { ResultsTable, type ReviewRow } from "./results-table";

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyzeResponse | null>(null);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [questionnaire, setQuestionnaire] = useState<File | null>(null);
  const [policyFiles, setPolicyFiles] = useState<File[]>([]);
  const [inputsOpen, setInputsOpen] = useState(true);
  const resultsRef = useRef<HTMLElement>(null);

  // When results arrive, bring them into view (the cards are collapsed in run()).
  useEffect(() => {
    if (!data) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      resultsRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" }),
    );
  }, [data]);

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
      setInputsOpen(false);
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
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12 sm:py-16">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">ProofFirst</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl">
          Security questionnaires, answered with proof.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-600 sm:text-xl">
          If your policies don&apos;t back it up, ProofFirst won&apos;t say it.
        </p>

        {!inputsOpen && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3">
            <p className="text-sm text-slate-600">Sample and upload options are hidden while you review.</p>
            <button
              type="button"
              onClick={() => setInputsOpen(true)}
              aria-expanded={false}
              aria-controls="pf-inputs"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Run again or upload files ▾
            </button>
          </div>
        )}

        <div id="pf-inputs" hidden={!inputsOpen} className="mt-10 grid gap-6 lg:grid-cols-3">
          {/* Primary: the sample */}
          <section className="rounded-2xl bg-slate-900 p-8 text-white shadow-lg lg:col-span-2">
            <h2 className="text-2xl font-semibold">See it work in 30 seconds</h2>
            <p className="mt-2 max-w-xl text-slate-300">
              A fictional startup, Larkspur Analytics: 4 short policies and 15 questions. Some are
              fully answered, some only partly, and some not at all.
            </p>
            <button
              type="button"
              onClick={runSample}
              disabled={loading}
              className="mt-6 rounded-xl bg-emerald-500 px-8 py-4 text-lg font-semibold text-slate-950 shadow transition hover:bg-emerald-400 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Try the sample →
            </button>
          </section>

          {/* Secondary: upload */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Or use your own files</h2>
            <label className="mt-4 block text-sm text-slate-700">
              Questionnaire <span className="text-slate-500">(.xlsx or .csv, with a &quot;Question&quot; column)</span>
              <input
                type="file"
                accept=".xlsx,.csv"
                onChange={(e) => setQuestionnaire(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-800 hover:file:bg-slate-200"
              />
            </label>
            <label className="mt-4 block text-sm text-slate-700">
              Policies <span className="text-slate-500">(.txt or .md, one or more)</span>
              <input
                type="file"
                accept=".txt,.md"
                multiple
                onChange={(e) => setPolicyFiles(Array.from(e.target.files ?? []))}
                className="mt-1 block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-800 hover:file:bg-slate-200"
              />
            </label>
            <button
              type="button"
              onClick={runUpload}
              disabled={loading}
              className="mt-5 w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Draft answers
            </button>
          </section>
        </div>

        <div className="mt-8 space-y-4">
          {loading && <DraftingProgress />}
          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
              {error}
            </p>
          )}
        </div>

        {data && (
          <section ref={resultsRef} className="mt-8 scroll-mt-6">
            {data.source === "saved_example" && (
              <div className="mb-6 rounded-xl border-2 border-amber-400 bg-amber-50 p-5 text-amber-900">
                <p className="text-lg font-bold">SAVED EXAMPLE: not a live result</p>
                <p className="mt-1">
                  {data.notice} This is a stored run of the sample
                  {data.savedAt ? ` from ${data.savedAt}` : ""}.
                </p>
              </div>
            )}
            {data.source === "live" && data.notice && (
              <p className="mb-6 rounded-xl bg-amber-50 p-4 text-amber-900">{data.notice}</p>
            )}
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900">Results</h2>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm text-slate-500">Unapproved rows export as &quot;NEEDS REVIEW&quot;.</span>
                <button
                  type="button"
                  onClick={exportXlsx}
                  disabled={exporting}
                  className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {exporting ? "Preparing…" : "Download .xlsx"}
                </button>
              </div>
            </div>
            <ResultsTable rows={rows} onChange={setRows} />
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500">
        Drafts for human review. Not legal advice.
      </footer>
    </div>
  );
}
