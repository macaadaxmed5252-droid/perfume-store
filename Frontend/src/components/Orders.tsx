import { Check, X } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import type { OrderStatus } from '@shared/schemas.ts';
import type { Order } from '@shared/types.ts';
import { cap, date, dateTime, money } from '../lib/format.ts';
import { Totals } from '../pages/Bag.tsx';
import { ProductVisual } from './Bottle.tsx';
import { StatusBadge } from './ui.tsx';

const STEPS: readonly (readonly [OrderStatus, string])[] = [['placed', 'We received your order'], ['confirmed', 'The store accepted it'], ['packed', 'Wrapped and ready to leave'], ['shipped', 'On its way to you'], ['delivered', 'Handed over at your address']];
export function Tracking({ order }: { order: Order }) {
  const cancelled = order.status === 'cancelled', done = new Map(order.history.map((h) => [h.status, h]));
  const steps = cancelled ? order.history.map((h) => [h.status, h.status === 'cancelled' ? 'This order was cancelled' : STEPS.find(([s]) => s === h.status)![1]] as const) : STEPS;
  return (
    <ol>
      {steps.map(([status, text], i) => {
        const h = done.get(status), current = order.status === status, bad = status === 'cancelled', next = steps[i + 1];
        return (
          <li key={status} aria-current={current ? 'step' : undefined} className="relative flex gap-4 pb-7 last:pb-0">
            {next && <span aria-hidden className="absolute top-9 bottom-0 left-[17px] w-0.5 bg-sand"><motion.span initial={{ scaleY: 0 }} animate={{ scaleY: done.has(next[0]) ? 1 : 0 }} transition={{ duration: 0.5, delay: i * 0.18 }} className="block h-full origin-top bg-plum-700" /></span>}
            <motion.span initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ delay: i * 0.18, type: 'spring', stiffness: 300, damping: 18 }} className={`grid size-9 shrink-0 place-items-center rounded-full border-2 ${bad ? 'border-danger bg-danger text-white' : h ? 'border-plum-700 bg-plum-700 text-white' : 'border-sand bg-white text-muted'} ${current && !bad ? 'ring-4 ring-orchid-200' : ''}`}>{bad ? <X className="size-4" aria-hidden /> : h ? <Check className="size-4" aria-hidden /> : <span className="text-sm">{i + 1}</span>}</motion.span>
            <div className="min-w-0 pt-0.5"><p className={`font-semibold ${h ? '' : 'text-muted'}`}>{cap(status)}</p><p className="text-sm text-muted">{h ? `${text}, ${dateTime(h.at)}` : text}</p>{h?.note && h.note !== 'Order received' && <p className="mt-1 text-sm break-words">{h.note}</p>}</div>
          </li>
        );
      })}
    </ol>
  );
}
const PAY = { pending: 'Pay on delivery', paid: 'Paid', refunded: 'Refunded', void: 'Not charged' };
export function OrderBody({ order: o }: { order: Order }) {
  const test = o.payment.method === 'mobile_money_test';
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="space-y-6">
        <section className="panel p-5 sm:p-6"><h2 className="display mb-5 text-2xl">Tracking</h2><Tracking order={o} /></section>
        <section className="panel p-5 sm:p-6"><h2 className="display mb-2 text-2xl">Perfumes</h2><ul className="divide-y divide-sand">{o.items.map((i, n) => <li key={n} className="flex items-center gap-4 py-4"><ProductVisual item={i} className="h-20 w-16 rounded-lg" pad="p-1" /><div className="min-w-0 flex-1"><Link to={`/perfume/${i.slug}`} className="font-semibold hover:text-plum-700">{i.name}</Link><p className="text-sm text-muted">{i.brand}, {i.sizeMl} ml, {i.quantity} × {money(i.priceCents)}</p></div><p className="tabular-nums">{money(i.priceCents * i.quantity)}</p></li>)}</ul></section>
      </div>
      <div className="space-y-6">
        <section className="panel p-5"><h2 className="display mb-4 text-xl">Payment</h2><Totals cart={o} /><p className="mt-4 text-sm"><span className="font-semibold">{PAY[o.payment.status]}</span><br />{test ? `${o.payment.provider} test payment, ${o.payment.phone}` : 'Cash on delivery'}{o.payment.reference && <><br /><span className="text-muted">Reference {o.payment.reference}</span></>}</p>{o.payment.status === 'pending' && <p className="mt-3 text-sm text-muted">The invoice is ready as soon as the cash is received.</p>}</section>
        <section className="panel p-5 text-sm"><h2 className="display mb-3 text-xl">Delivery address</h2><p className="break-words">{o.address.fullName}<br />{o.address.street}<br />{o.address.district}, {o.address.city}<br />{o.address.phone}</p>{o.address.notes && <p className="mt-2 break-words text-muted">{o.address.notes}</p>}</section>
      </div>
    </div>
  );
}
export const OrderRow = ({ order: o }: { order: Order }) => (
  <li><Link to={`/account/orders/${o.id}`} className="panel flex flex-wrap items-center gap-x-5 gap-y-3 p-4 transition hover:border-orchid-300 hover:shadow-md"><div className="flex -space-x-4">{o.items.slice(0, 3).map((i, n) => <ProductVisual key={n} item={i} className="h-14 w-12 rounded-lg border-2 border-white" pad="p-1" />)}</div><div className="min-w-40 flex-1"><p className="font-semibold">{o.number}</p><p className="text-sm text-muted">{date(o.createdAt)}, {((n: number) => `${n} ${n === 1 ? 'bottle' : 'bottles'}`)(o.items.reduce((s, i) => s + i.quantity, 0))}</p></div><StatusBadge status={o.status} /><p className="font-semibold tabular-nums">{money(o.totalCents)}</p></Link></li>
);
