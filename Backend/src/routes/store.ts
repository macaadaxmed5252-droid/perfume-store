import { Router } from 'express';
import { currentUser, requireRole } from '../lib/auth.ts';
import { AppError, conflict, notFound } from '../lib/errors.ts';
import { idParam, parse, rateLimit, searchWords } from '../lib/http.ts';
import { Brand, Cart, Category, Help, Image, Notice, Order, Product, Review, User, type OrderRow } from '../models/index.ts';
import { orderDto, productDto, type PopulatedProduct } from '../services/dto.ts';
import { changeStatus, placeOrder, priceCart, readCart, setCartItem } from '../services/orders.ts';
import { addMessage, listHelp, readHelp } from '../services/help.ts';
import { noticeDto } from '../services/notices.ts';
import { countVisit } from '../services/visits.ts';
import { listPayments } from '../services/payments.ts';
import { imageUrl, usesCloudinary } from '../services/images.ts';
import { cancelSchema, cartItemSchema, cartItemsSchema, cartQuantitySchema, checkoutSchema, helpMessageSchema, helpSchema, idsQuerySchema, MAX_RECENT, pageQuerySchema, productQuerySchema, readNoticesSchema, recentSchema, reviewSchema, slugSchema, USER_CANCELLABLE, visitSchema, type SORTS } from '../shared/schemas.ts';
import type { MyReviews, Page, Review as ReviewDto, Taxonomy } from '../shared/types.ts';

export const pageOf = <T>(items: T[], page: number, size: number, total: number): Page<T> => ({ items, page, total, pages: Math.max(1, Math.ceil(total / size)) });
export const findProducts = (filter: object) => Product.find(filter).populate('brand').populate('category');
export const asProducts = (rows: unknown) => (rows as PopulatedProduct[]).map(productDto);
const SORT: Record<(typeof SORTS)[number], Record<string, 1 | -1>> = {
  featured: { isFeatured: -1, createdAt: -1, _id: 1 }, newest: { createdAt: -1, _id: 1 }, price_asc: { minPriceCents: 1, _id: 1 },
  price_desc: { minPriceCents: -1, _id: 1 }, rating: { ratingAvg: -1, ratingCount: -1, _id: 1 }, bestselling: { soldCount: -1, _id: 1 },
};
async function inOrder(ids: readonly unknown[]) {
  const found = new Map(asProducts(await findProducts({ _id: { $in: ids }, isActive: true }).lean()).map((p) => [p.id, p]));
  return ids.flatMap((id) => found.get(String(id)) ?? []);
}
/** Every word must match, but each may match a different field: "Dior Sauvage" is a brand and a name. */
export async function searchFilter(q: string) {
  const [brands, categories] = await Promise.all([Brand.find().select('name').lean(), Category.find().select('name').lean()]);
  const named = (rows: typeof brands, rx: RegExp) => ({ $in: rows.filter((r) => rx.test(r.name)).map((r) => r._id) });
  return searchWords(q).map((rx) => ({ $or: [
    { name: rx }, { family: rx }, { concentration: rx }, { 'notes.top': rx }, { 'notes.heart': rx }, { 'notes.base': rx }, { brand: named(brands, rx) }, { category: named(categories, rx) },
  ] }));
}
export async function taxonomyList(model: typeof Brand, field: 'brand' | 'category', activeOnly: boolean): Promise<Taxonomy[]> {
  const [rows, counts] = await Promise.all([
    model.find().sort({ name: 1 }).lean(),
    Product.aggregate<{ _id: unknown; n: number }>([...(activeOnly ? [{ $match: { isActive: true } }] : []), { $group: { _id: `$${field}`, n: { $sum: 1 } } }]),
  ]);
  const by = new Map(counts.map((c) => [String(c._id), c.n]));
  return rows.map((t) => ({ id: String(t._id), name: t.name, slug: t.slug, description: t.description, productCount: by.get(String(t._id)) ?? 0 }));
}

