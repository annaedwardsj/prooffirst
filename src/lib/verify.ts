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

// Rule: absolute promises, certifications, breach-notice deadlines, liability,
// selling/sharing personal data, and data deletion/retention commitments need a lawyer's eye.
const LEGAL_PATTERNS: RegExp[] = [
  // Selling or sharing personal data
  /\b(sell|sells|selling|sold|sale of)\b/i,
  /\bshar(e|es|ed|ing)\b[^.?!]*\b(personal|customer|user|employee)\s+(data|information)\b/i,
  /\b(personal|customer|user|employee)\s+(data|information)\b[^.?!]*\bshar(e|es|ed|ing)\b/i,
  /\bthird[- ]part(y|ies)\b[^.?!]*\b(data|information)\b/i,
  // Data deletion or retention commitments
  /\b(delet(e|es|ed|ing|ion)|retain(s|ed|ing)?|retention|purg(e|es|ed|ing)|eras(e|es|ed|ure)|destr(oy|oyed|uction))\b/i,
  // Absolute promises, certifications, breach notices, liability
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
  /** The part of the question the quote does not cover; empty if fully covered. */
  not_covered: string;
}

export const NOT_COVERED_PREFIX = "Not covered by the policies:";

// Scope limits that make a quote narrower than a question that doesn't mention them.
// Kept short and generic on purpose: each one restricts where a control applies.
const SCOPE_LIMITS: { pattern: RegExp; outside: string }[] = [
  { pattern: /\bnon-production\b/i, outside: "production systems" },
  { pattern: /\b(?<!non-)production\b/i, outside: "non-production systems" },
  { pattern: /\bpublic networks?\b/i, outside: "internal or private networks" },
  { pattern: /\b(internal|private) networks?\b/i, outside: "public networks" },
  { pattern: /\b(laptops?|workstations?|endpoints?)\b/i, outside: "servers and other systems" },
];

/** If the quote is limited in a way the question isn't, return what lies outside that limit. */
export function scopeGap(question: string, quote: string): string {
  for (const { pattern, outside } of SCOPE_LIMITS) {
    if (pattern.test(quote) && !pattern.test(question)) return outside;
  }
  return "";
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

  // Evidence narrower than the question is never "supported": the gap makes it partial,
  // and the answer always says what isn't covered, in the same words every time.
  // The model's own gap first; if it reported none, the code checks the quote's scope itself.
  const gap =
    (claimed.not_covered ?? "").trim().replace(/\.$/, "") || scopeGap(questionText, claimed.quote);
  const status: Status = gap ? "partial" : claimed.status;
  let answer = claimed.answer.trim();
  if (status === "partial" && gap && !answer.includes(NOT_COVERED_PREFIX)) {
    answer = `${answer} ${NOT_COVERED_PREFIX} ${gap}.`;
  }

  return {
    ...base,
    answer,
    status,
    quote: cleanQuote(claimed.quote),
    policy_name: policy.name,
    legal_review:
      claimed.legal_review || needsLegalReview(questionText, claimed.answer, claimed.quote),
    reason: claimed.reason,
  };
}
