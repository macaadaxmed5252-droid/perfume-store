import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Inbox, Search } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { Page } from '@shared/types.ts';
import { api, query } from '../lib/api.ts';
import { Empty, Failed, Pagination, Rows } from './ui.tsx';

export function useAdminList<T>(name: string, extra: Record<string, string> = {}) {
  const [page, setPage] = useState(1), [text, setText] = useState(''), [q, setQ] = useState('');
  useEffect(() => { const t = setTimeout(() => { setQ(text.trim()); }, 300); return () => clearTimeout(t); }, [text]);
  const filter = JSON.stringify([q, extra]);
  useEffect(() => { setPage(1); }, [filter]);
  const url = `/admin/${name}${query({ ...extra, q, page })}`;
  const list = useQuery({ queryKey: ['admin', name, url], queryFn: () => api.get<Page<T>>(url), placeholderData: keepPreviousData });
  return { list, text, setText, setPage };
}
export const SearchBox = ({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) => <div className="relative min-w-56 flex-1"><Search className="absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted" aria-hidden /><input type="search" maxLength={60} aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} className="control pl-10" /></div>;
/** A table on wide screens; each row becomes a card on phones. */
export function Table<T extends { id: string }>({ list, head, row, setPage, empty }: { list: ReturnType<typeof useAdminList<T>>['list']; head: readonly string[]; row: (item: T) => ReactNode[]; setPage: (n: number) => void; empty: string }) {
  if (list.isPending) return <Rows />;
  if (list.isError) return <Failed error={list.error} retry={() => void list.refetch()} />;
  if (!list.data.items.length) return <div className="panel"><Empty icon={Inbox} title="Nothing here">{empty}</Empty></div>;
  return (
    <div className={`transition-opacity ${list.isPlaceholderData ? 'opacity-60' : ''}`}>
      <table className="panel w-full border-separate border-spacing-0 text-sm max-md:block max-md:border-0 max-md:bg-transparent">
        <thead className="max-md:sr-only"><tr>{head.map((h, i) => <th key={i} scope="col" className="border-b border-sand px-4 py-3 text-left font-semibold text-muted">{h || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
        <tbody className="max-md:block max-md:space-y-3">{list.data.items.map((item) => <tr key={item.id} className="transition-colors max-md:block max-md:rounded-2xl max-md:border max-md:border-sand max-md:bg-white max-md:p-3 md:hover:bg-orchid-100/50">{row(item).map((c, i) => <td key={i} className="border-sand px-4 py-3 max-md:flex max-md:items-center max-md:justify-between max-md:gap-4 max-md:px-1 max-md:py-1.5 md:border-t md:[tr:first-child>&]:border-t-0">{head[i] && i > 0 && <span className="text-muted md:hidden">{head[i]}</span>}<div className="min-w-0 break-words max-md:not-first:text-right">{c}</div></td>)}</tr>)}</tbody>
      </table>
      <Pagination page={list.data.page} pages={list.data.pages} onPage={setPage} />
    </div>
  );
}