export function catalogRoutes(limits: boolean) {
  const r = Router();
  r.post('/visits', rateLimit(limits ? 60 : 10_000, 10 * 60_000), async (req, res) => { await countVisit(parse(visitSchema, req.body).visitor, req.user); res.status(204).end(); });
  r.get('/catalog', async (_req, res) => {
    const [brands, categories] = await Promise.all([taxonomyList(Brand, 'brand', true), taxonomyList(Category, 'category', true)]);
    res.json({ brands, categories });
  });
  r.get('/products', async (req, res) => {
    const q = parse(productQuerySchema, req.query);
    const filter: Record<string, unknown> = { isActive: true };
    if (q.q) filter['$and'] = await searchFilter(q.q);
    if (q.gender) filter['gender'] = q.gender;
    if (q.family) filter['family'] = q.family;
    if (q.concentration) filter['concentration'] = q.concentration;
    if (q.brand) filter['brand'] = { $in: await Brand.find({ slug: q.brand }).distinct('_id') };
    if (q.category) filter['category'] = { $in: await Category.find({ slug: q.category }).distinct('_id') };
    if (q.min !== undefined || q.max !== undefined) filter['minPriceCents'] = { ...(q.min !== undefined && { $gte: q.min }), ...(q.max !== undefined && { $lte: q.max }) };
    if (q.inStock) filter['variants.stock'] = { $gt: 0 };
    const size = 12;
    const [rows, total] = await Promise.all([findProducts(filter).sort(SORT[q.sort]).skip((q.page - 1) * size).limit(size).lean(), Product.countDocuments(filter)]);
    res.json(pageOf(asProducts(rows), q.page, size, total));
  });
  /** Keeps the order of the ids: used for a guest's recently viewed perfumes. */
  r.get('/products-by-id', async (req, res) => { res.json({ items: await inOrder(parse(idsQuerySchema, req.query).ids) }); });
  r.get('/products/:slug', async (req, res) => {
    const slug = parse(slugSchema, req.params.slug);
    const row = await findProducts({ slug, isActive: true }).lean();
    const product = asProducts(row)[0];
    if (!product) throw notFound('This perfume');
    const related = asProducts(await findProducts({ isActive: true, _id: { $ne: product.id }, $or: [{ family: product.family }, { brand: product.brand.id }] }).sort({ soldCount: -1, _id: 1 }).limit(5).lean());
    let canReview = false;
    if (req.user?.role === 'user') {
      const [bought, done] = await Promise.all([Order.exists({ user: req.user._id, status: 'delivered', 'items.product': product.id }), Review.exists({ user: req.user._id, product: product.id })]);
      canReview = Boolean(bought) && !done;
    }
    res.json({ product, related, canReview });
  });
  r.get('/products/:id/reviews', async (req, res) => {
    const product = idParam(req);
    const { page } = parse(pageQuerySchema, req.query);
    const [rows, total] = await Promise.all([Review.find({ product }).sort({ createdAt: -1 }).skip((page - 1) * 5).limit(5).populate<{ user: { name: string } | null }>('user', 'name').lean(), Review.countDocuments({ product })]);
    const items = rows.map((v): ReviewDto => ({ id: String(v._id), rating: v.rating, title: v.title, comment: v.comment, author: v.user?.name.split(' ')[0] ?? 'Customer', createdAt: v.createdAt.toISOString() }));
    res.json(pageOf(items, page, 5, total));
  });
  r.get('/images/:id', async (req, res) => {
    const image = await Image.findById(idParam(req));
    if (image && usesCloudinary()) { res.redirect(302, imageUrl(image._id)!); return; }
    if (!image?.data) throw notFound('The image');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.type(image.mime).send(Buffer.from(image.data));
  });
  /** Guests keep their bag in the browser; this returns live prices and stock for it. */
  r.post('/cart/preview', async (req, res) => { res.json(await priceCart(parse(cartItemsSchema, req.body).items)); });
  return r;
}

export async function refreshRating(product: unknown) {
  const [agg] = await Review.aggregate<{ avg: number; n: number }>([{ $match: { product } }, { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } }]);
  await Product.updateOne({ _id: product as never }, { $set: { ratingAvg: Math.round((agg?.avg ?? 0) * 10) / 10, ratingCount: agg?.n ?? 0 } });
}

