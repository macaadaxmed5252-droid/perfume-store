import { createHash } from 'node:crypto';
import { Types, type QueryFilter } from 'mongoose';
import type { Cloudinary } from '../config.ts';
import { AppError } from '../lib/errors.ts';
import { Image } from '../models/index.ts';
import type { IImage } from '../models/types.ts';

export const MAX_IMAGE_BYTES = 1_000_000;
/** Trust the bytes, never the declared content type. */
function sniff(b: Buffer): 'image/webp' | 'image/jpeg' | 'image/png' | null {
  if (b.length < 16) return null;
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  return null;
}

let cloud: Cloudinary | undefined;
export const configureImages = (c: Cloudinary | undefined) => { cloud = c; };
const publicId = (id: unknown) => `udgoon/${String(id)}`;
/** The address follows from the id, so MongoDB stores no photo and no link that can go stale. */
export const imageUrl = (id: unknown) => {
  if (!id) return null;
  return cloud ? `https://res.cloudinary.com/${cloud.cloud}/image/upload/c_limit,w_1000,f_auto,q_auto/${publicId(id)}` : `/api/images/${String(id)}`;
};
export const usesCloudinary = () => Boolean(cloud);

async function cloudinary(c: Cloudinary, action: 'upload' | 'destroy', params: Record<string, string>, file?: Blob) {
  const signed = { ...params, timestamp: String(Math.floor(Date.now() / 1000)) };
  const text = Object.entries(signed).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('&');
  const form = new FormData();
  for (const [k, v] of Object.entries(signed)) form.set(k, v);
  form.set('api_key', c.key);
  form.set('signature', createHash('sha1').update(text + c.secret).digest('hex'));
  if (file) form.set('file', file, 'photo');
  const res = await fetch(`https://api.cloudinary.com/v1_1/${c.cloud}/image/${action}`, { method: 'POST', body: form, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Cloudinary ${action} answered ${res.status}: ${res.headers.get('x-cld-error') ?? ''}`);
}
const discard = (c: Cloudinary, id: unknown) => cloudinary(c, 'destroy', { invalidate: 'true', public_id: publicId(id) }).catch((e: unknown) => { console.error('Photo left on Cloudinary:', publicId(id), e instanceof Error ? e.message : e); });

export async function saveImage(body: unknown, kind: IImage['kind'], owner: Types.ObjectId) {
  if (!Buffer.isBuffer(body) || body.length === 0) throw new AppError(422, 'INVALID_IMAGE', 'Choose a WebP, JPEG or PNG image');
  const mime = sniff(body);
  if (!mime) throw new AppError(422, 'INVALID_IMAGE', 'This file is not a WebP, JPEG or PNG image');
  if (!cloud) return Image.create({ data: body, mime, kind, owner });
  const c = cloud, _id = new Types.ObjectId();
  try { await cloudinary(c, 'upload', { public_id: publicId(_id) }, new Blob([new Uint8Array(body)], { type: mime })); } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    throw new AppError(502, 'IMAGE_UPLOAD', 'The photo could not be saved. Please try again.');
  }
  try { return await Image.create({ _id, mime, kind, owner }); } catch (e) { await discard(c, _id); throw e; }
}
/** Removes the records first: a photo that fails to delete online is logged and harms nothing. */
export async function deleteImages(filter: QueryFilter<IImage>) {
  const ids = await Image.find(filter).distinct('_id');
  await Image.deleteMany({ _id: { $in: ids } });
  const c = cloud;
  if (c) await Promise.all(ids.map((id) => discard(c, id)));
}
