import type { Types } from 'mongoose';
import { conflict, notFound } from '../lib/errors.ts';
import { Help } from '../models/index.ts';
import type { IHelp } from '../models/types.ts';
import { MAX_HELP_MESSAGES, type HELP_STATUSES } from '../shared/schemas.ts';
import type { HelpRequest, Page } from '../shared/types.ts';

type Status = (typeof HELP_STATUSES)[number];
type Row = Omit<IHelp, 'user' | 'order'> & { _id: Types.ObjectId; user: { name: string; email: string } | null; order: { _id: Types.ObjectId; number: string } | null };
const dto = (h: Row, admin: boolean): HelpRequest => ({
  id: String(h._id), topic: h.topic, status: h.status, order: h.order && { id: String(h.order._id), number: h.order.number },
  messages: h.messages.map((m) => ({ from: m.from, text: m.text, at: m.at.toISOString() })), createdAt: h.createdAt.toISOString(), updatedAt: h.updatedAt.toISOString(),
  ...(admin && { customer: h.user && { name: h.user.name, email: h.user.email } }),
});
/** Open requests come first ("open" sorts before "solved"), then the newest activity. */
export async function listHelp(filter: { user?: Types.ObjectId; status?: Status }, page: number, size: number, admin = false): Promise<Page<HelpRequest>> {
  const [rows, total] = await Promise.all([Help.find(filter).sort({ status: 1, updatedAt: -1, _id: 1 }).skip((page - 1) * size).limit(size).populate('user', 'name email').populate('order', 'number').lean(), Help.countDocuments(filter)]);
  return { items: (rows as unknown as Row[]).map((h) => dto(h, admin)), page, total, pages: Math.max(1, Math.ceil(total / size)) };
}
export async function readHelp(filter: { _id: string; user?: Types.ObjectId }, admin = false): Promise<HelpRequest> {
  const row = await Help.findOne(filter).populate('user', 'name email').populate('order', 'number').lean();
  if (!row) throw notFound('The help request');
  return dto(row as unknown as Row, admin);
}
/** The length check is part of the update, so parallel messages cannot pass the limit. */
export async function addMessage(filter: { _id: string; user?: Types.ObjectId }, from: 'customer' | 'store', text: string, status: Status) {
  const saved = await Help.findOneAndUpdate({ ...filter, [`messages.${MAX_HELP_MESSAGES - 1}`]: { $exists: false } }, { $push: { messages: { from, text, at: new Date() } }, $set: { status } }, { returnDocument: 'after' }).lean();
  if (saved) return saved;
  if (!(await Help.exists(filter))) throw notFound('The help request');
  throw conflict('HELP_FULL', 'This conversation is full. Please start a new request.');
}
