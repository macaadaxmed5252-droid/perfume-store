import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, Pause, Play, Plus } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useNavigate } from 'react-router';
import { FAMILIES } from '@shared/schemas.ts';
import type { Page, Product } from '@shared/types.ts';
import { ProductVisual } from '../components/Bottle.tsx';
import { CardSkeletons, GRID, ProductCard } from '../components/ProductCard.tsx';
import { RecentlyViewed } from '../components/Recent.tsx';
import { ButtonLink, Failed } from '../components/ui.tsx';
import { api, query } from '../lib/api.ts';
import { money } from '../lib/format.ts';
import { FAMILY } from '../lib/scenes.ts';

const ease = [0.22, 1, 0.36, 1] as const;
/** Where each bottle stands in the hero pictures, in percent: [wide x, wide y, tall x, tall y]. */
const SPOTS: Record<string, readonly [number, number, number, number]> = { 'velvet-iris': [70.8, 50.1, 50, 64.7], 'rose-after-rain': [53.3, 63, 16.3, 80], 'amber-royale': [90.9, 61.1, 84.6, 78.9] };
const wideQuery = matchMedia('(min-width: 64rem)');
const useWide = () => useSyncExternalStore((f) => { wideQuery.addEventListener('change', f); return () => wideQuery.removeEventListener('change', f); }, () => wideQuery.matches);

