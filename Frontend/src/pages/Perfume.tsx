import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Minus, Plus, Star } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { MAX_QTY, reviewSchema } from '@shared/schemas.ts';
import type { Page, Product, Review } from '@shared/types.ts';
import { ProductVisual } from '../components/Bottle.tsx';
import { GRID, isSoldOut, ProductCard, SoldOut, WishButton } from '../components/ProductCard.tsx';
import { useToast } from '../components/toast.tsx';
import { Button, Failed, Field, FormError, IconButton, Pagination, Rows, Stars } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { cap, date, money } from '../lib/format.ts';
import { useForm } from '../lib/form.ts';
import { useSession } from '../lib/session.tsx';
import { useRecordView } from '../lib/recent.tsx';
import { RecentlyViewed } from '../components/Recent.tsx';

export function Stepper({ value, max, onChange, disabled }: { value: number; max: number; onChange: (n: number) => void; disabled?: boolean }) {
  return <div className="inline-flex items-center rounded-full border border-sand bg-white"><IconButton icon={Minus} label="One less" disabled={disabled || value <= 1} onClick={() => onChange(value - 1)} /><span aria-live="polite" className="w-6 text-center font-semibold tabular-nums">{value}</span><IconButton icon={Plus} label="One more" disabled={disabled || value >= Math.min(max, MAX_QTY)} onClick={() => onChange(value + 1)} /></div>;
}
function ReviewForm({ id, slug }: { id: string; slug: string }) {
  const qc = useQueryClient(), toast = useToast();
  const f = useForm(reviewSchema, { rating: 0, title: '', comment: '' }, async (data) => { await api.post(`/products/${id}/reviews`, data); toast('Thank you for your review'); await Promise.all([qc.invalidateQueries({ queryKey: ['reviews', id] }), qc.invalidateQueries({ queryKey: ['product', slug] })]); });
  return (
    <form noValidate onSubmit={f.onSubmit} className="panel mb-8 space-y-4 p-5 sm:p-6">
      <h3 className="display text-xl">How does it wear on you?</h3>
      <fieldset><legend className="mb-1 text-sm font-medium">Rating</legend><div className="flex">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="cursor-pointer p-1.5"><input type="radio" name="rating" className="peer sr-only" checked={f.values.rating === n} onChange={() => f.set('rating', n)} /><Star className={`size-7 rounded transition peer-focus-visible:outline-2 peer-focus-visible:outline-orchid-500 hover:scale-110 ${n <= f.values.rating ? 'fill-champagne text-champagne' : 'text-orchid-300'}`} aria-hidden /><span className="sr-only">{n} of 5</span></label>)}</div>{f.errors['rating'] && <p className="text-sm text-danger">Choose from 1 to 5 stars</p>}</fieldset>
      <Field label="Title" maxLength={80} {...f.text('title')} /><Field label="Your review" rows={4} maxLength={1000} {...f.text('comment')} />
      <FormError>{f.errors['form']}</FormError><Button type="submit" busy={f.busy}>Post review</Button>
    </form>
  );
}
function Reviews({ product, canReview }: { product: Product; canReview: boolean }) {
  const [page, setPage] = useState(1);
  const r = useQuery({ queryKey: ['reviews', product.id, page], queryFn: () => api.get<Page<Review>>(`/products/${product.id}/reviews?page=${page}`), placeholderData: keepPreviousData });
  return (
    <section className="mt-16 max-w-3xl lg:mt-24"><div className="mb-6 flex flex-wrap items-center gap-4"><h2 className="display text-3xl">Reviews</h2><Stars value={product.ratingAvg} count={product.ratingCount} /></div>
      {canReview && <ReviewForm id={product.id} slug={product.slug} />}
      {r.isPending ? <Rows n={2} /> : r.isError ? <Failed error={r.error} retry={() => void r.refetch()} /> : r.data.total === 0 ? <p className="text-muted">No reviews yet. Customers can write one after delivery.</p> : <ul className="divide-y divide-sand">{r.data.items.map((v) => <li key={v.id} className="py-5"><div className="flex flex-wrap items-center gap-3"><Stars value={v.rating} /><span className="text-sm text-muted">{v.author}, {date(v.createdAt)}</span></div><h3 className="mt-2 font-semibold">{v.title}</h3><p className="mt-1 break-words whitespace-pre-line text-ink/85">{v.comment}</p></li>)}</ul>}
      {r.data && <Pagination page={r.data.page} pages={r.data.pages} onPage={setPage} />}
    </section>
  );
}
function Buy({ product: p }: { product: Product }) {
  const { add } = useSession(), toast = useToast();
  const [variantId, setVariant] = useState((p.variants.find((v) => v.stock > 0) ?? p.variants[0]!).id), [qty, setQty] = useState(1), [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const v = p.variants.find((x) => x.id === variantId) ?? p.variants[0]!;
  return (
    <>
      <p className="mt-4 text-2xl font-semibold tabular-nums">{money(v.priceCents)}</p>
      <fieldset className="mt-6"><legend className="mb-2 text-sm font-medium">Size</legend><div className="flex flex-wrap gap-2">{p.variants.map((x) => <label key={x.id} className="cursor-pointer"><input type="radio" name="size" className="peer sr-only" checked={x.id === v.id} onChange={() => { setVariant(x.id); setQty(1); }} /><span className={`grid min-h-12 min-w-20 place-items-center rounded-xl border border-sand bg-white px-4 font-medium transition peer-checked:border-plum-700 peer-checked:bg-plum-700 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-orchid-500 hover:border-plum-600 ${x.stock ? '' : 'line-through opacity-60'}`}>{x.sizeMl} ml</span></label>)}</div></fieldset>
      <p className={`mt-3 text-sm ${v.stock <= 5 ? 'font-medium text-danger' : 'text-muted'}`}>{isSoldOut(p) ? 'Sold out in every size' : v.stock === 0 ? 'Sold out in this size' : v.stock <= 5 ? `Only ${v.stock} left` : 'In stock'}</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Stepper value={qty} max={v.stock} onChange={setQty} disabled={!v.stock} />
        <Button className="min-w-48 flex-1 sm:flex-none" busy={state === 'busy'} disabled={!v.stock} onClick={async () => { setState('busy'); const ok = await add(p, v.id, qty); setState(ok ? 'done' : 'idle'); if (ok) { toast(`${p.name} ${v.sizeMl} ml is in your bag`); setTimeout(() => setState('idle'), 1800); } }}>
          <AnimatePresence mode="wait" initial={false}><motion.span key={state === 'done' ? 'd' : 'i'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="inline-flex items-center gap-2">{state === 'done' ? <><Check className="size-5" aria-hidden />Added</> : v.stock ? 'Add to bag' : 'Sold out'}</motion.span></AnimatePresence>
        </Button>
        <WishButton id={p.id} name={p.name} className="border border-sand" />
      </div>
      <Link to="/bag" className="link mt-5 inline-block">Go to bag</Link>
    </>
  );
}
export default function Perfume() {
  const { slug = '' } = useParams(), { user } = useSession(), [shot, setShot] = useState(0);
  const q = useQuery({ queryKey: ['product', slug, user?.id], queryFn: () => api.get<{ product: Product; related: Product[]; canReview: boolean }>(`/products/${slug}`) });
  useRecordView(q.data?.product.id);
  if (q.isPending) return <div className="wrap grid gap-10 pt-10 lg:grid-cols-2"><div className="skeleton aspect-4/5" /><Rows /></div>;
  if (q.isError) return <Failed error={q.error} retry={() => void q.refetch()} />;
  const { product: p, related, canReview } = q.data;
  return (
    <div className="wrap pt-6 lg:pt-10">
      <nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted"><Link to="/shop" className="hover:text-plum-700">Perfumes</Link> / <Link to={`/shop?category=${p.category.slug}`} className="hover:text-plum-700">{p.category.name}</Link></nav>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:gap-14">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <motion.div key={shot} className="relative overflow-hidden rounded-3xl" initial={{ opacity: 0.3, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}><ProductVisual item={{ ...p, image: p.images[shot] ?? p.images[0] ?? null }} pad="p-[9%]" className={`aspect-4/5 rounded-3xl ${isSoldOut(p) ? 'saturate-50' : ''}`} />{isSoldOut(p) && <SoldOut large />}</motion.div>
          {p.images.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto p-1">{p.images.map((src, i) => <button key={src} type="button" aria-label={`Photo ${i + 1}`} aria-pressed={i === shot} onClick={() => setShot(i)} className="size-16 shrink-0 overflow-hidden rounded-xl border-2 border-transparent aria-pressed:border-plum-700"><img src={src} alt="" className="size-full object-cover" /></button>)}</div>}
        </div>
        <div>
          <Link to={`/shop?brand=${p.brand.slug}`} className="link">{p.brand.name}</Link>
          <h1 className="display mt-2 text-3xl leading-tight sm:text-4xl">{p.name}</h1>
          <p className="mt-2 mb-3 text-muted">{p.concentration}, {p.family.toLowerCase()}, for {p.gender === 'unisex' ? 'everyone' : p.gender}</p>
          <Stars value={p.ratingAvg} count={p.ratingCount} />
          <Buy key={p.id} product={p} />
          <p className="mt-7 max-w-prose leading-relaxed text-ink/85">{p.description}</p>
          <h2 className="display mt-10 text-2xl">How it unfolds</h2>
          <ol className="mt-4 space-y-2">
            {([['top', 'Top', 'w-3/5'], ['heart', 'Heart', 'w-4/5'], ['base', 'Base', 'w-full']] as const).map(([k, l, w], i) => (
              <motion.li key={k} initial={{ clipPath: 'inset(0 100% 0 0)' }} whileInView={{ clipPath: 'inset(0 0% 0 0)' }} viewport={{ once: true }} transition={{ duration: 0.7, delay: i * 0.15, ease: [0.22, 1, 0.36, 1] }} className={`${w} rounded-xl px-5 py-3.5`} style={{ backgroundColor: `color-mix(in oklab, ${p.art.tint} ${18 + i * 14}%, #fbf7f4)` }}>
                <span className="text-sm text-ink/80">{l}</span><p className="display text-lg">{p.notes[k].map(cap).join(', ')}</p>
              </motion.li>))}
          </ol>
        </div>
      </div>
      <Reviews product={p} canReview={canReview} />
      {related.length > 0 && <section className="mt-14 lg:mt-18"><h2 className="display mb-6 text-2xl sm:text-3xl">In the same mood</h2><div className={`${GRID} max-lg:[&>*:nth-child(5)]:hidden`}>{related.map((r, i) => <ProductCard key={r.id} product={r} index={i} />)}</div></section>}
      <RecentlyViewed except={p.id} className="mt-14 lg:mt-18" />
    </div>
  );
}
