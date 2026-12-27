import { useQueryClient } from '@tanstack/react-query';
import { LifeBuoy, Package, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import type { Notice } from '@shared/types.ts';
import { api } from '../lib/api.ts';
import { useSession } from '../lib/session.tsx';
import { useUnread } from '../lib/waiting.ts';
import { buttonClass, IconButton } from './ui.tsx';

const SHOWN_MS = 8000, PAGE = '/account/notifications';
/** The newest notification this browser already announced, so none is announced twice. */
const announced = (user: string) => { try { return localStorage.getItem(`notice:${user}`) ?? ''; } catch { return ''; } };
const remember = (user: string, id: string) => { try { localStorage.setItem(`notice:${user}`, id); } catch { /* storage may be blocked: the state below still prevents a repeat on this page */ } };

/** Drops in from the top when something new arrives, and leaves by itself unless the customer is on it. */
export function NoticeAlert() {
  const { user } = useSession(), unread = useUnread(), qc = useQueryClient(), { pathname } = useLocation();
  const [last, setLast] = useState(''), [open, setOpen] = useState<{ user: string; notice: Notice; more: number } | null>(null), [held, setHeld] = useState(false);
  const latest = unread?.latest, count = unread?.count ?? 0, me = user?.id;
  useEffect(() => {
    if (!me || !latest || latest.id <= last || latest.id <= announced(me)) return;
    setLast(latest.id); remember(me, latest.id);
    for (const key of ['orders', 'order', 'help', 'my-reviews', 'payments']) void qc.invalidateQueries({ queryKey: [key] });
    void qc.invalidateQueries({ queryKey: ['notices', 'list'] });
    // On the notifications page the new line itself is the announcement.
    if (pathname !== PAGE) { setHeld(false); setOpen({ user: me, notice: latest, more: count - 1 }); }
  }, [me, latest, count, last, pathname, qc]);
  useEffect(() => { if (!open || held) return; const t = setTimeout(() => setOpen(null), SHOWN_MS); return () => clearTimeout(t); }, [open, held]);
  const shown = open && open.user === me && pathname !== PAGE ? open : null, Icon = shown?.notice.kind === 'help' ? LifeBuoy : Package;
  const view = () => {
    if (!shown) return;
    setOpen(null);
    // Marking also covers older ones, so with several unread the list keeps them all.
    if (!shown.more) api.post('/notifications/read', { upTo: shown.notice.id }).then(() => qc.invalidateQueries({ queryKey: ['notices'] })).catch(() => { /* it stays unread in the list */ });
  };
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-3 sm:px-5">
      <AnimatePresence>
        {shown && <motion.div key={shown.notice.id} initial={{ opacity: 0, y: -90 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -90 }} transition={{ type: 'spring', stiffness: 260, damping: 26 }}
          onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
          className="pointer-events-auto flex w-full max-w-lg items-start gap-3 rounded-3xl border border-orchid-300 bg-white p-4 shadow-2xl">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-plum-700 text-white"><Icon className="size-5" aria-hidden /></span>
          <div className="min-w-0 flex-1"><p className="font-semibold">{shown.notice.title}</p><p className="mt-0.5 line-clamp-3 text-sm break-words text-ink/85">{shown.notice.text}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2"><Link to={shown.notice.link} onClick={view} className={buttonClass('primary', true)}>View</Link>{shown.more > 0 ? <Link to={PAGE} onClick={() => setOpen(null)} className={buttonClass('soft', true)}>{shown.more} more</Link> : null}<button type="button" onClick={() => setOpen(null)} className={buttonClass('ghost', true)}>Not now</button></div></div>
          <IconButton icon={X} label="Close notification" onClick={() => setOpen(null)} className="-mt-1.5 -mr-1.5" />
        </motion.div>}
      </AnimatePresence>
    </div>
  );
}
