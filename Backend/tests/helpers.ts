import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { afterAll, beforeAll, expect } from 'vitest';
import { createApp } from '../src/app.ts';
import { connect } from '../src/db.ts';
import { seed } from '../src/seed/seed.ts';
import type { Product } from '../src/shared/types.ts';

export const JWT_SECRET = 'test-secret-'.repeat(4);
export const ADMIN = { name: 'Store Admin', email: 'admin@example.com', password: 'Admin-pass-1' };
let base = '', server: Server;
export function useApi() {
  beforeAll(async () => {
    await connect({ mongoUri: process.env['TEST_MONGODB_URI']!, dbName: `t_${randomUUID().slice(0, 8)}` });
    await seed(ADMIN);
    server = createApp({ production: false, origins: ['http://localhost:5173'], jwtSecret: JWT_SECRET }, { limits: false }).listen(0);
    await new Promise((r) => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  });
  afterAll(async () => { server?.close(); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
}
export class Client {
  cookie = '';
  async call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const binary = body instanceof Uint8Array;
    const res = await fetch(base + path, {
      method, headers: { 'x-requested-with': 'fragrance-web', ...(this.cookie && { cookie: this.cookie }), ...(body !== undefined && !binary && { 'content-type': 'application/json' }), ...headers },
      ...(body !== undefined && { body: binary ? (body as BodyInit) : JSON.stringify(body) }),
    });
    const set = res.headers.getSetCookie().at(-1);
    if (set) this.cookie = set.split(';')[0]!;
    const text = await res.text();
    let json: any = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = text; }
    return { status: res.status, body: json, headers: res.headers };
  }
  get = (p: string) => this.call('GET', p);
  post = (p: string, b: unknown = {}) => this.call('POST', p, b);
  put = (p: string, b: unknown = {}) => this.call('PUT', p, b);
  patch = (p: string, b: unknown) => this.call('PATCH', p, b);
  del = (p: string) => this.call('DELETE', p);
}
let n = 0;
export const ADDRESS = { label: 'Home', fullName: 'Hodan Ali', phone: '+252612345678', city: 'Mogadishu', district: 'Hodan', street: 'Maka Street 12', notes: '', isDefault: true };
export async function shopper(ready = false) {
  const c = new Client(), email = `user${++n}@example.com`;
  expect((await c.post('/auth/register', { name: 'Hodan Ali', email, password: 'Secret-pass-1' })).status).toBe(201);
  let addressId = '';
  if (ready) {
    expect((await c.put('/account/pin', { password: 'Secret-pass-1', pin: '4826' })).status).toBe(200);
    addressId = (await c.post('/account/addresses', ADDRESS)).body.user.addresses[0].id;
  }
  return { c, email, addressId };
}
export async function admin() {
  const c = new Client();
  expect((await c.post('/auth/login', { email: ADMIN.email, password: ADMIN.password })).status).toBe(200);
  return c;
}
export const product = async (slug: string): Promise<Product> => (await new Client().get(`/products/${slug}`)).body.product;
export async function buy(s: Awaited<ReturnType<typeof shopper>>, p: Product, quantity = 1, over: Record<string, unknown> = {}) {
  const added = await s.c.post('/cart/items', { productId: p.id, variantId: p.variants[0]!.id, quantity });
  expect(added.status).toBe(200);
  return s.c.post('/orders', { addressId: s.addressId, payment: { method: 'cod' }, pin: '4826', expectedTotalCents: added.body.totalCents, idempotencyKey: randomUUID(), ...over });
}
