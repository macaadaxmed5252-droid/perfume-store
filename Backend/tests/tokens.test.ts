import { SignJWT } from 'jose';
import { expect, it } from 'vitest';
import { loadConfig } from '../src/config.ts';
import { User } from '../src/models/index.ts';
import { ADMIN, Client, JWT_SECRET, shopper, useApi } from './helpers.ts';

useApi();
const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
const parts = (c: Client) => c.cookie.slice(4).split('.') as [string, string, string];
const claims = (c: Client) => JSON.parse(Buffer.from(parts(c)[1], 'base64url').toString());
const as = (token: string) => { const c = new Client(); c.cookie = `sid=${token}`; return c; };
const who = async (c: Client) => (await c.get('/auth/me')).body.user;
const ADMIN_PATHS = ['/admin/orders', '/admin/users', '/admin/products', '/admin/audit', '/admin/stats'];
const login = async () => { const c = new Client(); await c.post('/auth/login', { email: ADMIN.email, password: ADMIN.password }); return c; };

it('gives each account its own signed token; an admin token expires sooner', async () => {
  const { c } = await shopper(), admin = await login(), u = claims(c), a = claims(admin);
  expect([u.role, u.exp - u.iat, a.role, a.exp - a.iat]).toEqual(['user', 7 * 86400, 'admin', 8 * 3600]);
  expect(u.sub).not.toBe(a.sub);
  expect(Object.keys(u).sort()).toEqual(['aud', 'exp', 'iat', 'iss', 'role', 'sid', 'sub']);
});
it('opens admin data only with an admin token', async () => {
  const { c } = await shopper(), admin = await login();
  for (const p of ADMIN_PATHS) {
    expect((await new Client().get(p)).status, p).toBe(401);
    expect((await c.get(p)).status, p).toBe(403);
    expect((await admin.get(p)).status, p).toBe(200);
  }
});
it('refuses edited, unsigned, foreign-key and expired tokens', async () => {
  const { c } = await shopper(), [head, , sign] = parts(c), mine = claims(c), key = new TextEncoder().encode(JWT_SECRET);
  const make = (body: Record<string, unknown>, k = key, exp: number = mine.exp, aud = 'udgoon-store') => new SignJWT(body).setProtectedHeader({ alg: 'HS256' }).setSubject(mine.sub).setIssuer('udgoon-api').setAudience(aud).setIssuedAt().setExpirationTime(exp).sign(k);
  const body = { role: mine.role, sid: mine.sid };
  expect(await who(as(await make(body)))).not.toBeNull();
  expect(await who(as(`${head}.${b64({ ...mine, role: 'admin' })}.${sign}`))).toBeNull();
  expect(await who(as(`${b64({ alg: 'none' })}.${b64({ ...mine, role: 'admin' })}.`))).toBeNull();
  expect(await who(as(await make({ ...body, role: 'admin' }, new TextEncoder().encode('other-secret'.repeat(4)))))).toBeNull();
  expect(await who(as(await make(body, key, Math.floor(Date.now() / 1000) - 5)))).toBeNull();
  expect(await who(as(await make(body, key, mine.exp, 'another-site')))).toBeNull();
  expect(await who(as(await make({ ...body, role: 'admin' })))).toBeNull();
});
it('stops working the moment the account is disabled or signs out', async () => {
  const { c } = await shopper(), id = claims(c).sub, copy = as(parts(c).join('.'));
  await User.updateOne({ _id: id }, { isActive: false });
  expect(await who(copy)).toBeNull();
  await User.updateOne({ _id: id }, { isActive: true });
  expect(await who(copy)).not.toBeNull();
  await c.post('/auth/logout');
  expect(await who(copy)).toBeNull();
});
it('does not start without a strong secret', () => {
  expect(() => loadConfig({ MONGODB_URI: 'mongodb://x' })).toThrow('JWT_SECRET');
  expect(() => loadConfig({ MONGODB_URI: 'mongodb://x', JWT_SECRET: 'short' })).toThrow('JWT_SECRET');
});
