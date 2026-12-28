import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { NEXT_STATUS, orderStatusSchema, type OrderStatus } from '@shared/schemas.ts';
import type { Order } from '@shared/types.ts';
import { InvoiceActions } from '../../components/Invoice.tsx';
import { OrderAge } from '../../components/NewOrders.tsx';
import { OrderBody } from '../../components/Orders.tsx';
import { useToast } from '../../components/toast.tsx';
import { Button, Failed, Field, FormError, Modal, PageTitle, Rows, StatusBadge } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { useForm } from '../../lib/form.ts';

const VERB: Record<OrderStatus, string> = { placed: 'Place', confirmed: 'Confirm order', packed: 'Mark as packed', shipped: 'Mark as shipped', delivered: 'Mark as delivered', cancelled: 'Cancel order' };
function StepForm({ id, status, onDone }: { id: string; status: OrderStatus; onDone: () => void }) {
  const qc = useQueryClient(), toast = useToast();
  const f = useForm(orderStatusSchema, { status, note: '' }, async (d) => { await api.patch(`/admin/orders/${id}/status`, d); await qc.invalidateQueries({ queryKey: ['admin'] }); toast(`Order is now ${status}`); onDone(); });
  return <form noValidate onSubmit={f.onSubmit} className="space-y-4">{status === 'cancelled' && <p className="text-muted">The bottles go back into stock and any test payment is marked as refunded.</p>}<Field label="Note for the customer (optional)" maxLength={200} {...f.text('note')} /><FormError>{f.errors['form']}</FormError><Button type="submit" look={status === 'cancelled' ? 'danger' : 'primary'} busy={f.busy}>{VERB[status]}</Button></form>;
}
export default function OrderDetail() {
  const { id = '' } = useParams(), [step, setStep] = useState<OrderStatus | null>(null);
  const q = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => api.get<{ order: Order }>(`/admin/orders/${id}`).then((r) => r.order) });
  if (q.isPending) return <Rows />;
  if (q.isError) return <Failed error={q.error} retry={() => void q.refetch()} />;
  const o = q.data;
  return <><Link to="/admin/orders" className="link mb-3 inline-block text-sm">All orders</Link><PageTitle title={o.number}><div className="flex flex-wrap items-center gap-2"><StatusBadge status={o.status} />{o.paidAt && <InvoiceActions id={o.id} order={o} admin />}{NEXT_STATUS[o.status].map((s) => <Button key={s} small look={s === 'cancelled' ? 'danger' : 'primary'} onClick={() => setStep(s)}>{VERB[s]}</Button>)}</div></PageTitle><p className="-mt-3 mb-3 text-muted">{o.customer ? `${o.customer.name}, ${o.customer.email}` : 'Deleted user'}</p><div className="mb-6 text-sm"><OrderAge order={o} /></div><OrderBody order={o} /><Modal open={step !== null} onClose={() => setStep(null)} title={step ? VERB[step] : ''}>{step && <StepForm id={id} status={step} onDone={() => setStep(null)} />}</Modal></>;
}
