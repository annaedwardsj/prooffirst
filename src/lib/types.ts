export type Status = "supported" | "partial" | "no_evidence";

export interface Policy {
  name: string;
  text: string;
}

export interface Question {
  id: string;
  text: string;
}

/** One answered question, after the server has checked the quote. */
export interface ResultRow {
  id: string;
  question: string;
  answer: string;
  status: Status;
  quote: string;
  policy_name: string;
  legal_review: boolean;
  reason: string;
}

export interface AnalyzeResponse {
  results: ResultRow[];
  /** "live" = fresh from Claude; "saved_example" = the stored fallback result. */
  source: "live" | "saved_example";
  model?: string;
  notice?: string;
  /** Only on the saved example: the date it was produced. */
  savedAt?: string;
}
