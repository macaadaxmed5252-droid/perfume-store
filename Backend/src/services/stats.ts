import { Order, Product, User, Visit } from '../models/index.ts';
import { ORDER_STATUSES } from '../shared/schemas.ts';
import type { Performance, Stats } from '../shared/types.ts';

const TZ = '+03:00', DAY = 86_400_000, OFFSET = 3 * 3600_000; // Mogadishu
export const dayKey = (t: number) => new Date(t + OFFSET).toISOString().slice(0, 10);

/** Sales = order totals excluding cancelled orders. */
export async function storeStats(days: number, lowStockAt: number): Promise<Stats> {
  const todayStart = Math.floor((Date.now() + OFFSET) / DAY) * DAY - OFFSET;
  const from = new Date(todayStart - (days - 1) * DAY), before = new Date(from.getTime() - days * DAY);
  const day = { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } };
  const inRange = { createdAt: { $gte: from } }, prev = { createdAt: { $gte: before, $lt: from } }, live = { status: { $ne: 'cancelled' as const } };
  const total = { _id: null, sales: { $sum: '$totalCents' }, orders: { $sum: 1 } };
  const line = { $multiply: ['$items.quantity', '$items.priceCents'] };
  /** Bottles and their price, grouped by something the product knows. */
  const byProduct = (key: string, from?: string) => Order.aggregate<{ _id: string | null; sales: number; quantity: number }>([
    { $match: { ...inRange, ...live } }, { $unwind: '$items' }, ...(from ? [{ $lookup: { from, localField: 'items.product', foreignField: '_id', as: 'p' } }] : []),
    { $group: { _id: from ? { $first: key } : key, sales: { $sum: line }, quantity: { $sum: '$items.quantity' } } }, { $sort: { sales: -1, _id: 1 } }]);
  /** At most 8 bars. The smallest are added together, so the bars always equal all sales. */
  const topRows = (rows: { _id: string | null; sales: number; quantity: number }[], missing: string, rest: string) => {
    const all = rows.map((x) => ({ name: x._id ?? missing, salesCents: x.sales, quantity: x.quantity }));
    return all.length <= 8 ? all : [...all.slice(0, 7), all.slice(7).reduce((a, x) => ({ name: rest, salesCents: a.salesCents + x.salesCents, quantity: a.quantity + x.quantity }), { name: rest, salesCents: 0, quantity: 0 })];
  };
  const byOrder = <K,>(key: object | string) => Order.aggregate<{ _id: K; sales: number; orders: number }>([{ $match: { ...inRange, ...live } }, { $group: { _id: key, sales: { $sum: '$totalCents' }, orders: { $sum: 1 } } }, { $sort: { sales: -1, _id: 1 } }]);
  const [families, brands, cities, payments, weekdays, money, customers] = await Promise.all([
    byProduct('$p.family', 'products'), byProduct('$items.brand'), byOrder<string>('$address.city'),
    byOrder<string>({ $cond: [{ $eq: ['$payment.method', 'cod'] }, 'Cash on delivery', '$payment.provider'] }), byOrder<number>({ $isoDayOfWeek: { date: '$createdAt', timezone: TZ } }),
    Order.aggregate<{ _id: string; cents: number }>([{ $match: inRange }, { $group: { _id: '$payment.status', cents: { $sum: '$totalCents' } } }]),
    Order.aggregate<{ _id: unknown; sales: number; orders: number; u: { name: string; email: string }[] }>([{ $match: { ...inRange, ...live } }, { $group: { _id: '$user', sales: { $sum: '$totalCents' }, orders: { $sum: 1 } } }, { $sort: { sales: -1, _id: 1 } }, { $limit: 5 }, { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } }]),
  ]);
  const cents = (s: string) => money.find((m) => m._id === s)?.cents ?? 0;
  const people = (match: object) => Visit.aggregate<{ all: number; customers: number }>([{ $match: match }, { $group: { _id: '$visitor', customer: { $max: '$customer' } } }, { $group: { _id: null, all: { $sum: 1 }, customers: { $sum: { $cond: ['$customer', 1, 0] } } } }]);
  const [visitsPerDay, visitors, prevVisitors] = await Promise.all([
    Visit.aggregate<{ _id: string; n: number }>([{ $match: { day: { $gte: dayKey(from.getTime()) } } }, { $group: { _id: '$day', n: { $sum: 1 } } }]),
    people({ day: { $gte: dayKey(from.getTime()) } }), people({ day: { $gte: dayKey(before.getTime()), $lt: dayKey(from.getTime()) } }),
  ]);
  const [perDay, usersPerDay, statuses, top, low, prevOrders, prevCustomers] = await Promise.all([
    Order.aggregate<{ _id: string; sales: number; orders: number }>([{ $match: { ...inRange, ...live } }, { $group: { _id: day, sales: { $sum: '$totalCents' }, orders: { $sum: 1 } } }]),
    User.aggregate<{ _id: string; n: number }>([{ $match: { ...inRange, role: 'user' } }, { $group: { _id: day, n: { $sum: 1 } } }]),
    Order.aggregate<{ _id: string; n: number }>([{ $match: inRange }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Order.aggregate<{ _id: unknown; name: string; quantity: number; sales: number }>([{ $match: { ...inRange, ...live } }, { $unwind: '$items' }, { $group: { _id: '$items.product', name: { $last: '$items.name' }, quantity: { $sum: '$items.quantity' }, sales: { $sum: { $multiply: ['$items.quantity', '$items.priceCents'] } } } }, { $sort: { quantity: -1, sales: -1 } }, { $limit: 6 }]),
    Product.aggregate<{ _id: unknown; name: string; variants: { sizeMl: number; stock: number } }>([{ $match: { isActive: true, 'variants.stock': { $lte: lowStockAt } } }, { $unwind: '$variants' }, { $match: { 'variants.stock': { $lte: lowStockAt } } }, { $sort: { 'variants.stock': 1, name: 1 } }, { $limit: 8 }]),
    Order.aggregate<{ sales: number; orders: number }>([{ $match: { ...prev, ...live } }, { $group: total }]),
    User.countDocuments({ ...prev, role: 'user' }),
  ]);
  const sales = new Map(perDay.map((d) => [d._id, d])), users = new Map(usersPerDay.map((d) => [d._id, d.n])), visits = new Map(visitsPerDay.map((d) => [d._id, d.n])), byStatus = new Map(statuses.map((s) => [s._id, s.n]));
  const daily = Array.from({ length: days }, (_, i) => { const date = dayKey(from.getTime() + i * DAY); return { date, salesCents: sales.get(date)?.sales ?? 0, orders: sales.get(date)?.orders ?? 0, users: users.get(date) ?? 0, visitors: visits.get(date) ?? 0 }; });
  const sum = (k: 'salesCents' | 'orders' | 'users') => daily.reduce((s, d) => s + d[k], 0);
  const salesCents = sum('salesCents'), orders = sum('orders');
  return {
    days, daily,
    kpis: { salesCents, orders, customers: sum('users'), averageCents: orders ? Math.round(salesCents / orders) : 0, prevSalesCents: prevOrders[0]?.sales ?? 0, prevOrders: prevOrders[0]?.orders ?? 0, prevCustomers, visitors: visitors[0]?.all ?? 0, prevVisitors: prevVisitors[0]?.all ?? 0, signedInVisitors: visitors[0]?.customers ?? 0 },
    byStatus: ORDER_STATUSES.map((status) => ({ status, count: byStatus.get(status) ?? 0 })),
    topProducts: top.map((t) => ({ name: t.name, quantity: t.quantity, salesCents: t.sales })),
    lowStock: low.map((p) => ({ id: String(p._id), name: p.name, sizeMl: p.variants.sizeMl, stock: p.variants.stock })),
    byFamily: topRows(families, 'Removed perfumes', 'Other families'), byBrand: topRows(brands, 'Unknown', 'Other brands'),
    byCity: cities.slice(0, 6).map((c) => ({ name: c._id, salesCents: c.sales, orders: c.orders })), byPayment: payments.map((p) => ({ name: p._id, salesCents: p.sales, orders: p.orders })),
    byWeekday: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name, i) => { const d = weekdays.find((w) => w._id === i + 1); return { name, orders: d?.orders ?? 0, salesCents: d?.sales ?? 0 }; }),
    money: { receivedCents: cents('paid'), waitingCents: cents('pending'), refundedCents: cents('refunded') },
    topCustomers: customers.map((c) => ({ id: String(c._id), name: c.u[0]?.name ?? 'Deleted user', email: c.u[0]?.email ?? '', orders: c.orders, salesCents: c.sales })),
  };
}

