import { answerQuestions, MODEL } from "@/lib/claude";
import { MAX_QUESTIONS, parseQuestionnaire } from "@/lib/parse";
import { SAMPLE_POLICIES, SAMPLE_QUESTIONS } from "@/lib/sample";
import savedExample from "@/lib/saved-example.json";
import type { AnalyzeResponse, Policy, Question } from "@/lib/types";
import { verifyAnswer } from "@/lib/verify";

// Give Claude time to work through larger questionnaires.
export const maxDuration = 300;

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB per file
const MAX_POLICY_CHARS = 200_000; // all policies together
const MAX_POLICY_FILES = 20;

function errorResponse(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

function savedExampleResponse(notice: string): Response | null {
  if (!savedExample) return null;
  const body: AnalyzeResponse = {
    ...(savedExample as AnalyzeResponse),
    source: "saved_example",
    notice,
  };
  return Response.json(body);
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse("Could not read the upload.");
  }

  const isSample = form.get("mode") === "sample";
  let policies: Policy[];
  let questions: Question[];

  if (isSample) {
    policies = SAMPLE_POLICIES;
    questions = SAMPLE_QUESTIONS;
  } else {
    const questionnaire = form.get("questionnaire");
    const policyFiles = form.getAll("policies").filter((f): f is File => f instanceof File);

    if (!(questionnaire instanceof File)) return errorResponse("Please choose a questionnaire file.");
    if (policyFiles.length === 0) return errorResponse("Please choose at least one policy file.");
    if (policyFiles.length > MAX_POLICY_FILES) {
      return errorResponse(`Please upload at most ${MAX_POLICY_FILES} policy files.`);
    }
    for (const f of [questionnaire, ...policyFiles]) {
      if (f.size > MAX_FILE_BYTES) return errorResponse(`"${f.name}" is larger than 2 MB.`);
    }

    try {
      questions = await parseQuestionnaire(questionnaire);
    } catch (e) {
      return errorResponse(e instanceof Error ? e.message : "Could not read the questionnaire.");
    }
    if (questions.length === 0) return errorResponse("No questions were found in the questionnaire.");
    if (questions.length > MAX_QUESTIONS) {
      return errorResponse(`The questionnaire has ${questions.length} questions; the limit is ${MAX_QUESTIONS}.`);
    }

    policies = [];
    for (const f of policyFiles) {
      const lower = f.name.toLowerCase();
      if (!lower.endsWith(".txt") && !lower.endsWith(".md")) {
        return errorResponse(`"${f.name}" must be a .txt or .md file.`);
      }
      policies.push({ name: f.name.replace(/\.(txt|md)$/i, ""), text: await f.text() });
    }
    const totalChars = policies.reduce((n, p) => n + p.text.length, 0);
    if (totalChars > MAX_POLICY_CHARS) {
      return errorResponse("The policies are too long in total. Please upload fewer or shorter files.");
    }
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    if (isSample) {
      const saved = savedExampleResponse("The server has no API key, so this is the saved example.");
      if (saved) return saved;
    }
    return errorResponse("The server is missing its ANTHROPIC_API_KEY setting.", 500);
  }

  try {
    const { answers, failedBatches } = await answerQuestions(policies, questions);
    const results = questions.map((q) => verifyAnswer(q.id, q.text, answers.get(q.id), policies));
    const body: AnalyzeResponse = {
      results,
      source: "live",
      model: MODEL,
      ...(failedBatches > 0
        ? { notice: `${failedBatches} batch(es) failed; those questions are marked "no evidence". Try again.` }
        : {}),
    };
    return Response.json(body);
  } catch (e) {
    console.error("Analyze failed:", e instanceof Error ? e.message : "unknown error");
    if (isSample) {
      const saved = savedExampleResponse("Claude could not be reached just now, so this is the saved example.");
      if (saved) return saved;
    }
    return errorResponse("Claude could not be reached. Please try again in a minute.", 502);
  }
}
