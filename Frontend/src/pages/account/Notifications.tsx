import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, LifeBuoy, Package } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { Notice, Page } from '@shared/types.ts';
import { ButtonLink, Empty, Failed, PageTitle, Pagination, Rows } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { dateTime } from '../../lib/format.ts';

export default function Notifications() {
  const [page, setPage] = useState(1), qc = useQueryClient();
  const q = useQuery({ queryKey: ['notices', 'list', page], queryFn: () => api.get<Page<Notice>>(`/notifications?page=${page}`), placeholderData: keepPreviousData });
  // Seeing the first page is reading it. The "New" marks stay until the list loads again.
  const newest = page === 1 ? q.data?.items[0] : undefined, upTo = newest?.id, unread = q.data?.items.some((n) => !n.isRead) ?? false;
  useEffect(() => { if (upTo && unread) api.post('/notifications/read', { upTo }).then(() => qc.invalidateQueries({ queryKey: ['notices', 'unread'] })).catch(() => { /* the badge stays and the next visit tries again */ }); }, [upTo, unread, qc]);
  return (
    <><PageTitle title="Notifications" />
      {q.isPending ? <Rows /> : q.isError ? <Failed error={q.error} retry={() => void q.refetch()} /> : q.data.total === 0 ? <Empty icon={Bell} title="No notifications yet" action={<ButtonLink to="/shop">Browse perfumes</ButtonLink>}>After you order, every step until delivery is announced here.</Empty> : <>
        <ul className="space-y-3">{q.data.items.map((n) => { const Icon = n.kind === 'order' ? Package : LifeBuoy; return <li key={n.id}><Link to={n.link} className={`flex items-start gap-4 rounded-2xl border p-4 transition hover:border-orchid-300 hover:shadow-md ${n.isRead ? 'border-sand bg-white' : 'border-orchid-300 bg-orchid-100/60'}`}><span className="grid size-10 shrink-0 place-items-center rounded-full bg-orchid-200 text-plum-700"><Icon className="size-5" aria-hidden /></span><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="font-semibold">{n.title}</span>{!n.isRead && <span className="rounded-full bg-champagne px-2 text-xs leading-5 font-bold text-plum-950">New</span>}</span><span className="mt-0.5 block text-sm break-words text-ink/85">{n.text}</span><span className="mt-1 block text-sm text-muted">{dateTime(n.createdAt)}</span></span></Link></li>; })}</ul>
        <Pagination page={q.data.page} pages={q.data.pages} onPage={setPage} /></>}
    </>
  );
}
