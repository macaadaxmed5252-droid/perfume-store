import express, { Router, type Request } from 'express';
import mongoose from 'mongoose';
import { currentUser, requireRole } from '../lib/auth.ts';
import { hashSecret, randomCode } from '../lib/crypto.ts';
import { AppError, conflict, notFound } from '../lib/errors.ts';
import { escapeRegex, idParam, parse, slugify } from '../lib/http.ts';
import { Audit, Brand, Category, Help, Image, Order, Product, Review, Session, User, type OrderRow, type WithId } from '../models/index.ts';
import { orderDto } from '../services/dto.ts';
import { deleteImages, imageUrl, MAX_IMAGE_BYTES, saveImage } from '../services/images.ts';
import { addMessage, listHelp, readHelp } from '../services/help.ts';
import { notifyReply } from '../services/notices.ts';
import { changeStatus } from '../services/orders.ts';
import { listPayments } from '../services/payments.ts';
import { performance, storeStats } from '../services/stats.ts';
import { adminHelpQuerySchema, adminOrderQuerySchema, adminProductQuerySchema, adminUserQuerySchema, helpReplySchema, helpStatusSchema, LATE_MINUTES, orderStatusSchema, pageQuerySchema, performanceQuerySchema, productSchema, statsQuerySchema, taxonomySchema, userUpdateSchema, type ProductInput } from '../shared/schemas.ts';
import type { AdminUser, AuditEntry, Review as ReviewDto, Waiting } from '../shared/types.ts';
import { asProducts, findProducts, pageOf, refreshRating, searchFilter, taxonomyList } from './store.ts';

const SIZE = 12;
export const LOW_STOCK = 5;
const audit = (req: Request, action: string, target: string) => { const u = currentUser(req); return Audit.create({ actor: u._id, actorName: u.name, action, target }); };
/** Placed, and without an answer for too long. */
const lateOrders = () => ({ status: 'placed' as const, createdAt: { $lte: new Date(Date.now() - LATE_MINUTES * 60_000) } });
const isDuplicate = (e: unknown) => (e as { code?: number }).code === 11000;

async function uniqueSlug(model: typeof Product | typeof Brand, name: string) {
  const base = slugify(name);
  return (await (model as typeof Brand).exists({ slug: base })) ? `${base}-${randomCode(5).toLowerCase()}` : base;
}
async function checkRefs(input: ProductInput) {
  const [brand, category, images] = await Promise.all([Brand.exists({ _id: input.brandId }), Category.exists({ _id: input.categoryId }), Image.countDocuments({ _id: { $in: input.imageIds }, kind: 'product' })]);
  const fields: Record<string, string> = {};
  if (!brand) fields['brandId'] = 'Choose a brand';
  if (!category) fields['categoryId'] = 'Choose a category';
  if (images !== new Set(input.imageIds).size) fields['imageIds'] = 'One of the images no longer exists';
  if (Object.keys(fields).length) throw new AppError(422, 'VALIDATION', 'Please correct the highlighted fields', fields);
}
const productFields = (i: ProductInput) => ({
  name: i.name, brand: i.brandId, category: i.categoryId, description: i.description, gender: i.gender, concentration: i.concentration, family: i.family,
  notes: i.notes, art: i.art, images: i.imageIds, isActive: i.isActive, isFeatured: i.isFeatured, minPriceCents: Math.min(...i.variants.map((v) => v.priceCents)),
});

