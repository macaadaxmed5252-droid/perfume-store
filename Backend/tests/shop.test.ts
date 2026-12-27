import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Product as ProductModel } from '../src/models/index.ts';
import { admin, buy, Client, product, shopper, useApi } from './helpers.ts';
useApi();

describe('catalog', () => {
  const guest = new Client();
  it('lists, filters, sorts and pages', async () => {
    const all = (await guest.get('/products')).body;
    // 59 in the catalogue; the three without a photo stay hidden.
    expect(all).toMatchObject({ total: 56, pages: 5 });
    expect((await guest.get('/products?q=Baccarat%20Rouge')).body.total).toBe(0);
    const men = (await guest.get('/products?gender=men&sort=price_asc')).body.items;
    expect(men.every((p: any) => p.gender === 'men')).toBe(true);
    const low = men.map((p: any) => Math.min(...p.variants.map((v: any) => v.priceCents)));
    expect(low).toEqual([...low].sort((a, b) => a - b));
    expect((await guest.get('/products?q=frankincense')).body.total).toBe(4);
    expect((await guest.get('/products?brand=beeyo-heritage')).body.total).toBe(6);
    expect((await guest.get('/products?min=80&max=120')).body.items.every((p: any) => p.variants[0].priceCents >= 8000)).toBe(true);
  });
  it('sells designer perfumes in their own sizes and credits the photos that need it', async () => {
    const p = (await guest.get('/products?q=sauvage')).body.items[0];
    expect(p).toMatchObject({ name: 'Sauvage', gender: 'men', brand: { name: 'Dior' } });
    expect(p.variants.map((v: any) => [v.sizeMl, v.priceCents])).toEqual([[60, 10_500], [100, 14_200]]);
    expect(p.images).toHaveLength(1);
    const about = async (slug: string) => (await guest.get(`/products/${slug}`)).body.product.description as string;
    expect(await about('paradoxe')).toContain('CC BY-SA 4.0');
    expect(await about('terre-d-hermes')).not.toMatch(/Photo:/);
    expect(await about('aventus')).toContain('CC BY 2.0');
    expect(await about('le-male')).toContain('CC BY-SA 4.0');
  });
  it.each([
    ['Dior Sauvage Eau de Toilette', 'sauvage'], ['Bleu de Chanel Eau de Parfum', 'bleu-de-chanel'], ['Creed Aventus', 'aventus'], ["terre d'hermes", 'terre-d-hermes'], ['Terre d’Hermès Eau de Toilette', 'terre-d-hermes'],
    ['Dior Homme Intense', 'dior-homme-intense'], ['Tom Ford Ombre Leather', 'ombre-leather'], ['Jean Paul Gaultier Le Male', 'le-male'], ['Emporio Armani Stronger With You Intensely', 'stronger-with-you-intensely'],
    ['Versace  Eros', 'eros'], ['Lancôme La Vie Est Belle Eau de Parfum', 'la-vie-est-belle'], ['Yves Saint Laurent Libre', 'libre'], ['Yves Saint Laurent Black Opium', 'black-opium'], ['Prada Paradoxe', 'paradoxe'],
    ['Carolina Herrera Good Girl', 'good-girl'], ['Chanel Coco Mademoiselle', 'coco-mademoiselle'], ['Chanel No. 5', 'no-5'], ['Dior Miss Dior', 'miss-dior'], ['Oud Satin Mood', 'oud-satin-mood'], ['Lattafa Oud for Glory', 'oud-for-glory'], ['Al Haramain Amber Oud', 'amber-oud-bleu-edition'],
  ])('finds "%s" by brand and name together', async (q, slug) => {
    expect((await guest.get(`/products?q=${encodeURIComponent(q)}`)).body.items.map((p: any) => p.slug)).toEqual([slug]);
  });
  it('needs every word to match', async () => { expect((await guest.get('/products?q=Dior%20Aventus')).body.total).toBe(0); });
  it.each(['q=.*', 'q=%28'])('treats %s as plain text', async (q) => { expect((await guest.get(`/products?${q}`)).body.total).toBe(0); });
  it.each(['page=abc', 'page=0', 'min=ten', 'min=90&max=10', 'gender=robot', 'evil=1', 'q[$ne]=x', 'q=a&q=b'])('refuses ?%s', async (q) => { expect((await guest.get(`/products?${q}`)).status).toBe(422); });
});

