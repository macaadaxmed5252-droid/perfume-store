import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ReceiptText } from 'lucide-react';
import { useState } from 'react';
import type { PaymentPage } from '@shared/types.ts';
import { PaymentList, PaymentTotals } from '../../components/Payments.tsx';
import { ButtonLink, Empty, Failed, PageTitle, Pagination, Rows } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';

export default function Payments() {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['payments', page], queryFn: () => api.get<PaymentPage>(`/payments?page=${page}`), placeholderData: keepPreviousData });
  return (
    <><PageTitle title="Transactions" />
      {q.isPending ? <Rows /> : q.isError ? <Failed error={q.error} retry={() => void q.refetch()} /> : q.data.total === 0 ? <Empty icon={ReceiptText} title="No payments yet" action={<ButtonLink to="/shop">Browse perfumes</ButtonLink>}>Each payment you make is kept here with its invoice. Cash orders appear after delivery.</Empty> : <>
        <PaymentTotals data={q.data} paidLabel="You have paid" /><PaymentList items={q.data.items} /><Pagination page={q.data.page} pages={q.data.pages} onPage={setPage} /></>}
    </>
  );
}
