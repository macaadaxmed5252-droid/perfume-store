import { z } from 'zod';

const schema = z.object({
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must be a MongoDB connection string'),
  DB_NAME: z.string().regex(/^[A-Za-z0-9_-]{1,38}$/).default('fragrance'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  /** Signs the login tokens. */
  JWT_SECRET: z.string().min(32, 'use at least 32 random characters'),
  /** Shared with the Cloudflare site. Only requests that carry it may use the API in production. */
  PROXY_SECRET: z.string().min(32, 'use at least 32 characters').optional(),
  /** Photos live on Cloudinary when all three are set; without them they are kept in MongoDB. */
  CLOUDINARY_CLOUD_NAME: z.string().trim().regex(/^[A-Za-z0-9_-]*$/).default(''),
  CLOUDINARY_API_KEY: z.string().trim().regex(/^\d*$/).default(''),
  CLOUDINARY_API_SECRET: z.string().trim().default(''),
  APP_ORIGINS: z.string().default('http://localhost:5173'),
});

export interface Cloudinary { cloud: string; key: string; secret: string }
export interface Config {
  mongoUri: string;
  dbName: string;
  production: boolean;
  port: number;
  origins: string[];
  jwtSecret: string;
  proxySecret: string | undefined;
  cloudinary: Cloudinary | undefined;
}

export function loadConfig(env: Record<string, unknown> = process.env): Config {
  const result = schema.safeParse(env);
  if (!result.success) {
    // Name the variables only: values may be secrets.
    const names = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment. ${names}`);
  }
  const v = result.data;
  if (v.NODE_ENV === 'production' && !v.PROXY_SECRET) throw new Error('Invalid environment. PROXY_SECRET is required in production');
  const cloud = [v.CLOUDINARY_CLOUD_NAME, v.CLOUDINARY_API_KEY, v.CLOUDINARY_API_SECRET];
  if (cloud.some(Boolean) && !cloud.every(Boolean)) throw new Error('Invalid environment. Set all three CLOUDINARY values, or none');
  return {
    mongoUri: v.MONGODB_URI,
    dbName: v.DB_NAME,
    production: v.NODE_ENV === 'production',
    port: v.PORT,
    jwtSecret: v.JWT_SECRET,
    proxySecret: v.PROXY_SECRET,
    cloudinary: v.CLOUDINARY_CLOUD_NAME ? { cloud: v.CLOUDINARY_CLOUD_NAME, key: v.CLOUDINARY_API_KEY, secret: v.CLOUDINARY_API_SECRET } : undefined,
    origins: v.APP_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
  };
}
