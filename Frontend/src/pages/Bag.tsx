import { Bookmark, ShoppingBag, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router';
import { FREE_SHIPPING_CENTS } from '@shared/schemas.ts';
import type { Cart, CartLine } from '@shared/types.ts';
import { ProductVisual } from '../components/Bottle.tsx';
import { ButtonLink, Empty, Failed, IconButton, Rows } from '../components/ui.tsx';
import { money } from '../lib/format.ts';
import { useSession } from '../lib/session.tsx';
import { Stepper } from './Perfume.tsx';

export const Totals = ({ cart }: { cart: Pick<Cart, 'subtotalCents' | 'shippingCents' | 'totalCents'> }) => (
  <dl className="space-y-2.5 tabular-nums"><div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{money(cart.subtotalCents)}</dd></div><div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{cart.shippingCents ? money(cart.shippingCents) : 'Free'}</dd></div><div className="flex justify-between border-t border-sand pt-3 text-lg font-semibold"><dt>Total</dt><dd>{money(cart.totalCents)}</dd></div></dl>
);
function Line({ line: l }: { line: CartLine }) {
  const { setQuantity, remove, saveForLater } = useSession(), [busy, setBusy] = useState(false);
  const work = async (f: Promise<void>) => { setBusy(true); await f; setBusy(false); };
  return (
    <motion.li layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }} className="flex gap-4 border-b border-sand py-5">
      <Link to={`/perfume/${l.slug}`}><ProductVisual item={l} className="h-28 w-24 rounded-xl" pad="p-2" /></Link>
      <div className="min-w-0 flex-1"><div className="flex justify-between gap-3"><div className="min-w-0"><Link to={`/perfume/${l.slug}`} className="display text-xl leading-tight hover:text-plum-700">{l.name}</Link><p className="text-sm text-muted">{l.brand}, {l.sizeMl} ml</p></div><p className="font-semibold tabular-nums">{money(l.priceCents * l.quantity)}</p></div>
        {!l.available && <p className="mt-2 text-sm font-medium text-danger">{l.stock ? `Only ${l.stock} left. Lower the quantity to order it.` : 'Sold out. Remove it to continue.'}</p>}
        <div className="mt-3 flex items-center gap-2"><Stepper value={l.quantity} max={Math.max(l.stock, 1)} disabled={busy} onChange={(n) => void work(setQuantity(l.productId, l.variantId, n))} /><IconButton icon={Trash2} label={`Remove ${l.name}`} disabled={busy} onClick={() => void work(remove(l.productId, l.variantId))} /></div><button type="button" disabled={busy} onClick={() => void work(saveForLater(l.productId, l.variantId))} className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-plum-700 hover:underline"><Bookmark className="size-4" aria-hidden />Save for later</button></div>
    </motion.li>
  );
}
export default function Bag() {
  const { cart, cartReady, cartError, reloadCart, user } = useSession();
  if (cartError && !cart.items.length) return <Failed error={cartError} retry={reloadCart} />;
  if (!cartReady) return <div className="wrap pt-10"><Rows /></div>;
  if (!cart.items.length) return <Empty icon={ShoppingBag} title="Your bag is empty" action={<ButtonLink to="/shop">Browse perfumes</ButtonLink>}>Perfumes you add will wait for you here.</Empty>;
  const blocked = cart.items.some((l) => !l.available), missing = FREE_SHIPPING_CENTS - cart.subtotalCents;
  return (
    <div className="wrap pt-10"><h1 className="display mb-6 text-4xl sm:text-5xl">Your bag</h1>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ul className="border-t border-sand"><AnimatePresence initial={false}>{cart.items.map((l) => <Line key={l.variantId} line={l} />)}</AnimatePresence></ul>
        <aside className="panel h-fit p-6 lg:sticky lg:top-24">
          <div className="mb-5"><p className="mb-2 text-sm text-muted">{missing > 0 ? `Add ${money(missing)} more for free delivery` : 'You have free delivery'}</p><div className="h-1.5 overflow-hidden rounded-full bg-sand"><motion.div className="h-full origin-left rounded-full bg-plum-700" initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, cart.subtotalCents / FREE_SHIPPING_CENTS) }} transition={{ duration: 0.6 }} /></div></div>
          <Totals cart={cart} />
          {blocked ? <p className="mt-5 text-sm text-danger">Fix the marked perfume to continue.</p> : <ButtonLink to="/checkout" className="mt-6 w-full">{user ? 'Go to checkout' : 'Sign in and check out'}</ButtonLink>}
          {!user && <p className="mt-3 text-center text-sm text-muted">Your bag stays with you when you sign in.</p>}
        </aside>
      </div></div>
  );
}
