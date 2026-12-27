import { Download, Eye } from 'lucide-react';
import { useState } from 'react';
import type { Order } from '@shared/types.ts';
import { api, messageOf } from '../lib/api.ts';
import { A4, invoicePages, type Face, type Mark } from '../lib/invoice.ts';
import { useToast } from './toast.tsx';
import { Button, IconButton, Modal, Spinner } from './ui.tsx';

const FACE: Record<Face, { fontFamily: string; fontWeight: number }> = { display: { fontFamily: 'var(--font-display)', fontWeight: 500 }, sans: { fontFamily: 'var(--font-sans)', fontWeight: 400 }, bold: { fontFamily: 'var(--font-sans)', fontWeight: 600 } };
const ANCHOR = { left: 'start', right: 'end', center: 'middle' } as const;
function Draw({ m }: { m: Mark }) {
  if (m.k === 'text') return <text x={m.x} y={m.y} fontSize={m.size} fill={m.color} textAnchor={ANCHOR[m.align ?? 'left']} style={FACE[m.face]}>{m.s}</text>;
  if (m.k === 'rect') return <rect x={m.x} y={m.y} width={m.w} height={m.h} rx={m.r} fill={m.fill} />;
  if (m.k === 'line') return <line x1={m.x} x2={m.x + m.w} y1={m.y} y2={m.y} stroke={m.color} strokeWidth={m.weight} />;
  if (m.k === 'image') return <image href={m.src} x={m.x} y={m.y} width={m.w} height={m.h} preserveAspectRatio="none" />;
  const k = m.scale, d = `M${m.x} ${m.y}${m.segs.map((s) => `${s.length === 2 ? 'l' : 'c'}${s.map((v) => v * k).join(' ')}`).join('')}`;
  return <path d={d} fill={m.fill ?? 'none'} stroke={m.stroke} strokeWidth={m.weight} strokeLinecap="round" />;
}
/** The invoice as it will be printed. */
const Sheet = ({ order }: { order: Order }) => <div className="space-y-4">{invoicePages(order).map((marks, i) => <svg key={i} viewBox={`0 0 ${A4.w} ${A4.h}`} className="block w-full min-w-136 rounded-lg bg-white shadow-[0_18px_50px_-20px_rgb(31_10_41/0.45)]">{marks.map((m, n) => <Draw key={n} m={m} />)}</svg>)}</div>;

/** View (eye) and download for one paid order. Give the order if the page has it; otherwise it is loaded on click. */
export function InvoiceActions({ id, order, admin, icons }: { id: string; order?: Order; admin?: boolean; icons?: boolean }) {
  const [shown, setShown] = useState<Order | null>(null), [busy, setBusy] = useState<'view' | 'save' | null>(null), toast = useToast();
  const run = async (what: 'view' | 'save') => {
    setBusy(what);
    try {
      const o = order ?? shown ?? (await api.get<{ order: Order }>(`${admin ? '/admin' : ''}/orders/${id}`)).order;
      if (what === 'view') setShown(o);
      else { const { invoicePdf } = await import('../lib/invoice-pdf.ts'); (await invoicePdf(o)).save(`${o.invoiceNumber}.pdf`); toast(`${o.invoiceNumber}.pdf was downloaded`); }
    } catch (e) { toast(messageOf(e), 'error'); } finally { setBusy(null); }
  };
  return (
    <>
      {icons ? <div className="flex justify-end"><IconButton icon={Eye} label="View invoice" disabled={busy !== null} onClick={() => void run('view')} className="text-plum-700" /><IconButton icon={Download} label="Download invoice" disabled={busy !== null} onClick={() => void run('save')} className="text-plum-700" /></div>
        : <><Button small look="soft" disabled={busy !== null} onClick={() => void run('view')}><Eye className="size-4" aria-hidden />View invoice</Button><Button small look="outline" disabled={busy !== null} onClick={() => void run('save')}>{busy === 'save' ? <Spinner /> : <Download className="size-4" aria-hidden />}Download</Button></>}
      <Modal wide open={shown !== null} onClose={() => setShown(null)} title="Your invoice">{shown && <><div className="-mx-2 overflow-x-auto px-2 pb-4" tabIndex={0} role="region" aria-label={`Invoice ${shown.invoiceNumber}`}><Sheet order={shown} /></div><div className="mt-3 flex justify-end gap-2"><Button look="ghost" onClick={() => setShown(null)}>Close</Button><Button busy={busy === 'save'} onClick={() => void run('save')}><Download className="size-4" aria-hidden />Download PDF</Button></div></>}</Modal>
    </>
  );
}
