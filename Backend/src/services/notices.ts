import type { ClientSession, Types } from 'mongoose';
import { Notice, type OrderRow, type WithId } from '../models/index.ts';
import type { INotice } from '../models/types.ts';
import type { OrderStatus } from '../shared/schemas.ts';
import type { Notice as NoticeDto } from '../shared/types.ts';

const STEP: Partial<Record<OrderStatus, (o: OrderRow) => [title: string, text: string]>> = {
  confirmed: (o) => ['Your order is confirmed', `We accepted order ${o.number} and are preparing it.`],
  packed: (o) => ['Your order is ready', `Order ${o.number} is packed and will leave the store soon.`],
  shipped: (o) => ['Your order is on its way', `Order ${o.number} has left the store and will reach you soon.`],
  delivered: (o) => ['Your order has arrived', `Order ${o.number} was delivered. Rate your perfumes, or ask for help if something is wrong.`],
  cancelled: (o) => ['Your order was cancelled', `The store cancelled order ${o.number}. ${o.payment.status === 'refunded' ? 'Your payment is marked as refunded.' : 'You will not be charged.'}`],
};
/** Saved in the same transaction as the step, so a step never happens without its notification. */
export async function notifyStep(order: OrderRow, note: string, session: ClientSession) {
  const message = STEP[order.status]?.(order);
  if (!message) return;
  await Notice.create([{ user: order.user, kind: 'order', title: message[0], text: note ? `${message[1]} Note from the store: ${note}` : message[1], link: `/account/orders/${String(order._id)}` }], { session });
}
export const notifyReply = (user: Types.ObjectId, help: string, solved: boolean) =>
  Notice.create({ user, kind: 'help', title: 'The store answered you', text: solved ? 'Read the answer. Your request is marked as solved.' : 'Read the answer to your help request.', link: `/account/help/${help}` });
export const noticeDto = (n: WithId<INotice>): NoticeDto => ({ id: String(n._id), kind: n.kind, title: n.title, text: n.text, link: n.link, isRead: n.isRead, createdAt: n.createdAt.toISOString() });
