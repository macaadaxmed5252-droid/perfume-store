import type { OrderRow, ProductRow, UserDoc, WithId } from '../models/index.ts';
import { imageUrl } from './images.ts';
import { invoiceNumber, paidAt } from './payments.ts';
import type { Address, Me, Order, Product } from '../shared/types.ts';

type Named = WithId<{ name: string; slug: string }>;
export type PopulatedProduct = Omit<ProductRow, 'brand' | 'category'> & { brand: Named | null; category: Named | null };
const named = (v: Named | null) => (v ? { id: String(v._id), name: v.name, slug: v.slug } : { id: '', name: 'Unknown', slug: '' });

export function productDto(p: PopulatedProduct): Product {
  return {
    id: String(p._id), name: p.name, slug: p.slug, description: p.description, brand: named(p.brand), category: named(p.category),
    gender: p.gender, concentration: p.concentration, family: p.family,
    notes: { top: [...(p.notes.top)], heart: [...(p.notes.heart)], base: [...(p.notes.base)] },
    variants: p.variants.map((v) => ({ id: String(v._id), sizeMl: v.sizeMl, priceCents: v.priceCents, stock: v.stock })).sort((a, b) => a.sizeMl - b.sizeMl),
    images: p.images.map((i) => imageUrl(i)!), imageIds: p.images.map(String), art: { shape: p.art.shape, tint: p.art.tint },
    isActive: p.isActive, isFeatured: p.isFeatured, ratingAvg: p.ratingAvg, ratingCount: p.ratingCount, soldCount: p.soldCount, createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(),
  };
}
export function meDto(u: UserDoc): Me {
  return {
    id: String(u._id), name: u.name, email: u.email, phone: u.phone, role: u.role, avatarUrl: imageUrl(u.avatar), hasPin: Boolean(u.pinHash),
    mustChangePassword: u.mustChangePassword, createdAt: u.createdAt.toISOString(),
    addresses: u.addresses.map((a): Address => ({ id: String(a._id), label: a.label, fullName: a.fullName, phone: a.phone, city: a.city, district: a.district, street: a.street, notes: a.notes, isDefault: a.isDefault })),
  };
}
export function orderDto(o: OrderRow, customer?: WithId<{ name: string; email: string }> | null): Order {
  return {
    id: String(o._id), number: o.number, status: o.status,
    items: o.items.map((i) => ({ productId: String(i.product), name: i.name, slug: i.slug, brand: i.brand, sizeMl: i.sizeMl, priceCents: i.priceCents, quantity: i.quantity, image: imageUrl(i.image), art: { shape: i.art.shape, tint: i.art.tint } })),
    subtotalCents: o.subtotalCents, shippingCents: o.shippingCents, totalCents: o.totalCents,
    address: { fullName: o.address.fullName, phone: o.address.phone, city: o.address.city, district: o.address.district, street: o.address.street, notes: o.address.notes },
    payment: { method: o.payment.method, status: o.payment.status, provider: o.payment.provider, phone: o.payment.phone, last4: o.payment.last4 ?? '', reference: o.payment.reference },
    history: o.history.map((h) => ({ status: h.status, at: h.at.toISOString(), note: h.note })), createdAt: o.createdAt.toISOString(), invoiceNumber: invoiceNumber(o.number), paidAt: paidAt(o)?.toISOString() ?? null,
    ...(customer === undefined ? {} : { customer: customer && { id: String(customer._id), name: customer.name, email: customer.email } }),
  };
}
