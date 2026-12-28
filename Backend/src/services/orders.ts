import mongoose, { type Types } from 'mongoose';
import type { z } from 'zod';
import { hashSecret, randomCode, verifySecret } from '../lib/crypto.ts';
import { AppError, conflict, notFound } from '../lib/errors.ts';
import { Cart, Order, Product, User, type OrderRow, type UserDoc } from '../models/index.ts';
import { DECLINED_ENDING, TEST_BANK_CODE } from '../shared/cards.ts';
import { MAX_QTY, NEXT_STATUS, shippingFor, type checkoutSchema, type OrderStatus } from '../shared/schemas.ts';
import type { Cart as CartDto, CartLine } from '../shared/types.ts';
import type { PopulatedProduct } from './dto.ts';
import { imageUrl } from './images.ts';
import { notifyStep } from './notices.ts';

const PIN_TRIES = 5, LOCK_MS = 15 * 60_000;

export async function readCart(userId: Types.ObjectId): Promise<CartDto> {
  const cart = await Cart.findOne({ user: userId }).lean();
  return priceCart((cart?.items ?? []).map((i) => ({ productId: String(i.product), variantId: String(i.variantId), quantity: i.quantity })));
}
/** Prices always come from the database, never from the browser. */
export async function priceCart(items: { productId: string; variantId: string; quantity: number }[]): Promise<CartDto> {
  const rows = (await Product.find({ _id: { $in: items.map((i) => i.productId) } }).populate('brand').lean()) as unknown as PopulatedProduct[];
  const byId = new Map(rows.map((p) => [String(p._id), p]));
  const lines: CartLine[] = [];
  for (const item of items) {
    const p = byId.get(item.productId);
    const v = p?.variants.find((x) => String(x._id) === item.variantId);
    if (!p || !v) continue;
    lines.push({ ...item, name: p.name, slug: p.slug, brand: p.brand?.name ?? 'Unknown', sizeMl: v.sizeMl, priceCents: v.priceCents, stock: v.stock, image: imageUrl(p.images[0]), art: { shape: p.art.shape, tint: p.art.tint }, available: p.isActive && v.stock >= item.quantity });
  }
  const payable = lines.filter((l) => l.available);
  const subtotalCents = payable.reduce((s, l) => s + l.priceCents * l.quantity, 0);
  const shippingCents = shippingFor(subtotalCents);
  return { items: lines, subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents, count: lines.reduce((s, l) => s + l.quantity, 0) };
}

export async function setCartItem(userId: Types.ObjectId, productId: string, variantId: string, quantity: number, mode: 'add' | 'set' | 'merge') {
  const product = await Product.findOne({ _id: productId, isActive: true, 'variants._id': variantId }).lean();
  const stock = product?.variants.find((v) => String(v._id) === variantId)?.stock;
  if (stock === undefined) { if (mode === 'merge') return; throw notFound('This perfume size'); }
  for (let attempt = 0; ; attempt++) {
    try {
      const cart = (await Cart.findOne({ user: userId })) ?? new Cart({ user: userId, items: [] });
      const line = cart.items.find((i) => String(i.product) === productId && String(i.variantId) === variantId);
      let next = mode === 'add' ? (line?.quantity ?? 0) + quantity : mode === 'merge' ? Math.max(line?.quantity ?? 0, quantity) : quantity;
      if (mode === 'merge') next = Math.min(next, stock, MAX_QTY);
      if (mode === 'merge' && next < 1) return;
      if (next > MAX_QTY) throw conflict('QUANTITY_LIMIT', `You can order at most ${MAX_QTY} of one size`);
      if (next > stock) throw conflict('OUT_OF_STOCK', stock ? `Only ${stock} left in stock` : 'This size is sold out');
      if (line) line.quantity = next;
      else {
        if (cart.items.length >= 30) throw conflict('CART_FULL', 'Your bag is full');
        cart.items.push({ product: new mongoose.Types.ObjectId(productId), variantId: new mongoose.Types.ObjectId(variantId), quantity: next });
      }
      await cart.save();
      return;
    } catch (e) {
      const raced = e instanceof mongoose.Error.VersionError || (e as { code?: number }).code === 11000;
      if (!raced || attempt >= 3) throw e;
    }
  }
}

export async function setPin(user: UserDoc, pin: string) {
  await User.updateOne({ _id: user._id }, { $set: { pinHash: await hashSecret(pin), pinFails: 0, pinLockedUntil: null } });
}
/** The attempt is counted BEFORE the check, so parallel guesses cannot exceed the limit. */
async function checkPin(user: UserDoc, pin: string) {
  if (!user.pinHash) throw new AppError(409, 'PIN_REQUIRED', 'Create your 4-digit PIN first');
  const now = new Date();
  await User.updateOne({ _id: user._id, pinLockedUntil: { $ne: null, $lte: now } }, { $set: { pinFails: 0, pinLockedUntil: null } });
  const claimed = await User.findOneAndUpdate({ _id: user._id, pinFails: { $lt: PIN_TRIES } }, { $inc: { pinFails: 1 } }, { returnDocument: 'after' });
  if (!claimed?.pinHash) throw new AppError(423, 'PIN_LOCKED', 'Too many wrong PINs. Try again in 15 minutes.');
  if (await verifySecret(pin, claimed.pinHash)) {
    await User.updateOne({ _id: user._id }, { $set: { pinFails: 0, pinLockedUntil: null } });
    return;
  }
  const left = PIN_TRIES - claimed.pinFails;
  if (left <= 0) {
    await User.updateOne({ _id: user._id }, { $set: { pinLockedUntil: new Date(Date.now() + LOCK_MS) } });
    throw new AppError(423, 'PIN_LOCKED', 'Too many wrong PINs. Try again in 15 minutes.');
  }
  throw new AppError(403, 'PIN_WRONG', `Wrong PIN. ${left} ${left === 1 ? 'try' : 'tries'} left.`, { pin: 'Wrong PIN' });
}

