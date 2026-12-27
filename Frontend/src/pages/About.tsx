import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { useRef } from 'react';
import { Link } from 'react-router';
import type { Page, Product, Taxonomy } from '@shared/types.ts';
import { ProductVisual } from '../components/Bottle.tsx';
import { SceneBanner } from '../components/SceneBanner.tsx';
import { ButtonLink } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { BRAND } from '../lib/brand.ts';

const ease = [0.22, 1, 0.36, 1] as const;
const STORY = 'Before guests sit down, someone lights the dabqaad. A little uunsi meets the coal, and the house says welcome before anyone speaks. That is udgoon, and it is where this store begins.';
/** `slug` picks the photo. If that perfume is ever removed, `img` takes its place. */
const RESINS = [
  { name: 'Beeyo', en: 'Frankincense', slug: 'beeyo-sacra', img: '/scenes/family-amber.webp', q: 'Frankincense', text: 'Tears of pale resin from trees that grow on dry northern mountains. Bright like lemon at first, then quiet smoke.' },
  { name: 'Malmal', en: 'Myrrh', slug: 'myrrh-resin-oil', img: '/scenes/family-gourmand.webp', q: 'Myrrh', text: 'A darker resin from a small thorny tree. Warm and a little bitter, close to honey and earth.' },
  { name: 'Uunsi', en: 'House incense', slug: 'uunsi-nights', img: '/scenes/family-floral.webp', q: 'Uunsi', text: 'Resin, sugar and perfume cooked together. Every family has its own recipe, and its own memory of it.' },
  { name: 'Cuud', en: 'Oud', slug: 'oud-majlis', img: '/scenes/family-oud.webp', q: 'Oud', text: 'Precious dark wood for Fridays, weddings and long evenings. Deep, sweet and slow to leave.' },
] as const;
const STAGES = [
  ['The first 15 minutes', 'Top notes', 'Citrus, herbs and light fruit. They say hello and leave quickly, so never buy on this moment alone.', '/scenes/family-citrus.webp', '#efd79d', 'lg:h-52'],
  ['The next few hours', 'Heart notes', 'Flowers and spice. This is the character people around you will notice.', '/scenes/family-floral.webp', '#e5c7d8', 'lg:h-64'],
  ['Until the evening', 'Base notes', 'Wood, resin, amber and musk. They stay on your skin and on your scarf the next day.', '/scenes/family-woody.webp', '#c58e67', 'lg:h-76'],
] as const;
const VALUES = [
  ['Notes before names', 'Every page shows what a perfume opens with, what it becomes, and what stays at night. You choose with your nose, not by the logo.'],
  ['Our own scents beside the world', 'Beeyo, malmal and uunsi sit on the same shelf as iris, neroli and oud, because they belong there.'],
  ['Clear from bag to door', 'You see the full price before you pay, you confirm with your own PIN, and you can follow each step of the delivery.'],
] as const;

