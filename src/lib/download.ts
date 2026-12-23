interface Downloads { save(file: { filename: string; data: Blob }): Promise<unknown> }
declare global { interface Window { claude?: { use?(name: string): Promise<unknown> } } }

const hosted = typeof window !== 'undefined' && !!window.claude?.use;
const service: Promise<Downloads | null> = hosted ? window.claude!.use!('downloads').then((d) => d as Downloads | null, () => null) : Promise.resolve(null);

/** Printing is blocked inside embedded frames, so the button only shows where it works. */
export const canPrint = typeof window !== 'undefined' && !hosted && window.self === window.top;

/** Throws an Error with a readable message when the file could not be offered. */
export async function saveFile(filename: string, data: Blob): Promise<void> {
  if (hosted) {
    const d = await service;
    if (!d) throw new Error("This view doesn't allow downloads.");
    try {
      await d.save({ filename, data });
    } catch {
      throw new Error('The download was cancelled or blocked.');
    }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export function dateStamp(d = new Date()): string {
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}