export function adminRoutes() {
  const r = Router();
  r.use(requireRole('admin'));
  r.get('/stats', async (req, res) => { res.json(await storeStats(parse(statsQuerySchema, req.query).days, LOW_STOCK)); });
  r.get('/performance', async (req, res) => { res.json(await performance(parse(performanceQuerySchema, req.query).year)); });
  r.get('/payments', async (req, res) => { res.json(await listPayments(parse(pageQuerySchema, req.query).page)); });

  /** The numbers on the menu: what still needs the store's attention. */
  r.get('/waiting', async (_req, res) => {
    const [orders, late, help, newest] = await Promise.all([Order.countDocuments({ status: 'placed' }), Order.countDocuments(lateOrders()), Help.countDocuments({ status: 'open' }), Order.findOne({ status: 'placed' }).sort({ createdAt: -1 }).select('number').lean()]);
    res.json({ orders, late, help, newest: newest && { id: String(newest._id), number: newest.number } } satisfies Waiting);
  });

  r.get('/products', async (req, res) => {
    const q = parse(adminProductQuerySchema, req.query);
    const filter: Record<string, unknown> = {};
    if (q.q) filter['$and'] = await searchFilter(q.q);
    if (q.state === 'low') filter['variants.stock'] = { $lte: LOW_STOCK };
    else if (q.state) filter['isActive'] = q.state === 'active';
    const [rows, total] = await Promise.all([findProducts(filter).sort({ createdAt: -1, _id: 1 }).skip((q.page - 1) * SIZE).limit(SIZE).lean(), Product.countDocuments(filter)]);
    res.json(pageOf(asProducts(rows), q.page, SIZE, total));
  });
  r.get('/products/:id', async (req, res) => {
    const product = asProducts(await findProducts({ _id: idParam(req) }).lean())[0];
    if (!product) throw notFound('The product');
    res.json({ product });
  });
  r.post('/products', async (req, res) => {
    const input = parse(productSchema, req.body);
    await checkRefs(input);
    const product = await Product.create({ ...productFields(input), slug: await uniqueSlug(Product, input.name), variants: input.variants.map(({ sizeMl, priceCents, stock }) => ({ sizeMl, priceCents, stock })) } as never) as unknown as { _id: unknown };
    await audit(req, 'Created product', input.name);
    res.status(201).json({ id: String(product._id) });
  });
  r.put('/products/:id', async (req, res) => {
    const id = idParam(req), input = parse(productSchema, req.body);
    await checkRefs(input);
    const old = await Product.findById(id).lean();
    if (!old) throw notFound('The product');
    const known = new Set(old.variants.map((v) => String(v._id)));
    const variants = input.variants.map((v) => ({ _id: v.id && known.has(v.id) ? v.id : new mongoose.Types.ObjectId().toString(), sizeMl: v.sizeMl, priceCents: v.priceCents, stock: v.stock }));
    // Orders bump updatedAt too, so stock sold while the form was open is never written back.
    if (!input.version) throw new AppError(422, 'VALIDATION', 'Reload the product before saving it', { version: 'Missing version' });
    const saved = await Product.updateOne({ _id: id, updatedAt: new Date(input.version) }, { $set: { ...productFields(input), variants } }, { runValidators: true });
    if (!saved.matchedCount) throw conflict('CHANGED', 'This product changed while you were editing, for example because of a new order. Reload the page and try again.');
    const kept = new Set(input.imageIds);
    await deleteImages({ _id: { $in: old.images.filter((i) => !kept.has(String(i))) }, kind: 'product' });
    await audit(req, 'Updated product', input.name);
    res.json({ id });
  });
  r.delete('/products/:id', async (req, res) => {
    const id = idParam(req);
    if (await Order.exists({ 'items.product': id })) throw conflict('HAS_ORDERS', 'This product has orders. Hide it instead of deleting it.');
    const old = await Product.findByIdAndDelete(id);
    if (!old) throw notFound('The product');
    await Promise.all([deleteImages({ _id: { $in: old.images } }), Review.deleteMany({ product: old._id }), User.updateMany({ $or: [{ wishlist: old._id }, { recent: old._id }] }, { $pull: { wishlist: old._id, recent: old._id } })]);
    await audit(req, 'Deleted product', old.name);
    res.status(204).end();
  });
  r.post('/images', express.raw({ type: ['image/webp', 'image/jpeg', 'image/png'], limit: MAX_IMAGE_BYTES }), async (req, res) => {
    const image = await saveImage(req.body, 'product', currentUser(req)._id);
    res.status(201).json({ id: String(image._id), url: imageUrl(image._id) });
  });

  for (const [path, model, field, label] of [['brands', Brand, 'brand', 'brand'], ['categories', Category, 'category', 'category']] as const) {
    r.get(`/${path}`, async (_req, res) => { res.json({ items: await taxonomyList(model, field, false) }); });
    const taken = async (name: string, except?: string) => {
      if (await model.exists({ name: new RegExp(`^${escapeRegex(name)}$`, 'i'), ...(except && { _id: { $ne: except } }) })) throw new AppError(409, 'NAME_TAKEN', `This ${label} already exists`, { name: `This ${label} already exists` });
    };
    r.post(`/${path}`, async (req, res) => {
      const input = parse(taxonomySchema, req.body);
      await taken(input.name);
      try { await model.create({ ...input, slug: await uniqueSlug(model, input.name) }); } catch (e) { if (isDuplicate(e)) throw conflict('NAME_TAKEN', `This ${label} already exists`); throw e; }
      await audit(req, `Created ${label}`, input.name);
      res.status(201).json({ ok: true });
    });
    r.put(`/${path}/:id`, async (req, res) => {
      const id = idParam(req), input = parse(taxonomySchema, req.body);
      await taken(input.name, id);
      if (!(await model.updateOne({ _id: id }, { $set: input })).matchedCount) throw notFound(`The ${label}`);
      await audit(req, `Updated ${label}`, input.name);
      res.json({ ok: true });
    });
    r.delete(`/${path}/:id`, async (req, res) => {
      const id = idParam(req);
      if (await Product.exists({ [field]: id })) throw conflict('IN_USE', `Products still use this ${label}. Move them first.`);
      const old = await model.findByIdAndDelete(id);
      if (!old) throw notFound(`The ${label}`);
      await audit(req, `Deleted ${label}`, old.name);
      res.status(204).end();
    });
  }

  type Customer = WithId<{ name: string; email: string }>;
  r.get('/orders', async (req, res) => {
    const q = parse(adminOrderQuerySchema, req.query);
    const filter: Record<string, unknown> = {};
    if (q.late) Object.assign(filter, lateOrders());
    else if (q.status) filter['status'] = q.status;
    if (q.q) {
      const rx = new RegExp(escapeRegex(q.q), 'i');
      filter['$or'] = [{ number: rx }, { 'address.phone': rx }, { user: { $in: await User.find({ $or: [{ name: rx }, { email: rx }] }).distinct('_id') } }];
    }
    const [rows, total] = await Promise.all([Order.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * SIZE).limit(SIZE).populate('user', 'name email').lean(), Order.countDocuments(filter)]);
    res.json(pageOf(rows.map((o) => orderDto(o as unknown as OrderRow, o.user as unknown as Customer | null)), q.page, SIZE, total));
  });
  r.get('/orders/:id', async (req, res) => {
    const o = await Order.findById(idParam(req)).populate('user', 'name email').lean();
    if (!o) throw notFound('The order');
    res.json({ order: orderDto(o as unknown as OrderRow, o.user as unknown as Customer | null) });
  });
  r.patch('/orders/:id/status', async (req, res) => {
    const input = parse(orderStatusSchema, req.body);
    const order = await changeStatus({ _id: idParam(req) }, input.status, input.note);
    await audit(req, `Order ${input.status}`, order.number);
    res.json({ order: orderDto(order) });
  });

  r.get('/users', async (req, res) => {
    const q = parse(adminUserQuerySchema, req.query);
    const filter: Record<string, unknown> = {};
    if (q.role) filter['role'] = q.role;
    if (q.q) { const rx = new RegExp(escapeRegex(q.q), 'i'); filter['$or'] = [{ name: rx }, { email: rx }]; }
    const [rows, total] = await Promise.all([User.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * SIZE).limit(SIZE).lean(), User.countDocuments(filter)]);
    const counts = await Order.aggregate<{ _id: unknown; n: number }>([{ $match: { user: { $in: rows.map((u) => u._id) } } }, { $group: { _id: '$user', n: { $sum: 1 } } }]);
    const by = new Map(counts.map((c) => [String(c._id), c.n]));
    res.json(pageOf(rows.map((u): AdminUser => ({ id: String(u._id), name: u.name, email: u.email, phone: u.phone, role: u.role, isActive: u.isActive, avatarUrl: imageUrl(u.avatar), orderCount: by.get(String(u._id)) ?? 0, createdAt: u.createdAt.toISOString() })), q.page, SIZE, total));
  });
  const otherUser = async (req: Request) => {
    const id = idParam(req);
    if (id === String(currentUser(req)._id)) throw conflict('SELF', 'You cannot change your own access here');
    const user = await User.findById(id);
    if (!user) throw notFound('The user');
    return user;
  };
  r.patch('/users/:id', async (req, res) => {
    const input = parse(userUpdateSchema, req.body), user = await otherUser(req);
    await User.updateOne({ _id: user._id }, { $set: input });
    await Session.deleteMany({ user: user._id });
    const what = [input.role && `role to ${input.role}`, input.isActive !== undefined && (input.isActive ? 'access on' : 'access off')].filter(Boolean).join(', ');
    await audit(req, `Changed ${what}`, user.email);
    res.json({ ok: true });
  });
  r.post('/users/:id/reset-password', async (req, res) => {
    const user = await otherUser(req);
    const temporaryPassword = `${randomCode(5)}-${randomCode(5)}-7`;
    await User.updateOne({ _id: user._id }, { $set: { passwordHash: await hashSecret(temporaryPassword), mustChangePassword: true, loginFails: 0, loginLockedUntil: null } });
    await Session.deleteMany({ user: user._id });
    await audit(req, 'Reset password', user.email);
    res.json({ temporaryPassword });
  });

  r.get('/help', async (req, res) => {
    const { page, status } = parse(adminHelpQuerySchema, req.query);
    res.json(await listHelp(status ? { status } : {}, page, SIZE, true));
  });
  r.get('/help/:id', async (req, res) => { res.json({ help: await readHelp({ _id: idParam(req) }, true) }); });
  r.post('/help/:id/messages', async (req, res) => {
    const _id = idParam(req), input = parse(helpReplySchema, req.body);
    const saved = await addMessage({ _id }, 'store', input.message, input.solved ? 'solved' : 'open');
    await notifyReply(saved.user, _id, input.solved);
    await audit(req, 'Answered help request', saved.topic);
    res.json({ help: await readHelp({ _id }, true) });
  });
  r.patch('/help/:id', async (req, res) => {
    const _id = idParam(req), { status } = parse(helpStatusSchema, req.body), old = await Help.findByIdAndUpdate(_id, { $set: { status } });
    if (!old) throw notFound('The help request');
    await audit(req, status === 'solved' ? 'Solved help request' : 'Reopened help request', old.topic);
    res.json({ help: await readHelp({ _id }, true) });
  });

  r.get('/reviews', async (req, res) => {
    const { page } = parse(pageQuerySchema, req.query);
    const [rows, total] = await Promise.all([Review.find().sort({ createdAt: -1 }).skip((page - 1) * SIZE).limit(SIZE).populate<{ user: { name: string } | null }>('user', 'name').populate<{ product: { name: string; slug: string } | null }>('product', 'name slug').lean(), Review.countDocuments()]);
    res.json(pageOf(rows.map((v): ReviewDto => ({ id: String(v._id), rating: v.rating, title: v.title, comment: v.comment, author: v.user?.name ?? 'Customer', createdAt: v.createdAt.toISOString(), product: v.product && { name: v.product.name, slug: v.product.slug } })), page, SIZE, total));
  });
  r.delete('/reviews/:id', async (req, res) => {
    const old = await Review.findByIdAndDelete(idParam(req));
    if (!old) throw notFound('The review');
    await refreshRating(old.product);
    await audit(req, 'Deleted review', old.title || `${old.rating} of 5 stars`);
    res.status(204).end();
  });
  r.get('/audit', async (req, res) => {
    const { page } = parse(pageQuerySchema, req.query);
    const [rows, total] = await Promise.all([Audit.find().sort({ createdAt: -1 }).skip((page - 1) * 20).limit(20).lean(), Audit.countDocuments()]);
    res.json(pageOf(rows.map((a): AuditEntry => ({ id: String(a._id), actor: a.actorName, action: a.action, target: a.target, at: a.createdAt.toISOString() })), page, 20, total));
  });
  return r;
}
