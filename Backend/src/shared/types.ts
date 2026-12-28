/** API response shapes shared with the frontend. */
import type { OrderStatus, Role, ProductInput, BOTTLE_SHAPES, GENDERS, CONCENTRATIONS, FAMILIES, HELP_STATUSES, HELP_TOPICS } from './schemas.ts';

export interface Page<T> { items: T[]; page: number; pages: number; total: number }
export interface Address { id: string; label: string; fullName: string; phone: string; city: string; district: string; street: string; notes: string; isDefault: boolean }
export interface Me { id: string; name: string; email: string; phone: string; role: Role; avatarUrl: string | null; hasPin: boolean; mustChangePassword: boolean; addresses: Address[]; createdAt: string }
export interface Taxonomy { id: string; name: string; slug: string; description: string; productCount: number }
export interface Variant { id: string; sizeMl: number; priceCents: number; stock: number }
export interface Product {
  id: string; name: string; slug: string; description: string;
  brand: { id: string; name: string; slug: string }; category: { id: string; name: string; slug: string };
  gender: (typeof GENDERS)[number]; concentration: (typeof CONCENTRATIONS)[number]; family: (typeof FAMILIES)[number];
  notes: ProductInput['notes']; variants: Variant[]; images: string[]; imageIds: string[];
  art: { shape: (typeof BOTTLE_SHAPES)[number]; tint: string };
  isActive: boolean; isFeatured: boolean; ratingAvg: number; ratingCount: number; soldCount: number; createdAt: string; updatedAt: string;
}
export interface CartLine { productId: string; variantId: string; quantity: number; name: string; slug: string; brand: string; sizeMl: number; priceCents: number; stock: number; image: string | null; art: Product['art']; available: boolean }
export interface Cart { items: CartLine[]; subtotalCents: number; shippingCents: number; totalCents: number; count: number }
export interface OrderItem { productId: string; name: string; slug: string; brand: string; sizeMl: number; priceCents: number; quantity: number; image: string | null; art: Product['art'] }
export interface Order {
  id: string; number: string; status: OrderStatus; items: OrderItem[];
  subtotalCents: number; shippingCents: number; totalCents: number;
  address: Omit<Address, 'id' | 'isDefault' | 'label'>;
  payment: { method: 'cod' | 'mobile_money_test' | 'card_test'; status: 'pending' | 'paid' | 'refunded' | 'void'; provider: string; phone: string; /** Card payments only. */ last4: string; reference: string };
  history: { status: OrderStatus; at: string; note: string }[];
  customer?: { id: string; name: string; email: string } | null; createdAt: string;
  invoiceNumber: string; /** Null until the money is received. */ paidAt: string | null;
}
export interface Payment {
  id: string; orderNumber: string; invoiceNumber: string; amountCents: number; status: 'paid' | 'refunded'; method: Order['payment']['method']; provider: string; last4: string; reference: string;
  paidAt: string; refundedAt: string | null; bottles: number; customer?: { name: string; email: string } | null;
}
export interface PaymentPage extends Page<Payment> { paidCents: number; refundedCents: number; paidCount: number }
export interface Review { id: string; rating: number; title: string; comment: string; author: string; createdAt: string; product?: { name: string; slug: string } | null }
/** Perfumes that arrived and still wait for stars, and the reviews already written. */
export interface MyReviews { waiting: (Omit<OrderItem, 'priceCents' | 'quantity'> & { orderId: string; orderNumber: string })[]; done: Review[]; /** Orders that have not arrived yet. */ onTheWay: number }
export interface Notice { id: string; kind: 'order' | 'help'; title: string; text: string; link: string; isRead: boolean; createdAt: string }
export interface HelpRequest {
  id: string; topic: (typeof HELP_TOPICS)[number]; status: (typeof HELP_STATUSES)[number]; order: { id: string; number: string } | null;
  messages: { from: 'customer' | 'store'; text: string; at: string }[]; customer?: { name: string; email: string } | null; createdAt: string; updatedAt: string;
}
/** What the store still has to answer. */
export interface Waiting { orders: number; late: number; help: number; newest: { id: string; number: string } | null }
export interface AdminUser { id: string; name: string; email: string; phone: string; role: Role; isActive: boolean; avatarUrl: string | null; orderCount: number; createdAt: string }
export interface AuditEntry { id: string; actor: string; action: string; target: string; at: string }
export interface Stats {
  days: number;
  kpis: { salesCents: number; orders: number; customers: number; averageCents: number; prevSalesCents: number; prevOrders: number; prevCustomers: number; visitors: number; prevVisitors: number; /** Visitors who were signed in to a customer account. */ signedInVisitors: number };
  daily: { date: string; salesCents: number; orders: number; users: number; visitors: number }[];
  byStatus: { status: OrderStatus; count: number }[];
  topProducts: { name: string; quantity: number; salesCents: number }[];
  lowStock: { id: string; name: string; sizeMl: number; stock: number }[];
  byFamily: { name: string; salesCents: number; quantity: number }[];
  byBrand: { name: string; salesCents: number; quantity: number }[];
  byCity: { name: string; salesCents: number; orders: number }[];
  byPayment: { name: string; salesCents: number; orders: number }[];
  /** Monday first. */
  byWeekday: { name: string; orders: number; salesCents: number }[];
  money: { receivedCents: number; waitingCents: number; refundedCents: number };
  topCustomers: { id: string; name: string; email: string; orders: number; salesCents: number }[];
}
/** One year, month by month. Months that have not started yet are null. */
export interface Performance {
  year: number; years: number[];
  months: ({ bottles: number; revenueCents: number } | null)[];
  /** December of the year before, for January's change. */
  before: { bottles: number; revenueCents: number };
  total: { bottles: number; revenueCents: number };
  /** The same part of the year before. */
  previous: { bottles: number; revenueCents: number };
}
export interface ApiErrorBody { error: { code: string; message: string; fields?: Record<string, string> } }
