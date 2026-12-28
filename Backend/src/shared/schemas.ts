/** Validation rules used by BOTH the API and the browser forms. Keep free of Node imports. */
import { z } from 'zod';
import { bankCode, CARD_ENDINGS } from './cards.ts';

export const GENDERS = ['women', 'men', 'unisex'] as const;
export const CONCENTRATIONS = ['Parfum', 'Eau de Parfum', 'Eau de Toilette', 'Eau de Cologne', 'Perfume Oil'] as const;
export const FAMILIES = ['Floral', 'Woody', 'Amber', 'Fresh', 'Citrus', 'Gourmand', 'Oud', 'Musk'] as const;
export const ORDER_STATUSES = ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'] as const;
export const PAYMENT_METHODS = ['cod', 'mobile_money_test', 'card_test'] as const;
export const MOBILE_PROVIDERS = ['EVC Plus', 'eDahab', 'ZAAD', 'Sahal'] as const;
export const SORTS = ['featured', 'newest', 'price_asc', 'price_desc', 'rating', 'bestselling'] as const;
export const BOTTLE_SHAPES = ['tall', 'round', 'square', 'flask', 'arch'] as const;
export const ROLES = ['user', 'admin'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type Role = (typeof ROLES)[number];

/** The only forward steps an admin may take. */
export const NEXT_STATUS: Record<OrderStatus, readonly OrderStatus[]> = {
  placed: ['confirmed', 'cancelled'],
  confirmed: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};
/** A new order without any answer from the store for this long is too late. */
export const LATE_MINUTES = 60;
export const isLate = (o: { status: OrderStatus; createdAt: string }, now: number) => o.status === 'placed' && now - Date.parse(o.createdAt) >= LATE_MINUTES * 60_000;
export const USER_CANCELLABLE: readonly OrderStatus[] = ['placed', 'confirmed'];

export const MAX_QTY = 10;
export const FREE_SHIPPING_CENTS = 15_000;
export const SHIPPING_CENTS = 500;
export const shippingFor = (subtotal: number) => (subtotal === 0 || subtotal >= FREE_SHIPPING_CENTS ? 0 : SHIPPING_CENTS);

const hasLetter = /\p{L}/u;
const noControl = /^[^\p{Cc}<>]*$/u;
const repeated = /(\p{L})\1{3,}/iu;

/** A person or place name: letters only, never digits. */
const nameText = (label: string, max = 60) =>
  z.string({ error: `${label} must be text` }).trim()
    .min(2, `${label} needs at least 2 letters`).max(max, `${label} is too long`)
    .regex(/^\p{L}[\p{L}\p{M}'’. -]*$/u, `${label} can contain letters only, not numbers or symbols`)
    .refine((v) => !repeated.test(v), `${label} does not look real`);

/** Free text that may contain digits but must contain words. */
const words = (label: string, min: number, max: number) =>
  z.string({ error: `${label} must be text` }).trim()
    .min(min, `${label} needs at least ${min} characters`).max(max, `${label} can be at most ${max} characters`)
    .refine((v) => hasLetter.test(v), `${label} must contain words, not only numbers`)
    .refine((v) => /^[^\p{Cc}<>]*$/u.test(v.replace(/[\r\n\t]/g, ' ')), `${label} contains characters that are not allowed`);

const optionalText = (label: string, max: number) =>
  z.string({ error: `${label} must be text` }).trim().max(max, `${label} can be at most ${max} characters`)
    .refine((v) => noControl.test(v.replace(/[\r\n\t]/g, ' ')), `${label} contains characters that are not allowed`);

const wholeNumber = (label: string, min: number, max: number) =>
  z.number({ error: `${label} must be a number` }).int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`).max(max, `${label} can be at most ${max}`);

export const objectId = z.string({ error: 'Invalid id' }).regex(/^[a-f0-9]{24}$/, 'Invalid id');
export const email = z.string({ error: 'Email must be text' }).trim().toLowerCase().max(120, 'Email is too long').pipe(z.email('Enter a valid email address'));
export const phone = z.string({ error: 'Phone must be text' }).trim().transform((v) => v.replace(/[\s()-]/g, ''))
  .pipe(z.string().regex(/^\+[1-9]\d{8,14}$/, 'Use the international format, for example +252612345678'));
export const somaliMobile = z.string({ error: 'Phone must be text' }).trim().transform((v) => v.replace(/[\s()-]/g, ''))
  .pipe(z.string().regex(/^\+252[679]\d{8}$/, 'Enter a Somali mobile number, for example +252612345678'));
/** The form shows these as a live checklist and the API enforces the same list. */
export const PASSWORD_RULES = [
  { label: 'At least 8 characters', error: 'Use at least 8 characters', test: (v: string) => v.length >= 8 },
  { label: 'One capital letter (A)', error: 'Add a capital letter', test: (v: string) => /\p{Lu}/u.test(v) },
  { label: 'One small letter (a)', error: 'Add a small letter', test: (v: string) => /\p{Ll}/u.test(v) },
  { label: 'One number (1)', error: 'Add a number', test: (v: string) => /\d/.test(v) },
  { label: 'One symbol (! @ # ?)', error: 'Add a symbol such as ! @ # ?', test: (v: string) => /[^\p{L}\p{M}\d\s]/u.test(v) },
] as const;
export const password = z.string({ error: 'Password must be text' }).max(72, 'Use at most 72 characters')
  .superRefine((v, ctx) => { for (const r of PASSWORD_RULES) if (!r.test(v)) ctx.addIssue({ code: 'custom', message: r.error }); });
export const pin = z.string({ error: 'PIN must be 4 digits' }).regex(/^\d{4}$/, 'PIN must be exactly 4 digits');
export const newPin = pin
  .refine((v) => !/^(\d)\1{3}$/.test(v), 'Do not repeat one digit four times')
  .refine((v) => !'0123456789'.includes(v) && !'9876543210'.includes(v), 'Do not use a simple sequence such as 1234');

export const registerSchema = z.strictObject({ name: nameText('Name'), email, password });
export const loginSchema = z.strictObject({ email, password: z.string({ error: 'Password must be text' }).min(1, 'Enter your password').max(72, 'Password is too long') });
export const changePasswordSchema = z.strictObject({ currentPassword: z.string().min(1, 'Enter your current password').max(72), newPassword: password })
  .refine((v) => v.currentPassword !== v.newPassword, { path: ['newPassword'], message: 'Choose a different password' });
export const setPinSchema = z.strictObject({ password: z.string().min(1, 'Enter your account password').max(72), pin: newPin });
export const profileSchema = z.strictObject({ name: nameText('Name'), phone: z.union([z.literal(''), phone]) });
export const addressSchema = z.strictObject({
  label: words('Label', 2, 30), fullName: nameText('Full name'), phone,
  city: nameText('City', 50), district: words('District', 2, 60), street: words('Street', 3, 120),
  notes: optionalText('Notes', 200).default(''), isDefault: z.boolean().default(false),
});

const quantity = wholeNumber('Quantity', 1, MAX_QTY);
export const cartItemSchema = z.strictObject({ productId: objectId, variantId: objectId, quantity });
export const cartQuantitySchema = z.strictObject({ quantity });
export const cartItemsSchema = z.strictObject({ items: z.array(cartItemSchema).max(30, 'Too many items') });

export const checkoutSchema = z.strictObject({
  addressId: objectId,
  payment: z.discriminatedUnion('method', [
    z.strictObject({ method: z.literal('cod') }),
    z.strictObject({ method: z.literal('mobile_money_test'), provider: z.enum(MOBILE_PROVIDERS), phone: somaliMobile }),
    z.strictObject({ method: z.literal('card_test'), last4: z.enum(CARD_ENDINGS), bankCode }),
  ]),
  pin,
  expectedTotalCents: wholeNumber('Total', 1, 100_000_000),
  idempotencyKey: z.uuid('Invalid request key'),
});
/** A random id the browser keeps, so one person counts once a day. */
export const visitSchema = z.strictObject({ visitor: z.uuid('Invalid visitor') });
export const cancelSchema = z.strictObject({ reason: words('Reason', 3, 200) });
export const MAX_RECENT = 12;
export const recentSchema = z.strictObject({ ids: z.array(objectId).min(1).max(MAX_RECENT) });
export const idsQuerySchema = z.strictObject({ ids: z.string().regex(/^[a-f0-9]{24}(,[a-f0-9]{24}){0,11}$/, 'Invalid list').transform((v) => v.split(',')) });
/** May stay empty, but not hold only numbers or symbols. */
const optionalWords = (label: string, max: number) => optionalText(label, max).refine((v) => v === '' || hasLetter.test(v), `${label} must contain words, not only numbers`).default('');
/** The stars are enough; the words are optional. */
export const reviewSchema = z.strictObject({ rating: wholeNumber('Rating', 1, 5), title: optionalWords('Title', 80), comment: optionalWords('Review', 1000) });

export const HELP_TOPICS = ['Order or delivery', 'Damaged or wrong perfume', 'Payment or refund', 'Something else'] as const;
export const HELP_STATUSES = ['open', 'solved'] as const;
export const MAX_HELP_MESSAGES = 60;
const helpText = words('Message', 5, 1500);
export const helpSchema = z.strictObject({ topic: z.enum(HELP_TOPICS, 'Choose a topic'), orderId: objectId.optional(), message: helpText });
export const helpMessageSchema = z.strictObject({ message: helpText });
export const helpReplySchema = z.strictObject({ message: helpText, solved: z.boolean().default(false) });
export const helpStatusSchema = z.strictObject({ status: z.enum(HELP_STATUSES) });
/** Marks this notification and every older one as read. */
export const readNoticesSchema = z.strictObject({ upTo: objectId });

const notes = z.array(nameText('Note', 40)).min(1, 'Add at least one note').max(8, 'Use at most 8 notes');
export const variantSchema = z.strictObject({
  id: objectId.optional(),
  sizeMl: wholeNumber('Size', 1, 1000),
  priceCents: wholeNumber('Price', 50, 10_000_000),
  stock: wholeNumber('Stock', 0, 100_000),
});
export const productSchema = z.strictObject({
  name: words('Product name', 2, 80), brandId: objectId, categoryId: objectId,
  description: words('Description', 20, 2000),
  gender: z.enum(GENDERS), concentration: z.enum(CONCENTRATIONS), family: z.enum(FAMILIES),
  notes: z.strictObject({ top: notes, heart: notes, base: notes }),
  variants: z.array(variantSchema).min(1, 'Add at least one size').max(6, 'Use at most 6 sizes')
    .refine((v) => new Set(v.map((x) => x.sizeMl)).size === v.length, 'Each size can appear only once'),
  imageIds: z.array(objectId).max(6, 'Use at most 6 images'),
  art: z.strictObject({ shape: z.enum(BOTTLE_SHAPES), tint: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Choose a color') }),
  isActive: z.boolean(), isFeatured: z.boolean(),
  /** When editing: the updatedAt the form was loaded with, so newer stock is never overwritten. */
  version: z.iso.datetime().optional(),
});
export const taxonomySchema = z.strictObject({ name: words('Name', 2, 50), description: optionalText('Description', 300).default('') });

const page = z.string().regex(/^[1-9]\d{0,3}$/, 'Invalid page').transform(Number).default(1);
const search = optionalText('Search', 60).optional();
const dollars = z.string().regex(/^\d{1,6}$/, 'Price must be a whole number').transform((v) => Number(v) * 100).optional();
const slug = z.string().regex(/^[a-z0-9-]{1,120}$/, 'Invalid filter');
export const slugSchema = slug;
export const productQuerySchema = z.strictObject({
  q: search, category: slug.optional(), brand: slug.optional(),
  gender: z.enum(GENDERS).optional(), family: z.enum(FAMILIES).optional(), concentration: z.enum(CONCENTRATIONS).optional(),
  min: dollars, max: dollars, inStock: z.literal('1').optional(), sort: z.enum(SORTS).default('featured'), page,
}).refine((v) => v.min === undefined || v.max === undefined || v.min <= v.max, { path: ['max'], message: 'Maximum price must not be below the minimum' });
export const pageQuerySchema = z.strictObject({ page });
export const adminProductQuerySchema = z.strictObject({ q: search, page, state: z.enum(['active', 'hidden', 'low']).optional() });
export const adminOrderQuerySchema = z.strictObject({ q: search, page, status: z.enum(ORDER_STATUSES).optional(), late: z.literal('1').optional() });
export const adminHelpQuerySchema = z.strictObject({ page, status: z.enum(HELP_STATUSES).optional() });
export const adminUserQuerySchema = z.strictObject({ q: search, page, role: z.enum(ROLES).optional() });
export const statsQuerySchema = z.strictObject({ days: z.enum(['7', '30', '90', '365']).default('30').transform(Number) });
export const performanceQuerySchema = z.strictObject({ year: z.string().regex(/^20\d{2}$/, 'Invalid year').transform(Number).optional() });
export const orderStatusSchema = z.strictObject({ status: z.enum(ORDER_STATUSES), note: optionalText('Note', 200).default('') });
export const userUpdateSchema = z.strictObject({ role: z.enum(ROLES).optional(), isActive: z.boolean().optional() })
  .refine((v) => v.role !== undefined || v.isActive !== undefined, 'Nothing to change');

export type ProductInput = z.infer<typeof productSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
