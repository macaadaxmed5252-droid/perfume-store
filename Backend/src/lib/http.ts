import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import { AppError } from './errors.ts';
import { objectId } from '../shared/schemas.ts';

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    if (issue.code === 'unrecognized_keys') for (const k of issue.keys) fields[[...issue.path, k].join('.')] ??= 'This field is not allowed';
    else fields[issue.path.join('.') || 'form'] ??= issue.message;
  }
  throw new AppError(422, 'VALIDATION', 'Please correct the highlighted fields', fields);
}
export const idParam = (req: Request, name = 'id') => parse(objectId, req.params[name]);

/** Fixed-window limiter. One process (or one Durable Object) serves the API, so memory is authoritative. */
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; reset: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
    const key = clientIp(req);
    let entry = hits.get(key);
    if (!entry || entry.reset <= now) hits.set(key, (entry = { count: 0, reset: now + windowMs }));
    if (++entry.count > max) {
      res.setHeader('Retry-After', Math.ceil((entry.reset - now) / 1000));
      throw new AppError(429, 'RATE_LIMITED', 'Too many requests. Please wait a moment and try again.');
    }
    next();
  };
}
/** The Cloudflare site sets x-client-ip and proves itself with the proxy secret; otherwise the header is ignored. */
export function clientIp(req: Request): string {
  const header = req.app.locals['trustClientIp'] ? req.headers['x-client-ip'] : undefined;
  return typeof header === 'string' ? header : (req.socket?.remoteAddress ?? 'unknown');
}
export const escapeRegex = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ACCENTS: Record<string, string> = { a: 'aàáâãäå', c: 'cç', e: 'eèéêë', i: 'iìíîï', n: 'nñ', o: 'oòóôõö', u: 'uùúûü', y: 'yýÿ' };
/** One pattern per word. Accents and the kind of apostrophe do not matter: "d'hermes" finds "d’Hermès". */
export const searchWords = (q: string) => q.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().split(/\s+/).filter(Boolean)
  .map((w) => new RegExp(escapeRegex(w).replace(/[aceinouy]/g, (c) => `[${ACCENTS[c]}]`).replace(/['’‘`]/g, "['’]?"), 'i'));
export const slugify = (v: string) => v.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'item';
