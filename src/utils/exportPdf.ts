/**
 * Gera um PDF A4 a partir dos blocos `[data-pdf]` de um elemento, sem cortar
 * cartões entre páginas. Blocos na mesma altura continuam lado a lado.
 */
const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 8;
const BACKGROUND = '#111118';

export async function buildPdf(root: HTMLElement) {
  const [{ jsPDF }, { toCanvas }] = await Promise.all([import('jspdf'), import('html-to-image')]);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });

  const paint = () => {
    pdf.setFillColor(BACKGROUND);
    pdf.rect(0, 0, PAGE_W, PAGE_H, 'F');
  };

  const origin = root.getBoundingClientRect();
  const scale = (PAGE_W - MARGIN * 2) / origin.width;

  const rows: { top: number; items: { el: HTMLElement; box: DOMRect }[] }[] = [];
  for (const el of root.querySelectorAll<HTMLElement>('[data-pdf]')) {
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const row = rows[rows.length - 1];
    if (row && Math.abs(row.top - box.top) < 3) row.items.push({ el, box });
    else rows.push({ top: box.top, items: [{ el, box }] });
  }

  const heightOf = (row: (typeof rows)[number]) => Math.max(...row.items.map(i => i.box.height)) * scale;
  const usable = PAGE_H - MARGIN * 2;
  const gap = 3.5;

  paint();
  let y = MARGIN;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    // Um bloco maior que a página é reduzido para caber inteiro
    const fit = Math.min(1, usable / heightOf(row));
    const height = heightOf(row) * fit;
    // Título de seção não fica sozinho no pé da página
    const isTitle = row.items[0].el.dataset.pdf === 'title';
    const needed = isTitle && rows[r + 1] ? height + gap + heightOf(rows[r + 1]) : height;
    if (y > MARGIN && y + needed > PAGE_H - MARGIN) {
      pdf.addPage();
      paint();
      y = MARGIN;
    }
    for (const { el, box } of row.items) {
      const canvas = await toCanvas(el, {
        pixelRatio: 2,
        backgroundColor: BACKGROUND,
        skipFonts: true,
        width: Math.ceil(box.width),
        height: Math.ceil(box.height),
        style: { margin: '0' },
      });
      pdf.addImage(
        canvas.toDataURL('image/jpeg', 0.92),
        'JPEG',
        MARGIN + (box.left - origin.left) * scale * fit,
        y,
        box.width * scale * fit,
        box.height * scale * fit,
      );
    }
    y += height + gap;
  }
  return pdf;
}
