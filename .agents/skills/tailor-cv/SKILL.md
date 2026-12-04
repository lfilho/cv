---
name: tailor-cv
description: >-
  Tailor the CV and cover letter to a specific job posting and regenerate the PDFs. Default is both; the request can
  narrow it to only the CV ("tailor only CV", "no cover letter") or only the cover letter ("cover letter for <link>").
  Use when the user supplies a job post link (or pasted job description) and asks for tailored application material.
  Fetches the posting (web or Orca browser when login is required), rewrites cvData.ts to mirror the role's keywords and
  phrasing, writes a cover-letter spec whose table matches each posting requirement to CV evidence, and builds the
  requested PDFs. Never commits or stages anything.
---

# Tailor CV to a Job Post

Rewrite the CV content so it mirrors a specific job posting's keywords and phrasing, then rebuild the PDF. The
result is a **disposable diff** the user reviews and reverts — never a commit.

## When to use

The user provides a job post URL (or pastes a job description) and wants the CV, the cover letter, or both tailored
to that role.

## 1. Decide the mode

Default is **both**: a tailored CV **and** a cover letter. The request can narrow it; never ask which mode was meant.

| Request                                                                      | Mode              |
| ---------------------------------------------------------------------------- | ----------------- |
| "tailor cv for <link>", "tailor my resume for <link>"                        | CV + cover letter |
| "tailor only cv for <link>", "CV only", "no cover letter", "skip the letter" | CV only           |
| "cover letter for <link>", "just the cover letter", "only the letter"        | Cover letter only |

- **CV + cover letter** — every step below.
- **CV only** — steps 2–6 (edit `cvData.ts`, build). Do not create or build a cover-letter spec; if one exists for this
  company from an earlier run, leave it alone.
- **Cover letter only** — steps 2 and 7 (fetch, analyze, write the spec, build the letter). Do **not** edit
  `cvData.ts` and do **not** run `npm run build`: the letter is written against the current CV.

When the phrasing is ambiguous ("tailor for this"), default to both.

## 2. Fetch the job post

- Try a direct fetch first (`read` on the URL, or `curl`) — many postings are static HTML or embed JSON-LD.
  Also try the plain-text/print variant of the URL when the HTML is noisy.
- If the fetch is blocked, returns an empty shell, or the page needs login (LinkedIn, Greenhouse with SSO, Workday):
  use the Orca browser as described in the `orca-cli` skill. Open the URL in the Orca browser window, ask the user
  to log in there, wait for their confirmation, then extract the posting text from the page.
- If the user pasted the JD text directly, skip fetching.
- **Never fabricate posting content from memory or from the job title alone.** If the posting cannot be retrieved,
  stop and say exactly what failed and what you need.

## 3. Analyze the posting

Extract, explicitly:

- Job title, seniority, and team/org scope
- Required qualifications and years/scale expectations
- Responsibilities and "what success looks like" / "what we're after"
- Tech stack, domain, and business model (B2B/B2C, marketplace, platform…)
- Cover-letter instructions: any length, addressee, focus or attachment requirements the posting states — they shape
  the letter, but never decide whether one is written
- Recurring keywords and **exact phrasing** — these go into the CV verbatim where truthful, since ATS matching is
  largely literal

Write these down before editing; they are the rubric every rewrite is checked against. Quote the posting's lines
**verbatim** — they are cited in the final justification table (section 6).

## 4. Tailor `src/components/cv/cvData.ts` (the only CV file)

Edit no other repo file. The only other file you create is the cover-letter spec in step 7. Fields worth tailoring:

- `introduction` — lead with the overlap between Luiz's history and this role's mandate. Note it is also rendered
  on `cv/for-recruiters.md`, so keep it truthful and generally applicable rather than tied to one employer.
- `experience.softwareEngineering[]`, `experience.*` — per-role `keywords` arrays, and `shortDescription` /
  `description` bullets. Role `keywords` do not render on the standard CV (verbose-only), but they feed the Skills
  section, which does — so they still count against the page limit.

