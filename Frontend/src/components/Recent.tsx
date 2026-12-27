import { Link } from 'react-router';
import { money } from '../lib/format.ts';
import { useRecent } from '../lib/recent.tsx';
import { messageOf } from '../lib/api.ts';
import { ProductVisual } from './Bottle.tsx';
import { useToast } from './toast.tsx';

export function RecentlyViewed({ except, className = '' }: { except?: string; className?: string }) {
  const { items, clear } = useRecent(except), toast = useToast();
  if (!items.length) return null;
  return (
    <section className={className}>
      <div className="mb-5 flex items-end justify-between gap-4"><h2 className="display text-2xl">Recently viewed</h2><button type="button" className="link shrink-0 text-sm" onClick={() => { clear().catch((e: unknown) => toast(messageOf(e), 'error')); }}>Clear</button></div>
      <ul className="-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-3">
        {items.map((p) => <li key={p.id} className="w-28 shrink-0 snap-start sm:w-34"><Link to={`/perfume/${p.slug}`} className="group block"><div className="overflow-hidden rounded-xl"><ProductVisual item={{ ...p, image: p.images[0] ?? null }} className="aspect-4/5 transition duration-500 ease-silk group-hover:scale-105" /></div><p className="display mt-2 truncate text-base">{p.name}</p><p className="text-sm text-muted">from {money(Math.min(...p.variants.map((v) => v.priceCents)))}</p></Link></li>)}
      </ul>
    </section>
  );
}
