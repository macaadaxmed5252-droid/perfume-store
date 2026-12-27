import { createHash } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { loadConfig } from '../src/config.ts';
import { Image } from '../src/models/index.ts';
import { configureImages } from '../src/services/images.ts';
import { Client, useApi } from './helpers.ts';

useApi();
const real = globalThis.fetch, calls: { url: string; form: FormData }[] = [];
let answer = 200;
beforeAll(() => configureImages({ cloud: 'demo', key: '123', secret: 'shh' }));
afterAll(() => configureImages(undefined));
beforeEach(() => {
  calls.length = 0; answer = 200;
  vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
    if (!String(url).startsWith('https://')) return real(url, init);
    calls.push({ url: String(url), form: init!.body as FormData });
    return new Response('{}', { status: answer });
  });
});
afterEach(() => { vi.unstubAllGlobals(); });
const png = Uint8Array.from(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]));
const up = (c: Client) => c.call('PUT', '/account/avatar', png, { 'content-type': 'image/png' });
const register = async (email: string) => { const c = new Client(); expect((await c.post('/auth/register', { name: 'Hodan Ali', email, password: 'Secret-pass-1' })).status).toBeLessThan(300); return c; };

it('sends the photo to Cloudinary, keeps only its id, and removes the replaced one', async () => {
  const c = await register('cloud1@example.com');
  expect((await up(c)).status).toBeLessThan(300);
  const { url, form } = calls[0]!, id = String(form.get('public_id'));
  expect(url).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');
  expect(form.get('signature')).toBe(createHash('sha1').update(`public_id=${id}&timestamp=${form.get('timestamp')}shh`).digest('hex'));
  expect([...form.values()]).not.toContain('shh');
  const image = (await Image.findById(id.replace('udgoon/', '')))!;
  expect(image.data).toBeUndefined();
  expect(JSON.stringify((await c.get('/auth/me')).body)).toContain(`https://res.cloudinary.com/demo/image/upload/c_limit,w_1000,f_auto,q_auto/${id}`);
  await up(c);
  expect(calls.map((x) => x.url.split('/').at(-1))).toEqual(['upload', 'upload', 'destroy']);
  expect(calls[2]!.form.get('public_id')).toBe(id);
});
it('keeps the old photo when Cloudinary fails', async () => {
  const c = await register('cloud2@example.com');
  await up(c);
  const before = (await c.get('/auth/me')).body, count = await Image.countDocuments();
  answer = 500;
  expect((await up(c)).body.error.code).toBe('IMAGE_UPLOAD');
  expect((await c.get('/auth/me')).body).toEqual(before);
  expect(await Image.countDocuments()).toBe(count);
});
it('refuses half a Cloudinary setup', () => {
  expect(() => loadConfig({ MONGODB_URI: 'mongodb://x', CLOUDINARY_CLOUD_NAME: 'demo', JWT_SECRET: 'x'.repeat(40) })).toThrow('CLOUDINARY');
});
