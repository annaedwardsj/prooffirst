import { buildWorkbook, type ExportRow } from "@/lib/export";
import type { Status } from "@/lib/types";

const MAX_ROWS = 500;
const MAX_TEXT = 10_000;
const STATUSES: Status[] = ["supported", "partial", "no_evidence"];

const text = (v: unknown) => (typeof v === "string" ? v.slice(0, MAX_TEXT) : "");

export async function POST(request: Request) {
  let body: { rows?: unknown; savedExample?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Could not read the export request." }, { status: 400 });
  }
  if (!Array.isArray(body.rows) || body.rows.length === 0 || body.rows.length > MAX_ROWS) {
    return Response.json({ error: "Nothing to export." }, { status: 400 });
  }

  // Rebuild each row from known fields only.
  const rows: ExportRow[] = body.rows.map((raw) => {
    const r = (raw ?? {}) as Record<string, unknown>;
    return {
      id: text(r.id),
      question: text(r.question),
      answer: text(r.answer),
      status: STATUSES.includes(r.status as Status) ? (r.status as Status) : "no_evidence",
      quote: text(r.quote),
      policy_name: text(r.policy_name),
      legal_review: r.legal_review === true,
      reason: text(r.reason),
      approved: r.approved === true && text(r.answer).trim().length > 0,
      edited: r.edited === true,
    };
  });

  const savedExample = body.savedExample === true;
  const buffer = await buildWorkbook(rows, savedExample);
  const filename = savedExample ? "prooffirst-answers-SAVED-EXAMPLE.xlsx" : "prooffirst-answers.xlsx";

  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
