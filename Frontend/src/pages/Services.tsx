import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Banknote, Droplets, Heart, KeyRound, Lock, MapPinned, Plus, RotateCcw, Smartphone, SunDim, Truck, Wind, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { FREE_SHIPPING_CENTS, MAX_QTY, shippingFor, SHIPPING_CENTS } from '@shared/schemas.ts';
import type { Page, Product } from '@shared/types.ts';
import { Bottle, ProductVisual } from '../components/Bottle.tsx';
import { SceneBanner } from '../components/SceneBanner.tsx';
import { ButtonLink } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { money, moneyShort } from '../lib/format.ts';

const ease = [0.22, 1, 0.36, 1] as const;
const STEPS = [
  ['Placed', 'You confirm with your PIN and we receive the order.'],
  ['Confirmed', 'We check the bottles and the address.'],
  ['Packed', 'Your perfume is wrapped and ready to leave.'],
  ['Shipped', 'It is on the road to your district.'],
  ['Delivered', 'It is in your hands.'],
] as const;
const SIZES = [[30, 'Try it', 'About 300 sprays. Right for a first meeting, a handbag or a gift.', 'h-32'], [50, 'Wear it', 'About 500 sprays. Around four months if you wear it every day.', 'h-40'], [100, 'Live in it', 'About 1,000 sprays. The best price per ml for the scent you never change.', 'h-52']] as const;
const CARE: [LucideIcon, string, string][] = [
  [Droplets, 'Start with soft skin', 'Spray after a shower, over a plain cream. Dry skin drinks perfume faster.'],
  [Wind, 'Let it land, do not rub', 'Neck, wrists and inside the elbows are warm. Rubbing breaks the first notes.'],
  [SunDim, 'Keep it cool and dark', 'Heat and sunlight age a perfume. A drawer is better than a window.'],
];
const FACTS: [string, string][] = [
  ['Delivery fee', `${moneyShort(SHIPPING_CENTS)} for each order`], ['Free delivery', `From ${moneyShort(FREE_SHIPPING_CENTS)}`],
  ['Payment', 'Cash on delivery'], ['Mobile money and Mastercard', 'Practice mode for now, no real money moves'],
  ['Changing your mind', 'Cancel yourself until we pack the order'], ['Most of one bottle', `${MAX_QTY} in one order`],
];
const FAQ = [
  ['Do I need an account?', 'You can browse and fill your bag without one. You sign in only when you check out, and your bag stays with you.'],
  ['How do I follow my order?', 'Open Orders in your account and choose the order. Every step shows there with its date.'],
  ['Why do I need a PIN?', 'It keeps your account yours. Even if someone else holds your phone, they cannot place an order without it.'],
  ['What if I forget my PIN?', 'Open Security in your account and set a new one with your account password.'],
  ['What if I forget my password?', 'Ask the store for a temporary password. You choose a new one the first time you sign in with it.'],
  ['Can I save more than one address?', 'Yes. Save home, work or a relative, and pick one when you check out.'],
  ['What is the difference between Parfum and Eau de Toilette?', 'Strength. Parfum holds the most oil and stays longest. Eau de Toilette is lighter and suits warm days.'],
] as const;

