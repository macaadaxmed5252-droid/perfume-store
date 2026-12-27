import { describe, expect, it } from 'vitest';
import { admin, buy, Client, product, shopper, useApi } from './helpers.ts';
useApi();
async function draft(c: Client, over: Record<string, unknown> = {}) {
  const [b, k] = await Promise.all([c.get('/admin/brands'), c.get('/admin/categories')]);
  return { name: 'Test No. 5', brandId: b.body.items[0].id, categoryId: k.body.items[0].id, description: 'A long enough description for this perfume.', gender: 'unisex', concentration: 'Parfum', family: 'Oud',
    notes: { top: ['Lemon'], heart: ['Rose'], base: ['Musk'] }, variants: [{ sizeMl: 50, priceCents: 5000, stock: 3 }], imageIds: [], art: { shape: 'tall', tint: '#aabbcc' }, isActive: true, isFeatured: false, ...over };
}
describe('roles', () => {
  it('keeps customers out of admin and admins out of shopping', async () => {
    const { c } = await shopper();
    for (const p of ['stats', 'products', 'orders', 'users', 'audit', 'reviews', 'brands']) { expect((await c.get(`/admin/${p}`)).status).toBe(403); expect((await new Client().get(`/admin/${p}`)).status).toBe(401); }
    expect((await (await admin()).get('/cart')).status).toBe(403);
  });
});
describe('products', () => {
  it.each([
    ['text price', { variants: [{ sizeMl: 50, priceCents: '5000', stock: 3 }] }, 'variants.0.priceCents'], ['fractional stock', { variants: [{ sizeMl: 50, priceCents: 5000, stock: 1.5 }] }, 'variants.0.stock'],
    ['negative stock', { variants: [{ sizeMl: 50, priceCents: 5000, stock: -1 }] }, 'variants.0.stock'], ['number as name', { name: 55 }, 'name'], ['digits-only name', { name: '5555' }, 'name'],
    ['digits in a note', { notes: { top: ['123'], heart: ['Rose'], base: ['Musk'] } }, 'notes.top.0'], ['missing brand', { brandId: 'f'.repeat(24) }, 'brandId'],
  ])('rejects %s', async (_n, over, field) => {
    const c = await admin(), r = await c.post('/admin/products', await draft(c, over));
    expect(r.status).toBe(422);
    expect(r.body.error.fields).toHaveProperty([field]);
  });
  it('creates, edits (keeping size ids), hides and deletes', async () => {
    const c = await admin(), body = await draft(c), id = (await c.post('/admin/products', body)).body.id;
    const p = (await c.get(`/admin/products/${id}`)).body.product;
    expect((await c.put(`/admin/products/${id}`, { ...body, variants: [{ id: p.variants[0].id, sizeMl: 50, priceCents: 6000, stock: 9 }], isActive: false, version: p.updatedAt })).status).toBe(200);
    const q = (await c.get(`/admin/products/${id}`)).body.product;
    expect(q.variants).toEqual([{ id: p.variants[0].id, sizeMl: 50, priceCents: 6000, stock: 9 }]);
    expect((await new Client().get(`/products/${p.slug}`)).status).toBe(404);
    expect((await c.del(`/admin/products/${id}`)).status).toBe(204);
  });
  it('does not overwrite stock sold while the form was open', async () => {
    const c = await admin(), s = await shopper(true), p = await product('hawd-cedar'), body = await draft(c, { variants: p.variants });
    expect((await buy(s, p)).status).toBe(201);
    expect((await c.put(`/admin/products/${p.id}`, { ...body, version: p.updatedAt })).body.error.code).toBe('CHANGED');
    expect((await c.put(`/admin/products/${p.id}`, body)).status).toBe(422);
    expect((await product('hawd-cedar')).variants[0]!.stock).toBe(p.variants[0]!.stock - 1);
  });
  it('protects brands in use and refuses duplicates', async () => {
    const c = await admin(), items = (await c.get('/admin/brands')).body.items;
    expect((await c.del(`/admin/brands/${items[0].id}`)).body.error.code).toBe('IN_USE');
    expect((await c.post('/admin/brands', { name: items[0].name.toUpperCase(), description: '' })).status).toBe(409);
  });
});
describe('users, stats and audit', () => {
  it('disables a user at once and cannot change itself', async () => {
    const c = await admin(), s = await shopper(), me = (await c.get('/auth/me')).body.user.id, id = (await s.c.get('/auth/me')).body.user.id;
    expect((await c.patch(`/admin/users/${me}`, { role: 'user' })).body.error.code).toBe('SELF');
    await c.patch(`/admin/users/${id}`, { isActive: false });
    expect((await s.c.get('/auth/me')).body.user).toBeNull();
    expect((await new Client().post('/auth/login', { email: s.email, password: 'Secret-pass-1' })).body.error.code).toBe('ACCOUNT_DISABLED');
  });
  it('forces a new password after an admin reset', async () => {
    const c = await admin(), s = await shopper(), id = (await s.c.get('/auth/me')).body.user.id;
    const { temporaryPassword } = (await c.post(`/admin/users/${id}/reset-password`)).body, u = new Client();
    expect((await u.post('/auth/login', { email: s.email, password: temporaryPassword })).body.user.mustChangePassword).toBe(true);
    expect((await u.get('/cart')).body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');
    await u.post('/auth/password', { currentPassword: temporaryPassword, newPassword: 'Fresh-pass-9' });
    expect((await u.get('/cart')).status).toBe(200);
  });
  it('counts sales without cancelled orders and records actions', async () => {
    const c = await admin(), s = await shopper(true), p = await product('noctis-absolu'), before = (await c.get('/admin/stats?days=7')).body;
    const kept = (await buy(s, p)).body.order, dropped = (await buy(s, p)).body.order;
    await c.patch(`/admin/orders/${dropped.id}/status`, { status: 'cancelled', note: 'Test' });
    const st = (await c.get('/admin/stats?days=7')).body;
    expect(st.daily).toHaveLength(7);
    expect(st.kpis).toMatchObject({ salesCents: before.kpis.salesCents + kept.totalCents, orders: before.kpis.orders + 1 });
    expect(st.daily.at(-1).salesCents).toBe(before.daily.at(-1).salesCents + kept.totalCents);
    expect(st.topProducts.find((x: any) => x.name === 'Noctis Absolu')).toMatchObject({ quantity: 1 });
    expect((await c.get('/admin/audit')).body.items[0]).toMatchObject({ action: 'Order cancelled', target: dropped.number });
    expect((await c.get(`/admin/orders?q=${kept.number}`)).body.items[0].customer.email).toBe(s.email);
    expect((await c.del(`/admin/products/${p.id}`)).body.error.code).toBe('HAS_ORDERS');
  });
});
