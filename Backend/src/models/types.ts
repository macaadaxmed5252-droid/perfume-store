import type { Types } from 'mongoose';
import type { BOTTLE_SHAPES, CONCENTRATIONS, FAMILIES, GENDERS, HELP_STATUSES, HELP_TOPICS, OrderStatus, PAYMENT_METHODS, Role } from '../shared/schemas.ts';

type Id = Types.ObjectId;
interface Stamps { createdAt: Date; updatedAt: Date }
export interface Art { shape: (typeof BOTTLE_SHAPES)[number]; tint: string }
export interface IAddress { _id: Id; label: string; fullName: string; phone: string; city: string; district: string; street: string; notes: string; isDefault: boolean }
export interface IUser extends Stamps {
  name: string; email: string; passwordHash: string; role: Role; phone: string; avatar: Id | null; isActive: boolean; mustChangePassword: boolean;
  pinHash: string | null; loginFails: number; loginLockedUntil: Date | null; pinFails: number; pinLockedUntil: Date | null;
  addresses: Types.DocumentArray<IAddress>; wishlist: Id[]; recent: Id[];
}
export interface ISession extends Stamps { tokenHash: string; user: Id; expiresAt: Date }
export interface ITaxonomy extends Stamps { name: string; slug: string; description: string }
export interface IImage extends Stamps { data?: Buffer; mime: 'image/webp' | 'image/jpeg' | 'image/png'; kind: 'avatar' | 'product'; owner: Id }
export interface IVariant { _id: Id; sizeMl: number; priceCents: number; stock: number }
export interface IProduct extends Stamps {
  name: string; slug: string; brand: Id; category: Id; description: string;
  gender: (typeof GENDERS)[number]; concentration: (typeof CONCENTRATIONS)[number]; family: (typeof FAMILIES)[number];
  notes: { top: string[]; heart: string[]; base: string[] }; variants: IVariant[]; images: Id[]; art: Art;
  isActive: boolean; isFeatured: boolean; ratingAvg: number; ratingCount: number; soldCount: number; minPriceCents: number;
}
export interface ICart extends Stamps { user: Id; items: { product: Id; variantId: Id; quantity: number }[] }
export interface IOrder extends Stamps {
  number: string; user: Id; idempotencyKey: string; status: OrderStatus;
  items: { product: Id; variantId: Id; name: string; slug: string; brand: string; sizeMl: number; priceCents: number; quantity: number; image: Id | null; art: Art }[];
  subtotalCents: number; shippingCents: number; totalCents: number;
  address: { fullName: string; phone: string; city: string; district: string; street: string; notes: string };
  payment: { method: (typeof PAYMENT_METHODS)[number]; status: 'pending' | 'paid' | 'refunded' | 'void'; provider: string; phone: string; last4?: string; reference: string };
  history: { status: OrderStatus; at: Date; note: string }[];
}
export interface IReview extends Stamps { product: Id; user: Id; rating: number; title: string; comment: string }
export interface INotice extends Stamps { user: Id; kind: 'order' | 'help'; title: string; text: string; link: string; isRead: boolean }
export interface IHelp extends Stamps { user: Id; order: Id | null; topic: (typeof HELP_TOPICS)[number]; status: (typeof HELP_STATUSES)[number]; messages: { from: 'customer' | 'store'; text: string; at: Date }[] }
/** One browser on one day (Mogadishu time). Only a hash of its random id is kept, never an IP address. */
export interface IVisit extends Stamps { day: string; visitor: string; customer: boolean }
export interface IAudit extends Stamps { actor: Id; actorName: string; action: string; target: string }
