# ProofFirst

**Security questionnaires, answered with proof.**
If your policies don't back it up, ProofFirst won't say it.

ProofFirst drafts answers to security questionnaires from your own policy documents, and refuses to answer when the policies don't contain the evidence.

> Drafts for human review. Not legal advice.

## What it does

- Upload a questionnaire (`.xlsx` or `.csv` with a "Question" column) and your policies (`.txt` or `.md`), or click **Try the sample** (a fictional startup, Larkspur Analytics: 4 policies, 15 questions).
- Each question gets a status: **Supported**, **Partial** or **No evidence**, with an exact source quote and the policy it came from.
- Answers that need a lawyer's eye are flagged for **legal review**.
- Review in a table: filter by status, expand source quotes, edit and approve answers.
- Export to Excel. Any row not approved by a person says **NEEDS REVIEW**.

## How it works

1. The server sends the policies and questions to the Claude API in small batches and asks for structured JSON per question: answer, status, quote, policy name, legal review flag, reason, and what the evidence doesn't cover.
2. **Code checks every quote** against the named policy. If the quote isn't found word for word, the answer is removed and the status becomes *No evidence*.
3. **Narrow evidence is partial.** If the quote covers less than the question asks (for example only production systems, or only public networks), the status is set to *Partial* and the answer states what isn't covered. This is enforced in code as well as in the prompt.
4. **Legal review is enforced in code** for absolute promises ("always", "never"), certifications, breach-notice deadlines, liability, selling or sharing personal data, and data deletion or retention commitments.
5. Uploaded text is treated as data, never as instructions.
6. If Claude can't be reached, the sample falls back to a stored run, clearly labelled **SAVED EXAMPLE**.

There is no database and no login. Nothing is stored on the server.

## Run it locally

Requires Node.js 20 or later.

```bash
npm install
```

Create a file called `.env.local` in the project folder containing your Anthropic API key (this file is git-ignored; never commit it):

```
ANTHROPIC_API_KEY=your-key-here
```

Optionally set `CLAUDE_MODEL` to use a different model (default: `claude-sonnet-5-5`).

Then:

```bash
npm run dev      # start at http://localhost:3000
npm test         # run the tests
npm run build    # production build
```

## Deploy

On Vercel, add `ANTHROPIC_API_KEY` under Project → Settings → Environment Variables. The key is read only on the server. Anyone with the site's link can use your API credits, so set a spend limit in the Anthropic Console.

## Project layout

- `src/app/page.tsx` – home page and results
- `src/app/results-table.tsx` – results table, filters, edit and approve
- `src/app/api/analyze/route.ts` – reads uploads, calls Claude, checks answers
- `src/app/api/export/route.ts` – builds the Excel file
- `src/lib/verify.ts` – quote check, scope check and legal-review rules
- `src/lib/claude.ts` – Claude API call and prompt
- `src/lib/sample.ts` – sample policies and questions
- `tests/` – automated tests

---

Drafts for human review. Not legal advice.
