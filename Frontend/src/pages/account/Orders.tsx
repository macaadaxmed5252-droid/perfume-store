import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { useState } from 'react';
import type { Order, Page } from '@shared/types.ts';
import { OrderRow } from '../../components/Orders.tsx';
import { ButtonLink, Empty, Failed, PageTitle, Pagination, Rows } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';

export default function Orders() {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['orders', page], queryFn: () => api.get<Page<Order>>(`/orders?page=${page}`), placeholderData: keepPreviousData });
  return <><PageTitle title="Orders" />{q.isPending ? <Rows /> : q.isError ? <Failed error={q.error} retry={() => void q.refetch()} /> : q.data.total === 0 ? <Empty icon={Package} title="No orders yet" action={<ButtonLink to="/shop">Browse perfumes</ButtonLink>}>Your first order will show up here with live tracking.</Empty> : <><ul className="space-y-3">{q.data.items.map((o) => <OrderRow key={o.id} order={o} />)}</ul><Pagination page={q.data.page} pages={q.data.pages} onPage={setPage} /></>}</>;
}
