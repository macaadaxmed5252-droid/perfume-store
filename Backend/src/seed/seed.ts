import { readFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import { loadConfig } from '../config.ts';
import { connect } from '../db.ts';
import { hashSecret } from '../lib/crypto.ts';
import { parse, slugify } from '../lib/http.ts';
import { AppError } from '../lib/errors.ts';
import { Brand, Category, Product, User } from '../models/index.ts';
import { configureImages, saveImage } from '../services/images.ts';
import { registerSchema } from '../shared/schemas.ts';
import { BRANDS, CATEGORIES, PHOTO_NOTES, PRODUCTS } from './catalog.ts';

/** Safe to run again: it only adds what is missing and never overwrites your edits. */
export async function seed(admin: { name: string; email: string; password: string }) {
  const input = parse(registerSchema, admin);
  for (const m of Object.values(mongoose.models)) await m.init();
  const existing = await User.findOne({ email: input.email });
  if (existing && existing.role !== 'admin') throw new Error('ADMIN_EMAIL already belongs to a customer account. Use another email.');
  const owner = (existing ?? (await User.create({ name: input.name, email: input.email, passwordHash: await hashSecret(input.password), role: 'admin' })))._id;

  const brands = [], categories = [];
  for (const [name, description] of BRANDS) brands.push(await Brand.findOneAndUpdate({ slug: slugify(name) }, { $setOnInsert: { name, description } }, { upsert: true, returnDocument: 'after' }));
  for (const [name, description] of CATEGORIES) categories.push(await Category.findOneAndUpdate({ slug: slugify(name) }, { $setOnInsert: { name, description } }, { upsert: true, returnDocument: 'after' }));
  let added = 0;
  for (const [i, [name, b, c, gender, concentration, family, top, heart, base, price, shape, tint, isFeatured, mood]] of PRODUCTS.entries()) {
    if (await Product.exists({ slug: slugify(name) })) continue;
    const list = (v: string) => v.split(', ');
    const sizes = typeof price !== 'number' ? price : (concentration === 'Perfume Oil' ? [[12, 1], [24, 1.75]] : [[30, 0.6], [50, 1], [100, 1.6]]).map(([ml, k]) => [ml!, Math.round(price * k!)] as const);
    const variants = sizes.map(([sizeMl, dollars], j) => ({ sizeMl, priceCents: dollars * 100, stock: 12 + ((i * 7 + j * 5) % 30) }));
    const photo = await readFile(new URL(`./images/${slugify(name)}.webp`, import.meta.url)).catch(() => null);
    const image = photo && (await saveImage(photo, 'product', owner));
    await Product.create({
      images: image ? [image._id] : [], isActive: image !== null,
      name, slug: slugify(name), brand: brands[b]!._id, category: categories[c]!._id, gender, concentration, family,
      description: `${mood}. It opens with ${list(top).join(' and ').toLowerCase()}, settles into ${list(heart).join(' and ').toLowerCase()}, and stays on the skin with ${list(base).join(' and ').toLowerCase()}.${PHOTO_NOTES[name] ? ` ${PHOTO_NOTES[name]}` : ''}`,
      notes: { top: list(top), heart: list(heart), base: list(base) }, variants, art: { shape, tint }, isFeatured, minPriceCents: Math.min(...variants.map((v) => v.priceCents)),
    });
    added++;
  }
  return { adminCreated: !existing, productsAdded: added };
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('seed/seed.ts')) {
  try {
    const config = loadConfig();
    configureImages(config.cloudinary);
    await connect(config);
    const result = await seed({ name: process.env['ADMIN_NAME'] || 'Store Admin', email: process.env['ADMIN_EMAIL'] ?? '', password: process.env['ADMIN_PASSWORD'] ?? '' });
    console.log(result.adminCreated ? 'Admin created.' : 'Admin already exists.', `${result.productsAdded} products added.`);
  } catch (e) {
    console.error('Seed failed:', e instanceof AppError && e.fields ? `ADMIN values: ${JSON.stringify(e.fields)}` : e instanceof Error ? e.message : e);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
