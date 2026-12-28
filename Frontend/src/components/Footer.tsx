import { useQuery } from '@tanstack/react-query';
import { ArrowUp, ArrowUpRight, AtSign, Banknote, CreditCard, Heart, House, Info, KeyRound, LayoutDashboard, LifeBuoy, MapPin, MapPinned, MessageCircle, Package, Phone, ShoppingBag, Smartphone, Truck, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { FREE_SHIPPING_CENTS } from '@shared/schemas.ts';
import type { Taxonomy } from '@shared/types.ts';
import { api } from '../lib/api.ts';
import { BRAND, CONTACT } from '../lib/brand.ts';
import { moneyShort } from '../lib/format.ts';
import { CAMPAIGN } from '../lib/scenes.ts';
import { Logo } from './Logo.tsx';

const PROMISES: [LucideIcon, string, string][] = [
  [Truck, 'Delivered to your door', `Free from ${moneyShort(FREE_SHIPPING_CENTS)}`],
  [Banknote, 'Cash on delivery', 'Pay when it is in your hands'],
  [KeyRound, 'Protected by your PIN', 'Only you can confirm an order'],
  [MapPinned, 'Follow every step', 'From our shelf to your street'],
];
const digits = (v: string) => v.replace(/\D/g, '');
const REACH = ([
  [CONTACT.phone, Phone, CONTACT.phone, `tel:+${digits(CONTACT.phone)}`], [CONTACT.whatsapp, MessageCircle, 'WhatsApp', `https://wa.me/${digits(CONTACT.whatsapp)}`],
  [CONTACT.email, AtSign, CONTACT.email, `mailto:${CONTACT.email}`], [CONTACT.instagram, ArrowUpRight, 'Instagram', CONTACT.instagram],
  [CONTACT.facebook, ArrowUpRight, 'Facebook', CONTACT.facebook], [CONTACT.tiktok, ArrowUpRight, 'TikTok', CONTACT.tiktok],
] as [string, LucideIcon, string, string][]).filter(([on]) => on);

function Column({ title, links }: { title: string; links: readonly (readonly [to: string, label: string, icon?: LucideIcon])[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="display text-xl text-white">{title}</h2>
      <ul className="mt-4 space-y-1">{links.map(([to, label, Icon]) => <li key={to}><Link to={to} className="group inline-flex min-h-9 items-center gap-2.5 text-[15px] transition-colors hover:text-white">{Icon && <Icon className="size-4 text-champagne" aria-hidden />}<span className="bg-linear-to-r from-champagne to-champagne bg-[length:0_1px] bg-bottom-left bg-no-repeat pb-0.5 transition-[background-size] duration-300 group-hover:bg-[length:100%_1px]">{label}</span></Link></li>)}</ul>
    </nav>
  );
}
export function Footer() {
  const catalog = useQuery({ queryKey: ['catalog'], queryFn: () => api.get<{ brands: Taxonomy[]; categories: Taxonomy[] }>('/catalog'), staleTime: 300_000 });
  const collections = (catalog.data?.categories ?? []).filter((c) => c.productCount > 0).slice(0, 6).map((c) => [`/shop?category=${c.slug}`, c.name] as const);
  return (
    <footer className="mt-20 overflow-hidden bg-plum-950 text-orchid-200 lg:mt-28">
      <ul className="wrap grid grid-cols-2 gap-x-4 gap-y-8 border-b border-white/10 py-10 lg:grid-cols-4 lg:py-12">
        {PROMISES.map(([Icon, t, d]) => <li key={t} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-full border border-champagne/50 text-champagne"><Icon className="size-5" aria-hidden /></span><div><p className="font-semibold text-white">{t}</p><p className="text-sm">{d}</p></div></li>)}
      </ul>
      <div className="wrap grid gap-x-8 gap-y-12 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:py-16">
        <div className="max-w-sm">
          <Logo light />
          <p className="mt-4 leading-relaxed">{BRAND.name} is the Somali word for a beautiful scent. We pair the resins of home with perfumes from everywhere else.</p>
          {CONTACT.city && <p className="mt-4 flex items-center gap-2"><MapPin className="size-4 text-champagne" aria-hidden />{CONTACT.city}</p>}
          {REACH.length > 0 && <ul className="mt-5 flex flex-wrap gap-2">{REACH.map(([, Icon, label, href]) => <li key={label}><a href={href} rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm text-white transition hover:border-champagne hover:bg-white/5"><Icon className="size-4 text-champagne" aria-hidden />{label}</a></li>)}</ul>}
          <h2 className="mt-7 text-sm font-semibold text-white">Ways to pay</h2>
          <ul className="mt-2.5 flex flex-wrap gap-2 text-sm">{([[Banknote, 'Cash on delivery'], [Smartphone, 'Mobile money'], [CreditCard, 'Mastercard']] as const).map(([Icon, l]) => <li key={l} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-white/8 px-3 text-white"><Icon className="size-4 text-champagne" aria-hidden />{l}</li>)}</ul>
        </div>
        <Column title="Shop" links={Object.values(CAMPAIGN).map((c) => [c.to, c.nav] as const)} />
        {collections.length > 0 && <Column title="Collections" links={collections} />}
        <Column title="Help and account" links={[['/services', 'Delivery and payment', LifeBuoy], ['/account/help', 'Ask for help', MessageCircle], ['/account/orders', 'Track an order', Package], ['/account', 'My account', LayoutDashboard], ['/account/wishlist', 'Wishlist', Heart], ['/bag', 'Shopping bag', ShoppingBag], ['/about', `About ${BRAND.name}`, Info], ['/', 'Home', House]]} />
      </div>
      <div className="wrap flex flex-wrap items-center justify-between gap-4 border-t border-white/10 py-5 text-sm"><p>© {new Date().getFullYear()} {BRAND.name}. {BRAND.tagline}.</p><button type="button" onClick={() => window.scrollTo({ top: 0 })} className="group inline-flex min-h-11 items-center gap-2 font-medium text-white">Back to top<span className="grid size-9 place-items-center rounded-full border border-white/20 transition group-hover:-translate-y-0.5 group-hover:border-champagne"><ArrowUp className="size-4" aria-hidden /></span></button></div>
    </footer>
  );
}
