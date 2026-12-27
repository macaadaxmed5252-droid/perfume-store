import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { HELP_STATUSES, helpReplySchema } from '@shared/schemas.ts';
import type { HelpRequest } from '@shared/types.ts';
import { Table, useAdminList } from '../../components/admin-ui.tsx';
import { Conversation, HelpBadge } from '../../components/Conversation.tsx';
import { useToast } from '../../components/toast.tsx';
import { Button, Failed, Field, FormError, PageTitle, Rows, Select, Toggle } from '../../components/ui.tsx';
import { api, messageOf } from '../../lib/api.ts';
import { useForm } from '../../lib/form.ts';
import { cap, dateTime } from '../../lib/format.ts';

export default function Help() {
  const [status, setStatus] = useState(''), { list, setPage } = useAdminList<HelpRequest>('help', { status });
  return <><PageTitle title="Help requests"><div className="w-44"><Select hideLabel label="Status" placeholder="Every status" value={status} onChange={setStatus} options={HELP_STATUSES.map((s) => [s as string, cap(s)] as const)} /></div></PageTitle>
    <Table list={list} setPage={setPage} empty="Questions and complaints from customers appear here." head={['Request', 'Customer', 'Order', 'Last message', 'Status']} row={(h) => [<><Link to={`/admin/help/${h.id}`} className="link">{h.topic}</Link><p className="line-clamp-1 max-w-md break-all text-muted">{h.messages.at(-1)!.text}</p></>, <>{h.customer?.name ?? 'Deleted user'}<br /><span className="text-muted">{h.customer?.email}</span></>, h.order ? <Link to={`/admin/orders/${h.order.id}`} className="link">{h.order.number}</Link> : 'None', dateTime(h.updatedAt), <HelpBadge status={h.status} />]} /></>;
}
export function HelpAnswer() {
  const { id = '' } = useParams(), qc = useQueryClient(), toast = useToast(), [busy, setBusy] = useState(false), key = ['admin', 'help-request', id];
  const q = useQuery({ queryKey: key, queryFn: () => api.get<{ help: HelpRequest }>(`/admin/help/${id}`).then((r) => r.help), refetchInterval: 20_000 });
  const saved = (help: HelpRequest) => { qc.setQueryData(key, help); void qc.invalidateQueries({ queryKey: ['admin', 'waiting'] }); void qc.invalidateQueries({ queryKey: ['admin', 'help'] }); };
  const f = useForm(helpReplySchema, { message: '', solved: false }, async (d) => { saved((await api.post<{ help: HelpRequest }>(`/admin/help/${id}/messages`, d)).help); f.setValues({ message: '', solved: false }); toast('Answer sent. The customer is notified.'); });
  if (q.isPending) return <Rows />;
  if (q.isError) return <Failed error={q.error} retry={() => void q.refetch()} />;
  const h = q.data, next = h.status === 'open' ? 'solved' : 'open';
  const change = async () => { setBusy(true); try { saved((await api.patch<{ help: HelpRequest }>(`/admin/help/${id}`, { status: next })).help); toast(next === 'solved' ? 'Marked as solved' : 'Opened again'); } catch (e) { toast(messageOf(e), 'error'); } finally { setBusy(false); } };
  return (
    <><Link to="/admin/help" className="link mb-3 inline-block text-sm">All requests</Link><PageTitle title={h.topic}><div className="flex flex-wrap items-center gap-2"><HelpBadge status={h.status} /><Button small look="outline" busy={busy} onClick={() => void change()}>{next === 'solved' ? 'Mark as solved' : 'Open again'}</Button></div></PageTitle>
      <p className="-mt-3 mb-6 text-muted">{h.customer ? `${h.customer.name}, ${h.customer.email}` : 'Deleted user'}{h.order && <>, order <Link to={`/admin/orders/${h.order.id}`} className="link">{h.order.number}</Link></>}</p>
      <section className="panel max-w-4xl p-5 sm:p-6"><Conversation help={h} side="store" />
        <form noValidate onSubmit={f.onSubmit} className="mt-6 space-y-4 border-t border-sand pt-6"><Field label="Your answer" rows={4} maxLength={1500} {...f.text('message')} /><Toggle label="This solves the request" checked={f.values.solved} onChange={(v) => f.set('solved', v)} /><FormError>{f.errors['form']}</FormError><Button type="submit" busy={f.busy}>Send answer</Button></form></section>
    </>
  );
}
