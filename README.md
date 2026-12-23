# IUB CGPA Calculator

Unofficial CGPA tool for Independent University, Bangladesh students. React, TypeScript, Tailwind CSS, Recharts and Lucide. No backend.

## Run

```bash
npm install
npm run dev      # development server
npm test         # unit tests
npm run build    # type-check, then build into dist/
```

`dist/` is a static site. Upload it to any static host (Firebase Hosting, Netlify, Vercel). It must be served over http; opening `index.html` from disk won't work.

Vercel (it detects Vite by itself; no settings needed):

```bash
npx vercel --prod
```

Firebase Hosting (`firebase.json` is included):

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only hosting --project YOUR_PROJECT_ID
```

## Structure

| Folder | What it holds |
|---|---|
| `src/engine` | All maths: grade scale, GPA, CGPA, retakes, scenarios, planner, validation, rounding. No UI code. |
| `src/state` | App state, undo/redo, storage, and `selectors.ts`, which turns typed text into engine input |
| `src/lib` | PDF, print reports, downloads, transcript reading |
| `src/components`, `src/pages` | Interface |

## Rules the calculator follows

- An F adds credits to the CGPA with 0 points and earns no credits.
- CGPA credits, attempted credits and earned credits are tracked separately. Unknown earned credits are shown as "Not given", never guessed.
- New courses and retakes are entered on one page and count in one CGPA.
- Retakes default to "latest grade counts", from the IUB Green Book, Autumn 2026. Students can switch to highest grade or every attempt.
- The same course code in two semesters is treated as a retake. Rows without a code are never matched.
- Nothing is rounded before display. Required GPAs are rounded up.

## Common changes

- Contact email and owner name: `src/site.ts`
- Retake rule text and link: `src/lib/report.ts`, `src/components/tools.tsx`
- Cloud sync: write a `StorageAdapter` (`src/state/storage.ts`) and pass it to `initStore` in `src/main.tsx`

## Not included yet

Reading photos or scanned transcripts (OCR). The PDF reader needs a text-based PDF, and it was tested on made-up transcripts, not a real IUB one.
