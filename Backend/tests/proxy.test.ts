import type { AddressInfo } from 'node:net';
import { expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';

const secret = 's'.repeat(40);
it('answers only the Cloudflare site in production', async () => {
  const server = createApp({ production: true, origins: [], proxySecret: secret, jwtSecret: secret }).listen(0);
  await new Promise((r) => server.once('listening', r));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const status = async (h: Record<string, string>) => (await fetch(`${url}/auth/me`, { headers: h })).status;
  expect(await status({})).toBe(403);
  expect(await status({ 'x-proxy-secret': 'wrong' })).toBe(403);
  expect(await status({ 'x-proxy-secret': secret })).toBe(200);
  expect((await fetch(`${url}/health`)).status).toBe(200);
  server.close();
});
it('refuses to start in production without the secret', () => {
  expect(() => loadConfig({ MONGODB_URI: 'mongodb://x', NODE_ENV: 'production', JWT_SECRET: secret })).toThrow('PROXY_SECRET');
});
