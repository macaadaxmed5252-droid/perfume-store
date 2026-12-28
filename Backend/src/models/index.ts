import mongoose, { Schema, type HydratedDocument, type Types } from 'mongoose';
import { BOTTLE_SHAPES, CONCENTRATIONS, FAMILIES, GENDERS, HELP_STATUSES, HELP_TOPICS, MAX_QTY, ORDER_STATUSES, PAYMENT_METHODS, ROLES } from '../shared/schemas.ts';
import type { IAddress, IAudit, ICart, IHelp, IImage, INotice, IOrder, IProduct, IReview, ISession, ITaxonomy, IUser, IVisit } from './types.ts';

mongoose.set('strictQuery', 'throw');
const text = { type: String, required: true, trim: true } as const;
const whole = { type: Number, required: true, min: 0, validate: { validator: Number.isInteger, message: '{PATH} must be a whole number' } } as const;
const ref = (model: string) => ({ type: Schema.Types.ObjectId, ref: model, required: true }) as const;
const opts = { timestamps: true, strict: 'throw' } as const;

const addressSchema = new Schema<IAddress>({
  label: text, fullName: text, phone: text, city: text, district: text, street: text,
  notes: { type: String, default: '' }, isDefault: { type: Boolean, default: false },
});
const userSchema = new Schema<IUser>({
  name: { ...text, maxlength: 60 }, email: { ...text, lowercase: true, unique: true },
  passwordHash: { type: String, required: true }, role: { type: String, enum: ROLES, default: 'user', required: true },
  phone: { type: String, default: '' }, avatar: { type: Schema.Types.ObjectId, ref: 'Image', default: null },
  isActive: { type: Boolean, default: true, required: true }, mustChangePassword: { type: Boolean, default: false, required: true },
  pinHash: { type: String, default: null },
  loginFails: { type: Number, default: 0 }, loginLockedUntil: { type: Date, default: null },
  pinFails: { type: Number, default: 0 }, pinLockedUntil: { type: Date, default: null },
  addresses: { type: [addressSchema], default: [] },
  wishlist: { type: [{ type: Schema.Types.ObjectId, ref: 'Product' }], default: [] },
  recent: { type: [{ type: Schema.Types.ObjectId, ref: 'Product' }], default: [] },
}, opts);
userSchema.index({ createdAt: -1 });

const sessionSchema = new Schema<ISession>({ tokenHash: { type: String, required: true, unique: true }, user: ref('User'), expiresAt: { type: Date, required: true } }, opts);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ user: 1 });

const taxonomy = () => new Schema<ITaxonomy>({ name: text, slug: { type: String, required: true, unique: true }, description: { type: String, default: '' } }, opts);
const imageSchema = new Schema<IImage>({ /** Only without Cloudinary. */ data: { type: Buffer }, mime: { type: String, enum: ['image/webp', 'image/jpeg', 'image/png'], required: true }, kind: { type: String, enum: ['avatar', 'product'], required: true }, owner: ref('User') }, opts);

const art = { shape: { type: String, enum: BOTTLE_SHAPES, required: true }, tint: { type: String, required: true } };
const productSchema = new Schema<IProduct>({
  name: text, slug: { type: String, required: true, unique: true }, brand: ref('Brand'), category: ref('Category'), description: text,
  gender: { type: String, enum: GENDERS, required: true }, concentration: { type: String, enum: CONCENTRATIONS, required: true }, family: { type: String, enum: FAMILIES, required: true },
  notes: { top: { type: [String], required: true }, heart: { type: [String], required: true }, base: { type: [String], required: true } },
  variants: { type: [new Schema({ sizeMl: whole, priceCents: whole, stock: whole })], required: true },
  images: { type: [{ type: Schema.Types.ObjectId, ref: 'Image' }], default: [] }, art,
  isActive: { type: Boolean, default: true, required: true }, isFeatured: { type: Boolean, default: false, required: true },
  ratingAvg: { type: Number, default: 0, required: true }, ratingCount: { type: Number, default: 0, required: true }, soldCount: { type: Number, default: 0, required: true },
  minPriceCents: whole,
}, opts);
productSchema.index({ isActive: 1, isFeatured: -1, createdAt: -1 });
productSchema.index({ brand: 1 });
productSchema.index({ category: 1 });

