import type { Order } from '@shared/types.ts';
import { BRAND, CONTACT } from './brand.ts';
import { date, money } from './format.ts';

/**
 * The invoice is described once, as marks on an A4 page (595 x 842 points).
 * The page on screen (Invoice.tsx) and the PDF (invoice-pdf.ts) both draw these marks, so they always match.
 */
export const A4 = { w: 595, h: 842 };
export type Face = 'display' | 'sans' | 'bold';
export type Mark =
  | { k: 'text'; x: number; y: number; s: string; size: number; face: Face; color: string; align?: 'left' | 'right' | 'center' }
  | { k: 'rect'; x: number; y: number; w: number; h: number; fill: string; r?: number }
  | { k: 'line'; x: number; y: number; w: number; color: string; weight: number }
  | { k: 'image'; x: number; y: number; w: number; h: number; src: string }
  | { k: 'path'; x: number; y: number; scale: number; segs: number[][]; stroke?: string; weight?: number; fill?: string };

const PLUM = '#2e1139', DEEP = '#4a1d5c', INK = '#271a2c', MUTED = '#6c5d72', SAND = '#ece1d9', GOLD = '#c9a46a', IVORY = '#fbf7f4', L = 48, R = A4.w - 48;
export const HEADER = '/scenes/invoice.jpg';
const CUP = [[0, 9], [0, 7.73, 6.27, 14, 14, 14], [7.73, 0, 14, -6.27, 14, -14], [0, -9]];
const DROP = [[4.2, 6, 7, 9.8, 7, 14], [0, 3.87, -3.13, 7, -7, 7], [-3.87, 0, -7, -3.13, -7, -7], [0, -4.2, 2.8, -8, 7, -14]];
const logo = (x: number, y: number, scale: number, light: boolean): Mark[] => [
  { k: 'path', x: x + 10 * scale, y: y + 17 * scale, scale, segs: CUP, stroke: light ? IVORY : DEEP, weight: 6 * scale }, { k: 'path', x: x + 24 * scale, y: y + 4 * scale, scale, segs: DROP, fill: GOLD }];

/** Both fonts average about half their size per letter, which is close enough to break lines safely. */
function wrap(s: string, size: number, width: number, lines: number): string[] {
  const max = Math.floor(width / (size * 0.52)), out: string[] = [];
  for (const word of s.split(/[ \t\r\n]+/).flatMap((w) => w.match(new RegExp(`.{1,${max}}`, 'gu')) ?? [])) {
    const last = out.at(-1);
    if (last !== undefined && last.length + word.length + 1 <= max) out[out.length - 1] = `${last} ${word}`; else out.push(word);
  }
  return out.length > lines ? [...out.slice(0, lines - 1), `${out[lines - 1]!.slice(0, max - 1)}…`] : out;
}
export const payText = (o: Order) => (o.payment.method === 'cod' ? 'Cash on delivery' : `${o.payment.provider} (test payment)`);

