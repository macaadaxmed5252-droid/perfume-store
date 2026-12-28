import { useEffect } from 'react';
import { api } from './api.ts';
import { useSession } from './session.tsx';

/** Tells the store that somebody came by, at most once a day (and once more after signing in). */
export function useVisit() {
  const { user, loading, failed } = useSession(), who = user ? user.role : 'guest';
  useEffect(() => {
    if (loading || failed || who === 'admin') return;
    try {
      const today = new Date().toDateString(), mark = `${today} ${who}`, seen = localStorage.getItem('visit:day');
      if (seen === mark || (who === 'guest' && seen?.startsWith(today))) return;
      const id = localStorage.getItem('visit:id') ?? crypto.randomUUID();
      localStorage.setItem('visit:id', id); localStorage.setItem('visit:day', mark);
      // A failed count is tried again on the next page load.
      api.post('/visits', { visitor: id }).catch(() => { try { localStorage.removeItem('visit:day'); } catch { /* nothing to undo */ } });
    } catch { /* Without storage the same person would be counted again and again, so they are not counted. */ }
  }, [who, loading, failed]);
}
