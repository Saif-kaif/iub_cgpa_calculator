import { isLetter, normaliseCode, parseCourseCredits, TERMS, type Letter, type Term } from '../engine';

export interface TranscriptRow { code: string; name: string; credits: string; grade: Letter | ''; term: Term | ''; year: string; note: string }
export interface TranscriptResult { rows: TranscriptRow[]; /** Lines that look like courses but could not be read. */ unread: string[] }

const CODE = String.raw`[A-Z]{2,4}[ -]?\d{3,4}[A-Z]?`;
const CREDITS = String.raw`\d{1,2}(?:\.\d{1,2})?`;
// Grades outside the CGPA scale (W, I, R…) are still picked up, so they can be shown and not silently dropped.
const GRADE = String.raw`[ABCD][+-]?|F|W|I|R|Y|Z|P|S|U|T|E`;
const TAIL = String.raw`(?=\s|$|\*)`;
const CREDIT_FIRST = new RegExp(String.raw`(${CODE})\s+(.*?)\s*\b(${CREDITS})\s+(${GRADE})${TAIL}`, 'g');
const GRADE_FIRST = new RegExp(String.raw`(${CODE})\s+(.*?)\s+(${GRADE})\s+(${CREDITS})${TAIL}`, 'g');
const SEMESTER = /\b(spring|summer|autumn|fall)\b[\s,'-]*(\d{4})\b/i;

const clean = (line: string) => line.replace(/[\u2212\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim();

/** Reads course lines from transcript text. The result is a draft for the student to check, never a final record. */
export function parseTranscript(text: string): TranscriptResult {
  const rows: TranscriptRow[] = [], unread: string[] = [];
  let term: Term | '' = '', year = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = clean(raw);
    if (!line) continue;
    const sem = SEMESTER.exec(line);
    if (sem) {
      const t = sem[1].toLowerCase() === 'fall' ? 'autumn' : sem[1].toLowerCase();
      term = TERMS.find((x) => x.toLowerCase() === t) ?? '';
      year = sem[2];
    }
    let found = [...line.matchAll(CREDIT_FIRST)].map((m) => ({ code: m[1], name: m[2], credits: m[3], grade: m[4] }));
    if (!found.length) found = [...line.matchAll(GRADE_FIRST)].map((m) => ({ code: m[1], name: m[2], credits: m[4], grade: m[3] }));
    if (!found.length) {
      if (!sem && new RegExp(`^\\W*(?:\\d+\\W+)?${CODE}\\b`).test(line)) unread.push(line);
      continue;
    }
    for (const f of found) {
      const grade = isLetter(f.grade) ? f.grade : '';
      const ok = parseCourseCredits(f.credits).value !== null;
      rows.push({
        code: normaliseCode(f.code), name: f.name.replace(/^[\s:|-]+|[\s:|-]+$/g, ''), credits: ok ? String(Number(f.credits)) : '', grade, term, year,
        note: !grade ? `Grade “${f.grade}” has no grade point.` : !ok ? 'Check the credits.' : !term ? 'Choose a semester.' : '',
      });
    }
  }
  return { rows, unread };
}

/** Text of a PDF, line by line. Empty for a scan, which has no text layer. */
export async function readPdfText(data: ArrayBuffer): Promise<string> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.mjs')]);
  // Hand pdf.js its worker code directly, so no separate worker file has to load.
  (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker;
  const task = pdfjs.getDocument({ data: new Uint8Array(data), useSystemFonts: true });
  const doc = await task.promise;
  const lines: string[] = [];
  for (let p = 1; p <= Math.min(doc.numPages, 20); p++) {
    const content = await (await doc.getPage(p)).getTextContent();
    const items = content.items.flatMap((i) => ('str' in i && i.str.trim() ? [{ x: i.transform[4] as number, y: i.transform[5] as number, s: i.str }] : []));
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    let current: typeof items = [];
    const push = () => current.length && lines.push(current.sort((a, b) => a.x - b.x).map((i) => i.s).join(' '));
    for (const it of items) {
      if (current.length && Math.abs(current[0].y - it.y) > 3) { push(); current = []; }
      current.push(it);
    }
    push();
  }
  await task.destroy();
  return lines.join('\n');
}
