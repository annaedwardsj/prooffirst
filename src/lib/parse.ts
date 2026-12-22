import ExcelJS from "exceljs";
import type { Question } from "./types";

export const MAX_QUESTIONS = 150;

/** Minimal CSV reader: handles quoted fields, doubled quotes and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^﻿/, "");

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

async function readXlsx(buffer: ArrayBuffer): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const sheet = wb.worksheets[0];
  if (!sheet) return [];
  const rows: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (r) => {
    const cells: string[] = [];
    for (let c = 1; c <= r.cellCount; c++) {
      cells.push((r.getCell(c).text ?? "").toString());
    }
    rows.push(cells);
  });
  return rows;
}

/**
 * Turn a spreadsheet into questions. Uses the column whose header mentions "question";
 * otherwise the column with the most text.
 */
export function rowsToQuestions(rows: string[][]): Question[] {
  const clean = rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c));
  if (clean.length === 0) return [];

  const header = clean[0].map((h) => h.toLowerCase());
  let col = header.findIndex((h) => h.includes("question"));
  let body = clean.slice(1);

  if (col === -1) {
    // No header row we recognise: treat every row as data and pick the wordiest column.
    body = clean;
    const width = Math.max(...clean.map((r) => r.length));
    let best = 0;
    let bestLen = -1;
    for (let c = 0; c < width; c++) {
      const len = clean.reduce((sum, r) => sum + (r[c]?.length ?? 0), 0);
      if (len > bestLen) {
        best = c;
        bestLen = len;
      }
    }
    col = best;
  }

  return body
    .map((r) => r[col] ?? "")
    .filter((t) => t.length > 0)
    .map((text, i) => ({ id: `Q${i + 1}`, text }));
}

export async function parseQuestionnaire(file: File): Promise<Question[]> {
  const name = file.name.toLowerCase();
  let rows: string[][];
  if (name.endsWith(".csv")) {
    rows = parseCsv(await file.text());
  } else if (name.endsWith(".xlsx")) {
    rows = await readXlsx(await file.arrayBuffer());
  } else {
    throw new Error("The questionnaire must be a .xlsx or .csv file.");
  }
  return rowsToQuestions(rows);
}
