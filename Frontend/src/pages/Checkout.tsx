import { useQueryClient } from '@tanstack/react-query';
import { Banknote, Lock, Plus, ShoppingBag, Smartphone } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { checkoutSchema, MOBILE_PROVIDERS, somaliMobile } from '@shared/schemas.ts';
import type { Order } from '@shared/types.ts';
import { AddressForm, PinForm, PinInput } from '../components/account-forms.tsx';
import { BankCode, CardFields, CardSteps, checkCard, EMPTY_CARD, MastercardMark } from '../components/Card.tsx';
import { ProductVisual } from '../components/Bottle.tsx';
import { Button, ButtonLink, Empty, Failed, Field, FormError, Modal, Rows, Select } from '../components/ui.tsx';
import { api, ApiError, messageOf } from '../lib/api.ts';
import { money } from '../lib/format.ts';
import { useSession } from '../lib/session.tsx';
import { Totals } from './Bag.tsx';

const card = 'panel flex cursor-pointer items-start gap-4 p-4 transition has-checked:border-plum-700 has-checked:bg-orchid-100 has-focus-visible:outline-2 has-focus-visible:outline-orchid-500 hover:border-orchid-300';
export default function Checkout() {
  const { user, cart, cartReady, cartError, reloadCart } = useSession(), navigate = useNavigate(), qc = useQueryClient();
  const [picked, setPicked] = useState(''), [adding, setAdding] = useState(false), [method, setMethod] = useState<'cod' | 'mobile_money_test' | 'card_test'>('cod');
  const [cardValues, setCardValues] = useState(EMPTY_CARD), [cardErrors, setCardErrors] = useState<Partial<typeof EMPTY_CARD>>({}), [approved, setApproved] = useState('');
  const last4 = cardValues.number.slice(-4), byCard = method === 'card_test';
  const [provider, setProvider] = useState<(typeof MOBILE_PROVIDERS)[number]>('EVC Plus'), [phone, setPhone] = useState(user?.phone ?? ''), [phoneError, setPhoneError] = useState('');
  const [asking, setAsking] = useState(false), [pin, setPin] = useState(''), [pinError, setPinError] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [placed, setPlaced] = useState(false);
  const key = useRef(crypto.randomUUID());
  if (!user) return null;
  if (cartError && !cart.items.length) return <Failed error={cartError} retry={reloadCart} />;
  if (!cartReady || placed) return <div className="wrap pt-10"><Rows /></div>;
  if (!cart.items.length) return <Empty icon={ShoppingBag} title="Your bag is empty" action={<ButtonLink to="/shop">Browse perfumes</ButtonLink>}>Add a perfume before you check out.</Empty>;
  if (cart.items.some((l) => !l.available)) return <Empty icon={ShoppingBag} title="Something sold out" action={<ButtonLink to="/bag">Review your bag</ButtonLink>}>A perfume in your bag is no longer available in that quantity.</Empty>;
  const address = user.addresses.find((a) => a.id === picked) ?? user.addresses.find((a) => a.isDefault) ?? user.addresses[0];
  const confirm = () => {
    if (method === 'mobile_money_test') { const r = somaliMobile.safeParse(phone); if (!r.success) { setPhoneError(r.error.issues[0]!.message); return; } }
    if (byCard) { const r = checkCard(cardValues); if ('errors' in r) { setCardErrors(r.errors); requestAnimationFrame(() => document.querySelector<HTMLElement>('#card-form [aria-invalid="true"]')?.focus()); return; } }
    setApproved(''); setPin(''); setPinError(''); setError(''); setAsking(true);
  };
  const place = async (code: string) => {
    const input = checkoutSchema.safeParse({ addressId: address?.id, payment: method === 'cod' ? { method } : method === 'card_test' ? { method, last4, bankCode: approved } : { method, provider, phone }, pin: code, expectedTotalCents: cart.totalCents, idempotencyKey: key.current });
    if (!input.success) { setPinError(input.error.issues[0]!.message); return; }
    setBusy(true); setPinError(''); setError('');
    try {
      const { order } = await api.post<{ order: Order }>('/orders', input.data);
      setPlaced(true);
      void qc.invalidateQueries({ queryKey: ['cart'] }); void qc.invalidateQueries({ queryKey: ['orders'] }); void qc.invalidateQueries({ queryKey: ['payments'] }); void qc.invalidateQueries({ queryKey: ['product'] }); void qc.invalidateQueries({ queryKey: ['products'] });
      navigate(`/account/orders/${order.id}?placed=1`, { replace: true });
    } catch (e) {
      setPin('');
      // The key is kept, so retrying after a lost connection can never order twice.
      if (e instanceof ApiError && (e.code === 'PIN_WRONG' || e.code === 'PIN_LOCKED')) setPinError(e.message);
      else { setError(messageOf(e)); if (e instanceof ApiError && ['PRICE_CHANGED', 'OUT_OF_STOCK', 'CART_EMPTY', 'PAYMENT_DECLINED', 'BANK_CODE_WRONG'].includes(e.code)) { setAsking(false); reloadCart(); } }
    } finally { setBusy(false); }
  };
  return (
    <div className="wrap pt-10"><h1 className="display mb-8 text-4xl sm:text-5xl">Checkout</h1>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="space-y-10">
          <section><h2 className="display mb-4 text-2xl">Where should it go?</h2>
            {user.addresses.length > 0 && <div className="grid gap-3 sm:grid-cols-2">{user.addresses.map((a) => <label key={a.id} className={card}><input type="radio" name="address" checked={a.id === address?.id} onChange={() => setPicked(a.id)} className="mt-1 accent-plum-700" /><span className="min-w-0 text-sm"><span className="block text-base font-semibold">{a.label}</span>{a.fullName}<br />{a.street}, {a.district}<br />{a.city}<br />{a.phone}</span></label>)}</div>}
            {user.addresses.length === 0 ? <div className="panel p-5"><AddressForm onDone={() => {}} /></div> : <Button look="ghost" small className="mt-3" onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />Add another address</Button>}
          </section>
          <section><h2 className="display mb-4 text-2xl">How will you pay?</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={card}><input type="radio" name="pay" checked={method === 'cod'} onChange={() => setMethod('cod')} className="mt-1 accent-plum-700" /><span><span className="flex items-center gap-2 font-semibold"><Banknote className="size-5" aria-hidden />Cash on delivery</span><span className="text-sm text-muted">Pay when your perfume arrives.</span></span></label>
              <label className={card}><input type="radio" name="pay" checked={method === 'mobile_money_test'} onChange={() => setMethod('mobile_money_test')} className="mt-1 accent-plum-700" /><span><span className="flex items-center gap-2 font-semibold"><Smartphone className="size-5" aria-hidden />Mobile money (test)</span><span className="text-sm text-muted">Practice payment. No real money moves.</span></span></label>
              <label className={`${card} sm:col-span-2`}><input type="radio" name="pay" checked={byCard} onChange={() => setMethod('card_test')} className="mt-1 accent-plum-700" /><span className="flex-1"><span className="flex items-center justify-between gap-2 font-semibold">Mastercard (test)<MastercardMark className="h-6" /></span><span className="text-sm text-muted">Card details, a code from the bank, then your PIN.</span></span></label>
            </div>
            <AnimatePresence initial={false}>{method === 'mobile_money_test' && <motion.div key="mobile" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden"><div className="grid gap-4 px-1 pt-4 pb-1 sm:grid-cols-2"><Select label="Service" value={provider} onChange={setProvider} options={MOBILE_PROVIDERS.map((p) => [p, p] as const)} /><Field label="Mobile number" type="tel" placeholder="+252612345678" allow={/^[+\d\s()-]*$/} value={phone} onChange={(v) => { setPhone(v); setPhoneError(''); }} error={phoneError} /></div></motion.div>}
              {byCard && <motion.div key="card" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden"><div id="card-form" className="px-1 pt-5 pb-1"><CardSteps at={1} /><CardFields values={cardValues} errors={cardErrors} onChange={(v) => { setCardValues(v); setCardErrors({}); }} /></div></motion.div>}</AnimatePresence>
          </section>
        </div>
        <aside className="panel h-fit p-6 lg:sticky lg:top-24"><h2 className="display mb-4 text-2xl">Your order</h2>
          <ul className="mb-5 space-y-3">{cart.items.map((l) => <li key={l.variantId} className="flex items-center gap-3 text-sm"><ProductVisual item={l} className="h-14 w-12 rounded-lg" pad="p-1" /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{l.name}</span><span className="text-muted">{l.sizeMl} ml, {l.quantity} {l.quantity === 1 ? 'bottle' : 'bottles'}</span></span><span className="tabular-nums">{money(l.priceCents * l.quantity)}</span></li>)}</ul>
          <Totals cart={cart} /><div className="mt-5 space-y-4">{!asking && <FormError>{error}</FormError>}<Button className="w-full" disabled={!address} onClick={confirm}><Lock className="size-4" aria-hidden />{byCard ? 'Continue to the bank' : 'Confirm with PIN'}</Button>{!address && <p className="text-center text-sm text-muted">Save an address first.</p>}</div>
        </aside>
      </div>
      <Modal open={adding} onClose={() => setAdding(false)} title="New address" wide><AddressForm onDone={(u) => { setPicked(u.addresses.at(-1)!.id); setAdding(false); }} /></Modal>
      <Modal open={asking} onClose={() => { if (!busy) setAsking(false); }} title={byCard && !approved ? 'Approve with your bank' : user.hasPin ? 'Enter your PIN' : 'Create your PIN'}>
        {byCard && <CardSteps at={approved ? 3 : 2} />}
        {byCard && !approved ? <BankCode last4={last4} amount={money(cart.totalCents)} onDone={setApproved} /> : user.hasPin ? <form onSubmit={(e) => { e.preventDefault(); void place(pin); }} className="space-y-5"><p className="text-muted">Your PIN confirms this {money(cart.totalCents)} order.</p><PinInput autoFocus label="4-digit PIN" value={pin} onChange={(v) => { setPin(v); setPinError(''); }} error={pinError} /><FormError>{error}</FormError><Button type="submit" className="w-full" busy={busy} disabled={pin.length !== 4}>Place order</Button></form>
          : <><p className="mb-5 text-muted">You will enter this PIN for every order, so only you can buy from your account.</p><PinForm onDone={() => setPin('')} /></>}
      </Modal>
    </div>
  );
}