describe('bag', () => {
  it('previews for guests, merges after sign-in, and checks quantity types', async () => {
    const p = await product('velvet-iris'), line = { productId: p.id, variantId: p.variants[0]!.id, quantity: 2 };
    expect((await new Client().post('/cart/preview', { items: [line] })).body.subtotalCents).toBe(p.variants[0]!.priceCents * 2);
    expect((await new Client().get('/cart')).status).toBe(401);
    const { c } = await shopper();
    await c.post('/cart/merge', { items: [line] });
    expect((await c.post('/cart/merge', { items: [line] })).body.count).toBe(2);
    for (const quantity of ['2', 1.5, 0, -1, 11]) expect((await c.post('/cart/items', { ...line, quantity })).status).toBe(422);
    expect((await c.post('/cart/items', { ...line, quantity: 9 })).body.error.code).toBe('QUANTITY_LIMIT');
    expect((await c.put(`/cart/items/${p.id}/${line.variantId}`, { quantity: 5 })).body.count).toBe(5);
    expect((await c.del(`/cart/items/${p.id}/${line.variantId}`)).body.count).toBe(0);
  });
  it('keeps every item when several are added at once', async () => {
    const { c } = await shopper();
    const items = await Promise.all(['velvet-iris', 'black-fig', 'white-oud'].map(product));
    const rs = await Promise.all(items.map((p) => c.post('/cart/items', { productId: p.id, variantId: p.variants[0]!.id, quantity: 1 })));
    expect(rs.map((r) => r.status)).toEqual([200, 200, 200]);
    expect((await c.get('/cart')).body.count).toBe(3);
  });
  it('stores a wishlist once per perfume', async () => {
    const { c } = await shopper(), p = await product('black-fig');
    await c.put(`/wishlist/${p.id}`); await c.put(`/wishlist/${p.id}`);
    expect((await c.get('/wishlist')).body.items).toHaveLength(1);
  });
});