function Word({ children, at, progress }: { children: string; at: readonly [number, number]; progress: MotionValue<number> }) {
  return <motion.span style={{ opacity: useTransform(progress, [...at], [0.22, 1]) }}>{children} </motion.span>;
}
/** The story lights up word by word as you scroll. Screen readers get one plain sentence. */
function Story() {
  const ref = useRef<HTMLParagraphElement>(null), still = useReducedMotion(), words = STORY.split(' ');
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.55'] });
  return (
    <section className="wrap py-14 lg:py-24">
      <p ref={ref} className="display mx-auto max-w-4xl text-[1.7rem] leading-[1.25] text-balance text-plum-900 sm:text-4xl lg:text-[2.9rem]"><span className="sr-only">{STORY}</span><span aria-hidden>{still ? STORY : words.map((w, i) => <Word key={i} progress={scrollYProgress} at={[i / words.length, (i + 1) / words.length]}>{w}</Word>)}</span></p>
    </section>
  );
}
function Resins() {
  const all = useQuery({ queryKey: ['about-resins'], queryFn: () => Promise.all(RESINS.map((r) => api.get<{ product: Product }>(`/products/${r.slug}`).then((x) => x.product).catch(() => null))), staleTime: 300_000 });
  return (
    <section className="wrap">
      <div className="grid gap-x-12 gap-y-4 lg:grid-cols-[1.2fr_1fr] lg:items-end"><h2 className="display text-3xl leading-[1.08] sm:text-4xl">Four scents every Somali home knows</h2><p className="text-ink/80">The Horn of Africa has sent resin to the world for thousands of years. We keep it on the first shelf.</p></div>
      <ul className="fan mt-10 flex flex-col gap-3 lg:h-[27rem] lg:flex-row">
        {RESINS.map((r, i) => {
          const p = all.data?.[i];
          return (
            <li key={r.name} className="group relative h-72 overflow-hidden rounded-[2rem] bg-orchid-200 lg:h-auto">
              <Link to={`/shop?q=${r.q}`} className="absolute inset-0 text-ivory">
                {p ? <ProductVisual item={{ ...p, image: p.images[0] ?? null }} className="absolute inset-0 [&>img]:object-bottom" /> : <img src={r.img} alt="" className="absolute inset-0 size-full object-cover" />}
                <span aria-hidden className="absolute inset-0 bg-linear-to-t from-plum-950 via-plum-950/75 via-30% to-transparent to-62%" />
                <span className="absolute top-5 right-5 grid size-12 place-items-center rounded-full bg-ivory text-plum-900 transition duration-500 group-hover:rotate-45"><ArrowUpRight className="size-5" aria-hidden /></span>
                <span className="absolute inset-x-6 bottom-6 lg:w-80"><span className="display block text-4xl">{r.name}</span><span className="mt-0.5 block font-medium text-[#ecd0a0]">{r.en}</span><span className="fan-text mt-3 block text-[17px] leading-relaxed lg:h-29">{r.text}</span></span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
function Numbers() {
  const products = useQuery({ queryKey: ['products', ''], queryFn: () => api.get<Page<Product>>('/products') });
  const catalog = useQuery({ queryKey: ['catalog'], queryFn: () => api.get<{ brands: Taxonomy[]; categories: Taxonomy[] }>('/catalog'), staleTime: 300_000 });
  const used = (t: Taxonomy[] | undefined) => t?.filter((x) => x.productCount > 0).length;
  const facts = ([[products.data?.total, 'perfumes on the shelf'], [used(catalog.data?.brands), 'perfume houses'], [used(catalog.data?.categories), 'collections']] as const).filter(([n]) => n);
  return (
    <section className="mt-14 lg:mt-20">
      <img src="/house.webp" width={1600} height={960} loading="lazy" alt="Five perfume bottles standing together on a soft purple background" className="aspect-[5/3] w-full object-cover lg:aspect-[21/7]" />
      {facts.length > 0 && <dl className="wrap relative -mt-10 lg:-mt-16"><div className="grid gap-px overflow-hidden rounded-[2rem] bg-white/15 text-ivory sm:grid-cols-3">{facts.map(([n, l]) => <div key={l} className="flex flex-col-reverse bg-plum-900 px-8 py-5 lg:py-6"><dt className="text-orchid-200">{l}</dt><dd className="display text-4xl lg:text-5xl">{n}</dd></div>)}</div></dl>}
    </section>
  );
}
export default function About() {
  return (
    <>
      <SceneBanner img="/scenes/about.webp" tall="/scenes/about-m.webp" bg="#823242" dark size="min-h-[37rem] sm:min-h-[30rem] lg:min-h-[clamp(30rem,36vw,42rem)]" title="A Somali word for a beautiful scent" text={`${BRAND.name} means fragrance. It is what guests notice first in a home where uunsi has just been lit.`}>
        <div className="mt-7"><ButtonLink to="/shop" look="light">Shop perfumes</ButtonLink></div>
      </SceneBanner>
      <Story />
      <Resins />
      <section className="wrap pt-14 lg:pt-20">
        <div className="grid gap-x-12 gap-y-4 lg:grid-cols-[1.2fr_1fr] lg:items-end"><h2 className="display text-3xl leading-[1.08] sm:text-4xl">One perfume, three moments</h2><p className="text-ink/80">A perfume changes while you wear it. On every product page we show you all three parts.</p></div>
        <ol className="mt-10 grid gap-x-4 gap-y-10 lg:grid-cols-3 lg:items-end">{STAGES.map(([when, name, text, img, bg, h], i) => <motion.li key={name} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7, delay: i * 0.14, ease }}><div className={`relative h-48 overflow-hidden rounded-[2rem] ${h}`} style={{ backgroundColor: bg }}><img src={img} alt="" loading="lazy" className="absolute inset-0 size-full object-cover object-bottom" /><p className="absolute top-5 left-6 text-lg font-semibold text-plum-950">{when}</p></div><h3 className="display mt-4 text-2xl">{name}</h3><p className="mt-2 max-w-sm text-ink/80 lg:min-h-28">{text}</p></motion.li>)}</ol>
      </section>
      <Numbers />
      <section className="wrap grid gap-x-16 gap-y-8 pt-14 lg:grid-cols-[1fr_1.6fr] lg:pt-20">
        <h2 className="display text-3xl leading-[1.08] sm:text-4xl lg:sticky lg:top-28 lg:self-start">What we care about</h2>
        <dl className="divide-y divide-sand">{VALUES.map(([t, d]) => <motion.div key={t} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5 }} className="py-6 first:pt-0"><dt className="display text-2xl">{t}</dt><dd className="mt-3 max-w-prose leading-relaxed text-ink/80">{d}</dd></motion.div>)}</dl>
      </section>
      <section className="wrap pt-12"><div className="relative overflow-hidden rounded-[2rem] bg-[#eac5ca] p-8 pb-56 text-plum-950 sm:p-10 lg:min-h-72 lg:content-center"><img src="/scenes/women.webp" alt="" loading="lazy" className="absolute inset-x-0 bottom-0 h-48 w-full object-cover object-right sm:h-full md:left-auto md:w-auto md:max-w-none md:mask-[linear-gradient(90deg,transparent,black_24%)]" /><div className="relative sm:max-w-[42%]"><h2 className="display text-3xl leading-[1.08] sm:text-4xl">Find the one that feels like you</h2><div className="mt-6 flex flex-wrap gap-3"><ButtonLink to="/shop">Shop perfumes</ButtonLink><ButtonLink to="/services" look="light">How delivery works</ButtonLink></div></div></div></section>
    </>
  );
}
