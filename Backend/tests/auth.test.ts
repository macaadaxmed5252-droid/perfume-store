import { describe, expect, it } from 'vitest';
import { ADDRESS, Client, shopper, useApi } from './helpers.ts';
useApi();
const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));

describe('strict types', () => {
  const ok = { name: 'Hodan Ali', email: 'a@example.com', password: 'Secret-pass-1' };
  it.each([
    ['number as name', { ...ok, name: 12345 }, 'name'], ['digits in name', { ...ok, name: 'Hodan 123' }, 'name'], ['markup in name', { ...ok, name: '<b>Ali</b>' }, 'name'],
    ['object as email (NoSQL injection)', { ...ok, email: { $gt: '' } }, 'email'], ['bad email', { ...ok, email: 'nope' }, 'email'],
    ['short password', { ...ok, password: 'Aa1!aaa' }, 'password'], ['password without a capital', { ...ok, password: 'secret-pass-1' }, 'password'], ['password without a small letter', { ...ok, password: 'SECRET-PASS-1' }, 'password'],
    ['password without a number', { ...ok, password: 'Secret-pass' }, 'password'], ['password without a symbol', { ...ok, password: 'SecretPass1' }, 'password'], ['extra field', { ...ok, role: 'admin' }, 'role'],
  ])('rejects %s', async (_n, body, field) => {
    const r = await new Client().post('/auth/register', body);
    expect(r.status).toBe(422);
    expect(r.body.error.fields).toHaveProperty(field);
  });
  it('rejects letters in a phone and digits in a city', async () => {
    const { c } = await shopper();
    const r = await c.post('/account/addresses', { ...ADDRESS, phone: '+25261abc', city: '12345' });
    expect(Object.keys(r.body.error.fields).sort()).toEqual(['city', 'phone']);
  });
  it('rejects broken JSON and an unknown path cleanly', async () => {
    expect((await new Client().get('/nope')).status).toBe(401);
    expect((await new Client().get('/products/%E0%A4%A')).status).toBe(400);
  });
});

describe('sessions', () => {
  it('registers, signs out and signs in; the cookie is HttpOnly', async () => {
    const c = new Client();
    const r = await c.post('/auth/register', { name: 'Ayaan Nur', email: 'AYAAN@example.com', password: 'Secret-pass-1' });
    expect(r.body.user).toMatchObject({ email: 'ayaan@example.com', role: 'user', hasPin: false });
    expect(JSON.stringify(r.body)).not.toMatch(/hash/i);
    expect(r.headers.get('set-cookie')).toMatch(/HttpOnly.*SameSite=Lax/i);
    const old = c.cookie;
    expect((await c.post('/auth/logout')).status).toBe(204);
    c.cookie = old;
    expect((await c.get('/auth/me')).body.user).toBeNull();
    expect((await c.post('/auth/login', { email: 'ayaan@example.com', password: 'Secret-pass-1' })).status).toBe(200);
  });
  it('refuses a duplicate email', async () => {
    const { email } = await shopper();
    expect((await new Client().post('/auth/register', { name: 'Other Person', email, password: 'Secret-pass-1' })).status).toBe(409);
  });
  it('locks after 8 wrong passwords, even sent in parallel', async () => {
    const { email } = await shopper();
    const all = await Promise.all(Array.from({ length: 12 }, () => new Client().post('/auth/login', { email, password: 'wrong-1' })));
    expect(all.filter((r) => r.status === 401)).toHaveLength(8);
    expect((await new Client().post('/auth/login', { email, password: 'Secret-pass-1' })).body.error.code).toBe('ACCOUNT_LOCKED');
  });
  it('changing the password ends other sessions', async () => {
    const { c, email } = await shopper();
    const other = new Client();
    await other.post('/auth/login', { email, password: 'Secret-pass-1' });
    expect((await c.post('/auth/password', { currentPassword: 'bad', newPassword: 'Newer-pass-2' })).status).toBe(403);
    expect((await c.post('/auth/password', { currentPassword: 'Secret-pass-1', newPassword: 'Newer-pass-2' })).status).toBe(200);
    expect((await other.get('/auth/me')).body.user).toBeNull();
    expect((await c.get('/auth/me')).body.user.email).toBe(email);
  });
  it('blocks cross-site writes', async () => {
    const { c } = await shopper();
    expect((await c.call('POST', '/auth/logout', {}, { 'x-requested-with': '' })).body.error.code).toBe('CSRF');
    expect((await c.call('POST', '/auth/logout', {}, { origin: 'https://evil.example' })).body.error.code).toBe('CSRF');
  });
});

describe('account', () => {
  it('needs the password to set a PIN and refuses weak PINs', async () => {
    const { c } = await shopper();
    expect((await c.put('/account/pin', { password: 'bad', pin: '4826' })).status).toBe(403);
    for (const pin of ['1234', '7777', '9876', '12a4', 4826]) expect((await c.put('/account/pin', { password: 'Secret-pass-1', pin })).status).toBe(422);
    expect((await c.put('/account/pin', { password: 'Secret-pass-1', pin: '4826' })).body.user.hasPin).toBe(true);
  });
  it('keeps exactly one default address', async () => {
    const { c } = await shopper();
    await c.post('/account/addresses', ADDRESS);
    const two = (await c.post('/account/addresses', { ...ADDRESS, label: 'Work' })).body.user.addresses;
    expect(two.map((a: any) => a.isDefault)).toEqual([false, true]);
    expect((await c.del(`/account/addresses/${two[1].id}`)).body.user.addresses[0].isDefault).toBe(true);
  });
  it('accepts a real image, refuses a disguised file, and replaces the old avatar', async () => {
    const { c } = await shopper();
    const up = (b: Uint8Array) => c.call('PUT', '/account/avatar', b, { 'content-type': 'image/png' });
    expect((await up(Uint8Array.from(Buffer.from('<script>alert(1)</script>')))).body.error.code).toBe('INVALID_IMAGE');
    expect((await up(new Uint8Array(1_100_000))).status).toBe(413);
    const first = (await up(png)).body.user.avatarUrl.replace('/api', '');
    const shown = await c.get(first);
    expect(shown.headers.get('content-type')).toBe('image/png');
    await up(png);
    expect((await c.get(first)).status).toBe(404);
  });
});
