import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, LifeBuoy } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { cancelSchema, USER_CANCELLABLE } from '@shared/schemas.ts';
import type { Order } from '@shared/types.ts';
import { InvoiceActions } from '../../components/Invoice.tsx';
import { OrderBody } from '../../components/Orders.tsx';
import { useToast } from '../../components/toast.tsx';
import { Button, ButtonLink, Failed, Field, FormError, Modal, PageTitle, Rows, StatusBadge } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { useForm } from '../../lib/form.ts';
import { ToReview, useMyReviews } from './Reviews.tsx';

export default function OrderPage() {
  const { id = '' } = useParams(), [params] = useSearchParams(), [open, setOpen] = useState(false), qc = useQueryClient(), toast = useToast();
  const q = useQuery({ queryKey: ['order', id], queryFn: () => api.get<{ order: Order }>(`/orders/${id}`).then((r) => r.order), refetchInterval: (x) => (x.state.data && ['delivered', 'cancelled'].includes(x.state.data.status) ? false : 15_000) });
  const f = useForm(cancelSchema, { reason: '' }, async (d) => { const { order } = await api.post<{ order: Order }>(`/orders/${id}/cancel`, d); qc.setQueryData(['order', id], order); void qc.invalidateQueries({ queryKey: ['orders'] }); void qc.invalidateQueries({ queryKey: ['payments'] }); setOpen(false); toast('Your order was cancelled'); });
  const reviews = useMyReviews(q.data?.status === 'delivered');
  if (q.isPending) return <Rows />;
  if (q.isError) return <Failed error={q.error} retry={() => void q.refetch()} />;
  const o = q.data, bought = new Set(o.items.map((i) => i.productId)), toRate = o.status === 'delivered' ? (reviews.data?.waiting ?? []).filter((i) => bought.has(i.productId)) : [];
  return (
    <>{params.get('placed') && <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }} className="mb-8 flex items-center gap-4 rounded-2xl bg-plum-700 p-5 text-white"><motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', delay: 0.25, stiffness: 260, damping: 14 }} className="grid size-12 shrink-0 place-items-center rounded-full bg-champagne text-plum-950"><Check className="size-6" aria-hidden /></motion.span><div><p className="display text-2xl">Thank you, your order is in</p><p className="text-orchid-200">This page updates by itself as your order moves.</p></div></motion.div>}
      <Link to="/account/orders" className="link mb-3 inline-block text-sm">All orders</Link>
      <PageTitle title={o.number}><div className="flex flex-wrap items-center gap-2"><StatusBadge status={o.status} />{o.paidAt && <InvoiceActions id={o.id} order={o} />}<ButtonLink small look="outline" to={`/account/help?order=${o.id}`}><LifeBuoy className="size-4" aria-hidden />Get help</ButtonLink>{USER_CANCELLABLE.includes(o.status) && <Button small look="danger" onClick={() => setOpen(true)}>Cancel order</Button>}</div></PageTitle>
      {toRate.length > 0 && <section className="mb-8"><h2 className="display mb-1 text-2xl">How do you like it?</h2><p className="mb-4 text-muted">Your order has arrived. Rate your perfumes to help the next customer.</p><ToReview items={toRate} /></section>}
      <OrderBody order={o} />
      <Modal open={open} onClose={() => setOpen(false)} title="Cancel this order?"><form noValidate onSubmit={f.onSubmit} className="space-y-4"><Field label="Why are you cancelling?" maxLength={200} {...f.text('reason')} /><FormError>{f.errors['form']}</FormError><div className="flex justify-end gap-2"><Button look="ghost" onClick={() => setOpen(false)}>Keep order</Button><Button type="submit" look="danger" busy={f.busy}>Cancel order</Button></div></form></Modal>
    </>
  );
}
