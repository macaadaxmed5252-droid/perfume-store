import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';

/** The built website. Only on a PC: online, Cloudflare serves it and this folder is not there. */
const DIST = fileURLToPath(new URL('../../Frontend/dist', import.meta.url));
export const siteIsBuilt = () => existsSync(`${DIST}/index.html`);

/** Same security headers as online, read from the file Cloudflare uses. HSTS is for https only. */
const headers = () => Object.fromEntries(readFileSync(`${DIST}/_headers`, 'utf8').split(/^\/assets/m)[0]!.split('\n').slice(1)
  .map((l) => l.trim()).filter((l) => l && !l.startsWith('Strict-Transport')).map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));

export function site() {
  const router = express.Router(), safe = headers();
  router.use((_req, res, next) => { res.set(safe); next(); });
  router.get('/_headers', (_req, res) => { res.sendStatus(404); });
  router.use('/assets', express.static(`${DIST}/assets`, { immutable: true, maxAge: '1y', fallthrough: false }));
  router.use(express.static(DIST, { index: false }));
  // Every page address opens the app; a missing file stays a 404.
  router.get(/^[^.]*$/, (_req, res) => { res.set('Cache-Control', 'no-cache').sendFile('index.html', { root: DIST }); });
  return router;
}
