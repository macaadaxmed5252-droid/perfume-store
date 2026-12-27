import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ReceiptText } from 'lucide-react';
import { useState } from 'react';
import type { PaymentPage } from '@shared/types.ts';
import { PaymentList, PaymentTotals } from '../../components/Payments.tsx';
import { Empty, Failed, PageTitle, Pagination, Rows } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';

export default function Payments() {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['admin', 'payments', page], queryFn: () => api.get<PaymentPage>(`/admin/payments?page=${page}`), placeholderData: keepPreviousData });
  return (
    <><PageTitle title="Transactions" />
      {q.isPending ? <Rows /> : q.isError ? <Failed error={q.error} retry={() => void q.refetch()} /> : q.data.total === 0 ? <div className="panel"><Empty icon={ReceiptText} title="No payments yet">Payments appear here when mobile money is paid or a cash order is delivered.</Empty></div> : <>
        <PaymentTotals data={q.data} paidLabel="Received" /><PaymentList items={q.data.items} admin /><Pagination page={q.data.page} pages={q.data.pages} onPage={setPage} /></>}
    </>
  );
}
