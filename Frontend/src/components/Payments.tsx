import { Banknote, CreditCard, Smartphone, Undo2 } from 'lucide-react';
import { Link } from 'react-router';
import type { Payment, PaymentPage } from '@shared/types.ts';
import { date, dateTime, money, payName } from '../lib/format.ts';
import { InvoiceActions } from './Invoice.tsx';

export function PaymentTotals({ data, paidLabel }: { data: PaymentPage; paidLabel: string }) {
  const cells = [[paidLabel, money(data.paidCents)], ['Payments', String(data.paidCount)], ['Refunded', money(data.refundedCents)]] as const;
  return <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/15 sm:grid-cols-[1.4fr_1fr_1fr]">{cells.map(([l, v], i) => <div key={l} className={`bg-plum-900 px-5 py-4 text-ivory ${i === 0 ? 'max-sm:col-span-2' : ''}`}><dt className="text-sm text-orchid-200">{l}</dt><dd className={`display mt-0.5 tabular-nums ${i === 0 ? 'text-3xl' : 'text-2xl'}`}>{v}</dd></div>)}</dl>;
}
/** One row for each payment: what, when, how, how much, and its invoice. */
export function PaymentList({ items, admin }: { items: Payment[]; admin?: boolean }) {
  return (
    <ul className="panel divide-y divide-sand overflow-hidden">
      {items.map((p) => {
        const back = p.status === 'refunded', Icon = back ? Undo2 : p.method === 'cod' ? Banknote : p.method === 'card_test' ? CreditCard : Smartphone;
        return (
          <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-orchid-100/40 sm:px-5">
            <span className={`grid size-10 shrink-0 place-items-center rounded-full ${back ? 'bg-danger-soft text-danger' : 'bg-orchid-100 text-plum-700'}`}><Icon className="size-4.5" aria-hidden /></span>
            <div className="min-w-0 flex-1 basis-28 sm:basis-40"><p className="font-semibold">{payName(p)}</p><p className="text-sm text-muted"><time dateTime={p.paidAt} title={dateTime(p.paidAt)}>{date(p.paidAt)}</time>{back && p.refundedAt && `, refunded ${date(p.refundedAt)}`}</p></div>
            <div className="min-w-0 text-sm sm:w-40 max-sm:order-3 max-sm:basis-1/2 max-sm:flex-1 max-sm:pl-14"><Link to={`${admin ? '/admin' : '/account'}/orders/${p.id}`} className="link">{p.orderNumber}</Link><p className="truncate text-muted">{admin ? (p.customer?.name ?? 'Deleted user') : p.reference || `${p.bottles} ${p.bottles === 1 ? 'bottle' : 'bottles'}`}</p></div>
            <p className={`text-right font-semibold sm:w-28 tabular-nums ${back ? 'text-muted line-through' : ''}`}>{money(p.amountCents)}{back && <span className="sr-only"> refunded</span>}</p>
            <div className="max-sm:order-4"><InvoiceActions id={p.id} admin={Boolean(admin)} icons /></div>
          </li>
        );
      })}
    </ul>
  );
}
