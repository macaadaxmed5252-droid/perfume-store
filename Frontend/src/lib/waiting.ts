import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useToast } from '../components/toast.tsx';
import type { Notice, Waiting } from '@shared/types.ts';
import { api } from './api.ts';
import { useSession } from './session.tsx';

const EVERY = 20_000;
/** Unread notifications of the signed-in customer. Every caller shares one request. */
export function useUnread() {
  const { user } = useSession();
  const q = useQuery({ queryKey: ['notices', 'unread', user?.id], enabled: user?.role === 'user' && !user.mustChangePassword, queryFn: () => api.get<{ count: number; latest: Notice | null }>('/notifications/unread'), refetchInterval: EVERY });
  return q.data;
}
/** What the admin still has to look at. */
export function useWaiting(on: boolean) {
  return useQuery({ queryKey: ['admin', 'waiting'], enabled: on, queryFn: () => api.get<Waiting>('/admin/waiting'), refetchInterval: EVERY }).data;
}
/** Tells the admin about an order that arrives while they work, and refreshes the lists. */
export function useNewOrderAlert(waiting: Waiting | undefined) {
  const toast = useToast(), qc = useQueryClient(), seen = useRef<string | null>(null);
  useEffect(() => {
    if (!waiting) return;
    const id = waiting.newest?.id ?? '', old = seen.current;
    // Answering the newest order makes an older one the newest: that is not news.
    if (old !== null && id <= old) return;
    seen.current = id;
    if (old === null || !waiting.newest) return;
    toast(`New order ${waiting.newest.number}`, 'info');
    void qc.invalidateQueries({ queryKey: ['admin', 'orders'] });
  }, [waiting, toast, qc]);
}
/** The current time, moving on by itself so that "12 min ago" stays true. */
export function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t); }, []);
  return now;
}
