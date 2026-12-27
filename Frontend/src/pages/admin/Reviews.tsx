import { useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { Review } from '@shared/types.ts';
import { Table, useAdminList } from '../../components/admin-ui.tsx';
import { useToast } from '../../components/toast.tsx';
import { Confirm, IconButton, PageTitle, Stars } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { date } from '../../lib/format.ts';

export default function Reviews() {
  const { list, setPage } = useAdminList<Review>('reviews'), [drop, setDrop] = useState<Review | null>(null), qc = useQueryClient(), toast = useToast();
  return <><PageTitle title="Reviews" /><Table list={list} setPage={setPage} empty="Reviews appear here after customers receive their orders." head={['Review', 'Perfume', 'Rating', 'By', 'Date', '']} row={(r) => [<><p className={r.title ? 'font-semibold' : 'text-muted'}>{r.title || (r.comment ? '' : 'Stars only')}</p><p className="max-w-md text-muted">{r.comment}</p></>, r.product ? <Link to={`/perfume/${r.product.slug}`} className="link">{r.product.name}</Link> : 'Deleted', <Stars value={r.rating} />, r.author, date(r.createdAt), <IconButton icon={Trash2} label={`Delete review by ${r.author}`} onClick={() => setDrop(r)} />]} /><Confirm open={drop !== null} onClose={() => setDrop(null)} title="Delete this review?" text="The perfume rating is recalculated without it." action="Delete review" onConfirm={async () => { await api.del(`/admin/reviews/${drop!.id}`); toast('Review deleted'); await qc.invalidateQueries({ queryKey: ['admin'] }); }} /></>;
}