function Hotspots({ items, wide }: { items: Product[]; wide: boolean }) {
  return items.filter((p) => SPOTS[p.slug]).map((p, i) => {
    const [wx, wy, tx, ty] = SPOTS[p.slug]!, [x, y] = wide ? [wx, wy] : [tx, ty], end = x > 80;
    return (
      <motion.div key={p.id} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.9 + i * 0.15, type: 'spring', stiffness: 260, damping: 18 }} className="absolute" style={{ left: `${x}%`, top: `${y}%` }}>
        <Link to={`/perfume/${p.slug}`} aria-label={`${p.name}, from ${money(Math.min(...p.variants.map((v) => v.priceCents)))}`} className="group absolute grid size-11 -translate-1/2 place-items-center rounded-full">
          <span className="absolute size-7 animate-ping rounded-full bg-ivory/50 [animation-duration:2.6s] motion-reduce:hidden" /><span className="relative grid size-7 place-items-center rounded-full bg-ivory text-plum-900 shadow-lg transition duration-300 group-hover:scale-115"><Plus className="size-4 transition duration-300 group-hover:rotate-90" aria-hidden /></span>
          <span className={`pointer-events-none absolute top-full hidden rounded-2xl bg-ivory px-4 py-2.5 text-left whitespace-nowrap text-ink opacity-0 shadow-xl transition duration-300 group-hover:translate-y-1 group-hover:opacity-100 group-focus-visible:translate-y-1 group-focus-visible:opacity-100 lg:block ${end ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}><span className="display block text-lg leading-tight">{p.name}</span><span className="text-sm text-muted">from {money(Math.min(...p.variants.map((v) => v.priceCents)))}</span></span>
        </Link>
      </motion.div>
    );
  });
}
/**
 * The same scene as the picture, filmed: the camera moves around the bottles while they turn.
 * It starts on the frame that equals the picture, and never loads for people who save data or prefer less motion.
 */
function Film({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null), [ready, setReady] = useState(false), [on, setOn] = useState(true), still = useReducedMotion();
  const skip = still || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true; // Browsers only start silent video by themselves.
    const seen = new IntersectionObserver(([e]) => { if (e?.isIntersecting && on) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.15 });
    seen.observe(v);
    return () => seen.disconnect();
  }, [on, src, skip]);
  if (skip) return null;
  return (
    <><video ref={ref} key={src} src={src} muted loop playsInline preload="auto" aria-hidden tabIndex={-1} onPlaying={() => setReady(true)} className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`} />
      {ready && <button type="button" onClick={() => setOn(!on)} aria-label={on ? 'Pause the moving picture' : 'Play the moving picture'} className="absolute right-1 bottom-1 z-10 grid size-10 place-items-center rounded-full bg-plum-950/55 text-ivory transition hover:bg-plum-950/80 lg:right-6 lg:bottom-6">{on ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}</button>}</>
  );
}
const WHO = [['', 'anyone'], ['women', 'her'], ['men', 'him']] as const;
/** One sentence instead of a filter form: "Show me floral for her". */
function Finder() {
  const [family, setFamily] = useState('Floral'), [who, setWho] = useState(''), navigate = useNavigate();
  const pick = 'picker field-sizing-content cursor-pointer border-b-2 border-champagne bg-transparent py-1 pr-1 font-display text-[1.35rem] font-medium text-plum-900 focus-visible:outline-offset-4';
  return (
    <form onSubmit={(e) => { e.preventDefault(); navigate(`/shop${query({ family, gender: who })}`); }} className="mt-6 flex w-full max-w-md items-center gap-3 lg:max-w-[25rem] xl:max-w-md rounded-full bg-ivory py-2.5 pr-2.5 pl-6 text-ink shadow-[0_24px_60px_-20px_rgb(0_0_0/0.6)]">
      <p className="flex flex-1 flex-wrap items-center gap-x-2 leading-tight"><span>Show me</span><select aria-label="Scent family" value={family} onChange={(e) => setFamily(e.target.value)} className={pick}>{FAMILIES.map((f) => <option key={f} value={f}>{f.toLowerCase()}</option>)}</select><span>for</span><select aria-label="Who it is for" value={who} onChange={(e) => setWho(e.target.value)} className={pick}>{WHO.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></p>
      <button aria-label="Find perfumes" className="group grid size-13 shrink-0 place-items-center rounded-full bg-plum-700 text-white transition hover:bg-plum-600 active:scale-95"><ArrowRight className="size-5 transition group-hover:translate-x-0.5" aria-hidden /></button>
    </form>
  );
}
const LINES = [<>Wear what</>, <>you <em className="text-[#f3b9a4]">remember</em></>];
function Hero({ items }: { items: Product[] }) {
  const wide = useWide(), ref = useRef<HTMLElement>(null), still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const drift = useTransform(scrollYProgress, [0, 1], ['0%', still ? '0%' : '9%']);
  const picture = <><motion.div initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.4, ease }} className="absolute inset-0 mask-[linear-gradient(transparent,black_26%)] lg:mask-[linear-gradient(transparent,black_14%),linear-gradient(90deg,transparent,black_26%)] lg:mask-intersect"><img src={wide ? '/scenes/hero.webp' : '/scenes/hero-m.webp'} alt="Rose After Rain, Velvet Iris and Amber Royale standing in front of a glowing evening sun" fetchPriority="high" className="size-full" /><Film src={wide ? '/scenes/hero.mp4' : '/scenes/hero-m.mp4'} /></motion.div><Hotspots items={items} wide={wide} /></>;
  return (
    <section ref={ref} className="relative -mt-19 overflow-hidden bg-[#37163a] text-ivory [container-type:inline-size] lg:h-[min(92dvh,45vw,48rem)] lg:min-h-[33rem] lg:[container-type:size]">
      {wide && <motion.div style={{ y: drift }} className="absolute right-0 bottom-0 aspect-video w-[max(80cqw,168cqh)]">{picture}</motion.div>}
      <div className="wrap relative z-10 pt-28 lg:flex lg:h-full lg:flex-col lg:justify-center lg:pt-19 lg:pointer-events-none lg:[&>*]:pointer-events-auto">
        <h1 className="display text-[clamp(2.7rem,12.5vw,4rem)] leading-[0.98] lg:max-w-[44%] lg:text-[clamp(3rem,4.5vw,4.4rem)]">{LINES.map((l, i) => <span key={i} className="block overflow-hidden pb-[0.12em]"><motion.span className="block" initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 0.9, delay: 0.1 + i * 0.12, ease }}>{l}</motion.span></span>)}</h1>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.45, ease }} className="lg:max-w-[34rem]">
          <p className="mt-4 max-w-md text-orchid-200 lg:max-w-[24rem]">Rose, iris, oud and Somali frankincense, chosen by the notes you love.</p>
          <Finder />
          <Link to="/shop" className="group mt-6 inline-flex min-h-11 items-center gap-2 font-semibold">See all perfumes<ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden /></Link>
        </motion.div>
      </div>
      {!wide && <div className="relative mx-auto -mt-[20%] aspect-3/4 w-[88%] max-lg:pointer-events-none max-lg:[&_a]:pointer-events-auto max-lg:[&_button]:pointer-events-auto">{picture}</div>}
    </section>
  );
}
/** Wide tiles for four families keep the wall from reading as a plain table. */
const WIDE = new Set(['Floral', 'Gourmand', 'Oud', 'Musk']);
function Families() {
  return (
    <section className="wrap pt-14 lg:pt-18">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3"><h2 className="display text-3xl sm:text-4xl">Start with a scent family</h2><p className="max-w-sm text-muted">Pick the one you would like to walk into a room with.</p></div>
      <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {FAMILIES.map((f, i) => { const s = FAMILY[f]; return (
          <motion.li key={f} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.6, delay: (i % 4) * 0.07, ease }} className={WIDE.has(f) ? 'col-span-2' : ''}>
            <Link to={`/shop?family=${f}`} className={`group relative block h-44 overflow-hidden rounded-3xl sm:h-56 ${s.dark ? 'text-ivory' : 'text-plum-950'}`} style={{ backgroundColor: s.bg }}>
              <img src={s.img} alt="" loading="lazy" className="absolute inset-0 size-full object-cover object-[50%_85%] transition duration-900 ease-silk group-hover:scale-[1.07]" />
              <span className="relative flex items-start justify-between gap-2 p-4 sm:p-5"><span><span className="display block text-2xl leading-none sm:text-3xl">{f}</span><span className="mt-1.5 block text-sm leading-snug">{s.line}</span></span>
                <span className="hidden size-10 shrink-0 place-items-center rounded-full bg-ivory text-plum-900 transition duration-300 group-hover:bg-plum-700 group-hover:text-white sm:grid"><ArrowUpRight className="size-5 transition duration-300 group-hover:rotate-45" aria-hidden /></span></span>
            </Link>
          </motion.li>); })}
      </ul>
    </section>
  );
}
const useList = (q: string) => useQuery({ queryKey: ['products', q], queryFn: () => api.get<Page<Product>>(`/products?${q}`) });

