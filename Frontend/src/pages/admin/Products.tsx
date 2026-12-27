import { useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { Product } from '@shared/types.ts';
import { SearchBox, Table, useAdminList } from '../../components/admin-ui.tsx';
import { ProductVisual } from '../../components/Bottle.tsx';
import { useToast } from '../../components/toast.tsx';
import { ButtonLink, Confirm, IconButton, PageTitle, Select } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { money } from '../../lib/format.ts';

export default function Products() {
  const [state, setState] = useState(''), [drop, setDrop] = useState<Product | null>(null), qc = useQueryClient(), toast = useToast();
  const { list, text, setText, setPage } = useAdminList<Product>('products', { state });
  return (
    <><PageTitle title="Products"><ButtonLink to="/admin/products/new">Add product</ButtonLink></PageTitle>
      <div className="mb-4 flex flex-wrap gap-3"><SearchBox label="Search products" value={text} onChange={setText} /><div className="w-44"><Select hideLabel label="Show" value={state} onChange={setState} placeholder="All products" options={[['active', 'Visible'], ['hidden', 'Hidden'], ['low', 'Low stock']]} /></div></div>
      <Table list={list} setPage={setPage} empty="No product matches this search." head={['Product', 'Price', 'Stock', 'Sold', 'Status', '']} row={(p) => {
        const stock = p.variants.reduce((s, v) => s + v.stock, 0), prices = p.variants.map((v) => v.priceCents), min = Math.min(...prices), max = Math.max(...prices);
        return [<Link to={`/admin/products/${p.id}`} className="flex items-center gap-3"><ProductVisual item={{ ...p, image: p.images[0] ?? null }} className="h-12 w-10 shrink-0 rounded-md" pad="p-0.5" /><span><span className="block font-semibold">{p.name}</span><span className="text-muted">{p.brand.name}</span></span></Link>, min === max ? money(min) : `${money(min)} to ${money(max)}`, <span className={p.variants.some((v) => v.stock <= 5) ? 'font-semibold text-danger' : ''}>{stock}</span>, p.soldCount, p.isActive ? 'Visible' : <span className="text-muted">Hidden</span>, <span className="flex justify-end"><Link to={`/admin/products/${p.id}`} aria-label={`Edit ${p.name}`} title="Edit" className="grid size-11 place-items-center rounded-full hover:bg-orchid-100"><Pencil className="size-4.5" aria-hidden /></Link><IconButton icon={Trash2} label={`Delete ${p.name}`} onClick={() => setDrop(p)} /></span>];
      }} />
      <Confirm open={drop !== null} onClose={() => setDrop(null)} title={`Delete ${drop?.name ?? ''}?`} text="This also deletes its photos and reviews. A product with orders cannot be deleted, only hidden." action="Delete product" onConfirm={async () => { await api.del(`/admin/products/${drop!.id}`); toast('Product deleted'); await Promise.all([qc.invalidateQueries({ queryKey: ['admin'] }), qc.invalidateQueries({ queryKey: ['products'] })]); }} />
    </>
  );
}
