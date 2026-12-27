import { useQuery } from '@tanstack/react-query';
import type { Notice } from '@shared/types.ts';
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
  return useQuery({ queryKey: ['admin', 'waiting'], enabled: on, queryFn: () => api.get<{ orders: number; help: number }>('/admin/waiting'), refetchInterval: EVERY }).data;
}
