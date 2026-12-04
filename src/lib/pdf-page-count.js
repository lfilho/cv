// Chromium writes the PDF page tree as plain, uncompressed dictionaries, so the
// page count can be read without a PDF parser. Require the page objects and the
// tree's declared /Count to agree rather than trusting a single signal.
export function countPdfPages(bytes) {
  const raw = bytes.toString('latin1');
  const pageObjects = raw.match(/\/Type\s*\/Page\b/g)?.length ?? 0;
  const declaredCounts = [...raw.matchAll(/\/Count\s+(\d+)\b/g)].map(match => Number(match[1]));
  const declaredCount = declaredCounts.length > 0 ? Math.max(...declaredCounts) : 0;

  if (pageObjects === 0 || declaredCount === 0) {
    throw new Error('Could not determine the PDF page count: no page tree found in the export.');
  }
  if (pageObjects !== declaredCount) {
    throw new Error(
      `Could not determine the PDF page count: ${pageObjects} page object(s) but the page tree declares ${declaredCount}.`,
    );
  }
  return pageObjects;
}
