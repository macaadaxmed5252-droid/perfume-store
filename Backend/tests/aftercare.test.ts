import { describe, expect, it } from 'vitest';
import { Order } from '../src/models/index.ts';
import { LATE_MINUTES } from '../src/shared/schemas.ts';
import { admin, buy, Client, product, shopper, useApi } from './helpers.ts';
useApi();
const move = async (a: Client, id: string, ...steps: string[]) => { for (const status of steps) expect((await a.patch(`/admin/orders/${id}/status`, { status, note: '' })).status).toBe(200); };

describe('notifications', () => {
  it('tells the customer about every step, once, and only that customer', async () => {
    const s = await shopper(true), other = await shopper(), a = await admin(), order = (await buy(s, await product('black-fig'))).body.order;
    expect((await s.c.get('/notifications/unread')).body).toEqual({ count: 0, latest: null });
    await move(a, order.id, 'confirmed', 'packed', 'shipped', 'delivered');
    expect((await a.patch(`/admin/orders/${order.id}/status`, { status: 'delivered', note: '' })).status).toBe(409);
    const { items } = (await s.c.get('/notifications')).body;
    expect(items.map((n: any) => n.title)).toEqual(['Your order has arrived', 'Your order is on its way', 'Your order is ready', 'Your order is confirmed']);
    expect(items.every((n: any) => n.link === `/account/orders/${order.id}` && n.text.includes(order.number) && !n.isRead)).toBe(true);
    // Reading up to the second one leaves the newest unread, and nobody else can touch it.
    await other.c.post('/notifications/read', { upTo: items[0].id });
    await s.c.post('/notifications/read', { upTo: items[1].id });
    expect((await s.c.get('/notifications/unread')).body).toMatchObject({ count: 1, latest: { id: items[0].id } });
    expect((await other.c.get('/notifications')).body.total).toBe(0);
  });
  it('passes on the note, and stays quiet when the customer cancels', async () => {
    const s = await shopper(true), a = await admin(), p = await product('velvet-iris');
    const mine = (await buy(s, p)).body.order, theirs = (await buy(s, p)).body.order;
    await s.c.post(`/orders/${mine.id}/cancel`, { reason: 'Changed my mind' });
    expect((await s.c.get('/notifications')).body.total).toBe(0);
    await a.patch(`/admin/orders/${theirs.id}/status`, { status: 'cancelled', note: 'The bottle was broken' });
    const [n] = (await s.c.get('/notifications')).body.items;
    expect(n.title).toBe('Your order was cancelled');
    expect(n.text).toContain('You will not be charged. Note from the store: The bottle was broken');
  });
  it('is for signed-in customers only', async () => {
    const a = await admin();
    for (const p of ['/notifications', '/notifications/unread', '/help', '/my-reviews']) { expect((await new Client().get(p)).status).toBe(401); expect((await a.get(p)).status).toBe(403); }
    expect((await (await shopper()).c.post('/notifications/read', { upTo: { $gt: '' } })).status).toBe(422);
  });
});

describe('my reviews', () => {
  it('lists a perfume after delivery and accepts stars alone', async () => {
    const s = await shopper(true), a = await admin(), p = await product('hawd-cedar'), first = (await buy(s, p)).body.order, again = (await buy(s, p)).body.order;
    expect((await s.c.get('/my-reviews')).body).toEqual({ waiting: [], done: [], onTheWay: 2 });
    await move(a, first.id, 'confirmed', 'packed', 'shipped', 'delivered'); await move(a, again.id, 'confirmed', 'packed', 'shipped', 'delivered');
    const before = (await s.c.get('/my-reviews')).body;
    expect(before).toMatchObject({ onTheWay: 0, done: [], waiting: [{ productId: p.id, name: p.name }] });
    expect(before.waiting).toHaveLength(1);
    expect((await s.c.post(`/products/${p.id}/reviews`, { rating: 5, title: '555', comment: '' })).status).toBe(422);
    expect((await s.c.post(`/products/${p.id}/reviews`, { title: 'Nice', comment: '' })).status).toBe(422);
    expect((await s.c.post(`/products/${p.id}/reviews`, { rating: 5 })).status).toBe(201);
    expect((await s.c.get('/my-reviews')).body).toMatchObject({ waiting: [], done: [{ rating: 5, product: { slug: 'hawd-cedar' } }] });
    const review = (await a.get('/admin/reviews')).body.items[0];
    expect((await a.del(`/admin/reviews/${review.id}`)).status).toBe(204);
    expect((await a.get('/admin/audit')).body.items[0]).toMatchObject({ action: 'Deleted review', target: '5 of 5 stars' });
  });
});

