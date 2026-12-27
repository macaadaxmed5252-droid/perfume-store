import { jwtVerify, SignJWT } from 'jose';
import { z } from 'zod';
import { objectId, ROLES } from '../shared/schemas.ts';

const ISSUER = 'udgoon-api', AUDIENCE = 'udgoon-store', ALG = 'HS256';
const claimsSchema = z.object({ sub: objectId, role: z.enum(ROLES), sid: z.string().regex(/^[\w-]{43}$/) });
export type Claims = z.infer<typeof claimsSchema>;

export const tokenKey = (secret: string) => new TextEncoder().encode(secret);
export const signToken = (key: Uint8Array, { sub, role, sid }: Claims, seconds: number) =>
  new SignJWT({ role, sid }).setProtectedHeader({ alg: ALG, typ: 'JWT' }).setSubject(sub).setIssuer(ISSUER).setAudience(AUDIENCE).setIssuedAt().setExpirationTime(`${seconds}s`).sign(key);

/** Only our own signature and algorithm are accepted; "none", edited or expired tokens are simply not a login. */
export async function verifyToken(key: Uint8Array, token: string): Promise<Claims | null> {
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: [ALG], issuer: ISSUER, audience: AUDIENCE, requiredClaims: ['exp', 'sub'] });
    return claimsSchema.safeParse(payload).data ?? null;
  } catch { return null; }
}