/** Bottles sold and order totals per month (Mogadishu time), cancelled orders excluded. */
export async function performance(wanted?: number): Promise<Performance> {
  const now = new Date(), local = new Date(now.getTime() + OFFSET), current = local.getUTCFullYear(), year = Math.min(wanted ?? current, current);
  const start = (y: number, m = 0) => new Date(Date.UTC(y, m, 1) - OFFSET), live = { status: { $ne: 'cancelled' as const } };
  const end = year === current ? now : start(year + 1), previousEnd = new Date(end); // The same moment one year earlier.
  previousEnd.setUTCFullYear(end.getUTCFullYear() - 1);
  const sum = { bottles: { $sum: { $sum: '$items.quantity' } }, revenue: { $sum: '$totalCents' } };
  const [rows, previous, first] = await Promise.all([
    Order.aggregate<{ _id: { y: number; m: number }; bottles: number; revenue: number }>([{ $match: { ...live, createdAt: { $gte: start(year - 1, 11), $lt: start(year + 1) } } }, { $group: { _id: { y: { $year: { date: '$createdAt', timezone: TZ } }, m: { $month: { date: '$createdAt', timezone: TZ } } }, ...sum } }]),
    Order.aggregate<{ bottles: number; revenue: number }>([{ $match: { ...live, createdAt: { $gte: start(year - 1), $lt: previousEnd } } }, { $group: { _id: null, ...sum } }]),
    Order.findOne(live).sort({ createdAt: 1 }).select('createdAt').lean(),
  ]);
  const of = (y: number, m: number) => { const r = rows.find((x) => x._id.y === y && x._id.m === m); return { bottles: r?.bottles ?? 0, revenueCents: r?.revenue ?? 0 }; };
  const months = Array.from({ length: 12 }, (_, i) => (year === current && i > local.getUTCMonth() ? null : of(year, i + 1)));
  const oldest = first ? new Date(first.createdAt.getTime() + OFFSET).getUTCFullYear() : current;
  return {
    year, years: Array.from({ length: Math.max(1, current - oldest + 1) }, (_, i) => current - i), months, before: of(year - 1, 12),
    total: { bottles: months.reduce((s, m) => s + (m?.bottles ?? 0), 0), revenueCents: months.reduce((s, m) => s + (m?.revenueCents ?? 0), 0) },
    previous: { bottles: previous[0]?.bottles ?? 0, revenueCents: previous[0]?.revenue ?? 0 },
  };
}