function Tile({ icon: Icon, title, text, tone, className = '', children }: { icon: LucideIcon; title: string; text: string; tone: string; className?: string; children: ReactNode }) {
  return (
    <motion.li initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.6, ease }} className={`relative flex flex-col justify-between gap-6 overflow-hidden rounded-3xl p-5 sm:p-6 ${tone} ${className}`}>
      <div className="relative"><h3 className="display flex items-center gap-3 text-2xl leading-tight"><Icon className="size-6 shrink-0" strokeWidth={1.6} aria-hidden />{title}</h3><p className="mt-2 max-w-sm leading-relaxed opacity-90">{text}</p></div>
      {children}
    </motion.li>
  );
}
/** Move the total and see the delivery price the checkout will charge. */
function DeliveryMeter() {
  const [total, setTotal] = useState(96), cents = total * 100, fee = shippingFor(cents), free = fee === 0, limit = FREE_SHIPPING_CENTS / 100, max = 200;
  return (
    <div className="rounded-3xl bg-white/85 p-5 sm:p-6">
      <div className="flex items-end justify-between gap-4"><p className="text-sm">Bag of<span className="display block text-3xl">{moneyShort(cents)}</span></p><p className="text-right text-sm">Delivery<motion.span key={String(free)} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="display block text-3xl text-plum-700">{free ? 'Free' : money(fee)}</motion.span></p></div>
      <div className="relative mt-3"><input type="range" min={20} max={max} step={1} value={total} onChange={(e) => setTotal(+e.target.value)} aria-label="Bag total in dollars" aria-valuetext={`${moneyShort(cents)}, delivery ${free ? 'free' : money(fee)}`} className="meter" style={{ background: `linear-gradient(90deg, var(--color-plum-700) ${((total - 20) / (max - 20)) * 100}%, var(--color-sand) 0) center / 100% 8px no-repeat` }} /></div>
      <p role="status" className="text-sm">{free ? 'This order travels free.' : `${moneyShort((limit - total) * 100)} more and delivery is free.`}</p>
    </div>
  );
}
function Journey() {
  return (
    <ol className="flex flex-1 flex-col">
      {STEPS.map(([t, d], i) => <li key={t} className="relative flex-1 pb-6 pl-11 last:flex-none last:pb-0">{i < STEPS.length - 1 && <motion.span aria-hidden initial={{ scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ duration: 0.5, delay: 0.3 + i * 0.5, ease: 'linear' }} className="absolute top-3 -bottom-1 left-[11px] w-0.5 origin-top bg-champagne" />}<motion.span aria-hidden initial={{ scale: 0.4, backgroundColor: '#4a1d5c' }} whileInView={{ scale: 1, backgroundColor: '#c9a46a' }} viewport={{ once: true }} transition={{ delay: 0.3 + i * 0.5, type: 'spring', stiffness: 300, damping: 16 }} className="absolute top-0.5 left-0 size-6 rounded-full border-4 border-plum-900" /><p className="text-lg font-semibold">{t}</p><p className="text-orchid-200">{d}</p></li>)}
    </ol>
  );
}
function Receipt() {
  return <dl className="rotate-[-1.5deg] rounded-2xl bg-white p-5 text-ink shadow-[0_24px_40px_-24px_rgb(31_10_41/0.5)]"><div className="flex justify-between"><dt>One bottle</dt><dd>$58.00</dd></div><div className="mt-1.5 flex justify-between"><dt>Delivery</dt><dd>{money(SHIPPING_CENTS)}</dd></div><div className="mt-3 flex items-baseline justify-between border-t border-dashed border-orchid-300 pt-3 font-semibold"><dt>Pay at your door</dt><dd className="display text-2xl">{money(5800 + SHIPPING_CENTS)}</dd></div></dl>;
}
const Pin = () => <div aria-hidden className="flex gap-2.5">{[0, 1, 2, 3].map((i) => <span key={i} className="grid h-16 flex-1 place-items-center rounded-2xl bg-white shadow-sm"><motion.span initial={{ scale: 0 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ delay: 0.4 + i * 0.22, type: 'spring', stiffness: 420, damping: 14 }} className="size-3.5 rounded-full bg-plum-800" /></span>)}</div>;
function Saved() {
  const q = useQuery({ queryKey: ['products', '?sort=featured'], queryFn: () => api.get<Page<Product>>('/products?sort=featured'), staleTime: 300_000 });
  return <ul className="flex -space-x-5">{(q.data?.items ?? []).slice(0, 3).map((p, i) => <li key={p.id} className="relative transition duration-300 hover:z-10 hover:-translate-y-2" style={{ rotate: `${(i - 1) * 5}deg` }}><Link to={`/perfume/${p.slug}`} aria-label={p.name} className="block overflow-hidden rounded-2xl border-4 border-white shadow-md"><ProductVisual item={{ ...p, image: p.images[0] ?? null }} className="h-32 w-24" /></Link><span aria-hidden className="absolute -top-2 -right-1 grid size-8 place-items-center rounded-full bg-plum-700 text-white"><Heart className="size-4 fill-current" /></span></li>)}</ul>;
}
function CancelWindow() {
  return (
    <div>
      <div aria-hidden className="flex gap-1.5">{STEPS.map(([t], i) => <motion.span key={t} initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ delay: 0.2 + i * 0.12, duration: 0.5, ease }} className={`h-3 flex-1 origin-left rounded-full ${i < 2 ? 'bg-plum-700' : 'bg-white/70'}`} />)}</div>
      <div className="mt-3 flex justify-between gap-4 text-[15px] font-medium"><p className="inline-flex items-center gap-2"><RotateCcw className="size-4" aria-hidden />You can cancel</p><p className="inline-flex items-center gap-2"><Lock className="size-4" aria-hidden />Already packed</p></div>
    </div>
  );
}
export default function Services() {
  return (
    <>
      <SceneBanner img="/scenes/services.webp" bg="#edc4a7" dark={false} size="min-h-[37rem] sm:min-h-[30rem] lg:min-h-[clamp(27rem,30vw,36rem)]" title="From our shelf to your door, without surprises" text="Clear prices, a PIN only you know, and an order you can follow to the last street.">
        <div className="mt-7 flex flex-wrap gap-3"><ButtonLink to="/shop">Browse perfumes</ButtonLink><ButtonLink to="/account/orders" look="light"><MapPinned className="size-5" aria-hidden />Track an order</ButtonLink></div>
      </SceneBanner>

      <section className="wrap pt-14 lg:pt-18">
        <h2 className="display max-w-2xl text-3xl leading-[1.08] sm:text-4xl">Everything that happens after you choose</h2>
        <ul className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          <Tile icon={Truck} title="Delivery to your door" text={`${moneyShort(SHIPPING_CENTS)} for each order. Move the slider to see when it becomes free.`} tone="bg-[#f0c8af] text-plum-950" className="sm:col-span-2"><DeliveryMeter /></Tile>
          <Tile icon={MapPinned} title="Live order tracking" text="Five steps, each one dated on your order page." tone="bg-plum-900 text-ivory" className="sm:row-span-2"><Journey /></Tile>
          <Tile icon={Banknote} title="Cash on delivery" text="Pay when the perfume is in your hands. No card needed." tone="bg-[#ecd2a4] text-plum-950"><Receipt /></Tile>
          <Tile icon={KeyRound} title="PIN protection" text="Four digits confirm each order, even if someone else holds your phone." tone="bg-orchid-200 text-plum-950"><Pin /></Tile>
          <Tile icon={Heart} title="Save for later" text="Keep perfumes in your wishlist and move them to your bag when you are ready." tone="bg-[#eac5ca] text-plum-950"><Saved /></Tile>
          <Tile icon={RotateCcw} title="Free cancellation" text="Changed your mind? Cancel from your account until we pack the order. It costs nothing." tone="bg-orchid-300 text-plum-950" className="lg:col-span-2"><CancelWindow /></Tile>
        </ul>
      </section>

      <section className="wrap pt-14 lg:pt-20">
        <div className="grid gap-x-12 gap-y-4 lg:grid-cols-[1.2fr_1fr] lg:items-end"><h2 className="display text-3xl leading-[1.08] sm:text-4xl">Which size should you buy?</h2><p className="text-ink/80">If a perfume is new to you, start small. Wear it for a full day, because the last notes appear only after several hours.</p></div>
        <ul className="mt-10 grid gap-y-10 md:grid-cols-3">{SIZES.map(([ml, name, text, h], i) => <motion.li key={ml} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6, delay: i * 0.12, ease }} className="flex flex-col md:pr-8"><div className="flex items-end border-b-2 md:h-52 border-plum-900"><Bottle art={{ shape: 'arch', tint: '#8b4a9c' }} name={`${ml} ml`} className={`${h} -mb-1 -ml-3`} /></div><p className="mt-5 flex items-baseline gap-3"><span className="display text-3xl">{name}</span><span className="font-semibold text-plum-700">{ml} ml</span></p><p className="mt-2 max-w-xs text-ink/80">{text}</p></motion.li>)}</ul>
      </section>

      <section className="mt-14 bg-plum-900 text-ivory lg:mt-20"><div className="wrap grid gap-x-16 gap-y-10 py-12 lg:grid-cols-[1fr_1.4fr] lg:py-14">
        <h2 className="display text-3xl leading-[1.08] sm:text-4xl">Make it last until evening</h2>
        <ul className="divide-y divide-white/15">{CARE.map(([Icon, t, d]) => <li key={t} className="flex gap-5 py-6 first:pt-0 last:pb-0"><span className="grid size-13 shrink-0 place-items-center rounded-full bg-white/10 text-champagne"><Icon className="size-6" strokeWidth={1.6} aria-hidden /></span><div><h3 className="display text-2xl">{t}</h3><p className="mt-1 text-orchid-200">{d}</p></div></li>)}</ul>
      </div></section>

      <section className="wrap grid gap-x-16 gap-y-8 pt-14 lg:grid-cols-[1fr_1.4fr] lg:pt-20">
        <div><h2 className="display text-3xl leading-[1.08] sm:text-4xl">Delivery and payment</h2><p className="mt-4 max-w-sm text-ink/80">The same numbers you will see at checkout.</p><p className="mt-5 flex gap-2.5 text-plum-700"><Banknote className="size-6" aria-hidden /><Smartphone className="size-6" aria-hidden /></p></div>
        <dl className="grid gap-x-10 sm:grid-cols-2">{FACTS.map(([k, v]) => <div key={k} className="border-t border-sand py-4"><dt className="text-muted">{k}</dt><dd className="mt-1 text-lg font-semibold">{v}</dd></div>)}</dl>
      </section>

      <section className="wrap grid gap-x-16 gap-y-6 pt-14 lg:grid-cols-[1fr_1.4fr] lg:pt-20">
        <div><h2 className="display text-3xl leading-[1.08] sm:text-4xl">Good to know</h2><p className="mt-4 text-ink/80">Already ordered? <Link to="/account/orders" className="link">Track it here</Link></p></div>
        <div className="border-t border-sand">{FAQ.map(([q, a]) => <details key={q} name="faq" className="group border-b border-sand"><summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 py-2.5 font-semibold transition-colors hover:text-plum-600 [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-orchid-100 text-plum-700 transition duration-300 group-open:rotate-45 group-open:bg-plum-700 group-open:text-white"><Plus className="size-4.5" /></span></summary><p className="max-w-prose pb-6 text-ink/80">{a}</p></details>)}</div>
      </section>

      <section className="wrap pt-14 lg:pt-20"><Link to="/shop" className="group relative flex min-h-60 items-start overflow-hidden rounded-[2rem] bg-[#512416] p-8 text-ivory sm:items-center sm:p-12"><img src="/scenes/oud.webp" alt="" loading="lazy" className="absolute inset-x-0 bottom-0 h-[70%] w-full object-cover object-right transition duration-900 ease-silk group-hover:scale-105 max-sm:mask-[linear-gradient(transparent,black_30%)] sm:h-full md:left-auto md:w-auto md:max-w-none md:origin-right md:mask-[linear-gradient(90deg,transparent,black_24%)]" /><span className="relative sm:max-w-[45%]"><span className="display block text-3xl leading-[1.08] sm:text-4xl">Ready to choose?</span><span className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-ivory px-6 font-semibold text-plum-900">Browse perfumes<ArrowRight className="size-5 transition group-hover:translate-x-1" aria-hidden /></span></span></Link></section>
    </>
  );
}
