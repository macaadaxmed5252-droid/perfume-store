import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { MAX_RECENT, recentSchema } from '@shared/schemas.ts';
import type { Product } from '@shared/types.ts';
import { api } from './api.ts';
import { useSession } from './session.tsx';

const KEY = 'recent:v1';
const read = (): string[] => { try { return recentSchema.parse({ ids: JSON.parse(localStorage.getItem(KEY) ?? '[]') }).ids; } catch { return []; } };
const write = (ids: string[]) => { try { if (ids.length) localStorage.setItem(KEY, JSON.stringify(ids)); else localStorage.removeItem(KEY); } catch { /* storage may be blocked */ } };

/** Guests: kept in this browser. Customers: kept in the account, so it follows them to any device. */
export function useRecordView(id: string | undefined) {
  const { user, loading } = useSession(), qc = useQueryClient(), shopper = user?.role === 'user';
  useEffect(() => {
    if (!id || loading || (user && !shopper)) return;
    const ids = [id, ...read().filter((x) => x !== id)].slice(0, MAX_RECENT);
    write(ids);
    if (shopper) api.post('/recent', { ids: ids.slice(0, 1) }).then(() => { write([]); }).catch(() => { /* a missed history entry must never disturb shopping */ });
    return () => { void qc.invalidateQueries({ queryKey: ['recent'] }); };
  }, [id, loading, user, shopper, qc]);
}
export function useRecent(except?: string) {
  const { user, loading, leaving } = useSession(), shopper = user?.role === 'user' && !user.mustChangePassword;
  const q = useQuery({
    queryKey: ['recent', user?.id ?? 'guest'], enabled: !loading && !leaving && (!user || shopper), staleTime: 0,
    queryFn: async () => {
      const local = read();
      if (!shopper) return local.length ? (await api.get<{ items: Product[] }>(`/products-by-id?ids=${local.join(',')}`)).items : [];
      if (local.length) { await api.post('/recent', { ids: local }); write([]); } // what a guest viewed joins the account
      return (await api.get<{ items: Product[] }>('/recent')).items;
    },
  });
  const clear = async () => { write([]); if (shopper) await api.del('/recent'); await q.refetch(); };
  return { items: (q.data ?? []).filter((p) => p.id !== except), clear };
}