**Do not edit `recruiting`.** It is machine-readable metadata only: it feeds `PersonSchema.astro`, `WebMCP.astro`,
`cv/for-recruiters.md` and `resume.json`, and never the PDF. Changes there do not affect the tailored CV.

Rules:

- **Justify before you edit.** For each field you touch, note the posting line it answers, so you can quote it in
  the final justification table. A change you cannot trace to the posting text does not belong in the diff.
- All roles are fair game, including old ones. Reorder and re-emphasize bullets so the most relevant achievements
  come **first**; de-emphasize (do not delete) what the posting does not care about.
- Mirror the posting's keywords and phrasing **only where it is truthful**. Rewording, reordering, emphasis, and
  adding accurate terms to `keywords` arrays are allowed.
- **Never invent** employers, titles, dates, metrics, scope, or skills. If the posting requires something Luiz does
  not have, do not claim it — leave the gap visible rather than papering over it.
- Preserve build placeholders such as `{{CAREER_TENURE}}` exactly.
- Preserve the TypeScript structure and types. Match the file's Prettier style by hand: 2-space indent, single
  quotes, ≤130 columns.

## 5. Git discipline (critical)

- **Never** `git add`, `git commit`, `git push`, or create branches. Leave every change unstaged.
- `cover-letters/` is gitignored on purpose: the spec and PDF are per-application artifacts. Keep them out of git.
- **Do not run `npm run lint`** — it rewrites files across the repo and pollutes the diff the user must review and
  revert. Keep edits conformant manually instead.
- Before the first edit, run `git status --porcelain -- src/components/cv/cvData.ts`. If the file already has
  uncommitted changes, warn the user that tailoring will be mixed with them and let them decide before you edit.
- Never `git checkout`/`git restore` the file to "reset" it either — that would destroy the user's own work.

## 6. Build and check the page limit

**Cover-letter-only mode skips this section**: no `cvData.ts` edits, no build, no CV report.

Run `npm run build`. The `postbuild` step regenerates the PDF at
`public/cv/pdf/Luiz_Filho_-_Software_Engineering_Leadership_Resume.pdf`.

**Success** — report done. State the page count, remind the user everything is unstaged for manual review, then
report **every** change with its own justification, as a Markdown table: `Change | Posting evidence | Why`.

- One row per change: the intro lead, each rewritten or reordered bullet, each keyword added, each keyword removed,
  and each edit made only to fit the page limit. No change skips a row.
- `Change` names the field and the exact text added, reworded, reordered or dropped — short enough to scan, never
  just "tailored the Coursera section".
- `Posting evidence` is a **short verbatim quote** from the posting: the phrase the change mirrors. Use the
  posting's own words — `"establish DevOps capabilities… CI/CD, automated testing"`, not "DevOps focus". Write `—`
  when a change was made purely for the page budget.
- `Why` states what the change buys: which rubric line the bullet now answers, which ATS token it introduces, or
  which line of space it protects.
- Group rows by CV section (introduction, then each employer in order, then keywords, then removals) and close with
  the posting requirements Luiz cannot truthfully claim, so the gaps stay visible.
- The reader must be able to check every row against the posting without reopening the diff. If a row needs a quote
  the posting does not contain, the edit was not justified — revert it before reporting.

In CV + cover letter mode, report the letter too: its path, its page count, and one row per table row as
`Requirement | CV evidence used | Source field in cvData.ts` (`shortDescription` or `description`), plus any posting
instruction the template could not satisfy. In cover-letter-only mode this letter report is the whole report, and it
says the CV was left untouched.

**Fails with the page-limit error** (`CV PDF is N pages long, but the standard CV must stay within 2 pages`):
the PDF is written **before** the check, so the over-limit file already exists at the path above.

1. First pass: tighten wording and remove filler without dropping substance. A lost phrase that genuinely matches
   the posting is worth keeping — do not trade a real match for a page.