export function invoicePages(o: Order): Mark[][] {
  const pages: Mark[][] = [[]], put = (...m: Mark[]) => { pages.at(-1)!.push(...m); };
  const text = (x: number, y: number, s: string, size = 9.5, face: Face = 'sans', color = INK, align: 'left' | 'right' | 'center' = 'left') => put({ k: 'text', x, y, s, size, face, color, align });
  const paid = date(o.paidAt ?? o.createdAt), refunded = o.payment.status === 'refunded', back = o.history.find((h) => h.status === 'cancelled')?.at;

  put({ k: 'rect', x: 0, y: 0, w: A4.w, h: 170, fill: PLUM }, { k: 'image', x: 0, y: 0, w: A4.w, h: 170, src: HEADER }, ...logo(L - 6, 50, 0.95, true));
  text(L + 46, 82, BRAND.name, 32, 'display', IVORY); text(L + 2, 116, BRAND.tagline, 11, 'sans', '#e2cfea');
  put({ k: 'rect', x: 0, y: 170, w: A4.w, h: 3, fill: GOLD });

  text(L, 226, 'Invoice', 38, 'display', DEEP);
  text(R, 210, o.invoiceNumber, 13, 'bold', INK, 'right'); text(R, 226, `Issued ${paid}`, 9.5, 'sans', MUTED, 'right');

  let y = 254;
  const solid = (v: string) => v.replaceAll(' ', '\u00a0'); // A date never breaks over two lines.
  const letter = refunded
    ? `Dear ${o.address.fullName}, this order was cancelled${back ? ` on ${solid(date(back))}` : ''} and the full amount below was refunded. This letter is your record of the payment and the refund.`
    : `Dear ${o.address.fullName}, thank you for choosing ${BRAND.name}. We received your payment in full on ${solid(paid)}. Please keep this letter as your proof of purchase.`;
  for (const line of wrap(letter, 10.5, R - L, 4)) { text(L, y, line, 10.5); y += 16; }

  y += 14;
  const col = [L, 232, 408] as const, top = y;
  const block = (x: number, width: number, title: string, lines: string[]) => { let yy = top; text(x, yy, title, 9.5, 'bold', DEEP); yy += 16; for (const s of lines.flatMap((v, i) => wrap(v, 9.5, width, i === 1 ? 2 : 1))) { text(x, yy, s); yy += 14; } y = Math.max(y, yy); };
  block(col[0], 165, 'Billed to', [o.address.fullName, `${o.address.street}, ${o.address.district}`, o.address.city, o.address.phone]);
  block(col[1], 160, 'Order', [o.number, `Placed ${date(o.createdAt)}`, `${o.items.reduce((s, i) => s + i.quantity, 0)} bottles`.replace(/^1 bottles/, '1 bottle')]);
  block(col[2], 140, 'Payment', [payText(o), `Paid ${paid}`, ...(o.payment.reference ? [o.payment.reference] : [])]);

  const head = () => { put({ k: 'rect', x: L, y, w: R - L, h: 24, fill: '#f3eaf6', r: 6 }); const b = y + 15.5; text(L + 12, b, 'Perfume', 9, 'bold', DEEP); text(340, b, 'Size', 9, 'bold', DEEP, 'right'); text(390, b, 'Bottles', 9, 'bold', DEEP, 'right'); text(464, b, 'Price', 9, 'bold', DEEP, 'right'); text(R - 12, b, 'Amount', 9, 'bold', DEEP, 'right'); y += 24; };
  const turn = () => { pages.push([]); put(...logo(L - 4, 30, 0.6, false)); text(L + 28, 50, BRAND.name, 18, 'display', DEEP); text(R, 50, o.invoiceNumber, 10, 'bold', INK, 'right'); y = 80; };
  y += 8; head();
  for (const i of o.items) {
    if (y + 38 > 770) { turn(); head(); }
    text(L + 12, y + 17, wrap(i.name, 12.5, 235, 1)[0]!, 12.5, 'display', INK); text(L + 12, y + 30, wrap(i.brand, 8.5, 235, 1)[0]!, 8.5, 'sans', MUTED);
    text(340, y + 22, `${i.sizeMl} ml`, 9.5, 'sans', INK, 'right'); text(390, y + 22, String(i.quantity), 9.5, 'sans', INK, 'right'); text(464, y + 22, money(i.priceCents), 9.5, 'sans', INK, 'right'); text(R - 12, y + 22, money(i.priceCents * i.quantity), 9.5, 'bold', INK, 'right');
    y += 38; put({ k: 'line', x: L, y, w: R - L, color: SAND, weight: 0.8 });
  }
  if (y + 118 > 770) turn();
  y += 14;
  const sum = (label: string, value: string, yy: number) => { text(340, yy, label, 9.5, 'sans', MUTED); text(R - 12, yy, value, 9.5, 'sans', INK, 'right'); };
  sum('Perfumes', money(o.subtotalCents), y + 12); sum('Delivery', o.shippingCents ? money(o.shippingCents) : 'Free', y + 29);
  put({ k: 'rect', x: 326, y: y + 41, w: R - 326, h: 36, fill: DEEP, r: 8 }); text(340, y + 63.5, refunded ? 'Refunded' : 'Total paid', 10.5, 'bold', IVORY); text(R - 12, y + 64.5, money(o.totalCents), 16, 'display', IVORY, 'right');
  put({ k: 'rect', x: L, y: y + 8, w: 132, h: 58, fill: refunded ? '#a42e47' : GOLD, r: 12 }, { k: 'rect', x: L + 1.5, y: y + 9.5, w: 129, h: 55, fill: '#ffffff', r: 10.5 });
  text(L + 66, y + 36, refunded ? 'Refunded' : 'Paid', 22, 'display', refunded ? '#a42e47' : '#7d5a22', 'center'); text(L + 66, y + 53, refunded && back ? date(back) : paid, 9, 'sans', MUTED, 'center');

  const contact = [CONTACT.phone, CONTACT.email, CONTACT.city].filter(Boolean).join('   ');
  pages.forEach((p, n) => p.push({ k: 'line', x: L, y: 792, w: R - L, color: GOLD, weight: 0.8 }, { k: 'text', x: L, y: 810, s: contact || `${BRAND.name}. ${BRAND.tagline}`, size: 8.5, face: 'sans', color: MUTED }, { k: 'text', x: R, y: 810, s: `Page ${n + 1} of ${pages.length}`, size: 8.5, face: 'sans', color: MUTED, align: 'right' }));
  return pages;
}
