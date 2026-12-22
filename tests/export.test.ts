import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { buildWorkbook, NEEDS_REVIEW, type ExportRow } from "../src/lib/export.ts";

const base: ExportRow = {
  id: "Q1",
  question: "MFA?",
  answer: "Yes, MFA is required.",
  status: "supported",
  quote: "All employees must use MFA.",
  policy_name: "Access Control Policy",
  legal_review: false,
  reason: "Stated directly.",
  approved: true,
  edited: false,
};

async function readBack(buf: ArrayBuffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  return wb;
}

test("approved rows keep the answer; unapproved rows say NEEDS REVIEW", async () => {
  const rows: ExportRow[] = [
    base,
    { ...base, id: "Q2", approved: false, answer: "Draft text", status: "partial" },
    { ...base, id: "Q3", approved: false, answer: "", status: "no_evidence", quote: "", policy_name: "" },
  ];
  const wb = await readBack(await buildWorkbook(rows, false));
  const ws = wb.getWorksheet("Answers")!;
  const header = (ws.getRow(1).values as unknown[]).slice(1);
  assert.deepEqual(header.slice(0, 5), ["ID", "Question", "Answer", "Review", "Evidence status"]);

  assert.equal(ws.getRow(2).getCell(3).text, "Yes, MFA is required.");
  assert.equal(ws.getRow(2).getCell(4).text, "Approved");
  assert.equal(ws.getRow(2).getCell(7).text, "Access Control Policy");
  assert.equal(ws.getRow(2).getCell(8).text, "All employees must use MFA.");

  assert.equal(ws.getRow(3).getCell(3).text, NEEDS_REVIEW);
  assert.equal(ws.getRow(3).getCell(4).text, NEEDS_REVIEW);
  assert.equal(ws.getRow(3).getCell(5).text, "Partial");
  assert.equal(ws.getRow(3).getCell(10).text, "Draft text");

  assert.equal(ws.getRow(4).getCell(3).text, NEEDS_REVIEW);
  assert.equal(ws.getRow(4).getCell(5).text, "No evidence");
});

test("saved example exports are labelled", async () => {
  const wb = await readBack(await buildWorkbook([base], true));
  assert.match(wb.getWorksheet("About")!.getRow(2).getCell(1).text, /SAVED EXAMPLE/);
});
