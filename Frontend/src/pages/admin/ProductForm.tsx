import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { BOTTLE_SHAPES, CONCENTRATIONS, FAMILIES, GENDERS, productSchema } from '@shared/schemas.ts';
import type { Product, Taxonomy } from '@shared/types.ts';
import { ProductVisual } from '../../components/Bottle.tsx';
import { useToast } from '../../components/toast.tsx';
import { Button, Failed, Field, FormError, IconButton, PageTitle, Rows, Select, Toggle } from '../../components/ui.tsx';
import { api, ApiError, messageOf } from '../../lib/api.ts';
import { cap, toCents, toWhole } from '../../lib/format.ts';
import { useForm } from '../../lib/form.ts';
import { prepareImage } from '../../lib/image.ts';

interface Row { id?: string; size: string; price: string; stock: string }
const same = <T extends string>(l: readonly T[]) => l.map((v) => [v, cap(v)] as const);
const splitNotes = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean);

function Editor({ product: p, brands, categories }: { product: Product | null; brands: Taxonomy[]; categories: Taxonomy[] }) {
  const navigate = useNavigate(), qc = useQueryClient(), toast = useToast(), file = useRef<HTMLInputElement>(null), [up, setUp] = useState(false), [upError, setUpError] = useState('');
  const f = useForm(productSchema, {
    name: p?.name ?? '', brandId: p?.brand.id ?? '', categoryId: p?.category.id ?? '', description: p?.description ?? '', gender: p?.gender ?? 'unisex', concentration: p?.concentration ?? 'Eau de Parfum', family: p?.family ?? 'Floral',
    top: p?.notes.top.join(', ') ?? '', heart: p?.notes.heart.join(', ') ?? '', base: p?.notes.base.join(', ') ?? '',
    variants: (p?.variants.map((v) => ({ id: v.id, size: String(v.sizeMl), price: (v.priceCents / 100).toFixed(2), stock: String(v.stock) })) ?? [{ size: '50', price: '', stock: '' }]) as Row[],
    images: p?.imageIds ?? ([] as string[]), shape: p?.art.shape ?? 'tall', tint: p?.art.tint ?? '#9b6bb3', isActive: p?.isActive ?? true, isFeatured: p?.isFeatured ?? false,
  }, async (d) => {
    await (p ? api.put(`/admin/products/${p.id}`, d) : api.post('/admin/products', d));
    await Promise.all(['admin', 'products', 'product', 'catalog'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
    toast(p ? 'Product saved' : 'Product added'); navigate('/admin/products');
  }, (v) => ({
    name: v.name, brandId: v.brandId, categoryId: v.categoryId, description: v.description, gender: v.gender, concentration: v.concentration, family: v.family,
    notes: { top: splitNotes(v.top), heart: splitNotes(v.heart), base: splitNotes(v.base) },
    variants: v.variants.map((r) => ({ ...(r.id && { id: r.id }), sizeMl: toWhole(r.size), priceCents: toCents(r.price), stock: toWhole(r.stock) })),
    imageIds: v.images, art: { shape: v.shape, tint: v.tint }, isActive: v.isActive, isFeatured: v.isFeatured, ...(p && { version: p.updatedAt }),
  }));
  const v = f.values, err = (path: string) => Object.entries(f.errors).find(([k]) => k === path || k.startsWith(`${path}.`))?.[1];
  const row = (i: number, change: Partial<Row>) => f.set('variants', v.variants.map((r, n) => (n === i ? { ...r, ...change } : r)));
  const upload = async (files: FileList) => {
    setUp(true); setUpError('');
    try { const ids = [...v.images]; for (const x of [...files].slice(0, 6 - ids.length)) ids.push((await api.post<{ id: string }>('/admin/images', await prepareImage(x, 1200))).id); f.set('images', ids); }
    catch (e) { setUpError(e instanceof ApiError ? messageOf(e) : (e as Error).message); } finally { setUp(false); }
  };
  const box = 'panel space-y-4 p-5 sm:p-6';
  return (
    <form noValidate onSubmit={f.onSubmit} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">
        <section className={box}><h2 className="font-semibold">Details</h2><Field label="Name" maxLength={80} {...f.text('name')} />
          <div className="grid gap-4 sm:grid-cols-2"><Select label="Brand" placeholder="Choose a brand" value={v.brandId} onChange={(x) => f.set('brandId', x)} error={err('brandId') && 'Choose a brand'} options={brands.map((b) => [b.id, b.name] as const)} /><Select label="Category" placeholder="Choose a category" value={v.categoryId} onChange={(x) => f.set('categoryId', x)} error={err('categoryId') && 'Choose a category'} options={categories.map((b) => [b.id, b.name] as const)} /></div>
          <Field label="Description" rows={4} maxLength={2000} {...f.text('description')} />
          <div className="grid gap-4 sm:grid-cols-3"><Select label="For" value={v.gender} onChange={(x) => f.set('gender', x)} options={same(GENDERS)} /><Select label="Strength" value={v.concentration} onChange={(x) => f.set('concentration', x)} options={same(CONCENTRATIONS)} /><Select label="Scent family" value={v.family} onChange={(x) => f.set('family', x)} options={same(FAMILIES)} /></div></section>
        <section className={box}><div><h2 className="font-semibold">Notes</h2><p className="text-sm text-muted">Separate notes with commas. Letters only.</p></div>{(['top', 'heart', 'base'] as const).map((k) => <Field key={k} {...f.text(k)} label={`${cap(k)} notes`} placeholder="Rose, Iris" allow={/^\D*$/} error={err(`notes.${k}`)} />)}</section>
        <section className={box}><h2 className="font-semibold">Sizes, prices and stock</h2>
          {v.variants.map((r, i) => <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-start gap-2 sm:gap-3"><Field label="Size (ml)" inputMode="numeric" allow={/^\d{0,4}$/} value={r.size} onChange={(x) => row(i, { size: x })} error={err(`variants.${i}.sizeMl`)} /><Field label="Price ($)" inputMode="decimal" allow={/^\d{0,6}(\.\d{0,2})?$/} value={r.price} onChange={(x) => row(i, { price: x })} error={err(`variants.${i}.priceCents`)?.replace('at least 50', 'at least $0.50').replace('at most 10000000', 'at most $100,000')} /><Field label="Stock" inputMode="numeric" allow={/^\d{0,6}$/} value={r.stock} onChange={(x) => row(i, { stock: x })} error={err(`variants.${i}.stock`)} /><IconButton icon={Trash2} label={`Remove size ${i + 1}`} className="mt-6.5" disabled={v.variants.length === 1} onClick={() => f.set('variants', v.variants.filter((_, n) => n !== i))} /></div>)}
          {f.errors['variants'] && <p className="text-sm text-danger">{f.errors['variants']}</p>}{v.variants.length < 6 && <Button small look="soft" onClick={() => f.set('variants', [...v.variants, { size: '', price: '', stock: '' }])}><Plus className="size-4" aria-hidden />Add size</Button>}</section>
      </div>
      <div className="space-y-6">
        <section className={box}><h2 className="font-semibold">Photos</h2><ProductVisual item={{ name: v.name || 'New perfume', art: { shape: v.shape, tint: v.tint }, image: v.images[0] ? `/api/images/${v.images[0]}` : null }} className="aspect-square rounded-xl" />
          {v.images.length > 0 && <ul className="flex flex-wrap gap-2">{v.images.map((id, i) => <li key={id} className="relative"><img src={`/api/images/${id}`} alt={`Photo ${i + 1}`} className="size-16 rounded-lg object-cover" /><button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => f.set('images', v.images.filter((x) => x !== id))} className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full bg-plum-800 text-white"><X className="size-3.5" aria-hidden /></button></li>)}</ul>}
          <input ref={file} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Product photos" onChange={(e) => { if (e.target.files?.length) void upload(e.target.files); e.target.value = ''; }} /><Button small look="outline" busy={up} disabled={v.images.length >= 6} onClick={() => file.current?.click()}><ImagePlus className="size-4" aria-hidden />Add photos</Button>{(upError || f.errors['imageIds']) && <p role="alert" className="text-sm text-danger">{upError || f.errors['imageIds']}</p>}
          <p className="text-sm text-muted">Without a photo the store shows this drawn bottle.</p><div className="grid grid-cols-[1fr_auto] items-end gap-3"><Select label="Bottle shape" value={v.shape} onChange={(x) => f.set('shape', x)} options={same(BOTTLE_SHAPES)} /><label className="text-sm font-medium"><span className="mb-1.5 block">Color</span><input type="color" value={v.tint} onChange={(e) => f.set('tint', e.target.value)} className="h-11 w-14 cursor-pointer rounded-xl border border-sand bg-white p-1" /></label></div></section>
        <section className={box}><h2 className="font-semibold">Visibility</h2><Toggle label="Visible in the store" checked={v.isActive} onChange={(x) => f.set('isActive', x)} /><Toggle label="Feature on the home page" checked={v.isFeatured} onChange={(x) => f.set('isFeatured', x)} /></section>
        {Object.keys(f.errors).length > 0 && <FormError>{f.errors['form'] ?? 'Please correct the highlighted fields.'}</FormError>}<Button type="submit" busy={f.busy} disabled={up} className="w-full">{p ? 'Save product' : 'Add product'}</Button>
      </div>
    </form>
  );
}
export default function ProductForm() {
  const { id = '' } = useParams(), isNew = id === 'new';
  const q = useQuery({ queryKey: ['admin', 'product', id], gcTime: 0, staleTime: Infinity, queryFn: async () => { const [b, c, p] = await Promise.all([api.get<{ items: Taxonomy[] }>('/admin/brands'), api.get<{ items: Taxonomy[] }>('/admin/categories'), isNew ? null : api.get<{ product: Product }>(`/admin/products/${id}`)]); return { brands: b.items, categories: c.items, product: p?.product ?? null }; } });
  return <><Link to="/admin/products" className="link mb-3 inline-block text-sm">All products</Link><PageTitle title={isNew ? 'Add product' : (q.data?.product?.name ?? 'Edit product')} />{q.isPending ? <Rows /> : q.isError ? <Failed error={q.error} retry={() => void q.refetch()} /> : <Editor key={id} {...q.data} />}</>;
}
