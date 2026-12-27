import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { HELP_TOPICS, helpMessageSchema, helpSchema } from '@shared/schemas.ts';
import type { HelpRequest, Order, Page } from '@shared/types.ts';
import { Conversation, HelpBadge } from '../../components/Conversation.tsx';
import { useToast } from '../../components/toast.tsx';
import { Button, Failed, Field, FormError, PageTitle, Pagination, Rows, Select } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { useForm } from '../../lib/form.ts';
import { cap, dateTime } from '../../lib/format.ts';

function NewRequest() {
  const [params] = useSearchParams(), asked = params.get('order') ?? '', qc = useQueryClient(), toast = useToast(), navigate = useNavigate();
  const recent = useQuery({ queryKey: ['orders', 1], queryFn: () => api.get<Page<Order>>('/orders?page=1') });
  // An older order opened from its own page is not in the recent list.
  const older = useQuery({ queryKey: ['order', asked], enabled: /^[a-f0-9]{24}$/.test(asked) && recent.isSuccess && !recent.data.items.some((o) => o.id === asked), queryFn: () => api.get<{ order: Order }>(`/orders/${asked}`).then((r) => r.order) });
  const orders = [...(older.data ? [older.data] : []), ...(recent.data?.items ?? [])];
  const f = useForm(helpSchema, { topic: asked ? HELP_TOPICS[0] : '', orderId: asked, message: '' } as { topic: string; orderId: string; message: string }, async (d) => {
    const { id } = await api.post<{ id: string }>('/help', d);
    toast('Sent. The answer will appear here.');
    void qc.invalidateQueries({ queryKey: ['help'] });
    navigate(`/account/help/${id}`);
  }, (v) => ({ topic: v.topic, message: v.message, ...(v.orderId && { orderId: v.orderId }) }));
  return (
    <form noValidate onSubmit={f.onSubmit} className="panel space-y-4 p-5 sm:p-6"><div><h2 className="display text-2xl">Tell us what happened</h2><p className="mt-1 text-sm text-muted">A question or a complaint: it goes straight to the store.</p></div>
      <div className="grid gap-4 sm:grid-cols-2"><Select label="Topic" placeholder="Choose a topic" value={f.values.topic} onChange={(v) => f.set('topic', v)} options={HELP_TOPICS.map((t) => [t as string, t] as const)} error={f.errors['topic']} />
        <Select label="Order (optional)" placeholder="No order" value={f.values.orderId} onChange={(v) => f.set('orderId', v)} options={orders.map((o) => [o.id, `${o.number}, ${cap(o.status)}`] as const)} error={f.errors['orderId']} /></div>
      <Field label="Message" rows={5} maxLength={1500} {...f.text('message')} /><FormError>{f.errors['form']}</FormError><Button type="submit" busy={f.busy}>Send</Button></form>
  );
}
export default function Help() {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['help', 'list', page], queryFn: () => api.get<Page<HelpRequest>>(`/help?page=${page}`), placeholderData: keepPreviousData });
  return (
    <><PageTitle title="Help" /><NewRequest />
      {q.isPending ? <div className="mt-10"><Rows n={2} /></div> : q.isError ? <Failed error={q.error} retry={() => void q.refetch()} /> : q.data.total > 0 && <section className="mt-10"><h2 className="display mb-4 text-2xl">Your requests</h2><ul className="space-y-3">{q.data.items.map((h) => <li key={h.id}><Link to={`/account/help/${h.id}`} className="panel flex flex-wrap items-center gap-x-5 gap-y-2 p-4 transition hover:border-orchid-300 hover:shadow-md"><span className="min-w-48 flex-1"><span className="block font-semibold">{h.topic}</span><span className="line-clamp-1 text-sm break-all text-muted">{h.messages.at(-1)!.from === 'store' ? 'Udgoon: ' : 'You: '}{h.messages.at(-1)!.text}</span></span><span className="text-sm text-muted">{dateTime(h.updatedAt)}</span><HelpBadge status={h.status} /></Link></li>)}</ul><Pagination page={q.data.page} pages={q.data.pages} onPage={setPage} /></section>}
    </>
  );
}
export function HelpThread() {
  const { id = '' } = useParams(), qc = useQueryClient(), key = ['help', id];
  const q = useQuery({ queryKey: key, queryFn: () => api.get<{ help: HelpRequest }>(`/help/${id}`).then((r) => r.help), refetchInterval: 20_000 });
  const f = useForm(helpMessageSchema, { message: '' }, async (d) => { qc.setQueryData(key, (await api.post<{ help: HelpRequest }>(`/help/${id}/messages`, d)).help); f.setValues({ message: '' }); void qc.invalidateQueries({ queryKey: ['help', 'list'] }); });
  if (q.isPending) return <Rows />;
  if (q.isError) return <Failed error={q.error} retry={() => void q.refetch()} />;
  const h = q.data;
  return (
    <><Link to="/account/help" className="link mb-3 inline-block text-sm">All requests</Link><PageTitle title={h.topic}><HelpBadge status={h.status} /></PageTitle>
      {h.order && <p className="-mt-3 mb-6 text-muted">About order <Link to={`/account/orders/${h.order.id}`} className="link">{h.order.number}</Link></p>}
      <section className="panel p-5 sm:p-6"><Conversation help={h} side="customer" />
        <form noValidate onSubmit={f.onSubmit} className="mt-6 space-y-4 border-t border-sand pt-6"><Field label={h.status === 'solved' ? 'Not solved yet? Write again' : 'Add a message'} rows={3} maxLength={1500} {...f.text('message')} /><FormError>{f.errors['form']}</FormError><Button type="submit" busy={f.busy}>Send</Button></form></section>
    </>
  );
}