export function Home() {
  const featured = useList('sort=featured'), fresh = useList('sort=newest'), oud = useList('family=Amber&sort=featured');
  const story = oud.data?.items.find((p) => p.slug === 'beeyo-sacra') ?? oud.data?.items[0];
  if (featured.isError) return <Failed error={featured.error} retry={() => void featured.refetch()} />;
  return (
    <>
      <Hero items={featured.data?.items ?? []} />
      <Families />
      <section className="wrap pt-14 lg:pt-18">
        <div className="mb-7 flex items-end justify-between gap-4"><h2 className="display text-2xl sm:text-3xl">Loved right now</h2><Link to="/shop?sort=bestselling" className="link shrink-0">See all</Link></div>
        <div className={GRID}>{featured.isPending ? <CardSkeletons n={10} /> : featured.data.items.slice(0, 10).map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
      </section>
      <div className="wrap"><RecentlyViewed className="pt-14 lg:pt-18" /></div>
      {story && (
        <section className="mt-16 bg-plum-900 text-ivory lg:mt-20">
          <div className="wrap grid items-center gap-10 py-10 md:grid-cols-2 lg:py-12">
            <motion.div initial={{ opacity: 0, scale: 0.94 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ duration: 0.8, ease }}><ProductVisual item={{ ...story, image: story.images[0] ?? null }} className="mx-auto aspect-4/5 w-full max-w-60 rounded-3xl lg:max-w-72" /></motion.div>
            <div><h2 className="display text-3xl leading-tight sm:text-4xl">Resins that travelled the world, home again</h2>
              <p className="mt-4 max-w-lg text-orchid-200">Beeyo and malmal have scented Somali homes for centuries. {story.name} puts frankincense at the centre and lets it speak clearly.</p>
              <div className="mt-7 flex flex-wrap gap-3"><ButtonLink to={`/perfume/${story.slug}`} look="light">Discover {story.name}</ButtonLink></div></div>
          </div>
        </section>
      )}
      <section className="wrap pt-14 lg:pt-18">
        <h2 className="display mb-6 text-2xl sm:text-3xl">Just arrived</h2>
        <div className={GRID}>{fresh.isPending ? <CardSkeletons n={10} /> : fresh.data?.items.slice(0, 10).map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>
      </section>
    </>
  );
}
