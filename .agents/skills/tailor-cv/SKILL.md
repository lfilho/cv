---
name: tailor-cv
description: >-
  Tailor the CV to a specific job posting and regenerate the PDF. Use when the user supplies a job post link (or
  pasted job description) and asks for a tailored resume/CV PDF for that role, to improve recruiter and ATS match.
  Fetches the posting (web or Orca browser when login is required), rewrites cvData.ts to mirror the role's keywords
  and phrasing, and builds the PDF. Never commits or stages anything.
---

# Tailor CV to a Job Post

Rewrite the CV content so it mirrors a specific job posting's keywords and phrasing, then rebuild the PDF. The
result is a **disposable diff** the user reviews and reverts — never a commit.

## When to use

The user provides a job post URL (or pastes a job description) and wants the CV tailored to that role.

## 1. Fetch the job post

- Try a direct fetch first (`read` on the URL, or `curl`) — many postings are static HTML or embed JSON-LD.
  Also try the plain-text/print variant of the URL when the HTML is noisy.
- If the fetch is blocked, returns an empty shell, or the page needs login (LinkedIn, Greenhouse with SSO, Workday):
  use the Orca browser as described in the `orca-cli` skill. Open the URL in the Orca browser window, ask the user
  to log in there, wait for their confirmation, then extract the posting text from the page.
- If the user pasted the JD text directly, skip fetching.
- **Never fabricate posting content from memory or from the job title alone.** If the posting cannot be retrieved,
  stop and say exactly what failed and what you need.

## 2. Analyze the posting

Extract, explicitly:

- Job title, seniority, and team/org scope
- Required qualifications and years/scale expectations
- Responsibilities and "what success looks like" / "what we're after"
- Tech stack, domain, and business model (B2B/B2C, marketplace, platform…)
- Recurring keywords and **exact phrasing** — these go into the CV verbatim where truthful, since ATS matching is
  largely literal

Write these down before editing; they are the rubric every rewrite is checked against. Quote the posting's lines
**verbatim** — they are cited in the final justification table (section 5).

## 3. Tailor `src/components/cv/cvData.ts` (this file only)

Edit nothing else. Fields worth tailoring:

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
- Preserve the TypeScript structure and types. Match the file's Prettier style by hand: 4-space indent, single
  quotes, ≤130 columns.

## 4. Git discipline (critical)

- **Never** `git add`, `git commit`, `git push`, or create branches. Leave every change unstaged.
- **Do not run `npm run lint`** — it rewrites files across the repo and pollutes the diff the user must review and
  revert. Keep edits conformant manually instead.
- Before the first edit, run `git status --porcelain -- src/components/cv/cvData.ts`. If the file already has
  uncommitted changes, warn the user that tailoring will be mixed with them and let them decide before you edit.
- Never `git checkout`/`git restore` the file to "reset" it either — that would destroy the user's own work.

## 5. Build and check the page limit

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

**Fails with the page-limit error** (`CV PDF is N pages long, but the standard CV must stay within 2 pages`):
the PDF is written **before** the check, so the over-limit file already exists at the path above.

1. First pass: tighten wording and remove filler without dropping substance. A lost phrase that genuinely matches
   the posting is worth keeping — do not trade a real match for a page.
2. If it still exceeds 2 pages, **stop and ask the user a blocking question**: state the actual page count, that the
   PDF is over the 2-page limit, and offer the options — accept as-is, shorten more aggressively, or they will edit
   it themselves. Do not silently accept an over-limit PDF and do not truncate content on your own authority.

**Fails for any other reason** — report the error verbatim. Do not fix unrelated repo problems.

## 6. Error handling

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
