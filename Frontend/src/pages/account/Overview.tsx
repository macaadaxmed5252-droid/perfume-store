import { useQuery } from '@tanstack/react-query';
import { KeyRound, Package } from 'lucide-react';
import { Link } from 'react-router';
import type { Order, Page } from '@shared/types.ts';
import { OrderRow } from '../../components/Orders.tsx';
import { RecentlyViewed } from '../../components/Recent.tsx';
import { ButtonLink, Empty, Failed, PageTitle, Rows } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { money } from '../../lib/format.ts';
import { useSession } from '../../lib/session.tsx';

export default function Overview() {
  const { user } = useSession();
  const s = useQuery({ queryKey: ['orders', 'summary'], queryFn: () => api.get<{ orders: number; spentCents: number; active: number; wishlist: number }>('/orders/summary') });
  const o = useQuery({ queryKey: ['orders', 1], queryFn: () => api.get<Page<Order>>('/orders?page=1') });
  if (s.isError || o.isError) return <Failed error={s.error ?? o.error} retry={() => { void s.refetch(); void o.refetch(); }} />;
  return (
    <><PageTitle title={`Hello, ${user!.name.split(' ')[0]}`} />
      {!user!.hasPin && <div className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl bg-orchid-200 p-5"><KeyRound className="size-6 text-plum-700" aria-hidden /><p className="min-w-52 flex-1"><strong>Create your 4-digit PIN.</strong> You need it to confirm orders.</p><ButtonLink small to="/account/security">Create PIN</ButtonLink></div>}
      <dl className="panel mb-10 grid grid-cols-2 gap-y-5 py-5 sm:grid-cols-4 sm:divide-x sm:divide-sand">{([['Orders', s.data?.orders], ['On the way', s.data?.active], ['Total spent', s.data && money(s.data.spentCents)], ['Wishlist', s.data?.wishlist]] as const).map(([l, v]) => <div key={l} className="px-5"><dt className="text-sm text-muted">{l}</dt><dd className="display mt-1 text-2xl">{v ?? <span className="skeleton inline-block h-7 w-14" />}</dd></div>)}</dl>
      <div className="mb-4 flex items-end justify-between"><h2 className="display text-2xl">Recent orders</h2>{(o.data?.total ?? 0) > 3 && <Link to="/account/orders" className="link">See all</Link>}</div>
      {o.isPending ? <Rows n={3} /> : o.data.total === 0 ? <Empty icon={Package} title="No orders yet" action={<ButtonLink to="/shop">Browse perfumes</ButtonLink>}>Your first order will show up here with live tracking.</Empty> : <ul className="space-y-3">{o.data.items.slice(0, 3).map((x) => <OrderRow key={x.id} order={x} />)}</ul>}
      <RecentlyViewed className="mt-12" />
    </>
  );
}
