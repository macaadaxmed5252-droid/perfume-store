import express, { type ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import type { Cloudinary, Config } from './config.ts';
import { csrfGuard, loadUser, proxyGuard } from './lib/auth.ts';
import { AppError } from './lib/errors.ts';
import { tokenKey } from './lib/tokens.ts';
import { rateLimit } from './lib/http.ts';
import { accountRoutes, authRoutes } from './routes/auth.ts';
import { adminRoutes } from './routes/admin.ts';
import { catalogRoutes, shopperRoutes } from './routes/store.ts';
import { configureImages } from './services/images.ts';
import type { ApiErrorBody } from './shared/types.ts';

export function createApp(config: Pick<Config, 'production' | 'origins' | 'jwtSecret'> & { proxySecret?: string | undefined; cloudinary?: Cloudinary | undefined }, options: { limits?: boolean } = {}) {
  configureImages(config.cloudinary);
  const limits = options.limits ?? true;
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.set('query parser', 'simple');
  app.locals['production'] = config.production;
  app.locals['jwtKey'] = tokenKey(config.jwtSecret);
  app.locals['trustClientIp'] = Boolean(config.proxySecret);

  const api = express.Router();
  api.use((_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Cross-Origin-Resource-Policy': 'same-origin' });
    if (config.production) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    next();
  });
  api.get('/health', (_req, res) => { res.json({ ok: mongoose.connection.readyState === 1 }); });
  if (config.proxySecret) api.use(proxyGuard(config.proxySecret));
  api.use(rateLimit(limits ? 600 : 100_000, 60_000));
  api.use(csrfGuard(config.origins));
  api.use(express.json({ limit: '50kb' }));
  api.use(loadUser);
  api.use('/auth', authRoutes(limits));
  api.use('/account', accountRoutes(limits));
  api.use('/admin', adminRoutes());
  api.use(catalogRoutes(limits));
  api.use(shopperRoutes(limits));
  app.use('/api', api);
  app.use(() => { throw new AppError(404, 'NOT_FOUND', 'This address does not exist'); });

  const onError: ErrorRequestHandler = (err, _req, res, next) => {
    if (res.headersSent) return next(err);
    let e: AppError;
    const kind = err as { type?: string; code?: number; name?: string };
    if (err instanceof AppError) e = err;
    else if (kind.type === 'entity.too.large') e = new AppError(413, 'TOO_LARGE', 'That is too large to upload');
    else if (kind.type === 'entity.parse.failed') e = new AppError(400, 'BAD_JSON', 'The request is not valid JSON');
    else if (kind.code === 11000) e = new AppError(409, 'DUPLICATE', 'This already exists');
    else if (err instanceof mongoose.Error.VersionError) e = new AppError(409, 'CHANGED', 'This just changed. Please try again.');
    else if (err instanceof URIError) e = new AppError(400, 'BAD_URL', 'This address is not valid');
    else { console.error(err); e = new AppError(500, 'INTERNAL', 'Something went wrong on our side. Please try again.'); }
    const body: ApiErrorBody = { error: { code: e.code, message: e.message, ...(e.fields && { fields: e.fields }) } };
    res.status(e.status).json(body);
  };
  app.use(onError);
  return app;
}