describe('orders', () => {
  it('requires a PIN, then lowers stock and empties the bag', async () => {
    const p = await product('tidal-salt');
    const bare = await shopper();
    bare.addressId = 'a'.repeat(24);
    expect((await buy(bare, p)).body.error.code).toBe('PIN_REQUIRED');
    const s = await shopper(true), r = await buy(s, p, 2);
    expect(r.status).toBe(201);
    expect(r.body.order).toMatchObject({ status: 'placed', payment: { method: 'cod', status: 'pending' } });
    expect((await product('tidal-salt')).variants[0]!.stock).toBe(p.variants[0]!.stock - 2);
    expect((await s.c.get('/cart')).body.count).toBe(0);
    const other = await shopper();
    expect((await other.c.get(`/orders/${r.body.order.id}`)).status).toBe(404);
  });
  it('locks the PIN after 5 wrong tries, even in parallel', async () => {
    const s = await shopper(true), p = await product('soft-orris');
    await buy(s, p, 1, { pin: '0001' });
    const body = () => ({ addressId: s.addressId, payment: { method: 'cod' }, pin: '0001', expectedTotalCents: 1, idempotencyKey: randomUUID() });
    const rs = await Promise.all(Array.from({ length: 8 }, () => s.c.post('/orders', body())));
    expect(rs.filter((r) => r.body.error.code === 'PIN_WRONG')).toHaveLength(3);
    expect((await s.c.post('/orders', { ...body(), pin: '4826' })).body.error.code).toBe('PIN_LOCKED');
  });
  it('creates one order for a double click', async () => {
    const s = await shopper(true), p = await product('coral-drift'), key = randomUUID();
    const total = (await s.c.post('/cart/items', { productId: p.id, variantId: p.variants[0]!.id, quantity: 1 })).body.totalCents;
    const body = { addressId: s.addressId, payment: { method: 'cod' }, pin: '4826', expectedTotalCents: total, idempotencyKey: key };
    const rs = await Promise.all([1, 2, 3].map(() => s.c.post('/orders', body)));
    expect(new Set(rs.map((r) => r.body.order?.id)).size).toBe(1);
    expect((await product('coral-drift')).variants[0]!.stock).toBe(p.variants[0]!.stock - 1);
  });
  it('never sells the last bottle twice', async () => {
    const p = await product('amber-royale');
    await ProductModel.updateOne({ _id: p.id, 'variants._id': p.variants[0]!.id }, { $set: { 'variants.$.stock': 1 } });
    const [a, b] = await Promise.all([shopper(true), shopper(true)]);
    const rs = await Promise.all([buy(a, p), buy(b, p)]);
    expect(rs.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await product('amber-royale')).variants[0]!.stock).toBe(0);
  });
  it('refuses a stale total and a declined test payment without touching stock', async () => {
    const s = await shopper(true), p = await product('white-oud');
    expect((await buy(s, p, 1, { expectedTotalCents: 5 })).body.error.code).toBe('PRICE_CHANGED');
    await s.c.del(`/cart/items/${p.id}/${p.variants[0]!.id}`);
    expect((await buy(s, p, 1, { payment: { method: 'mobile_money_test', provider: 'EVC Plus', phone: '+252612340000' } })).status).toBe(402);
    expect((await product('white-oud')).variants[0]!.stock).toBe(p.variants[0]!.stock);
    await s.c.del(`/cart/items/${p.id}/${p.variants[0]!.id}`);
    const paid = await buy(s, p, 1, { payment: { method: 'mobile_money_test', provider: 'EVC Plus', phone: '+252612345678' } });
    expect(paid.body.order.payment.reference).toMatch(/^TEST-/);
    const cancelled = await s.c.post(`/orders/${paid.body.order.id}/cancel`, { reason: 'Changed my mind' });
    expect(cancelled.body.order).toMatchObject({ status: 'cancelled', payment: { status: 'refunded' } });
    expect((await product('white-oud')).variants[0]!.stock).toBe(p.variants[0]!.stock);
  });
  it('tracks step by step and unlocks one review after delivery', async () => {
    const s = await shopper(true), a = await admin(), p = await product('beeyo-sacra');
    const id = (await buy(s, p)).body.order.id, review = { rating: 4, title: 'Lovely scent', comment: 'It stays on all day long.' };
    expect((await s.c.post(`/products/${p.id}/reviews`, review)).status).toBe(403);
    expect((await a.patch(`/admin/orders/${id}/status`, { status: 'delivered', note: '' })).body.error.code).toBe('INVALID_STATUS');
    for (const status of ['confirmed', 'packed', 'shipped', 'delivered']) expect((await a.patch(`/admin/orders/${id}/status`, { status, note: '' })).status).toBe(200);
    const order = (await s.c.get(`/orders/${id}`)).body.order;
    expect(order.history.map((h: any) => h.status)).toEqual(['placed', 'confirmed', 'packed', 'shipped', 'delivered']);
    expect(order.payment.status).toBe('paid');
    expect((await s.c.post(`/orders/${id}/cancel`, { reason: 'Too late now' })).status).toBe(409);
    expect((await s.c.post(`/products/${p.id}/reviews`, { ...review, rating: '4' })).status).toBe(422);
    expect((await s.c.post(`/products/${p.id}/reviews`, review)).status).toBe(201);
    expect((await s.c.post(`/products/${p.id}/reviews`, review)).status).toBe(409);
    expect(await product('beeyo-sacra')).toMatchObject({ ratingAvg: 4, ratingCount: 1 });
  });
});

describe('recently viewed', () => {
  it('keeps the newest first, once each, at most 12, and only for real perfumes', async () => {
    const { c } = await shopper(), all = (await c.get('/products?sort=newest')).body.items.concat((await c.get('/products?sort=newest&page=2')).body.items).map((p: any) => p.id);
    for (const id of all.slice(0, 14)) expect((await c.post('/recent', { ids: [id] })).status).toBe(204);
    await c.post('/recent', { ids: [all[5], 'a'.repeat(24)] });
    const ids = (await c.get('/recent')).body.items.map((p: any) => p.id);
    expect(ids).toHaveLength(12);
    expect(ids.slice(0, 3)).toEqual([all[5], all[13], all[12]]);
    expect(new Set(ids).size).toBe(12);
    expect((await c.post('/recent', { ids: ['$ne'] })).status).toBe(422);
    await c.del('/recent');
    expect((await c.get('/recent')).body.items).toEqual([]);
  });
  it('returns guest perfumes in the order asked', async () => {
    const [a, b] = await Promise.all(['black-fig', 'white-oud'].map(product)), g = new Client();
    expect((await g.get(`/products-by-id?ids=${b!.id},${a!.id}`)).body.items.map((p: any) => p.slug)).toEqual(['white-oud', 'black-fig']);
    expect((await g.get('/products-by-id?ids=abc')).status).toBe(422);
  });
});
