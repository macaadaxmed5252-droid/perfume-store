import { jsPDF } from 'jspdf';
import type { Order } from '@shared/types.ts';
import { A4, HEADER, invoicePages, type Face, type Mark } from './invoice.ts';
import { BRAND } from './brand.ts';

const FONTS: Record<Face, [file: string, family: string, css: string]> = { display: ['bodoni', 'Bodoni', '500 1px "Bodoni Moda Variable"'], sans: ['hanken', 'Hanken', '400 1px "Hanken Grotesk Variable"'], bold: ['hanken-bold', 'HankenBold', '600 1px "Hanken Grotesk Variable"'] };
async function load(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('The invoice could not be prepared. Check your connection and try again.');
  const blob = await res.blob();
  return new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]!); r.onerror = () => fail(r.error); r.readAsDataURL(blob); });
}
/** The embedded fonts hold Latin letters. A name in another script, such as Arabic, is drawn as a sharp picture instead. */
const LATIN = /^[\u0020-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2026]*$/;
function picture(m: Extract<Mark, { k: 'text' }>) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, font = `${FONTS[m.face][2].replace('1px', `${m.size * 4}px`)}, sans-serif`;
  g.font = font; const w = Math.ceil(g.measureText(m.s).width) + 4; c.width = w; c.height = Math.ceil(m.size * 6);
  g.font = font; g.fillStyle = m.color; g.textBaseline = 'alphabetic'; g.fillText(m.s, 2, m.size * 4.4);
  return { url: c.toDataURL('image/png'), w: w / 4, h: c.height / 4 };
}
export async function invoicePdf(o: Order): Promise<jsPDF> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true }), header = load(HEADER);
  await Promise.all(Object.values(FONTS).map(async ([file, family]) => { doc.addFileToVFS(`${file}.ttf`, await load(`/fonts/${file}.ttf`)); doc.addFont(`${file}.ttf`, family, 'normal'); }));
  doc.setProperties({ title: `Invoice ${o.invoiceNumber}`, author: BRAND.name, creator: BRAND.name });
  const jpg = await header;
  invoicePages(o).forEach((marks, n) => {
    if (n) doc.addPage([A4.w, A4.h]);
    for (const m of marks) {
      if (m.k === 'text') {
        if (!LATIN.test(m.s)) { const p = picture(m), x = m.align === 'right' ? m.x - p.w : m.align === 'center' ? m.x - p.w / 2 : m.x; doc.addImage(p.url, 'PNG', x, m.y - m.size * 1.1, p.w, p.h); continue; }
        doc.setFont(FONTS[m.face][1], 'normal'); doc.setFontSize(m.size); doc.setTextColor(m.color); doc.text(m.s, m.x, m.y, { align: m.align ?? 'left' });
      } else if (m.k === 'rect') { doc.setFillColor(m.fill); if (m.r) doc.roundedRect(m.x, m.y, m.w, m.h, m.r, m.r, 'F'); else doc.rect(m.x, m.y, m.w, m.h, 'F'); }
      else if (m.k === 'line') { doc.setDrawColor(m.color); doc.setLineWidth(m.weight); doc.line(m.x, m.y, m.x + m.w, m.y); }
      else if (m.k === 'image') doc.addImage(jpg, 'JPEG', m.x, m.y, m.w, m.h, 'header', 'NONE');
      else { if (m.fill) doc.setFillColor(m.fill); if (m.stroke) { doc.setDrawColor(m.stroke); doc.setLineWidth(m.weight ?? 1); doc.setLineCap('round'); } doc.lines(m.segs, m.x, m.y, [m.scale, m.scale], m.fill ? 'F' : 'S', Boolean(m.fill)); doc.setLineCap('butt'); }
    }
  });
  return doc;
}
