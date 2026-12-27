/**
 * Practice data: 15 sample customers whose orders go through the same code as real ones (PIN, stock, totals, tracking).
 *   npm run samples          adds them
 *   npm run samples:remove   deletes them with their orders and puts the bottles back into stock
 */
import { randomInt, randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { loadConfig } from '../config.ts';
import { connect } from '../db.ts';
import { hashSecret, randomCode } from '../lib/crypto.ts';
import { Cart, Help, Notice, Order, Product, Review, Session, User } from '../models/index.ts';
import { refreshRating } from '../routes/store.ts';
import { configureImages, deleteImages } from '../services/images.ts';
import { changeStatus, placeOrder, readCart, setCartItem } from '../services/orders.ts';
import { MOBILE_PROVIDERS, type OrderStatus } from '../shared/schemas.ts';

/** Nobody can own a .test address, so these accounts are always recognisable. */
export const SAMPLE_DOMAIN = 'sample.udgoon.test';
const mine = { email: new RegExp(`@${SAMPLE_DOMAIN.replaceAll('.', '\\.')}$`) };
const DAY = 86_400_000, HOUR = 3_600_000;
// name, city, district, days since they joined
const PEOPLE: [string, string, string, number][] = [
  ['Hodan Warsame', 'Mogadishu', 'Hodan', 725], ['Abdirahman Nur', 'Mogadishu', 'Waberi', 720], ['Ifrah Jama', 'Hargeisa', 'Koodbuur', 700], ['Mahad Osman', 'Mogadishu', 'Wadajir', 640], ['Sahra Abdi', 'Garowe', 'Hantiwadaag', 560],
  ['Khalid Farah', 'Kismayo', 'Farjano', 500], ['Nasteho Ali', 'Mogadishu', 'Hamar Weyne', 430], ['Yusuf Hersi', 'Hargeisa', 'Ahmed Dhagah', 350], ['Amina Barre', 'Bosaso', 'Laanta Hawada', 290], ['Liban Duale', 'Mogadishu', 'Karaan', 240],
  ['Fardowsa Isse', 'Baidoa', 'Isha', 180], ['Zakariye Mohamud', 'Mogadishu', 'Hodan', 120], ['Deqa Shire', 'Garowe', 'Waaberi', 60], ['Bile Aden', 'Kismayo', 'Calanleey', 24], ['Ruqiya Salad', 'Hargeisa', 'Gacan Libaax', 9],
];
/** Orders per month. Shops are busier around holidays, so the months differ. */
const LAST_YEAR = [3, 3, 4, 5, 4, 6, 5, 6, 7, 6, 8, 10], THIS_YEAR = [8, 7, 9, 12, 11, 16, 14, 13, 9, 8, 12, 17];

function dice(seed: number) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

interface Plan { person: number; at: Date; lines: { productId: string; variantId: string; quantity: number }[]; end: OrderStatus; cash: boolean; provider: (typeof MOBILE_PROVIDERS)[number] }
/** Decides who buys what and when. Never plans more bottles than the store has. */
async function plan(now: number): Promise<Plan[]> {
  const r = dice(2026), products = await Product.find({ isActive: true }).sort({ slug: 1 }).lean();
  const left = new Map(products.flatMap((p) => p.variants.map((v) => [String(v._id), v.stock] as const)));
  const weight = products.map((p) => (p.isFeatured ? 3 : 1) * (0.4 + r())), all = weight.reduce((a, b) => a + b, 0);
  const pick = () => { let x = r() * all; return products[weight.findIndex((w) => (x -= w) < 0)] ?? products[0]!; };
  const year = new Date(now).getUTCFullYear(), dates: number[] = [];
  for (const [y, months] of [[year - 1, LAST_YEAR], [year, THIS_YEAR]] as const) for (const [m, n] of months.entries()) for (let i = 0; i < n; i++) {
    const from = Date.UTC(y, m, 1), to = Math.min(Date.UTC(y, m + 1, 1), now);
    if (to - from < DAY) continue;
    const day = Math.floor(from / DAY + r() * ((to - from) / DAY)) * DAY;
    dates.push(Math.min(day + (5 + r() * 14) * HOUR, now - HOUR * (1 + r() * 8))); // 8:00 to 22:00 in Mogadishu
  }
  // One popular oil sells out completely, so the store shows what "Sold out" looks like.
  const oil = products.find((p) => p.slug === 'musk-silk-oil');
  const plans = dates.sort((a, b) => a - b).map((t): Plan => {
    const joined = PEOPLE.flatMap((p, i) => (now - p[3] * DAY <= t - HOUR ? [i] : [])), age = (now - t) / DAY, chance = r();
    const end: OrderStatus = age > 8 ? (chance < 0.07 ? 'cancelled' : 'delivered') : age > 5 ? (chance < 0.5 ? 'delivered' : 'shipped') : age > 3 ? (chance < 0.5 ? 'shipped' : 'packed') : age > 1.5 ? 'confirmed' : 'placed';
    const lines: Plan['lines'] = [];
    for (let i = 0, n = r() < 0.5 ? 1 : r() < 0.7 ? 2 : 3; i < n; i++) {
      const p = pick(), v = p.variants[Math.floor(r() * p.variants.length)]!, id = String(v._id), quantity = Math.min(r() < 0.75 ? 1 : 2, left.get(id)!);
      if (quantity < 1 || p === oil || lines.some((l) => l.variantId === id)) continue;
      left.set(id, left.get(id)! - quantity); lines.push({ productId: String(p._id), variantId: id, quantity });
    }
    return { person: joined[Math.floor(r() * joined.length)] ?? 0, at: new Date(t), lines, end, cash: r() < 0.42, provider: MOBILE_PROVIDERS[Math.floor(r() ** 1.6 * 4)]! };
  });
  const buyers = plans.filter((p) => p.end !== 'cancelled');
  for (const v of oil?.variants ?? []) for (let i = 0; left.get(String(v._id))! > 0 && buyers.length && i < 5000; i++) {
    const id = String(v._id), order = buyers[Math.floor(r() * buyers.length)]!, line = order.lines.find((l) => l.variantId === id), quantity = Math.min(1 + Math.floor(r() * 2), left.get(id)!);
    if (line ? line.quantity + quantity > 10 : false) continue;
    if (line) line.quantity += quantity; else order.lines.push({ productId: String(oil!._id), variantId: id, quantity });
    left.set(id, left.get(id)! - quantity);
  }
  const ready = plans.filter((p) => p.lines.length), count = (i: number) => ready.filter((p) => p.person === i).length;
  // Everybody buys at least once: someone without an order takes over one from a regular customer.
  for (const [i, p] of PEOPLE.entries()) if (!count(i)) { const spare = ready.findLast((o) => o.at.getTime() - HOUR > now - p[3] * DAY && count(o.person) > 1); if (spare) spare.person = i; }
  return ready;
}

const STEPS: OrderStatus[] = ['confirmed', 'packed', 'shipped', 'delivered'];
const HOURS: Record<OrderStatus, number> = { placed: 0, confirmed: 3, packed: 20, shipped: 30, delivered: 62, cancelled: 6 };

export async function addSamples(password: string, pin: string, now = Date.now()) {
  if (await User.exists(mine)) throw new Error('The sample customers are already there. Remove them first: npm run samples:remove');
  const [passwordHash, pinHash, plans] = await Promise.all([hashSecret(password), hashSecret(pin), plan(now)]);
  await Promise.all(PEOPLE.map(async ([name, city, district, days], i) => {
    const phone = `+2526100001${String(i + 11)}`, joined = new Date(now - days * DAY);
    const user = await User.create({ name, email: `${name.split(' ')[0]!.toLowerCase()}@${SAMPLE_DOMAIN}`, passwordHash, pinHash, phone, addresses: [{ label: 'Home', fullName: name, phone, city, district, street: `Sample Street ${i + 1}`, isDefault: true }] });
    await User.collection.updateOne({ _id: user._id }, { $set: { createdAt: joined } });
    for (const p of plans.filter((x) => x.person === i)) {
      for (const l of p.lines) await setCartItem(user._id, l.productId, l.variantId, l.quantity, 'add');
      const cart = await readCart(user._id);
      const order = await placeOrder(user, { addressId: String(user.addresses[0]!._id), payment: p.cash ? { method: 'cod' } : { method: 'mobile_money_test', provider: p.provider, phone }, pin, expectedTotalCents: cart.totalCents, idempotencyKey: randomUUID() });
      const path = p.end === 'cancelled' ? (['cancelled'] as const) : STEPS.slice(0, STEPS.indexOf(p.end) + 1);
      for (const s of path) await changeStatus({ _id: String(order._id) }, s, s === 'cancelled' ? 'Cancelled by customer: changed my mind' : '');
      // Only the dates are moved into the past; everything else is what the store itself wrote.
      const when = (s: OrderStatus) => new Date(Math.min(p.at.getTime() + HOURS[s] * HOUR, now)), statuses: OrderStatus[] = ['placed', ...path];
      await Order.collection.updateOne({ _id: order._id }, { $set: { createdAt: p.at, updatedAt: when(p.end), ...Object.fromEntries(statuses.map((s, n) => [`history.${n}.at`, when(s)])) } });
    }
  }));
  // Their orders lie in the past, so today's notifications about them would be wrong.
  await Notice.deleteMany({ user: { $in: await User.find(mine).distinct('_id') } });
  return { customers: PEOPLE.length, orders: plans.length };
}

export async function removeSamples() {
  const users = await User.find(mine).distinct('_id'), orders = await Order.find({ user: { $in: users } }).lean();
  for (const o of orders) {
    // Order by order, so a run that was interrupted can simply be started again.
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        if (!(await Order.deleteOne({ _id: o._id }, { session })).deletedCount || o.status === 'cancelled') return;
        for (const i of o.items) {
          const back = await Product.updateOne({ _id: i.product, 'variants._id': i.variantId }, { $inc: { 'variants.$.stock': i.quantity, soldCount: -i.quantity } }, { session });
          if (!back.matchedCount) await Product.updateOne({ _id: i.product }, { $inc: { soldCount: -i.quantity } }, { session });
        }
      });
    } finally { await session.endSession(); }
  }
  const reviewed = await Review.find({ user: { $in: users } }).distinct('product');
  await Promise.all([Review.deleteMany({ user: { $in: users } }), Notice.deleteMany({ user: { $in: users } }), Help.deleteMany({ user: { $in: users } }), Cart.deleteMany({ user: { $in: users } }), Session.deleteMany({ user: { $in: users } }), deleteImages({ owner: { $in: users }, kind: 'avatar' })]);
  for (const p of reviewed) await refreshRating(p);
  await User.deleteMany({ _id: { $in: users } });
  return { customers: users.length, orders: orders.length };
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('seed/samples.ts')) {
  try {
    const config = loadConfig();
    configureImages(config.cloudinary);
    await connect(config);
    if (process.argv[2] === 'remove') {
      const done = await removeSamples();
      console.log(`Removed ${done.customers} sample customers and ${done.orders} orders. Their bottles are back in stock.`);
    } else {
      const password = `Sample-${randomCode(6)}-${randomInt(10, 99)}a`, pin = String(randomInt(5021, 5987)), done = await addSamples(password, pin);
      console.log(`Added ${done.customers} sample customers and ${done.orders} orders.\nSign in as any of them, for example hodan@${SAMPLE_DOMAIN}\nPassword: ${password}\nPIN: ${pin}\nThis password is not shown again. Remove everything with: npm run samples:remove`);
    }
  } catch (e) {
    console.error('Failed:', e instanceof Error ? e.message : e, '\nIf it stopped half way, run: npm run samples:remove');
    process.exitCode = 1;
  } finally { await mongoose.disconnect(); }
}
