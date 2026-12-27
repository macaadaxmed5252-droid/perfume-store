import { useState } from 'react';
import { Link } from 'react-router';
import { ORDER_STATUSES } from '@shared/schemas.ts';
import type { Order } from '@shared/types.ts';
import { SearchBox, Table, useAdminList } from '../../components/admin-ui.tsx';
import { PageTitle, Select, StatusBadge } from '../../components/ui.tsx';
import { cap, dateTime, money } from '../../lib/format.ts';

export default function Orders() {
  const [status, setStatus] = useState(''), { list, text, setText, setPage } = useAdminList<Order>('orders', { status });
  return <><PageTitle title="Orders" /><div className="mb-4 flex flex-wrap gap-3"><SearchBox label="Search number, customer or phone" value={text} onChange={setText} /><div className="w-44"><Select hideLabel label="Status" placeholder="Every status" value={status} onChange={setStatus} options={ORDER_STATUSES.map((s) => [s as string, cap(s)] as const)} /></div></div>
    <Table list={list} setPage={setPage} empty="No order matches." head={['Order', 'Customer', 'Placed', 'Payment', 'Total', 'Status']} row={(o) => [<Link to={`/admin/orders/${o.id}`} className="link">{o.number}</Link>, <>{o.customer?.name ?? 'Deleted user'}<br /><span className="text-muted">{o.customer?.email}</span></>, dateTime(o.createdAt), o.payment.method === 'cod' ? 'Cash' : `${o.payment.provider} (test)`, <span className="font-semibold tabular-nums">{money(o.totalCents)}</span>, <StatusBadge status={o.status} />]} /></>;
}
