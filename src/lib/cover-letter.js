// Generates a one-page cover-letter PDF from a job-specific spec, using the same
// letterhead as the CV. Run after tailoring the CV:
//
//   npm run cover-letter -- cover-letters/<company-slug>.json
//
// The spec is written per application; the output lands next to it as
// cover-letters/<company-slug>.pdf. Nothing here touches the site build.
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

import { cvData } from '../components/cv/cvData.ts';
import { countPdfPages } from './pdf-page-count.js';

const MAX_PAGES = 1;
const USAGE = `Usage: npm run cover-letter -- <spec.json>

Spec:
${JSON.stringify({ company: 'Acme', role: 'Head of Engineering', rows: [{ lookingFor: '…', professional: '…' }] }, null, 2)}

Rows render as "The person you're looking for" vs "The professional I am".`;

const specPath = process.argv[2];
if (!specPath || specPath === '--help' || specPath === '-h') {
  console.log(USAGE);
  process.exit(specPath ? 0 : 1);
}

const specFile = path.resolve(specPath);
const pdfPath = specFile.replace(/\.json$/i, '') + '.pdf';

function fail(message) {
  throw new Error(`Invalid cover letter spec ${path.relative(process.cwd(), specFile)}: ${message}`);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function requireText(value, field) {
  if (typeof value !== 'string' || value.trim() === '') fail(`"${field}" must be a non-empty string`);
  return value.trim();
}

const spec = JSON.parse(await readFile(specFile, 'utf-8'));
if (!Array.isArray(spec.rows) || spec.rows.length === 0) fail('"rows" must be a non-empty array');
if (spec.rows.length > 8) fail('"rows" must have at most 8 entries to fit one page');

const company = requireText(spec.company, 'company');
const role = requireText(spec.role, 'role');
const rows = spec.rows.map((row, index) => ({
  lookingFor: requireText(row?.lookingFor, `rows[${index}].lookingFor`),
  professional: requireText(row?.professional, `rows[${index}].professional`),
}));

const { name, location, contact } = cvData.header;
const fullName = [name.first, name.last].filter(Boolean).join(' ');
const nameWithTitle = name.title ? `${fullName}, ${name.title}` : fullName;
const address = [location.city, location.country].filter(Boolean).join(', ');
const letterhead = [
  `<span>${escapeHtml(address)}</span>`,
  `<a href="mailto:${escapeHtml(contact.email.href)}">${escapeHtml(contact.email.href)}</a>`,
  `<a href="${escapeHtml(contact.url.href)}">${escapeHtml(contact.url.display)}</a>`,
  `<a href="${escapeHtml(contact.linkedin.href)}">${escapeHtml(contact.linkedin.href.replace(/^https?:\/\/(www\.)?/, ''))}</a>`,
].join('<span class="separator">·</span>');

// The two columns stay plain text: the spec is data, so every cell is escaped and
// the layout stays readable at one page.
const tableRows = rows
  .map(
    row => `<tr>
          <td>${escapeHtml(row.lookingFor)}</td>
          <td>${escapeHtml(row.professional)}</td>
        </tr>`,
  )
  .join('\n        ');

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Cover letter – ${escapeHtml(company)} – ${escapeHtml(role)}</title>
    <style>
      @page {
        size: letter;
        margin: 0.85in 0.9in 0.8in 0.9in;
      }

      * {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      body {
        margin: 0;
        font-family: 'HelveticaNeue-Light', 'Helvetica Neue Light', 'Helvetica Neue', Helvetica, Arial, sans-serif;
        font-size: 10.5pt;
        line-height: 1.45;
        color: #000;
      }

      h1 {
        margin: 0;
        font-size: 21pt;
        font-weight: bold;
        letter-spacing: -0.02em;
        color: #333;
      }

      .contact {
        margin: 6px 0 22px;
        padding-bottom: 8px;
        border-bottom: 2px solid #008cba;
        font-size: 8.5pt;
        color: #444;
        white-space: nowrap;
      }

      .contact a {
        color: #333;
        text-decoration: none;
        border-bottom: 1px solid #bcd;
      }

      .contact .separator {
        padding: 0 7px;
        color: #008cba;
      }

      p {
        margin: 0 0 10px;
      }

      table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        font-size: 9pt;
        line-height: 1.35;
      }

      th {
        padding: 0 8px 5px;
        border-bottom: 1.5px solid #008cba;
        text-align: left;
        vertical-align: bottom;
        font-size: 8pt;
        font-weight: bold;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #333;
      }

      td {
        padding: 6px 8px;
        border-bottom: 1px solid #ddd;
        vertical-align: top;
      }

      tr {
        page-break-inside: avoid;
      }

      td:first-child {
        color: #333;
      }

      .closing {
        margin-top: 18px;
      }

      .signature {
        margin-top: 16px;
        line-height: 1.3;
      }
    </style>
  </head>
  <body>
    <h1>${escapeHtml(nameWithTitle)}</h1>
    <div class="contact">${letterhead}</div>

    <p>Dear ${escapeHtml(company)} team,</p>
    <p>
      Thank you for considering me for your "${escapeHtml(role)}" role. I'm excited for it and think this could be a great
      fit:
    </p>

    <table>
      <colgroup>
        <col style="width: 45%" />
        <col style="width: 55%" />
      </colgroup>
      <thead>
        <tr>
          <th>The person you're looking for</th>
          <th>The professional I am</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
      </tbody>
    </table>

    <p class="closing">Looking forward to hearing back from you.</p>
    <p class="signature">Sincerely,<br />Luiz</p>
  </body>
</html>`;

await mkdir(path.dirname(pdfPath), { recursive: true });

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.pdf({ path: pdfPath, printBackground: true, preferCSSPageSize: true });

  const pageCount = countPdfPages(await readFile(pdfPath));
  if (pageCount > MAX_PAGES) {
    throw new Error(
      `Cover letter PDF is ${pageCount} pages long, but a cover letter must stay within ${MAX_PAGES} page. ` +
        `Cut or shorten rows in ${path.relative(process.cwd(), specFile)}. The over-limit PDF is at ${path.relative(process.cwd(), pdfPath)}.`,
    );
  }
  console.log(`Cover letter exported to ${path.relative(process.cwd(), pdfPath)} (${pageCount} page)`);
} finally {
  await browser.close();
}
