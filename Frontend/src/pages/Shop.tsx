import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDownUp, ArrowRight, Search, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CONCENTRATIONS, FAMILIES, GENDERS, SORTS } from '@shared/schemas.ts';
import type { Page, Product, Taxonomy } from '@shared/types.ts';
import { SceneBanner } from '../components/SceneBanner.tsx';
import { CardSkeletons, GRID, ProductCard, SpotlightCard } from '../components/ProductCard.tsx';
import { Button, Empty, Failed, Modal, Pagination, Select, Spinner } from '../components/ui.tsx';
import { api, query } from '../lib/api.ts';
import { cap } from '../lib/format.ts';
import { CAMPAIGN, FAMILY, isFamily, type Campaign } from '../lib/scenes.ts';

const KEYS = ['q', 'category', 'brand', 'gender', 'family', 'concentration', 'min', 'max', 'inStock'] as const;
const SORT_LABEL: Record<(typeof SORTS)[number], string> = { featured: 'Featured', newest: 'Newest', price_asc: 'Price: low to high', price_desc: 'Price: high to low', rating: 'Best rated', bestselling: 'Best selling' };
const PRICES = [['', 'Any price'], ['-60', 'Under $60'], ['60-100', '$60 to $100'], ['100-150', '$100 to $150'], ['150-', 'Over $150']] as const;

