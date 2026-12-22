import type { Policy, ResultRow, Status } from "./types";

/** Quotes shorter than this can't prove anything ("the", "data"), so they don't count. */
export const MIN_QUOTE_LENGTH = 20;

/**
 * Make text comparable without changing its meaning:
 * curly quotes and dashes become plain ones, markdown markers (* _ # `) are dropped,
 * runs of whitespace become one space, and case is ignored.
 */
export function normalize(text: string): string {
  return text
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/[*_#`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Strip a trailing "..." or wrapping quotation marks the model sometimes adds. */
function cleanQuote(quote: string): string {
  return quote
    .trim()
    .replace(/^["'“‘]+|["'”’]+$/g, "")
    .replace(/(\.\.\.|…)$/g, "")
    .replace(/^(\.\.\.|…)/g, "")
    .trim();
}

export function quoteAppearsIn(quote: string, policyText: string): boolean {
  const q = normalize(cleanQuote(quote));
  if (q.length < MIN_QUOTE_LENGTH) return false;
  return normalize(policyText).includes(q);
}

// Rule: absolute promises, certifications, breach-notice deadlines and liability need a lawyer's eye.
const LEGAL_PATTERNS: RegExp[] = [
  /\balways\b/i,
  /\bnever\b/i,
  /\bguarantee/i,
  /\bcertif/i,
  /\bSOC ?[12]\b/i,
  /\bISO ?27001\b/i,
  /\bPCI\b/i,
  /\bHIPAA\b/i,
  /\bbreach\b/i,
  /\bnotif(y|ied|ication)\b.*\b(hours?|days?)\b/i,
  /\bliab(le|ility)\b/i,
  /\bindemn/i,
];

export function needsLegalReview(...texts: string[]): boolean {
  return texts.some((t) => LEGAL_PATTERNS.some((p) => p.test(t)));
}

/** What the model claims, before checking. */
export interface ModelAnswer {
  question_id: string;
  answer: string;
  status: Status;
  quote: string;
  policy_name: string;
  legal_review: boolean;
  reason: string;
}

/**
 * Check one model answer against the real policies.
 * If the quote isn't really in the named policy, the answer is thrown away.
 */
export function verifyAnswer(
  questionId: string,
  questionText: string,
  claimed: ModelAnswer | undefined,
  policies: Policy[],
): ResultRow {
  const base = { id: questionId, question: questionText };

  if (!claimed) {
    return {
      ...base,
      answer: "",
      status: "no_evidence",
      quote: "",
      policy_name: "",
      legal_review: needsLegalReview(questionText),
      reason: "No answer was returned for this question.",
    };
  }

  if (claimed.status === "no_evidence") {
    return {
      ...base,
      answer: "",
      status: "no_evidence",
      quote: "",
      policy_name: "",
      legal_review: claimed.legal_review || needsLegalReview(questionText),
      reason: claimed.reason || "The policies do not cover this question.",
    };
  }

  const policy = policies.find(
    (p) => p.name.trim().toLowerCase() === claimed.policy_name.trim().toLowerCase(),
  );
  const verified = policy !== undefined && quoteAppearsIn(claimed.quote, policy.text);

  if (!verified) {
    const why = !policy
      ? `The cited policy "${claimed.policy_name}" does not exist.`
      : `The quoted text was not found word-for-word in "${policy.name}".`;
    return {
      ...base,
      answer: "",
      status: "no_evidence",
      quote: "",
      policy_name: "",
      legal_review: claimed.legal_review || needsLegalReview(questionText),
      reason: `Answer removed: ${why}`,
    };
  }

  return {
    ...base,
    answer: claimed.answer,
    status: claimed.status,
    quote: cleanQuote(claimed.quote),
    policy_name: policy.name,
    legal_review:
      claimed.legal_review || needsLegalReview(questionText, claimed.answer, claimed.quote),
    reason: claimed.reason,
  };
}
