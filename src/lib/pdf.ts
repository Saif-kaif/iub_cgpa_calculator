import type { Report } from './report';

const BRAND: [number, number, number] = [204, 78, 0];
const INK: [number, number, number] = [43, 26, 16];
const MUTED: [number, number, number] = [110, 88, 73];
export const DISCLAIMER = 'Unofficial. Made with an independent student tool that is not affiliated with Independent University, Bangladesh. Your official transcript is the only authoritative record.';

/** The PDF's built-in fonts cover Latin text only. */
const latin = (t: string) => t.replace(/−/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x20-\x7e\u00a0-\u00ff\u2013]/g, '?');
export const hasUnsupportedText = (r: Report): boolean => r.tables.some((t) => t.rows.flat().some((c) => latin(c).includes('?') && !c.includes('?')));

export async function reportToPdf(r: Report, date = new Date()): Promise<Blob> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 48;
  doc.setProperties({ title: `IUB CGPA Calculator: ${r.title}` });

  doc.setFillColor(...BRAND).rect(0, 0, W, 92, 'F');
  doc.setTextColor(255, 255, 255).setFont('helvetica', 'bold').setFontSize(20).text(latin(r.title), M, 44);
  doc.setFont('helvetica', 'normal').setFontSize(10.5).text(`${r.status} result. ${r.meaning}`, M, 65);
  doc.text(date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), W - M, 44, { align: 'right' });

  let y = 124;
  const cols = 3, cw = (W - 2 * M) / cols;
  r.summary.forEach(([label, value], i) => {
    const x = M + (i % cols) * cw, yy = y + Math.floor(i / cols) * 48;
    doc.setTextColor(...MUTED).setFontSize(10).text(latin(label), x, yy);
    doc.setTextColor(...INK).setFont('helvetica', 'bold').setFontSize(17).text(latin(value), x, yy + 20).setFont('helvetica', 'normal');
  });
  y += Math.ceil(r.summary.length / cols) * 48 + 8;

  for (const t of r.tables) {
    if (y > H - 130) { doc.addPage(); y = M; }
    doc.setTextColor(...INK).setFont('helvetica', 'bold').setFontSize(12.5).text(latin(t.title), M, y + 10).setFont('helvetica', 'normal');
    autoTable(doc, {
      startY: y + 18, margin: { left: M, right: M, bottom: 64 }, theme: 'plain', rowPageBreak: 'avoid',
      head: [t.head.map(latin)], body: t.rows.map((x) => x.map(latin)),
      styles: { fontSize: 10, cellPadding: 5.5, textColor: INK, lineColor: [243, 223, 208], lineWidth: { bottom: 0.6 } },
      headStyles: { fillColor: [255, 243, 234], fontStyle: 'bold' },
      columnStyles: Object.fromEntries(t.head.map((_, i) => [i, { halign: i >= t.numbersFrom && t.numbersFrom > 0 ? 'right' : 'left' }])),
      didParseCell: (d) => { if (t.numbersFrom > 0 && d.column.index >= t.numbersFrom) d.cell.styles.halign = 'right'; },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
  }

  doc.setFontSize(10).setTextColor(...MUTED);
  for (const n of r.notes) {
    const lines = doc.splitTextToSize(latin(n), W - 2 * M) as string[];
    if (y + lines.length * 13 > H - 64) { doc.addPage(); y = M; }
    doc.text(lines, M, y);
    y += lines.length * 13 + 4;
  }

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p).setFontSize(8.5).setTextColor(...MUTED);
    doc.text(doc.splitTextToSize(DISCLAIMER, W - 2 * M - 70) as string[], M, H - 36);
    doc.text(`Page ${p} of ${pages}`, W - M, H - 36, { align: 'right' });
  }
  return doc.output('blob');
}