function Choice({ title, value, options, onPick }: { title: string; value: string; options: readonly (readonly [string, string])[]; onPick: (v: string) => void }) {
  return <fieldset className="border-t border-sand py-5"><legend className="float-left mb-3 w-full font-semibold">{title}</legend><div className="clear-both flex flex-wrap gap-2">{options.map(([v, l]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onPick(value === v ? '' : v)} className="min-h-9 rounded-full border border-sand bg-white px-3.5 text-sm transition hover:border-plum-600 active:scale-95 aria-pressed:border-plum-700 aria-pressed:bg-plum-700 aria-pressed:text-white">{l}</button>)}</div></fieldset>;
}
type View = Pick<Campaign, 'img' | 'bg' | 'dark' | 'title' | 'text'>;
const IDEAS = ['Rose', 'Oud', 'Vanilla', 'Leather', 'Jasmine'];
/** Searches while you type. The address keeps the words, so Back and sharing work. */
function ShopSearch({ q, busy, onSearch }: { q: string; busy: boolean; onSearch: (v: string) => void }) {
  const [text, setText] = useState(q), sent = useRef(q);
  useEffect(() => { if (q !== sent.current) { sent.current = q; setText(q); } }, [q]);
  const send = (v: string) => { const next = v.trim(); if (next !== sent.current) { sent.current = next; onSearch(next); } };
  useEffect(() => { const t = setTimeout(() => send(text), 350); return () => clearTimeout(t); });
  return (
    <div className="relative z-10 mx-auto -mt-8 max-w-2xl">
      <form role="search" aria-label="Search this collection" onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex items-center gap-2 rounded-full border border-sand bg-white p-2 pl-6 shadow-[0_24px_60px_-24px_rgb(31_10_41/0.45)] transition focus-within:border-orchid-500 focus-within:ring-4 focus-within:ring-orchid-200/70">
        <input type="search" maxLength={60} value={text} onChange={(e) => setText(e.target.value)} aria-label="Search by name, brand or note" placeholder="Search by name, brand or note" className="min-h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted/80 [&::-webkit-search-cancel-button]:hidden" />
        {text && <button type="button" aria-label="Clear search" onClick={() => { setText(''); send(''); }} className="grid size-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-orchid-100 hover:text-plum-700"><X className="size-5" aria-hidden /></button>}
        <button aria-label="Search perfumes" className="grid size-12 shrink-0 place-items-center rounded-full bg-plum-700 text-white transition hover:bg-plum-600 active:scale-95">{busy ? <Spinner /> : <Search className="size-5" aria-hidden />}</button>
      </form>
      <p className="mt-3.5 flex flex-wrap items-center justify-center gap-x-1 text-sm text-muted">Try {IDEAS.map((w) => <button key={w} type="button" onClick={() => { setText(w); send(w); }} className="min-h-9 rounded-full px-2.5 font-medium text-plum-700 transition hover:bg-orchid-100">{w}</button>)}</p>
    </div>
  );
}
export default function Shop() {
  const [params, setParams] = useSearchParams(), [open, setOpen] = useState(false);
  const get = (k: string) => params.get(k) ?? '';
  const patch = (changes: Record<string, string>, replace = false) => { const n = new URLSearchParams(params); n.delete('page'); for (const [k, v] of Object.entries(changes)) if (v) n.set(k, v); else n.delete(k); setParams(n, { preventScrollReset: true, replace }); };
  const url = query(Object.fromEntries([...KEYS, 'sort', 'page'].map((k) => [k, get(k)])));
  const list = useQuery({ queryKey: ['products', url], queryFn: () => api.get<Page<Product>>(`/products${url}`), placeholderData: keepPreviousData });
  const catalog = useQuery({ queryKey: ['catalog'], queryFn: () => api.get<{ brands: Taxonomy[]; categories: Taxonomy[] }>('/catalog'), staleTime: 300_000 });
  // A small collection gets company: warm perfumes that sit well beside it.
  const few = list.data !== undefined && !list.isPlaceholderData && list.data.total > 0 && list.data.total <= 4;
  const beside = useQuery({ queryKey: ['products', 'family=Amber&sort=bestselling'], queryFn: () => api.get<Page<Product>>('/products?family=Amber&sort=bestselling'), enabled: few });
  const besides = few ? (beside.data?.items ?? []).filter((p) => !list.data?.items.some((x) => x.id === p.id)).slice(0, 5) : [];
  const active = KEYS.filter((k) => k !== 'q' && get(k)).length;
  const price = get('min') || get('max') ? `${get('min')}-${get('max')}` : '';
  const family = get('family'), collection = catalog.data?.categories.find((c) => c.slug === get('category')), brand = catalog.data?.brands.find((b) => b.slug === get('brand'));
  const base: View = get('category') === 'oud-collection' || family === 'Oud' ? CAMPAIGN.oud
    : isFamily(family) ? { ...FAMILY[family], title: `${family} perfumes`, text: `${FAMILY[family].line}.` }
    : collection ? { ...CAMPAIGN.all, title: collection.name, text: collection.description } : brand ? { ...CAMPAIGN.all, title: brand.name, text: brand.description }
    : get('gender') === 'women' ? CAMPAIGN.women : get('gender') === 'men' ? CAMPAIGN.men : get('gender') ? { ...CAMPAIGN.all, title: 'Perfumes for everyone', text: 'Scents that belong to whoever wears them.' } : CAMPAIGN.all;
  const view: View = get('q') ? { ...base, title: `Results for “${get('q')}”`, text: 'Matching names, brands and notes.' } : base;
  // Removable chips for what narrows the list. The collection being visited is already the page title.
  const chips = ([['gender', cap(get('gender'))], ['family', family], ['category', collection?.name ?? get('category')], ['brand', brand?.name ?? get('brand')], ['concentration', get('concentration')], ['inStock', get('inStock') && 'In stock']] as [string, string][]).filter(([k, l]) => get(k) && l);
  if (price) chips.push(['price', PRICES.find(([v]) => v === price)?.[1] ?? `$${price}`]);
  const spotlight = active <= 1 && !get('q') && !price && (Number(get('page')) || 1) === 1 && (list.data?.items.length ?? 0) > 4;
  const clear = () => setParams({}), total = list.data?.total;
  const filters = (
    <div>
      <Choice title="For" value={get('gender')} options={GENDERS.map((g) => [g, cap(g)] as const)} onPick={(v) => patch({ gender: v })} />
      <Choice title="Scent family" value={get('family')} options={FAMILIES.map((f) => [f, f] as const)} onPick={(v) => patch({ family: v })} />
      <Choice title="Price" value={price} options={PRICES.slice(1)} onPick={(v) => { const [min = '', max = ''] = v.split('-'); patch({ min, max }); }} />
      <Choice title="Strength" value={get('concentration')} options={CONCENTRATIONS.map((c) => [c, c] as const)} onPick={(v) => patch({ concentration: v })} />
      <Choice title="Collection" value={get('category')} options={(catalog.data?.categories ?? []).filter((c) => c.productCount).map((c) => [c.slug, c.name] as const)} onPick={(v) => patch({ category: v })} />
      <Choice title="Brand" value={get('brand')} options={(catalog.data?.brands ?? []).filter((c) => c.productCount).map((c) => [c.slug, c.name] as const)} onPick={(v) => patch({ brand: v })} />
      <Choice title="Availability" value={get('inStock')} options={[['1', 'In stock only']]} onPick={(v) => patch({ inStock: v })} />
    </div>
  );
  return (
    <>
      <SceneBanner img={view.img} bg={view.bg} dark={view.dark} title={view.title} text={view.text}><p role="status" className="mt-5 font-semibold">{total === undefined ? 'Loading perfumes' : `${total} ${total === 1 ? 'perfume' : 'perfumes'}`}</p></SceneBanner>
      <div className="wrap"><ShopSearch q={get('q')} busy={list.isPlaceholderData} onSearch={(q) => patch({ q }, true)} /></div>
      <nav aria-label="Scent families" className="wrap pt-6">
        <ul className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:px-0 xl:justify-between">
          {FAMILIES.map((f) => { const on = family === f; return <li key={f} className="shrink-0"><button type="button" aria-pressed={on} onClick={() => patch({ family: on ? '' : f })} className="group flex min-h-12 items-center gap-2.5 rounded-full border border-sand bg-white p-1 pr-4 font-medium transition hover:border-orchid-300 active:scale-[0.98] aria-pressed:border-plum-700 aria-pressed:bg-plum-700 aria-pressed:text-white"><span className="size-10 overflow-hidden rounded-full" style={{ backgroundColor: FAMILY[f].bg }}><img src={FAMILY[f].img} alt="" className="size-full scale-150 object-cover object-[50%_70%] transition duration-500 group-hover:scale-[1.75]" /></span>{f}</button></li>; })}
        </ul>
      </nav>
      <div className="wrap pt-4">
        <div className="sticky top-21 z-30 -mx-1 mb-7 flex items-center gap-2.5 rounded-full border border-sand bg-ivory/95 p-1.5 backdrop-blur-md">
          <Button look="primary" className="min-h-11! shrink-0 px-5!" onClick={() => setOpen(true)}><SlidersHorizontal className="size-4" aria-hidden />Filters{active > 0 && ` (${active})`}</Button>
          <ul aria-label="Active filters" className="hidden min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none] md:flex">
            {chips.map(([k, l]) => <motion.li key={k} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} className="shrink-0"><button type="button" aria-label={`Remove filter ${l}`} onClick={() => patch(k === 'price' ? { min: '', max: '' } : { [k]: '' })} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-orchid-100 px-4 text-sm font-medium text-plum-800 transition hover:bg-orchid-200">{l}<X className="size-3.5" aria-hidden /></button></motion.li>)}
          </ul>
          <div className="ml-auto w-54 min-w-0 sm:w-58"><Select icon={ArrowDownUp} className="rounded-full border-transparent font-medium" hideLabel label="Sort by" value={(get('sort') || 'featured') as (typeof SORTS)[number]} onChange={(v) => patch({ sort: v })} options={SORTS.map((s) => [s, SORT_LABEL[s]] as const)} /></div>
        </div>
        <div aria-busy={list.isFetching} className={`transition-opacity ${list.isPlaceholderData ? 'opacity-50' : ''}`}>
          {list.isError ? <Failed error={list.error} retry={() => void list.refetch()} /> : list.data?.total === 0 ? <Empty icon={SearchX} title="No perfume matches" action={<Button onClick={clear}>Clear filters</Button>}>Try fewer filters, or search for a single note such as rose.</Empty> : (
            <div className={GRID}>{list.isPending ? <CardSkeletons n={10} /> : list.data.items.map((p, i) => (spotlight && i === 0 ? <SpotlightCard key={p.id} product={p} /> : <ProductCard key={p.id} product={p} index={i} />))}</div>
          )}
          {list.data && <Pagination page={list.data.page} pages={list.data.pages} onPage={(p) => { const n = new URLSearchParams(params); n.set('page', String(p)); setParams(n); window.scrollTo({ top: 0 }); }} />}
        </div>
        {besides.length > 0 && <section className="pt-16 lg:pt-20"><h2 className="display mb-6 text-2xl sm:text-3xl">Warm company</h2><div className={`${GRID} max-lg:[&>*:nth-child(5)]:hidden`}>{besides.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div></section>}
        <section className="pt-14 lg:pt-18">
          <h2 className="display text-2xl sm:text-3xl">Keep exploring</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">{Object.values(CAMPAIGN).filter((c) => c.img !== view.img && c !== CAMPAIGN.all).slice(0, 2).map((c) => <li key={c.to}><Link to={c.to} className={`group relative flex h-52 items-start overflow-hidden rounded-[2rem] p-6 sm:items-center sm:p-9 ${c.dark ? 'text-ivory' : 'text-plum-950'}`} style={{ backgroundColor: c.bg }}><img src={c.img} alt="" loading="lazy" className="absolute inset-x-0 bottom-0 h-[78%] w-full object-cover object-right transition duration-900 ease-silk group-hover:scale-105 max-sm:mask-[linear-gradient(transparent,black_30%)] sm:h-full md:left-auto md:w-auto md:max-w-none md:origin-right md:mask-[linear-gradient(90deg,transparent,black_24%)]" /><span className="relative flex w-full items-center justify-between sm:block sm:max-w-[42%]"><span className="display block text-3xl">{c.nav}</span><span className="inline-flex size-12 sm:mt-4 items-center justify-center rounded-full bg-ivory text-plum-900 transition duration-300 group-hover:translate-x-1.5"><ArrowRight className="size-5" aria-hidden /></span></span></Link></li>)}</ul>
        </section>
      </div>
      <Modal side open={open} onClose={() => setOpen(false)} title="Filters">{filters}<div className="sticky bottom-0 -mx-6 -mb-6 flex gap-3 border-t border-sand bg-ivory p-4"><Button look="ghost" onClick={clear}>Clear</Button><Button className="flex-1" onClick={() => setOpen(false)}>Show {list.data?.total ?? ''} perfumes</Button></div></Modal>
    </>
  );
}