const cartSchema = new Schema<ICart>({
  user: { ...ref('User'), unique: true },
  items: { type: [new Schema({ product: ref('Product'), variantId: { type: Schema.Types.ObjectId, required: true }, quantity: { type: Number, required: true, min: 1, max: MAX_QTY } }, { _id: false })], default: [] },
}, { ...opts, optimisticConcurrency: true });

const orderSchema = new Schema<IOrder>({
  number: { type: String, required: true, unique: true }, user: ref('User'), idempotencyKey: { type: String, required: true },
  status: { type: String, enum: ORDER_STATUSES, default: 'placed', required: true },
  items: { type: [new Schema({ product: ref('Product'), variantId: { type: Schema.Types.ObjectId, required: true }, name: text, slug: text, brand: text, sizeMl: whole, priceCents: whole, quantity: whole, image: { type: Schema.Types.ObjectId, default: null }, art }, { _id: false })], required: true },
  subtotalCents: whole, shippingCents: whole, totalCents: whole,
  address: { fullName: text, phone: text, city: text, district: text, street: text, notes: { type: String, default: '' } },
  payment: { method: { type: String, enum: PAYMENT_METHODS, required: true }, status: { type: String, enum: ['pending', 'paid', 'refunded', 'void'], required: true }, provider: { type: String, default: '' }, phone: { type: String, default: '' }, last4: { type: String, default: '' }, reference: { type: String, default: '' } },
  history: { type: [new Schema({ status: { type: String, enum: ORDER_STATUSES, required: true }, at: { type: Date, required: true }, note: { type: String, default: '' } }, { _id: false })], required: true },
}, opts);
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ user: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

const reviewSchema = new Schema<IReview>({ product: ref('Product'), user: ref('User'), rating: { ...whole, min: 1, max: 5 }, title: { type: String, default: '', trim: true }, comment: { type: String, default: '', trim: true } }, opts);
reviewSchema.index({ product: 1, user: 1 }, { unique: true });
const noticeSchema = new Schema<INotice>({ user: ref('User'), kind: { type: String, enum: ['order', 'help'], required: true }, title: text, text, link: text, isRead: { type: Boolean, default: false, required: true } }, opts);
noticeSchema.index({ user: 1, _id: -1 });
const helpSchema = new Schema<IHelp>({
  user: ref('User'), order: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
  topic: { type: String, enum: HELP_TOPICS, required: true }, status: { type: String, enum: HELP_STATUSES, default: 'open', required: true },
  messages: { type: [new Schema({ from: { type: String, enum: ['customer', 'store'], required: true }, text, at: { type: Date, required: true } }, { _id: false })], required: true },
}, opts);
helpSchema.index({ user: 1, updatedAt: -1 });
helpSchema.index({ status: 1, updatedAt: -1 });
const auditSchema = new Schema<IAudit>({ actor: ref('User'), actorName: text, action: text, target: text }, opts);
auditSchema.index({ createdAt: -1 });
const visitSchema = new Schema<IVisit>({ day: { type: String, required: true }, visitor: { type: String, required: true }, customer: { type: Boolean, default: false, required: true } }, opts);
visitSchema.index({ day: 1, visitor: 1 }, { unique: true });
visitSchema.index({ createdAt: 1 }, { expireAfterSeconds: 750 * 86_400 }); // Two years: enough to compare a year with the one before.

export const User = mongoose.model('User', userSchema);
export const Session = mongoose.model('Session', sessionSchema);
export const Category = mongoose.model('Category', taxonomy());
export const Brand = mongoose.model('Brand', taxonomy());
export const Image = mongoose.model('Image', imageSchema);
export const Product = mongoose.model('Product', productSchema);
export const Cart = mongoose.model('Cart', cartSchema);
export const Order = mongoose.model('Order', orderSchema);
export const Review = mongoose.model('Review', reviewSchema);
export const Notice = mongoose.model('Notice', noticeSchema);
export const Help = mongoose.model('Help', helpSchema);
export const Audit = mongoose.model('Audit', auditSchema);
export const Visit = mongoose.model('Visit', visitSchema);

export type WithId<T> = T & { _id: Types.ObjectId };
export type UserDoc = HydratedDocument<IUser>;
export type ProductRow = WithId<IProduct>;
export type OrderRow = WithId<IOrder>;
