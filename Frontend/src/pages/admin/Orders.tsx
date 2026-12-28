import { Link, useSearchParams } from 'react-router';
import { ORDER_STATUSES } from '@shared/schemas.ts';
import type { Order } from '@shared/types.ts';
import { SearchBox, Table, useAdminList } from '../../components/admin-ui.tsx';
import { NewOrders, OrderAge } from '../../components/NewOrders.tsx';
import { PageTitle, Select, StatusBadge } from '../../components/ui.tsx';
import { cap, money, payName } from '../../lib/format.ts';

export default function Orders() {
  // The filter lives in the address, so links can open the new or the late orders.
  const [params, setParams] = useSearchParams(), show = params.get('show') ?? '', status = [...ORDER_STATUSES, 'late'].includes(show) ? show : '';
  const { list, text, setText, setPage } = useAdminList<Order>('orders', status === 'late' ? { late: '1' } : { status });
  return <><PageTitle title="Orders" /><NewOrders /><div className="mb-4 flex flex-wrap gap-3"><SearchBox label="Search number, customer or phone" value={text} onChange={setText} /><div className="w-44"><Select hideLabel label="Status" placeholder="Every status" value={status} onChange={(v) => setParams(v ? { show: v } : {}, { replace: true })} options={[['late', 'Too late'], ...ORDER_STATUSES.map((s) => [s as string, s === 'placed' ? 'Placed (new)' : cap(s)] as const)]} /></div></div>
    <Table list={list} setPage={setPage} empty="No order matches." head={['Order', 'Customer', 'Placed', 'Payment', 'Total', 'Status']} row={(o) => [<Link to={`/admin/orders/${o.id}`} className="link">{o.number}</Link>, <>{o.customer?.name ?? 'Deleted user'}<br /><span className="text-muted">{o.customer?.email}</span></>, <OrderAge order={o} />, o.payment.method === 'cod' ? 'Cash' : payName({ ...o.payment, last4: '' }), <span className="font-semibold tabular-nums">{money(o.totalCents)}</span>, <StatusBadge status={o.status} />]} /></>;
}