describe('new orders', () => {
  it('announces the newest, and calls it late only while nobody answered', async () => {
    const s = await shopper(true), a = await admin(), p = await product('soft-orris'), start = (await a.get('/admin/waiting')).body;
    const old = (await buy(s, p)).body.order, fresh = (await buy(s, p)).body.order;
    expect((await a.get('/admin/waiting')).body).toMatchObject({ orders: start.orders + 2, late: start.late, newest: { id: fresh.id, number: fresh.number } });
    const age = (min: number) => Order.collection.updateOne({ number: old.number }, { $set: { createdAt: new Date(Date.now() - min * 60_000) } });
    await age(LATE_MINUTES - 1);
    expect((await a.get('/admin/waiting')).body.late).toBe(start.late);
    await age(LATE_MINUTES + 1);
    expect((await a.get('/admin/waiting')).body.late).toBe(start.late + 1);
    const late = (await a.get('/admin/orders?late=1')).body.items.map((o: any) => o.id);
    expect(late).toContain(old.id);
    expect(late).not.toContain(fresh.id);
    expect((await a.get('/admin/orders')).body.items[0].id).toBe(fresh.id);
    await move(a, old.id, 'confirmed');
    expect((await a.get('/admin/waiting')).body.late).toBe(start.late);
  });
});

describe('help', () => {
  it('carries a complaint to the store and the answer back', async () => {
    const s = await shopper(true), a = await admin(), order = (await buy(s, await product('white-oud'))).body.order, start = (await a.get('/admin/waiting')).body;
    const { id } = (await s.c.post('/help', { topic: 'Damaged or wrong perfume', orderId: order.id, message: 'The cap is broken.' })).body;
    expect((await a.get('/admin/waiting')).body).toMatchObject({ orders: start.orders, help: start.help + 1 });
    expect((await a.get('/admin/help?status=open')).body.items[0]).toMatchObject({ id, customer: { email: s.email }, order: { number: order.number } });
    const answered = await a.post(`/admin/help/${id}/messages`, { message: 'We will send a new one.', solved: true });
    expect(answered.body.help).toMatchObject({ status: 'solved', messages: [{ from: 'customer' }, { from: 'store', text: 'We will send a new one.' }] });
    expect((await s.c.get('/notifications/unread')).body.latest).toMatchObject({ kind: 'help', link: `/account/help/${id}` });
    const back = (await s.c.post(`/help/${id}/messages`, { message: 'Thank you so much.' })).body.help;
    expect(back).toMatchObject({ status: 'open' });
    expect(back.customer).toBeUndefined();
    expect((await a.patch(`/admin/help/${id}`, { status: 'solved' })).body.help.status).toBe('solved');
  });
  it('keeps requests and orders private and refuses bad input', async () => {
    const s = await shopper(true), other = await shopper(), order = (await buy(s, await product('coral-drift'))).body.order;
    const { id } = (await s.c.post('/help', { topic: 'Something else', message: 'I have a question.' })).body;
    expect((await other.c.get(`/help/${id}`)).status).toBe(404);
    expect((await other.c.post(`/help/${id}/messages`, { message: 'Let me in please' })).status).toBe(404);
    expect((await other.c.get('/help')).body.total).toBe(0);
    expect((await other.c.post('/help', { topic: 'Something else', orderId: order.id, message: 'Whose order is this?' })).status).toBe(404);
    expect((await s.c.get(`/admin/help/${id}`)).status).toBe(403);
    for (const bad of [{ topic: 'Hack', message: 'Hello there' }, { topic: 'Something else', message: '12345678' }, { topic: 'Something else', message: 'Hello there', status: 'solved' }]) expect((await s.c.post('/help', bad)).status).toBe(422);
  });
  it('stops a conversation at its limit', async () => {
    const { c } = await shopper(), { id } = (await c.post('/help', { topic: 'Something else', message: 'Message one' })).body;
    for (let i = 2; i < 60; i++) await c.post(`/help/${id}/messages`, { message: `Message ${i}` });
    const last = await Promise.all([1, 2, 3].map(() => c.post(`/help/${id}/messages`, { message: 'Last one' })));
    expect(last.map((r) => r.status).sort()).toEqual([200, 409, 409]);
  });
});
