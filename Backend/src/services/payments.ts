import type { Types } from 'mongoose';
import { Order, type OrderRow, type WithId } from '../models/index.ts';
import type { Payment, PaymentPage } from '../shared/types.ts';

const SIZE = 10;
/** Cash is paid when the order is delivered, mobile money and cards when it is placed. Nothing is stored twice. */
export function paidAt(o: Pick<OrderRow, 'payment' | 'history' | 'createdAt'>): Date | null {
  if (o.payment.status !== 'paid' && o.payment.status !== 'refunded') return null;
  return o.payment.method === 'cod' ? (o.history.find((h) => h.status === 'delivered')?.at ?? null) : o.createdAt;
}
/** One invoice per order, so its number follows from the order number. */
export const invoiceNumber = (orderNumber: string) => orderNumber.replace(/^UDG/, 'INV');

/** Every payment that really went through, newest first. Without a user: the whole store. */
export async function listPayments(page: number, user?: Types.ObjectId): Promise<PaymentPage> {
  const match = { 'payment.status': { $in: ['paid', 'refunded'] as const }, ...(user && { user }) };
  const delivered = { $first: { $filter: { input: '$history', cond: { $eq: ['$$this.status', 'delivered'] } } } };
  const [rows, sums] = await Promise.all([
    Order.aggregate<OrderRow & { customer?: WithId<{ name: string; email: string }>[] }>([
      { $match: match }, { $set: { paidDate: { $cond: [{ $eq: ['$payment.method', 'cod'] }, { $let: { vars: { d: delivered }, in: '$$d.at' } }, '$createdAt'] } } },
      { $sort: { paidDate: -1, _id: -1 } }, { $skip: (page - 1) * SIZE }, { $limit: SIZE },
      ...(user ? [] : [{ $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'customer', pipeline: [{ $project: { name: 1, email: 1 } }] } }]),
    ]),
    Order.aggregate<{ _id: 'paid' | 'refunded'; cents: number; n: number }>([{ $match: match }, { $group: { _id: '$payment.status', cents: { $sum: '$totalCents' }, n: { $sum: 1 } } }]),
  ]);
  const of = (s: string) => sums.find((x) => x._id === s) ?? { cents: 0, n: 0 }, total = of('paid').n + of('refunded').n;
  return {
    page, total, pages: Math.max(1, Math.ceil(total / SIZE)), paidCents: of('paid').cents, refundedCents: of('refunded').cents, paidCount: of('paid').n,
    items: rows.map((o): Payment => ({
      id: String(o._id), orderNumber: o.number, invoiceNumber: invoiceNumber(o.number), amountCents: o.totalCents, status: o.payment.status as Payment['status'],
      method: o.payment.method, provider: o.payment.provider, last4: o.payment.last4 ?? '', reference: o.payment.reference, paidAt: (paidAt(o) ?? o.createdAt).toISOString(), refundedAt: o.history.find((h) => h.status === 'cancelled')?.at.toISOString() ?? null,
      bottles: o.items.reduce((s, i) => s + i.quantity, 0), ...(user ? {} : { customer: o.customer?.[0] ? { name: o.customer[0].name, email: o.customer[0].email } : null }),
    })),
  };
}