export function shopperRoutes(limits: boolean) {
  const r = Router();
  r.use(requireRole('user'));
  r.get('/cart', async (req, res) => { res.json(await readCart(currentUser(req)._id)); });
  r.post('/cart/items', async (req, res) => {
    const u = currentUser(req), i = parse(cartItemSchema, req.body);
    await setCartItem(u._id, i.productId, i.variantId, i.quantity, 'add');
    res.json(await readCart(u._id));
  });
  r.post('/cart/merge', async (req, res) => {
    const u = currentUser(req);
    for (const i of parse(cartItemsSchema, req.body).items) await setCartItem(u._id, i.productId, i.variantId, i.quantity, 'merge');
    res.json(await readCart(u._id));
  });
  r.put('/cart/items/:productId/:variantId', async (req, res) => {
    const u = currentUser(req);
    await setCartItem(u._id, idParam(req, 'productId'), idParam(req, 'variantId'), parse(cartQuantitySchema, req.body).quantity, 'set');
    res.json(await readCart(u._id));
  });
  r.delete('/cart/items/:productId/:variantId', async (req, res) => {
    const u = currentUser(req);
    await Cart.updateOne({ user: u._id }, { $pull: { items: { product: idParam(req, 'productId'), variantId: idParam(req, 'variantId') } }, $inc: { __v: 1 } });
    res.json(await readCart(u._id));
  });

  r.get('/wishlist', async (req, res) => { res.json({ items: asProducts(await findProducts({ _id: { $in: currentUser(req).wishlist }, isActive: true }).lean()) }); });
  r.put('/wishlist/:id', async (req, res) => {
    const u = currentUser(req), id = idParam(req);
    if (!(await Product.exists({ _id: id, isActive: true }))) throw notFound('This perfume');
    if (u.wishlist.length >= 200) throw conflict('WISHLIST_FULL', 'Your wishlist is full');
    await User.updateOne({ _id: u._id }, { $addToSet: { wishlist: id } });
    res.status(204).end();
  });
  r.delete('/wishlist/:id', async (req, res) => { await User.updateOne({ _id: currentUser(req)._id }, { $pull: { wishlist: idParam(req) } }); res.status(204).end(); });

  r.get('/recent', async (req, res) => { res.json({ items: await inOrder(currentUser(req).recent) }); });
  r.post('/recent', async (req, res) => {
    const u = currentUser(req), { ids } = parse(recentSchema, req.body);
    const real = new Set((await Product.find({ _id: { $in: ids }, isActive: true }).distinct('_id')).map(String));
    const fresh = [...new Set(ids)].filter((id) => real.has(id));
    // Newest first, no duplicates, never more than the limit.
    await User.updateOne({ _id: u._id }, { $pull: { recent: { $in: fresh } } });
    await User.updateOne({ _id: u._id }, { $push: { recent: { $each: fresh, $position: 0, $slice: MAX_RECENT } } });
    res.status(204).end();
  });
  r.delete('/recent', async (req, res) => { await User.updateOne({ _id: currentUser(req)._id }, { $set: { recent: [] } }); res.status(204).end(); });

  r.post('/orders', rateLimit(limits ? 30 : 10_000, 10 * 60_000), async (req, res) => { res.status(201).json({ order: orderDto(await placeOrder(currentUser(req), parse(checkoutSchema, req.body))) }); });
  r.get('/orders', async (req, res) => {
    const { page } = parse(pageQuerySchema, req.query);
    const filter = { user: currentUser(req)._id };
    const [rows, total] = await Promise.all([Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * 8).limit(8).lean<OrderRow[]>(), Order.countDocuments(filter)]);
    res.json(pageOf(rows.map((o) => orderDto(o)), page, 8, total));
  });
  r.get('/payments', async (req, res) => { res.json(await listPayments(parse(pageQuerySchema, req.query).page, currentUser(req)._id)); });
  r.get('/orders/summary', async (req, res) => {
    const u = currentUser(req);
    const [agg] = await Order.aggregate<{ orders: number; spent: number; active: number }>([{ $match: { user: u._id } }, { $group: { _id: null,
      orders: { $sum: 1 }, spent: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 0, '$totalCents'] } },
      active: { $sum: { $cond: [{ $in: ['$status', ['delivered', 'cancelled']] }, 0, 1] } } } }]);
    res.json({ orders: agg?.orders ?? 0, spentCents: agg?.spent ?? 0, active: agg?.active ?? 0, wishlist: u.wishlist.length });
  });
  r.get('/orders/:id', async (req, res) => {
    const order = await Order.findOne({ _id: idParam(req), user: currentUser(req)._id }).lean<OrderRow>();
    if (!order) throw notFound('The order');
    res.json({ order: orderDto(order) });
  });
  r.post('/orders/:id/cancel', async (req, res) => {
    const { reason } = parse(cancelSchema, req.body);
    res.json({ order: orderDto(await changeStatus({ _id: idParam(req), user: currentUser(req)._id }, 'cancelled', `Cancelled by customer: ${reason}`, USER_CANCELLABLE)) });
  });
  r.get('/my-reviews', async (req, res) => {
    const user = currentUser(req)._id;
    const [orders, written, onTheWay] = await Promise.all([
      Order.find({ user, status: 'delivered' }).sort({ createdAt: -1 }).lean<OrderRow[]>(),
      Review.find({ user }).sort({ createdAt: -1 }).populate<{ product: { _id: unknown; name: string; slug: string } | null }>('product', 'name slug').lean(),
      Order.countDocuments({ user, status: { $nin: ['delivered', 'cancelled'] } }),
    ]);
    // One line per perfume, however often it was ordered.
    const seen = new Set(written.map((v) => String(v.product?._id))), waiting: MyReviews['waiting'] = [];
    for (const o of orders.map((x) => orderDto(x))) for (const { priceCents: _p, quantity: _q, ...item } of o.items) {
      if (seen.has(item.productId)) continue;
      seen.add(item.productId);
      waiting.push({ ...item, orderId: o.id, orderNumber: o.number });
    }
    const done = written.map((v): ReviewDto => ({ id: String(v._id), rating: v.rating, title: v.title, comment: v.comment, author: '', createdAt: v.createdAt.toISOString(), product: v.product && { name: v.product.name, slug: v.product.slug } }));
    res.json({ waiting, done, onTheWay } satisfies MyReviews);
  });

  r.get('/notifications', async (req, res) => {
    const { page } = parse(pageQuerySchema, req.query), filter = { user: currentUser(req)._id };
    const [rows, total] = await Promise.all([Notice.find(filter).sort({ _id: -1 }).skip((page - 1) * 12).limit(12).lean(), Notice.countDocuments(filter)]);
    res.json(pageOf(rows.map(noticeDto), page, 12, total));
  });
  /** Asked every few seconds by the header, so it stays small. */
  r.get('/notifications/unread', async (req, res) => {
    const filter = { user: currentUser(req)._id, isRead: false };
    const [count, latest] = await Promise.all([Notice.countDocuments(filter), Notice.findOne(filter).sort({ _id: -1 }).lean()]);
    res.json({ count, latest: latest && noticeDto(latest) });
  });
  r.post('/notifications/read', async (req, res) => {
    await Notice.updateMany({ user: currentUser(req)._id, isRead: false, _id: { $lte: parse(readNoticesSchema, req.body).upTo } }, { $set: { isRead: true } });
    res.status(204).end();
  });

  const helpLimit = rateLimit(limits ? 20 : 10_000, 10 * 60_000);
  r.get('/help', async (req, res) => { res.json(await listHelp({ user: currentUser(req)._id }, parse(pageQuerySchema, req.query).page, 8)); });
  r.post('/help', helpLimit, async (req, res) => {
    const user = currentUser(req)._id, input = parse(helpSchema, req.body);
    if (input.orderId && !(await Order.exists({ _id: input.orderId, user }))) throw notFound('The order');
    const help = await Help.create({ user, order: input.orderId ?? null, topic: input.topic, messages: [{ from: 'customer', text: input.message, at: new Date() }] });
    res.status(201).json({ id: String(help._id) });
  });
  r.get('/help/:id', async (req, res) => { res.json({ help: await readHelp({ _id: idParam(req), user: currentUser(req)._id }) }); });
  /** Writing again opens a solved request again. */
  r.post('/help/:id/messages', helpLimit, async (req, res) => {
    const filter = { _id: idParam(req), user: currentUser(req)._id };
    await addMessage(filter, 'customer', parse(helpMessageSchema, req.body).message, 'open');
    res.json({ help: await readHelp(filter) });
  });

  r.post('/products/:id/reviews', async (req, res) => {
    const u = currentUser(req), product = idParam(req), input = parse(reviewSchema, req.body);
    if (!(await Order.exists({ user: u._id, status: 'delivered', 'items.product': product }))) throw new AppError(403, 'NOT_PURCHASED', 'You can review a perfume after it is delivered to you');
    if (await Review.exists({ user: u._id, product })) throw conflict('ALREADY_REVIEWED', 'You already reviewed this perfume');
    const review = await Review.create({ ...input, user: u._id, product });
    await refreshRating(review.product);
    res.status(201).json({ id: String(review._id) });
  });
  return r;
}