/** SANDBOX ONLY: no money moves. Replace this function with a real gateway (e.g. WaafiPay) when merchant keys exist. */
function chargeSandbox(phone: string): string {
  if (phone.endsWith('0000')) throw new AppError(402, 'PAYMENT_DECLINED', 'The test payment was declined. Use another number or cash on delivery.');
  return `TEST-${randomCode(10)}`;
}

/** SANDBOX ONLY, like the one above. With a real gateway its own page takes the card and the bank code, and this only checks the result. */
function chargeTestCard(last4: string, code: string): string {
  if (code !== TEST_BANK_CODE) throw new AppError(402, 'BANK_CODE_WRONG', 'The bank did not accept that code. Please try again.');
  if (last4 === DECLINED_ENDING) throw new AppError(402, 'PAYMENT_DECLINED', 'The bank declined this test card. Use another card or another way to pay.');
  return `TEST-${randomCode(10)}`;
}

export async function placeOrder(user: UserDoc, input: z.output<typeof checkoutSchema>): Promise<OrderRow> {
  const existing = () => Order.findOne({ user: user._id, idempotencyKey: input.idempotencyKey }).lean<OrderRow>();
  const repeat = await existing();
  if (repeat) return repeat;
  await checkPin(user, input.pin);
  const address = user.addresses.id(input.addressId);
  if (!address) throw notFound('The delivery address');

  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user: user._id }).session(session);
      if (!cart?.items.length) throw conflict('CART_EMPTY', 'Your bag is empty');
      const items = [];
      for (const line of cart.items) {
        const p = (await Product.findOneAndUpdate(
          { _id: line.product, isActive: true, variants: { $elemMatch: { _id: line.variantId, stock: { $gte: line.quantity } } } },
          { $inc: { 'variants.$.stock': -line.quantity, soldCount: line.quantity } }, { session, returnDocument: 'after' },
        ).populate('brand').lean()) as unknown as PopulatedProduct | null;
        if (!p) throw conflict('OUT_OF_STOCK', 'Something in your bag just sold out. Please review your bag.');
        const v = p.variants.find((x) => String(x._id) === String(line.variantId))!;
        items.push({ product: p._id, variantId: line.variantId, name: p.name, slug: p.slug, brand: p.brand?.name ?? 'Unknown', sizeMl: v.sizeMl, priceCents: v.priceCents, quantity: line.quantity, image: p.images[0] ?? null, art: { shape: p.art.shape, tint: p.art.tint } });
      }
      const subtotalCents = items.reduce((s, i) => s + i.priceCents * i.quantity, 0);
      const shippingCents = shippingFor(subtotalCents);
      const totalCents = subtotalCents + shippingCents;
      if (totalCents !== input.expectedTotalCents) throw conflict('PRICE_CHANGED', 'A price in your bag changed. Please check the new total.');
      const payment = input.payment.method === 'cod'
        ? { method: 'cod' as const, status: 'pending' as const }
        : input.payment.method === 'card_test'
          ? { method: input.payment.method, status: 'paid' as const, provider: 'Mastercard', last4: input.payment.last4, reference: chargeTestCard(input.payment.last4, input.payment.bankCode) }
          : { method: input.payment.method, status: 'paid' as const, provider: input.payment.provider, phone: input.payment.phone, reference: chargeSandbox(input.payment.phone) };
      const [order] = await Order.create([{
        number: `UDG-${randomCode(8)}`, user: user._id, idempotencyKey: input.idempotencyKey, items, subtotalCents, shippingCents, totalCents, payment,
        address: { fullName: address.fullName, phone: address.phone, city: address.city, district: address.district, street: address.street, notes: address.notes },
        history: [{ status: 'placed', at: new Date(), note: 'Order received' }],
      }], { session });
      cart.set('items', []);
      await cart.save({ session });
      return order!.toObject() as unknown as OrderRow;
    });
  } catch (e) {
    // A double click raced us: hand back the order the first click created.
    const winner = await existing();
    if (winner) return winner;
    throw e;
  } finally {
    await session.endSession();
  }
}

export async function changeStatus(filter: { _id: string; user?: Types.ObjectId }, next: OrderStatus, note: string, allowedFrom?: readonly OrderStatus[]): Promise<OrderRow> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const order = await Order.findOne(filter).session(session);
      if (!order) throw notFound('The order');
      if (!NEXT_STATUS[order.status].includes(next) || (allowedFrom && !allowedFrom.includes(order.status))) {
        throw conflict('INVALID_STATUS', `An order that is ${order.status} cannot become ${next}`);
      }
      order.status = next;
      order.history.push({ status: next, at: new Date(), note });
      if (next === 'delivered' && order.payment.status === 'pending') order.payment.status = 'paid';
      if (next === 'cancelled') {
        order.payment.status = order.payment.status === 'paid' ? 'refunded' : 'void';
        for (const i of order.items) {
          // Give the stock back; if the admin removed that size, only the sales counter changes.
          const restored = await Product.updateOne({ _id: i.product, 'variants._id': i.variantId }, { $inc: { 'variants.$.stock': i.quantity, soldCount: -i.quantity } }, { session });
          if (!restored.matchedCount) await Product.updateOne({ _id: i.product }, { $inc: { soldCount: -i.quantity } }, { session });
        }
      }
      await order.save({ session });
      const row = order.toObject() as unknown as OrderRow;
      // Customers who cancel by themselves already know.
      if (!filter.user) await notifyStep(row, note, session);
      return row;
    });
  } finally {
    await session.endSession();
  }
}