2. If it still exceeds 2 pages, **stop and ask the user a blocking question**: state the actual page count, that the
   PDF is over the 2-page limit, and offer the options — accept as-is, shorten more aggressively, or they will edit
   it themselves. Do not silently accept an over-limit PDF and do not truncate content on your own authority.

**Fails for any other reason** — report the error verbatim. Do not fix unrelated repo problems.

## 7. Write and build the cover letter

Produce the letter in every mode except **CV only**. A posting's cover-letter instructions are content guidance, not
the trigger for writing one: if the posting prescribes a length, a focus or a required attachment, follow it wherever
the fixed template can express it — a word or length limit means fewer/shorter rows; a stated focus or question leads
the table; a required attachment name changes nothing (the script still writes `<slug>.pdf`). If the posting demands
content the fixed template cannot express — extra prose, salary expectations, a named addressee instead of
"Dear <company> team," — keep the template and flag the mismatch in the final report. Never add paragraphs, bullets
or signature blocks the template does not have.

Every letter is a one-page PDF built from a spec in `cover-letters/<company-slug>.json`. The salutation,
opening paragraph, closing and signature are fixed by the generator — do **not** rewrite them; you only supply the
company, the role, and the table rows:

```json
{
  "company": "Elevation Capital",
  "role": "Head of Engineering",
  "rows": [{ "lookingFor": "…", "professional": "…" }]
}
```

- `company` and `role` fill the salutation and the opening sentence. Use the posting's exact company name and job
  title — `"Dear <company> team,"` and `your "<role>" role`.
- `rows` render as a two-column table headed **The person you're looking for** / **The professional I am**. Use 4–6
  rows; more will not fit one page.
  - **Left column** — one requirement per row, drawn from the posting's required/preferred experience and "what you
    will own" lists, in the posting's own vocabulary. Paraphrase to fit, but keep the posting's nouns.
  - **Right column** — the CV evidence that answers it. Read **both** `shortDescription` **and** `description` of
    every role in `cvData.ts` (the verbose bullets too), plus `keywords`: the strongest matches — metrics, named
    systems, incidents, process changes — are often only in `description`. Prefer concrete facts and numbers over
    adjectives, and keep each cell to what one CV bullet supports.
  - **Never invent** employers, titles, dates, metrics, scope or skills, even in polished prose. If the posting asks
    for something Luiz does not have — a degree, a platform, a formal responsibility — leave that requirement out of
    the table and name the gap in the final report. A row whose left side has no defensible right side must not exist.
- Cells are plain text (the generator escapes them); no HTML, bullets or Markdown.

Build it:

```bash
npm run cover-letter -- cover-letters/elevation-capital.json
```

The script writes `cover-letters/<slug>.pdf` (US Letter, CV letterhead) and **fails if the letter exceeds one page**.
On a one-page failure, shorten the right-hand cells first — they are the wordiest — then drop the least relevant rows.
Never shrink the font or the margins, and never split requirements across rows to save space.

`cover-letters/` is gitignored: the spec and PDF are per-application artifacts, not repo changes. Do not copy the PDF
into `public/`.

## 8. Error handling

- **Link unreachable or 404** — ask the user for an alternative source or the pasted text.
- **Login wall persists after the user logs in** — say so and ask for the pasted JD.
- **Direct fetch misses JS-rendered content** (empty body, only nav chrome) — retry through the Orca browser rather
  than guessing the posting's content.
- **Posting is vague or truncated** — tailor only to what is actually stated, and tell the user which parts of the
  posting were missing.

## Related

- `orca-cli` skill — Orca browser driving, including how to open a URL and read page text.
- `npm run dev` — preview the CV at localhost:9000 before building.
- `npm run build` — Astro build plus PDF generation and the 2-page gate.
- `npm run cover-letter -- cover-letters/<slug>.json` — build the one-page cover letter PDF and its 1-page gate.
