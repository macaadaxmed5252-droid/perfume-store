import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Bell, Heart, LogOut, Menu, Search, ShoppingBag, Store, User, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import type { Role } from '@shared/schemas.ts';
import { CAMPAIGN } from '../lib/scenes.ts';
import { useSession } from '../lib/session.tsx';
import { useVisit } from '../lib/visit.ts';
import { useNewOrderAlert, useUnread, useWaiting } from '../lib/waiting.ts';
import { Footer } from './Footer.tsx';
import { Logo } from './Logo.tsx';
import { NoticeAlert } from './NoticeAlert.tsx';
import { Avatar, Failed, IconButton, Rows } from './ui.tsx';
import { ApiError } from '../lib/api.ts';

const NAV: readonly (readonly [string, string])[] = [...Object.values(CAMPAIGN).map((c) => [c.to, c.nav] as const), ['/services', 'Services'], ['/about', 'About']];

export function PageMotion({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  return <motion.div key={pathname.startsWith("/account") ? "/account" : pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>{children}</motion.div>;
}
/** Small number on a header icon. It pops when the number changes. */
const Count = ({ n }: { n: number }) => (n > 0 ? <motion.span key={n} aria-hidden initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }} className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-champagne px-1 text-xs leading-5 font-bold text-plum-950">{n > 99 ? '99+' : n}</motion.span> : null);
export function StoreLayout() {
  const { user, cart, wished } = useSession(), navigate = useNavigate(), location = useLocation();
  const [menu, setMenu] = useState(false), [search, setSearch] = useState(false), [q, setQ] = useState('');
  const unread = useUnread()?.count ?? 0, isAdmin = user?.role === 'admin';
  const here = location.pathname + location.search;
  useEffect(() => { setMenu(false); setSearch(false); }, [here]);
  const find = (e: FormEvent) => { e.preventDefault(); if (q.trim()) navigate(`/shop?q=${encodeURIComponent(q.trim())}`); };
  useVisit();
  const home = user ? (user.role === 'admin' ? '/admin' : '/account') : '/login';
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only z-50 rounded-full bg-plum-700 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <NoticeAlert />
      <header className="pointer-events-none sticky top-0 z-40 px-3 pt-3 sm:px-5">
        <div className="pointer-events-auto mx-auto grid h-16 max-w-[86rem] grid-cols-[1fr_auto_1fr] items-center rounded-full border border-sand/80 bg-ivory/95 px-2 shadow-[0_10px_40px_-18px_rgb(31_10_41/0.45)] backdrop-blur-md sm:px-3">
          <div className="flex items-center lg:pl-3">
            <IconButton icon={menu ? X : Menu} label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => { setMenu(!menu); setSearch(false); }} className="lg:hidden" />
            <div className="hidden lg:block"><Logo /></div>
          </div>
          <div className="lg:hidden"><Logo /></div>
          <nav aria-label="Main" className="hidden gap-0.5 lg:flex">
            {NAV.map(([to, label]) => { const on = here === to; return <Link key={to} to={to} aria-current={on ? 'page' : undefined} className={`relative rounded-full px-3.5 py-2.5 text-[15px] font-medium transition-colors xl:px-4.5 ${on ? 'text-white' : 'text-ink/80 hover:text-plum-700'}`}>{on && <motion.span layoutId="nav" transition={{ type: 'spring', stiffness: 380, damping: 34 }} className="absolute inset-0 rounded-full bg-plum-700" />}<span className="relative">{label}</span></Link>; })}
          </nav>
          <div className="flex items-center justify-end">
            <IconButton icon={search ? X : Search} label={search ? 'Close search' : 'Search'} aria-expanded={search} onClick={() => { setSearch(!search); setMenu(false); }} className="hidden sm:grid" />
            {user?.role === 'user' && <Link to="/account/notifications" aria-label={`Notifications, ${unread} new`} title="Notifications" className="relative grid size-10 place-items-center rounded-full transition hover:bg-orchid-100 sm:size-11"><Bell className="size-5" aria-hidden /><Count n={unread} /></Link>}
            {!isAdmin && <Link to="/account/wishlist" aria-label={`Wishlist, ${wished.size} saved`} title="Wishlist" className={`relative hidden size-10 place-items-center rounded-full transition hover:bg-orchid-100 sm:grid sm:size-11 ${user ? '' : 'min-[360px]:grid'}`}><Heart className={`size-5 transition ${wished.size ? 'fill-plum-700 text-plum-700' : ''}`} aria-hidden /><Count n={wished.size} /></Link>}
            <Link to={home} aria-label={user ? 'My account' : 'Sign in'} title={user ? user.name : 'Sign in'} className="grid size-10 place-items-center rounded-full transition hover:bg-orchid-100 sm:size-11">{user ? <Avatar name={user.name} url={user.avatarUrl} size="size-8" /> : <User className="size-5" aria-hidden />}</Link>
            {!isAdmin && <Link to="/bag" aria-label={`Bag, ${cart.count} items`} className="relative grid size-11 place-items-center rounded-full bg-plum-700 text-white transition hover:bg-plum-600 lg:ml-1"><ShoppingBag className="size-5" aria-hidden /><Count n={cart.count} /></Link>}
          </div>
        </div>
        <AnimatePresence>
          {(search || menu) && <motion.div key={menu ? 'menu' : 'search'} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.22 }} className="pointer-events-auto absolute inset-x-3 top-full mx-auto mt-2 max-h-[calc(100dvh-6rem)] max-w-3xl overflow-y-auto rounded-3xl border border-sand bg-ivory p-4 shadow-xl sm:inset-x-5 sm:p-5">
            <form role="search" onSubmit={find} className="flex gap-2"><input autoFocus={search} type="search" maxLength={60} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search perfumes, brands or notes" placeholder="Try rose, oud or vanilla" className="control min-h-12 rounded-full px-5" /><button className="rounded-full bg-plum-700 px-6 font-semibold text-white transition hover:bg-plum-600">Search</button></form>
            {menu && <nav aria-label="Mobile" className="mt-4">
              <ul className="grid grid-cols-2 gap-2.5">{Object.values(CAMPAIGN).map((c) => <li key={c.to}><Link to={c.to} className={`relative flex h-28 items-end overflow-hidden rounded-2xl p-3.5 ${c.dark ? 'text-white' : 'text-plum-950'}`} style={{ backgroundColor: c.bg }}><img src={c.img} alt="" className="absolute inset-0 size-full object-cover object-[78%_0]" /><span className={`display relative rounded-full px-3 py-1 text-lg ${c.dark ? 'bg-plum-950/75' : 'bg-ivory/90'}`}>{c.nav}</span></Link></li>)}</ul>
              <ul className="mt-3 divide-y divide-sand">{[['/services', 'Services'], ['/about', 'About'], ['/account/wishlist', 'Wishlist']].map(([to, l]) => <li key={to}><Link to={to!} className="display flex min-h-13 items-center justify-between text-xl">{l}{l === 'Wishlist' && wished.size > 0 && <span className="rounded-full bg-orchid-100 px-3 py-1 font-sans text-sm font-semibold text-plum-700">{wished.size}</span>}</Link></li>)}</ul>
            </nav>}
          </motion.div>}
        </AnimatePresence>
      </header>
      <main id="main" className="flex-1"><PageMotion><Outlet /></PageMotion></main>
      <Footer />
      {isAdmin && <><div aria-hidden className="h-20 bg-plum-950" /><Link to="/admin" className="fixed bottom-4 left-4 z-40 inline-flex min-h-12 items-center gap-2 rounded-full border border-white/25 bg-plum-700 pr-6 pl-5 font-semibold text-white shadow-xl transition hover:bg-plum-600"><ArrowLeft className="size-5" aria-hidden />Back to dashboard</Link></>}
    </div>
  );
}
export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user, loading, failed, retry } = useSession(), l = useLocation();
  if (loading) return <div className="wrap py-10"><Rows /></div>;
  if (failed) return <Failed error={new ApiError(0, 'NETWORK', 'We could not check your account.')} retry={retry} />;
  if (!user) return <Navigate replace to={`/login?next=${encodeURIComponent(l.pathname + l.search)}`} />;
  if (user.mustChangePassword) return <Navigate replace to="/new-password" />;
  if (user.role !== role) return <Navigate replace to={user.role === 'admin' ? '/admin' : '/'} />;
  return children;
}
export type SideLink = readonly [to: string, label: string, icon: typeof User];
export function Dashboard({ links, admin }: { links: readonly SideLink[]; admin?: boolean }) {
  const { user, logout, wished } = useSession(), navigate = useNavigate(), waiting = useWaiting(Boolean(admin)), unread = useUnread();
  useNewOrderAlert(waiting);
  const counts: Record<string, number | undefined> = { '/account/wishlist': wished.size, '/account/notifications': unread?.count, '/admin/orders': waiting?.orders, '/admin/help': waiting?.help };
  // On phones the menu scrolls sideways: bring the open page into view.
  const menu = useRef<HTMLElement>(null), { pathname } = useLocation();
  useEffect(() => { const m = menu.current, on = m?.querySelector<HTMLElement>('[aria-current="page"]'); if (m && on) m.scrollLeft += on.getBoundingClientRect().left - m.getBoundingClientRect().left - (m.clientWidth - on.offsetWidth) / 2; }, [pathname]);
  const item = 'flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors';
  const idle = admin ? 'text-orchid-200 hover:bg-white/10 hover:text-white' : 'text-ink/80 hover:bg-orchid-100';
  const nav = (
    <>
      {links.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/admin' || to === '/account'} className={({ isActive }) => `${item} ${isActive ? (admin ? 'bg-ivory text-plum-800' : 'bg-plum-700 text-white') : idle}`}><Icon className="size-4.5" aria-hidden />{label}{(counts[to] ?? 0) > 0 && <span className={`ml-auto rounded-full px-2 text-xs leading-5 font-bold ${to === '/admin/orders' && waiting?.late ? 'bg-danger text-white' : 'bg-champagne text-plum-950'}`}>{counts[to]}</span>}</NavLink>)}
      {admin && <Link to="/" className={`${item} ${idle}`}><Store className="size-4.5" aria-hidden />View store</Link>}
      <button type="button" className={`${item} ${idle}`} onClick={() => { navigate('/'); void logout(); }}><LogOut className="size-4.5" aria-hidden />Sign out</button>
    </>
  );
  const who = user && <div className="flex min-w-0 items-center gap-3"><Avatar name={user.name} url={user.avatarUrl} /><div className="min-w-0"><p className="truncate font-semibold">{user.name}</p><p className={`truncate text-sm ${admin ? 'text-orchid-200' : 'text-muted'}`}>{user.email}</p></div></div>;
  if (admin) return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="flex flex-col gap-4 bg-plum-900 p-4 text-white lg:sticky lg:top-0 lg:h-dvh lg:gap-6 lg:py-6"><Logo light />
        <nav ref={menu} aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-1 lg:flex-col">{nav}</nav><div className="hidden lg:block">{who}</div></aside>
      <main className="min-w-0 p-4 sm:p-6 lg:p-10"><PageMotion><Outlet /></PageMotion></main>
    </div>
  );
  return (
    <div className="wrap gap-10 pt-8 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:pt-12">
      <aside className="mb-8 lg:sticky lg:top-28 lg:mb-0 lg:self-start">{who}<nav ref={menu} aria-label="Account" className="mt-5 flex gap-1 overflow-x-auto lg:flex-col">{nav}</nav></aside>
      <div className="min-w-0"><Outlet /></div>
    </div>
  );
}
