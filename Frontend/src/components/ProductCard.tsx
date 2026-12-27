import { Check, Heart, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { Product } from '@shared/types.ts';
import { money } from '../lib/format.ts';
import { useSession } from '../lib/session.tsx';
import { ProductVisual } from './Bottle.tsx';
import { useToast } from './toast.tsx';
import { Stars } from './ui.tsx';

export function WishButton({ id, name, className = '' }: { id: string; name: string; className?: string }) {
  const { wished, toggleWish } = useSession(), on = wished.has(id);
  return <motion.button type="button" whileTap={{ scale: 0.8 }} aria-pressed={on} aria-label={`${on ? 'Remove' : 'Save'} ${name} ${on ? 'from' : 'to'} wishlist`} onClick={() => toggleWish(id)} className={`grid size-11 place-items-center rounded-full bg-white/85 text-plum-700 transition-colors hover:bg-white ${className}`}><Heart className={`size-5 transition ${on ? 'fill-plum-700' : ''}`} aria-hidden /></motion.button>;
}
const cheapest = (p: Product) => Math.min(...p.variants.map((v) => v.priceCents));
function useQuickAdd(p: Product) {
  const { add } = useSession(), toast = useToast(), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  return { busy, done, put: async (id: string, sizeMl: number) => { setBusy(true); if (await add(p, id, 1)) { toast(`${p.name} ${sizeMl} ml is in your bag`); setDone(true); setTimeout(() => setDone(false), 1400); } setBusy(false); } };
}
/** Over the picture of a perfume without stock. The picture stays, quieter, so people still know it. */
export const SoldOut = ({ large }: { large?: boolean }) => <span className="pointer-events-none absolute inset-0 grid place-items-center bg-ivory/25"><span className={`rounded-full bg-plum-900 font-semibold text-ivory shadow-lg ${large ? 'px-7 py-3 text-lg' : 'px-4 py-1.5 text-sm'}`}>Sold out</span></span>;
export const isSoldOut = (p: Product) => p.variants.every((v) => v.stock < 1);
export function ProductCard({ product: p, index = 0 }: { product: Product; index?: number }) {
  const { busy, done, put } = useQuickAdd(p), first = p.variants.find((v) => v.stock > 0);
  return (
    <motion.article initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.55, delay: (index % 5) * 0.05, ease: [0.22, 1, 0.36, 1] }} className="group relative flex flex-col">
      <div className="relative overflow-hidden rounded-2xl">
        <Link to={`/perfume/${p.slug}`} tabIndex={-1} aria-hidden className="block"><ProductVisual item={{ ...p, image: p.images[0] ?? null }} className={`aspect-4/5 transition duration-700 ease-silk group-hover:scale-[1.06] ${first ? '' : 'saturate-50'}`} />{!first && <SoldOut />}</Link>
        <WishButton id={p.id} name={p.name} className="absolute top-2 right-2" />
        {first && <button type="button" disabled={busy} aria-label={`Add ${p.name} ${first.sizeMl} ml to bag`} title={`Add ${first.sizeMl} ml, ${money(first.priceCents)}`} onClick={() => void put(first.id, first.sizeMl)}
          className="absolute right-2 bottom-2 grid size-11 place-items-center rounded-full bg-plum-700 text-white shadow-lg transition duration-300 ease-silk hover:bg-plum-600 focus-visible:scale-100 focus-visible:opacity-100 active:scale-90 pointer-fine:size-12 pointer-fine:not-focus-visible:not-group-hover:translate-y-4 pointer-fine:not-focus-visible:not-group-hover:scale-50 pointer-fine:not-focus-visible:not-group-hover:opacity-0">{done ? <Check className="size-5" aria-hidden /> : <Plus className="size-5 transition duration-500 ease-silk pointer-fine:not-group-hover:-rotate-90" aria-hidden />}</button>}
      </div>
      <Link to={`/perfume/${p.slug}`} className="mt-3 block px-0.5">
        <h3 className="display truncate text-lg leading-snug transition-colors group-hover:text-plum-600">{p.name}</h3>
        <p className="flex items-baseline justify-between gap-2 text-sm"><span className="truncate text-muted">{p.brand.name}</span><span className="shrink-0 font-semibold">{money(cheapest(p))}</span></p>
        {p.ratingCount > 0 && <div className="mt-1"><Stars value={p.ratingAvg} /></div>}
      </Link>
    </motion.article>
  );
}
/** The first perfume of a collection, shown four times the size of the others. */
export function SpotlightCard({ product: p }: { product: Product }) {
  return (
    <motion.article initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="group relative col-span-2 row-span-2 min-h-88 overflow-hidden rounded-3xl text-white">
      <ProductVisual item={{ ...p, image: p.images[0] ?? null }} eager className="absolute inset-0 transition duration-900 ease-silk group-hover:scale-[1.04]" />
      {isSoldOut(p) && <SoldOut large />}
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-plum-950 via-plum-950/80 to-transparent p-5 pt-28 sm:p-8 sm:pt-36">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><h3 className="display text-2xl leading-tight sm:text-4xl"><Link to={`/perfume/${p.slug}`} className="after:absolute after:inset-0">{p.name}</Link></h3><p className="mt-1.5 text-orchid-200">{p.brand.name}, from {money(cheapest(p))}</p></div>
          <p className="hidden max-w-52 text-right text-sm text-orchid-200 sm:block">{[...p.notes.top, ...p.notes.heart].slice(0, 4).join(', ')}</p></div>
      </div>
      <WishButton id={p.id} name={p.name} className="absolute top-3 right-3 z-10" />
    </motion.article>
  );
}
export const CardSkeletons = ({ n = 8 }: { n?: number }) => <>{Array.from({ length: n }, (_, i) => <div key={i} aria-hidden><div className="skeleton aspect-4/5 rounded-2xl" /><div className="skeleton mt-3 h-4 w-1/3" /><div className="skeleton mt-2 h-6 w-2/3" /></div>)}</>;
export const GRID = 'grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 lg:grid-cols-5 lg:gap-x-5 lg:gap-y-9';
