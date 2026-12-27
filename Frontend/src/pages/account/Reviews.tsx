import { useQuery } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { Link } from 'react-router';
import type { MyReviews } from '@shared/types.ts';
import { ProductVisual } from '../../components/Bottle.tsx';
import { ReviewForm } from '../../components/ReviewForm.tsx';
import { ButtonLink, Empty, Failed, PageTitle, Rows, Stars } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { date } from '../../lib/format.ts';

export const useMyReviews = (enabled = true) => useQuery({ queryKey: ['my-reviews'], enabled, queryFn: () => api.get<MyReviews>('/my-reviews') });
export const ToReview = ({ items }: { items: MyReviews['waiting'] }) => <ul className="space-y-4">{items.map((i) => <li key={i.productId} className="panel flex gap-4 p-4 sm:gap-6 sm:p-5"><ProductVisual item={i} className="h-24 w-20 rounded-lg sm:h-32 sm:w-26" pad="p-1" /><div className="min-w-0 flex-1"><p className="font-semibold">{i.name}</p><p className="mb-2 text-sm text-muted">{i.brand}, order {i.orderNumber}</p><ReviewForm productId={i.productId} name={i.name} /></div></li>)}</ul>;

export default function Reviews() {
  const q = useMyReviews();
  if (q.isPending) return <><PageTitle title="Reviews" /><Rows /></>;
  if (q.isError) return <Failed error={q.error} retry={() => void q.refetch()} />;
  const { waiting, done, onTheWay } = q.data;
  const later = onTheWay > 0 && <p className="rounded-2xl bg-orchid-100 px-5 py-4 text-plum-800">{onTheWay === 1 ? 'One order is' : `${onTheWay} orders are`} on the way. You can rate the perfumes here as soon as they arrive.</p>;
  return (
    <><PageTitle title="Reviews" />
      {!waiting.length && !done.length ? later || <Empty icon={Star} title="Nothing to rate yet" action={<ButtonLink to="/shop">Browse perfumes</ButtonLink>}>Perfumes you received appear here, ready for your stars.</Empty> : <div className="space-y-10">
        {later}
        {waiting.length > 0 && <section><h2 className="display mb-4 text-2xl">Waiting for your stars</h2><ToReview items={waiting} /></section>}
        {done.length > 0 && <section><h2 className="display mb-4 text-2xl">Your reviews</h2><ul className="panel divide-y divide-sand px-5">{done.map((r) => <li key={r.id} className="py-4"><div className="flex flex-wrap items-center gap-x-4 gap-y-1">{r.product ? <Link to={`/perfume/${r.product.slug}`} className="link">{r.product.name}</Link> : 'Deleted perfume'}<Stars value={r.rating} /><span className="text-sm text-muted">{date(r.createdAt)}</span></div>{r.title && <p className="mt-2 font-semibold">{r.title}</p>}{r.comment && <p className="mt-1 break-words whitespace-pre-line text-ink/85">{r.comment}</p>}</li>)}</ul></section>}
      </div>}
    </>
  );
}
