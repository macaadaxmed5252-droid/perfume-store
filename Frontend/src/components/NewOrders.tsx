import { AlarmClock, PackagePlus } from 'lucide-react';
import { isLate, LATE_MINUTES } from '@shared/schemas.ts';
import type { Order } from '@shared/types.ts';
import { ago, dateTime } from '../lib/format.ts';
import { useNow, useWaiting } from '../lib/waiting.ts';
import { ButtonLink } from './ui.tsx';

const orders = (n: number) => `${n} ${n === 1 ? 'order' : 'orders'}`;
/** Shown only while something waits for an answer. */
export function NewOrders() {
  const w = useWaiting(true);
  if (!w?.orders) return null;
  const Icon = w.late ? AlarmClock : PackagePlus;
  return (
    <section aria-label="New orders" className={`mb-6 flex flex-wrap items-center gap-4 rounded-2xl p-5 ${w.late ? 'bg-danger-soft' : 'bg-orchid-200'}`}><Icon className={`size-7 shrink-0 ${w.late ? 'text-danger' : 'text-plum-700'}`} aria-hidden />
      <div className="min-w-52 flex-1"><p className="font-semibold">{orders(w.orders)} {w.orders === 1 ? 'waits' : 'wait'} for your answer</p><p className={`text-sm ${w.late ? 'font-medium text-danger' : 'text-ink/80'}`}>{w.late ? `${orders(w.late)} too late: no answer for more than ${LATE_MINUTES} minutes` : `Confirm within ${LATE_MINUTES} minutes`}</p></div>
      <div className="flex flex-wrap gap-2">{w.late > 0 && <ButtonLink small look="danger" className="bg-white" to="/admin/orders?show=late">See late</ButtonLink>}<ButtonLink small to="/admin/orders?show=placed">See new</ButtonLink></div></section>
  );
}
/** How long ago the order came in, and whether it still waits. */
export function OrderAge({ order: o }: { order: Order }) {
  const now = useNow(), late = isLate(o, now);
  return <><span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 max-md:justify-end"><span className={`font-semibold whitespace-nowrap ${late ? 'text-danger' : ''}`}>{ago(o.createdAt, now)}</span>{o.status === 'placed' && <span className={`rounded-full px-2 text-xs leading-5 font-bold whitespace-nowrap ${late ? 'bg-danger text-white' : 'bg-champagne text-plum-950'}`}>{late ? 'Too late' : 'New'}</span>}</span><br /><span className="text-muted">{dateTime(o.createdAt)}</span></>;
}
