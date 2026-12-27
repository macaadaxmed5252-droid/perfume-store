import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import type { Notice } from '@shared/types.ts';
import { useToast } from '../components/toast.tsx';
import { api } from './api.ts';
import { useSession } from './session.tsx';

const EVERY = 20_000;
/** Unread notifications of the signed-in customer. Every caller shares one request. */
export function useUnread() {
  const { user } = useSession();
  const q = useQuery({ queryKey: ['notices', 'unread', user?.id], enabled: user?.role === 'user' && !user.mustChangePassword, queryFn: () => api.get<{ count: number; latest: Notice | null }>('/notifications/unread'), refetchInterval: EVERY });
  return q.data;
}
/** Mounted once: shows a message when something new arrives while the store is open, and refreshes the pages it is about. */
export function useNoticeAlerts() {
  const { user } = useSession(), unread = useUnread(), toast = useToast(), qc = useQueryClient(), seen = useRef<{ user: string; id: string } | null>(null);
  useEffect(() => {
    if (!user) { seen.current = null; return; }
    if (!unread) return;
    const id = unread.latest?.id ?? '', old = seen.current?.user === user.id ? seen.current.id : null;
    if (old !== null && id <= old) return;
    seen.current = { user: user.id, id };
    if (old === null || !unread.latest) return;
    toast(unread.latest.title, 'info');
    for (const key of ['orders', 'order', 'help', 'my-reviews', 'payments']) void qc.invalidateQueries({ queryKey: [key] });
    void qc.invalidateQueries({ queryKey: ['notices', 'list'] });
  }, [user, unread, toast, qc]);
}
/** What the admin still has to look at. */
export function useWaiting(on: boolean) {
  return useQuery({ queryKey: ['admin', 'waiting'], enabled: on, queryFn: () => api.get<{ orders: number; help: number }>('/admin/waiting'), refetchInterval: EVERY }).data;
}
