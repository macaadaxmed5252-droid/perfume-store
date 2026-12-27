import { describe, expect, it } from 'vitest';
import { Order, Product, User } from '../src/models/index.ts';
import { addSamples, removeSamples, SAMPLE_DOMAIN } from '../src/seed/samples.ts';
import { admin, buy, Client, product, shopper, useApi } from './helpers.ts';

useApi();
const stock = async () => (await Product.find().sort({ slug: 1 }).lean()).map((p) => [p.slug, p.soldCount, p.variants.map((v) => v.stock)]);

describe('payments and invoices', () => {
  it('lists a payment only once the money arrived, and only to its owner', async () => {
    const c = await admin(), s = await shopper(true), other = await shopper(true), p = await product('velvet-iris');
    const cash = (await buy(s, p)).body.order, mobile = (await buy(s, p, 1, { payment: { method: 'mobile_money_test', provider: 'EVC Plus', phone: '+252612345678' } })).body.order;
    expect(cash).toMatchObject({ paidAt: null, invoiceNumber: cash.number.replace('UDG', 'INV') });
    expect(mobile.paidAt).toBe(mobile.createdAt);
    expect((await s.c.get('/payments')).body).toMatchObject({ total: 1, paidCents: mobile.totalCents, items: [{ orderNumber: mobile.number, status: 'paid' }] });
    for (const status of ['confirmed', 'packed', 'shipped', 'delivered']) expect((await c.patch(`/admin/orders/${cash.id}/status`, { status, note: '' })).status).toBe(200);
    expect((await s.c.get(`/orders/${cash.id}`)).body.order.paidAt).not.toBeNull();
    expect((await s.c.get('/payments')).body).toMatchObject({ total: 2, paidCents: mobile.totalCents + cash.totalCents, items: [{ orderNumber: cash.number }, {}] });
    await s.c.post(`/orders/${mobile.id}/cancel`, { reason: 'Changed my mind' });
    const after = (await s.c.get('/payments')).body;
    expect(after).toMatchObject({ total: 2, paidCents: cash.totalCents, refundedCents: mobile.totalCents });
    expect(after.items.find((x: any) => x.id === mobile.id)).toMatchObject({ status: 'refunded', refundedAt: expect.any(String) });
    expect((await other.c.get('/payments')).body).toMatchObject({ total: 0, items: [], paidCents: 0 });
    expect((await c.get('/payments')).status).toBe(403);
    expect((await s.c.get('/admin/payments')).status).toBe(403);
    expect((await new Client().get('/payments')).status).toBe(401);
    expect((await c.get('/admin/payments')).body.items[0].customer.email).toBe(s.email);
  });
});
describe('sample customers', () => {
  it('sells through the real order code, fills the charts and leaves nothing behind', async () => {
    const before = await stock(), orders = await Order.countDocuments(), c = await admin();
    const empty = (await c.get('/admin/performance')).body;
    const added = await addSamples('Sample-pass-1', '5284');
    expect(added.customers).toBe(15);
    await expect(addSamples('Sample-pass-1', '5284')).rejects.toThrow('already');
    const people = await User.find({ email: new RegExp(SAMPLE_DOMAIN) }).lean(), rows = await Order.find({ user: { $in: people.map((u) => u._id) } }).lean();
    expect(rows).toHaveLength(added.orders);
    expect(new Set(rows.map((o) => String(o.user))).size).toBe(15);
    for (const o of rows) {
      expect(o.subtotalCents).toBe(o.items.reduce((n, i) => n + i.quantity * i.priceCents, 0));
      expect(o.createdAt.getTime()).toBeGreaterThan(people.find((u) => String(u._id) === String(o.user))!.createdAt.getTime());
      expect(o.history.every((h, i) => h.at.getTime() <= Date.now() && (i === 0 || h.at >= o.history[i - 1]!.at))).toBe(true);
    }
    const all = await Product.find().lean();
    expect(all.every((p) => p.variants.every((v) => v.stock >= 0))).toBe(true);
    expect(all.find((p) => p.slug === 'musk-silk-oil')!.variants.every((v) => v.stock === 0)).toBe(true);

    // The charts must equal the orders, counted here in a second, independent way.
    const live = (await Order.find().lean()).filter((o) => o.status !== 'cancelled'), sum = (list: typeof live) => list.reduce((n, o) => n + o.totalCents, 0), local = (d: Date) => new Date(d.getTime() + 3 * 3_600_000);
    const year = local(new Date()).getUTCFullYear(), perf = (await c.get('/admin/performance')).body, old = (await c.get(`/admin/performance?year=${year - 1}`)).body;
    for (const [y, data] of [[year, perf], [year - 1, old]] as const) {
      const mineOf = (m: number) => live.filter((o) => local(o.createdAt).getUTCFullYear() === y && local(o.createdAt).getUTCMonth() === m);
      data.months.forEach((m: any, i: number) => { if (m) expect(m).toEqual({ revenueCents: sum(mineOf(i)), bottles: mineOf(i).reduce((n, o) => n + o.items.reduce((k, x) => k + x.quantity, 0), 0) }); else expect(mineOf(i)).toHaveLength(0); });
    }
    expect(perf.years).toEqual([year, year - 1]);
    expect(perf.before).toEqual(old.months[11]);
    const st = (await c.get('/admin/stats?days=365')).body, total = (list: any[], key = 'salesCents') => list.reduce((n, x) => n + x[key], 0);
    expect(total(st.byWeekday)).toBe(st.kpis.salesCents);
    expect(total(st.byPayment)).toBe(st.kpis.salesCents);
    expect(total(st.byWeekday, 'orders')).toBe(st.kpis.orders);
    expect(total(st.byFamily)).toBe(total(st.byBrand));
    expect(st.byBrand).toHaveLength(8);
    expect(st.byBrand.at(-1).name).toBe('Other brands');
    expect(st.money.receivedCents + st.money.waitingCents).toBe(st.kpis.salesCents);
    expect(st.topCustomers).toHaveLength(5);

    const gone = await removeSamples();
    expect(gone).toEqual(added);
    expect(await stock()).toEqual(before);
    expect(await Order.countDocuments()).toBe(orders);
    expect((await c.get('/admin/performance')).body.months).toEqual(empty.months);
  }, 90_000);
});
