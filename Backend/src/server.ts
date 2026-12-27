import { exec } from 'node:child_process';
import express from 'express';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { connect } from './db.ts';
import { site, siteIsBuilt } from './site.ts';

// `npm start 3000` runs on port 3000; without a number, PORT decides.
const args = process.argv.slice(2), port = args.find((a) => /^\d+$/.test(a));
const config = loadConfig(port ? { ...process.env, PORT: port } : process.env);
const url = `http://localhost:${config.port}`, withSite = !config.production && siteIsBuilt();
if (withSite) config.origins.push(url);

const app = express();
app.disable('x-powered-by');
const api = createApp(config);
if (withSite) { const pages = site(); app.use((req, res, next) => (/^\/api(\/|$)/.test(req.path) ? next() : pages(req, res, next))); }
app.use(api);

// Take the port first, so a busy one is reported at once.
const server = app.listen(config.port, async (error?: NodeJS.ErrnoException) => {
  if (error) {
    console.error(error.code === 'EADDRINUSE' ? `Port ${config.port} is already in use. Try another one: npm start ${config.port + 1}` : error.message);
    process.exit(1);
  }
  try { await connect(config); } catch (e) { console.error('Cannot reach MongoDB:', e instanceof Error ? e.message : e); process.exit(1); }
  console.log(withSite ? `Udgoon is ready on ${url}` : `API ready on ${url}`);
  if (withSite && args.includes('open')) exec(`start "" "${url}"`);
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { server.close(); server.closeAllConnections(); process.exit(0); });
