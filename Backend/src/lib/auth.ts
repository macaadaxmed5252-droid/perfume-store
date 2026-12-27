import type { NextFunction, Request, Response } from 'express';
import { Session, User, type UserDoc } from '../models/index.ts';
import type { Role } from '../shared/schemas.ts';
import { newToken, sameText, sha256 } from './crypto.ts';
import { AppError } from './errors.ts';
import { signToken, verifyToken } from './tokens.ts';

/** An admin token opens the whole store, so it lives one working day; a shopper stays signed in for a week. */
const LIFETIME_S: Record<Role, number> = { admin: 8 * 3600, user: 7 * 24 * 3600 };
declare module 'express-serve-static-core' {
  interface Request { user?: UserDoc; sessionHash?: string }
}

const cookieName = (req: Request) => (req.app.locals['production'] ? '__Host-sid' : 'sid');
function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return undefined;
}
const cookieOptions = (req: Request) => ({ httpOnly: true, sameSite: 'lax', secure: Boolean(req.app.locals['production']), path: '/' }) as const;

/**
 * The browser gets a signed JWT that names the account, its role and one session. The session is also kept (hashed) in
 * the database, so signing out, a password change or a disabled account ends the token at once instead of at expiry.
 */
export async function startSession(req: Request, res: Response, user: Pick<UserDoc, '_id' | 'role'>) {
  const sid = newToken(), seconds = LIFETIME_S[user.role];
  await Session.create({ tokenHash: sha256(sid), user: user._id, expiresAt: new Date(Date.now() + seconds * 1000) });
  const token = await signToken(req.app.locals['jwtKey'], { sub: String(user._id), role: user.role, sid }, seconds);
  res.cookie(cookieName(req), token, { ...cookieOptions(req), maxAge: seconds * 1000 });
}
export async function endSession(req: Request, res: Response) {
  if (req.sessionHash) await Session.deleteOne({ tokenHash: req.sessionHash });
  res.clearCookie(cookieName(req), cookieOptions(req));
}

export async function loadUser(req: Request, _res: Response, next: NextFunction) {
  const token = readCookie(req, cookieName(req));
  const claims = token ? await verifyToken(req.app.locals['jwtKey'], token) : null;
  if (claims) {
    const tokenHash = sha256(claims.sid);
    const session = await Session.findOne({ tokenHash, user: claims.sub, expiresAt: { $gt: new Date() } }).lean();
    // The role comes from the database; a token issued for another role is worth nothing.
    const user = session && (await User.findOne({ _id: claims.sub, role: claims.role, isActive: true }));
    if (user) { req.user = user; req.sessionHash = tokenHash; }
  }
  next();
}
export function currentUser(req: Request): UserDoc {
  if (!req.user) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue');
  return req.user;
}
/** Admins manage the store; customers shop. Neither role can use the other one's endpoints. */
export const requireRole = (role: Role) => (req: Request, _res: Response, next: NextFunction) => {
  const user = currentUser(req);
  if (user.mustChangePassword) throw new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'Choose a new password before you continue');
  if (user.role !== role) throw new AppError(403, 'FORBIDDEN', role === 'admin' ? 'Administrators only' : 'Use a customer account to shop');
  next();
};

/** In production the API answers only the Cloudflare site, which is also the only trusted source of the visitor's IP. */
export const proxyGuard = (secret: string) => (req: Request, _res: Response, next: NextFunction) => {
  if (!sameText(req.headers['x-proxy-secret'], secret)) throw new AppError(403, 'DIRECT_ACCESS', 'Please use the store website');
  next();
};

/** Cross-site pages cannot send this custom header: the API never answers a CORS preflight. */
export const csrfGuard = (origins: string[]) => (req: Request, _res: Response, next: NextFunction) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (req.headers['x-requested-with'] !== 'fragrance-web' || (origin && !origins.includes(origin))) {
    throw new AppError(403, 'CSRF', 'This request was blocked for your safety');
  }
  next();
};
