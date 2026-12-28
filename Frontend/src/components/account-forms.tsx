import { useId } from 'react';
import { addressSchema, setPinSchema } from '@shared/schemas.ts';
import type { Address, Me } from '@shared/types.ts';
import { api } from '../lib/api.ts';
import { useForm } from '../lib/form.ts';
import { useSession } from '../lib/session.tsx';
import { Button, Field, FormError, Toggle } from './ui.tsx';

/** One real input behind four boxes: paste, autofill and screen readers work normally. */
export function PinInput({ label, value, onChange, error, autoFocus }: { label: string; value: string; onChange: (v: string) => void; error?: string | undefined; autoFocus?: boolean }) {
  const id = useId();
  return (
    <div><label htmlFor={id} className="mb-2 block text-sm font-medium">{label}</label>
      <div className="group relative w-fit">
        <input id={id} type="password" inputMode="numeric" autoComplete="off" maxLength={4} autoFocus={autoFocus} data-focus={autoFocus || undefined} value={value} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}e` : undefined} onChange={(e) => { if (/^\d{0,4}$/.test(e.target.value)) onChange(e.target.value); }} className="absolute inset-0 z-10 w-full cursor-pointer opacity-0" />
        <div aria-hidden className="flex gap-3">{[0, 1, 2, 3].map((i) => <span key={i} className={`grid h-15 w-13 place-items-center rounded-xl border-2 bg-white transition ${error ? 'border-danger' : i === Math.min(value.length, 3) ? 'border-sand group-focus-within:border-plum-700' : 'border-sand'}`}><span className={`size-3 rounded-full bg-plum-800 transition-transform duration-150 ${value[i] ? 'scale-100' : 'scale-0'}`} /></span>)}</div>
      </div>{error && <p id={`${id}e`} role="alert" className="mt-2 text-sm text-danger">{error}</p>}</div>
  );
}
export function PinForm({ onDone }: { onDone: () => void }) {
  const { setUser, user } = useSession();
  const f = useForm(setPinSchema, { password: '', pin: '' }, async (d) => { setUser((await api.put<{ user: Me }>('/account/pin', d)).user); f.setValues({ password: '', pin: '' }); onDone(); });
  return <form noValidate onSubmit={f.onSubmit} className="space-y-5"><PinInput label="New 4-digit PIN" value={f.values.pin} onChange={(v) => f.set('pin', v)} error={f.errors['pin']} /><Field label="Account password" type="password" autoComplete="current-password" hint="We ask so nobody else can set your PIN." {...f.text('password')} /><FormError>{f.errors['form']}</FormError><Button type="submit" busy={f.busy}>{user?.hasPin ? 'Change PIN' : 'Create PIN'}</Button></form>;
}
export function AddressForm({ address, onDone }: { address?: Address | undefined; onDone: (user: Me) => void }) {
  const { user, setUser } = useSession();
  const start = address ? (({ id: _id, ...rest }) => rest)(address) : { label: 'Home', fullName: user?.name ?? '', phone: user?.phone ?? '', city: '', district: '', street: '', notes: '', isDefault: false };
  const f = useForm(addressSchema, start, async (d) => { const r = await (address ? api.put<{ user: Me }>(`/account/addresses/${address.id}`, d) : api.post<{ user: Me }>('/account/addresses', d)); setUser(r.user); onDone(r.user); });
  return (
    <form noValidate onSubmit={f.onSubmit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name" autoComplete="name" {...f.text('fullName')} /><Field label="Phone" type="tel" autoComplete="tel" placeholder="+252612345678" allow={/^[+\d\s()-]*$/} {...f.text('phone')} />
      <Field label="City" autoComplete="address-level2" {...f.text('city')} /><Field label="District" autoComplete="address-level3" {...f.text('district')} />
      <div className="sm:col-span-2"><Field label="Street and house" autoComplete="street-address" {...f.text('street')} /></div>
      <Field label="Address label" placeholder="Home or Work" {...f.text('label')} /><Field label="Delivery note (optional)" maxLength={200} {...f.text('notes')} />
      <div className="sm:col-span-2"><Toggle label="Use as my default address" checked={f.values.isDefault} onChange={(v) => f.set('isDefault', v)} /></div>
      <div className="space-y-4 sm:col-span-2"><FormError>{f.errors['form']}</FormError><Button type="submit" busy={f.busy}>Save address</Button></div>
    </form>
  );
}
