import { useState } from 'react';
import { bankCode, cardFormSchema, TEST_BANK_CODE } from '@shared/cards.ts';
import { Button, Field } from './ui.tsx';

export const MastercardMark = ({ className = 'h-5' }: { className?: string }) => <svg viewBox="0 0 38 24" className={`w-auto shrink-0 ${className}`} role="img" aria-label="Mastercard"><circle cx="13" cy="12" r="11" fill="#eb001b" /><circle cx="25" cy="12" r="11" fill="#f79e1b" /><path d="M19 2.8a11 11 0 0 1 0 18.4 11 11 0 0 1 0-18.4Z" fill="#ff5f00" /></svg>;

export const EMPTY_CARD = { number: '', name: '', expiry: '', cvc: '' };
export type CardValues = typeof EMPTY_CARD;
export const checkCard = (v: CardValues): { last4: string } | { errors: Partial<CardValues> } => {
  const r = cardFormSchema.safeParse(v);
  if (r.success) return { last4: r.data.number.slice(-4) };
  const errors: Partial<CardValues> = {};
  for (const i of r.error.issues) errors[i.path[0] as keyof CardValues] ??= i.message;
  return { errors };
};
const inFours = (v: string) => v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
/** Writes the slash while typing, and lets it be deleted again. */
const asExpiry = (v: string, old: string) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 || (d.length === 2 && v.length > old.length) ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };
const testCard = (): CardValues => ({ number: '5555 5555 5555 4444', name: 'Test Customer', expiry: `12/${String(new Date().getFullYear() + 2).slice(-2)}`, cvc: '123' });

/** Autofill stays off on purpose: while this is a test, nobody's saved card should land here. */
export function CardFields({ values: v, onChange, errors }: { values: CardValues; onChange: (v: CardValues) => void; errors: Partial<CardValues> }) {
  const set = (k: keyof CardValues) => (x: string) => onChange({ ...v, [k]: x });
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="col-span-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-orchid-100 px-4 py-3 text-sm"><p><span className="font-semibold">Test mode.</span> Do not enter a real card.</p><button type="button" className="link" onClick={() => onChange(testCard())}>Fill in the test card</button></div>
      <div className="col-span-2"><Field label="Card number" inputMode="numeric" autoComplete="off" placeholder="0000 0000 0000 0000" value={v.number} onChange={(x) => set('number')(inFours(x))} error={errors.number} /></div>
      <div className="col-span-2"><Field label="Name on the card" autoComplete="off" value={v.name} onChange={set('name')} error={errors.name} /></div>
      <Field label="Expiry date" inputMode="numeric" autoComplete="off" placeholder="MM/YY" value={v.expiry} onChange={(x) => set('expiry')(asExpiry(x, v.expiry))} error={errors.expiry} />
      <Field label="Security code" inputMode="numeric" autoComplete="off" placeholder="CVC" allow={/^\d{0,3}$/} value={v.cvc} onChange={set('cvc')} error={errors.cvc} />
    </div>
  );
}
/** Which of the three card steps the customer is at. */
export function CardSteps({ at }: { at: 1 | 2 | 3 }) {
  return <ol className="mb-6 flex gap-2 text-sm">{['Card', 'Bank code', 'PIN'].map((s, i) => <li key={s} aria-current={i + 1 === at ? 'step' : undefined} className={`flex-1 border-t-3 pt-2 ${i < at ? 'border-plum-700 font-semibold' : 'border-sand text-muted'}`}>{i + 1}. {s}</li>)}</ol>;
}
/** Stands in for the page where the customer's bank asks for its code. */
export function BankCode({ last4, amount, onDone }: { last4: string; amount: string; onDone: (code: string) => void }) {
  const [code, setCode] = useState(''), [error, setError] = useState('');
  return (
    <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); const r = bankCode.safeParse(code); if (!r.success) setError(r.error.issues[0]!.message); else if (code !== TEST_BANK_CODE) setError('The bank did not accept that code'); else onDone(code); }}>
      <div className="flex items-center gap-3 rounded-xl border border-sand bg-white px-4 py-3"><MastercardMark className="h-7" /><p className="flex-1 text-sm">Card ending {last4}</p><p className="font-semibold tabular-nums">{amount}</p></div>
      <p className="text-muted">Your bank sends a code to approve the payment. This is a test, so the code is <strong className="text-ink">{TEST_BANK_CODE}</strong>.</p>
      <Field label="6-digit bank code" inputMode="numeric" autoComplete="off" autoFocus allow={/^\d{0,6}$/} value={code} onChange={(v) => { setCode(v); setError(''); }} error={error || undefined} />
      <Button type="submit" className="w-full">Approve payment</Button>
    </form>
  );
}
