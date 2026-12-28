import type { Types } from 'mongoose';
import { sha256 } from '../lib/crypto.ts';
import { Visit } from '../models/index.ts';
import { dayKey } from './stats.ts';

/** Counts a browser once a day. A visitor who signs in later the same day becomes a customer visit. */
export async function countVisit(visitor: string, user?: { role: string; _id: Types.ObjectId }) {
  if (user?.role === 'admin') return; // The store's own people are not visitors.
  const save = () => Visit.updateOne({ day: dayKey(Date.now()), visitor: sha256(visitor) }, user ? { $set: { customer: true } } : {}, { upsert: true });
  // Two tabs at the same moment: the second one finds the row the first one made.
  await save().catch((e: { code?: number }) => { if (e.code === 11000) return save(); throw e; });
}
