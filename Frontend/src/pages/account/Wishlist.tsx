import { useQuery } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import type { Product } from '@shared/types.ts';
import { CardSkeletons, GRID, ProductCard } from '../../components/ProductCard.tsx';
import { ButtonLink, Empty, Failed, PageTitle } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { useSession } from '../../lib/session.tsx';

export default function Wishlist() {
  const { user, wished } = useSession();
  const q = useQuery({ queryKey: ['wishlist', user!.id], queryFn: () => api.get<{ items: Product[] }>('/wishlist').then((r) => r.items) });
  return <><PageTitle title="Wishlist">{wished.size > 0 && <p role="status" className="rounded-full bg-orchid-100 px-4 py-1.5 font-semibold text-plum-700">{wished.size} saved</p>}</PageTitle>{q.isError ? <Failed error={q.error} retry={() => void q.refetch()} /> : q.data?.length === 0 ? <Empty icon={Heart} title="Nothing saved yet" action={<ButtonLink to="/shop">Browse perfumes</ButtonLink>}>Tap the heart on a perfume to keep it here.</Empty> : <div className={GRID.replace('lg:grid-cols-5', 'lg:grid-cols-4')}>{q.isPending ? <CardSkeletons n={4} /> : q.data.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}</div>}</>;
}
