// Run with: npm test   (uses Node's built-in test runner; no extra packages)
import { test } from "node:test";
import assert from "node:assert/strict";
import { quoteAppearsIn, verifyAnswer, needsLegalReview, type ModelAnswer } from "../src/lib/verify.ts";
import { parseCsv, rowsToQuestions } from "../src/lib/parse.ts";

const policies = [
  {
    name: "Encryption Policy",
    text: "# Encryption\n\nCustomer data stored in our production databases is encrypted at rest using **AES-256**.\n\nData in transit over public networks is encrypted using TLS 1.2 or higher.",
  },
  { name: "Privacy Policy", text: "Larkspur Analytics does not sell personal data to third parties." },
];

function claim(over: Partial<ModelAnswer>): ModelAnswer {
  return {
    question_id: "Q1",
    answer: "Yes, AES-256.",
    status: "supported",
    quote: "Customer data stored in our production databases is encrypted at rest using AES-256.",
    policy_name: "Encryption Policy",
    legal_review: false,
    reason: "Directly stated.",
    not_covered: "",
    ...over,
  };
}

test("exact quote is accepted (ignoring markdown bold, case, whitespace, curly quotes)", () => {
  assert.ok(quoteAppearsIn("customer data stored in our   production databases is encrypted at rest using AES-256.", policies[0].text));
  const row = verifyAnswer("Q1", "Is customer data in production databases encrypted at rest?", claim({}), policies);
  assert.equal(row.status, "supported");
  assert.equal(row.answer, "Yes, AES-256.");
});

test("made-up quote is rejected: status becomes no_evidence and answer is removed", () => {
  const row = verifyAnswer("Q1", "Is customer data in production databases encrypted at rest?", claim({ quote: "All data is encrypted with AES-256 everywhere, always." }), policies);
  assert.equal(row.status, "no_evidence");
  assert.equal(row.answer, "");
  assert.equal(row.quote, "");
  assert.match(row.reason, /not found/);
});

test("real quote attributed to the wrong policy is rejected", () => {
  const row = verifyAnswer("Q1", "Encrypted?", claim({ policy_name: "Privacy Policy" }), policies);
  assert.equal(row.status, "no_evidence");
  assert.equal(row.answer, "");
});

test("non-existent policy name is rejected", () => {
  const row = verifyAnswer("Q1", "Encrypted?", claim({ policy_name: "Security Handbook" }), policies);
  assert.equal(row.status, "no_evidence");
  assert.match(row.reason, /does not exist/);
});

test("a tiny quote can't count as evidence", () => {
  const row = verifyAnswer("Q1", "Encrypted?", claim({ quote: "AES-256" }), policies);
  assert.equal(row.status, "no_evidence");
});

test("a slightly reworded quote is rejected", () => {
  const row = verifyAnswer("Q1", "Encrypted?", claim({ quote: "Customer data in our production databases is encrypted at rest using AES-256." }), policies);
  assert.equal(row.status, "no_evidence");
});

test("partial with a valid quote stays partial", () => {
  const row = verifyAnswer("Q2", "All data incl. logs encrypted?", claim({ status: "partial" }), policies);
  assert.equal(row.status, "partial");
});

test("model's own no_evidence stays no_evidence with no answer", () => {
  const row = verifyAnswer("Q3", "Background checks?", claim({ status: "no_evidence", answer: "Probably yes", quote: "" }), policies);
  assert.equal(row.status, "no_evidence");
  assert.equal(row.answer, "");
});

test("missing model answer becomes no_evidence", () => {
  const row = verifyAnswer("Q4", "Pen tests?", undefined, policies);
  assert.equal(row.status, "no_evidence");
});

test("legal review is forced for absolutes, certifications, breach deadlines and liability", () => {
  assert.ok(needsLegalReview("We will never share data"));
  assert.ok(needsLegalReview("Are you SOC 2 Type II certified?"));
  assert.ok(needsLegalReview("We notify customers within 72 hours"));
  assert.ok(needsLegalReview("What is your liability cap?"));
  assert.ok(!needsLegalReview("How often are access rights reviewed?"));
  const row = verifyAnswer("Q9", "Do you sell data?", claim({ answer: "No, we never sell personal data.", quote: "does not sell personal data to third parties", policy_name: "Privacy Policy" }), policies);
  assert.equal(row.status, "supported");
  assert.equal(row.legal_review, true);
});

test("legal review is forced for selling/sharing personal data and deletion/retention", () => {
  assert.ok(needsLegalReview("Do you sell personal data to third parties?"));
  assert.ok(needsLegalReview("Do you share customer data with partners?"));
  assert.ok(needsLegalReview("Customer data is deleted within 30 days after the contract ends."));
  assert.ok(needsLegalReview("How long do you retain logs?"));
  assert.ok(needsLegalReview("What is your data retention period?"));
  assert.ok(!needsLegalReview("Do you perform annual penetration tests by an independent third party?"));
  const row = verifyAnswer(
    "Q10",
    "What happens to our data when the contract ends?",
    // Valid quote with no legal words; only the answer's deletion commitment should trigger review.
    claim({ answer: "Your data is deleted within 30 days." }),
    policies,
  );
  assert.equal(row.legal_review, true);
});

test("evidence narrower than the question is forced to partial and the gap is stated", () => {
  const row = verifyAnswer(
    "Q5",
    "What is the minimum TLS version for data in transit?",
    claim({
      status: "supported",
      answer: "TLS 1.2 or higher over public networks.",
      quote: "Data in transit over public networks is encrypted using TLS 1.2 or higher.",
      not_covered: "data in transit over internal networks",
    }),
    policies,
  );
  assert.equal(row.status, "partial");
  assert.equal(
    row.answer,
    "TLS 1.2 or higher over public networks. Not covered by the policies: data in transit over internal networks.",
  );
});

test("code forces partial when the quote is scoped and the question isn't, even if the model says supported", () => {
  const row = verifyAnswer(
    "Q5",
    "What is the minimum TLS version used for data in transit?",
    claim({
      status: "supported",
      answer: "TLS 1.2 or higher.",
      quote: "Data in transit over public networks is encrypted using TLS 1.2 or higher.",
      not_covered: "",
    }),
    policies,
  );
  assert.equal(row.status, "partial");
  assert.match(row.answer, /Not covered by the policies: internal or private networks\.$/);
});

test("a scoped quote stays supported when the question asks about that same scope", () => {
  const row = verifyAnswer(
    "Q4",
    "Is customer data in production databases encrypted at rest?",
    claim({}),
    policies,
  );
  assert.equal(row.status, "supported");
});

test("fully covered answers stay supported with no gap sentence", () => {
  const row = verifyAnswer("Q1", "Is customer data in production databases encrypted at rest?", claim({}), policies);
  assert.equal(row.status, "supported");
  assert.ok(!row.answer.includes("Not covered"));
});

test("a rejected quote stays no_evidence even when a gap is reported", () => {
  const row = verifyAnswer("Q5", "TLS?", claim({ quote: "We use TLS 1.3 everywhere.", not_covered: "internal networks" }), policies);
  assert.equal(row.status, "no_evidence");
  assert.equal(row.answer, "");
});

test("CSV parsing finds the Question column and handles quotes/commas", () => {
  const rows = parseCsv('ID,Question,Notes\n1,"Do you use MFA, everywhere?",x\n2,"He said ""hi""",\n');
  const qs = rowsToQuestions(rows);
  assert.equal(qs.length, 2);
  assert.equal(qs[0].text, "Do you use MFA, everywhere?");
  assert.equal(qs[1].text, 'He said "hi"');
});
