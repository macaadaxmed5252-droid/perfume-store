import { ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Eye, EyeOff, Star, X, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import type { OrderStatus } from '@shared/schemas.ts';
import { messageOf } from '../lib/api.ts';
import { cap } from '../lib/format.ts';

type Look = 'primary' | 'soft' | 'outline' | 'ghost' | 'danger' | 'light';
const LOOKS: Record<Look, string> = {
  primary: 'bg-plum-700 text-white hover:bg-plum-600', soft: 'bg-orchid-100 text-plum-700 hover:bg-orchid-200',
  outline: 'border border-orchid-300 bg-white text-plum-700 hover:border-plum-600 hover:bg-orchid-100', ghost: 'text-plum-700 hover:bg-orchid-100',
  danger: 'bg-danger-soft text-danger hover:bg-danger hover:text-white', light: 'bg-ivory text-plum-900 hover:bg-white',
};
export const buttonClass = (look: Look = 'primary', small = false) =>
  `inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition duration-200 active:scale-[0.97] disabled:opacity-55 disabled:active:scale-100 ${small ? 'min-h-9 px-4 text-sm' : 'min-h-12 px-6'} ${LOOKS[look]}`;
export function Button({ look = 'primary', small = false, busy = false, className = '', children, disabled, type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: Look; small?: boolean; busy?: boolean }) {
  return <button type={type} disabled={disabled || busy} aria-busy={busy} className={`${buttonClass(look, small)} ${className}`} {...rest}>{busy && <Spinner />}{children}</button>;
}
export const ButtonLink = ({ look = 'primary', small = false, className = '', ...rest }: LinkProps & { look?: Look; small?: boolean; className?: string }) => <Link className={`${buttonClass(look, small)} ${className}`} {...rest} />;
export function IconButton({ icon: Icon, label, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return <button type="button" aria-label={label} title={label} className={`grid size-11 shrink-0 place-items-center rounded-full transition hover:bg-orchid-100 active:scale-90 disabled:opacity-40 ${className}`} {...rest}><Icon className="size-5" aria-hidden /></button>;
}
export const Spinner = () => <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />;

interface FieldProps { label: string; name?: string; value: string; onChange: (v: string) => void; error?: string | undefined; hint?: string; type?: 'text' | 'email' | 'password' | 'tel' | 'search'; inputMode?: 'numeric' | 'decimal' | 'text'; autoComplete?: string; placeholder?: string; maxLength?: number; rows?: number; autoFocus?: boolean; allow?: RegExp }
/** `allow` stops characters of the wrong kind while typing, e.g. letters in a number field. */
export function Field({ label, error, hint, value, onChange, type = 'text', rows, allow, ...rest }: FieldProps) {
  const id = useId(), [shown, setShown] = useState(false);
  const common = { id, value, 'aria-invalid': Boolean(error), 'aria-describedby': error || hint ? `${id}-help` : undefined, 'data-focus': rest.autoFocus || undefined, ...rest };
  const change = (v: string) => { if (!allow || v === '' || allow.test(v)) onChange(v); };
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      {rows ? <textarea {...common} rows={rows} onChange={(e) => change(e.target.value)} className="control py-2.5" /> : (
        <div className="relative">
          <input {...common} type={type === 'password' && shown ? 'text' : type} onChange={(e) => change(e.target.value)} className={`control ${type === 'password' ? 'pr-12' : ''}`} />
          {type === 'password' && <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-plum-700">{shown ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button>}
        </div>
      )}
      <Help id={`${id}-help`} error={error} hint={hint} />
    </div>
  );
}
const Help = ({ id, error, hint }: { id?: string; error?: string | undefined; hint?: string | undefined }) => (error || hint ? <p id={id} className={`mt-1.5 text-sm ${error ? 'text-danger' : 'text-muted'}`}>{error ?? hint}</p> : null);
export function Select<T extends string>({ label, value, onChange, options, error, hideLabel, placeholder, icon: Icon, className = '' }: { icon?: LucideIcon; className?: string; label: string; value: T | ''; onChange: (v: T) => void; options: readonly (readonly [T, string])[]; error?: string | undefined; hideLabel?: boolean; placeholder?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1.5 block text-sm font-medium'}>{label}</label>
      <div className="relative">
      {Icon && <Icon className="pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2 text-plum-700" aria-hidden />}
      <select id={id} value={value} aria-invalid={Boolean(error)} onChange={(e) => onChange(e.target.value as T)} className={`control picker pr-11 ${Icon ? 'pl-10.5' : ''} ${className}`}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <ChevronDown className="picker-arrow pointer-events-none absolute top-1/2 right-3.5 size-4.5 -translate-y-1/2 text-plum-700 transition duration-200" aria-hidden />
      </div>
      <Help error={error} />
    </div>
  );
}
export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className="relative h-6 w-11 rounded-full bg-sand transition-colors peer-checked:bg-plum-700 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-orchid-500 after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
      {label}
    </label>
  );
}
export const FormError = ({ children }: { children?: ReactNode }) => (children ? <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{children}</p> : null);

/** Native dialog: focus trap, Escape and background inertness come from the browser. */
/** The browser would focus the Close button first, so a field with autoFocus is marked with data-focus and wins. */
export function Modal({ open, onClose, title, children, wide, side }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; side?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) { d.showModal(); d.querySelector<HTMLElement>('[data-focus]')?.focus(); } if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={`overflow-y-auto bg-ivory p-0 text-ink opacity-0 shadow-2xl transition-all transition-discrete duration-300 ease-silk backdrop:bg-plum-950/50 open:opacity-100 starting:open:opacity-0 ${side ? 'm-0 mr-auto h-dvh max-h-none w-[min(26rem,calc(100%-2.5rem))] rounded-r-3xl starting:open:-translate-x-12' : `m-auto max-h-[90dvh] w-[calc(100%-2rem)] rounded-3xl starting:open:translate-y-6 ${wide ? 'max-w-2xl' : 'max-w-md'}`}`}>
      {open && <div className="p-6"><div className="mb-5 flex items-center justify-between gap-4"><h2 id={id} className="display text-2xl">{title}</h2><IconButton icon={X} label="Close" onClick={onClose} /></div>{children}</div>}
    </dialog>
  );
}
export function Confirm({ open, title, text, action, onClose, onConfirm }: { open: boolean; title: string; text: string; action: string; onClose: () => void; onConfirm: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const close = () => { setError(''); onClose(); };
  return (
    <Modal open={open} onClose={close} title={title}>
      <p className="mb-5 text-muted">{text}</p><FormError>{error}</FormError>
      <div className="mt-5 flex justify-end gap-2"><Button look="ghost" onClick={close}>Keep it</Button>
        <Button look="danger" busy={busy} onClick={async () => { setBusy(true); setError(''); try { await onConfirm(); onClose(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); } }}>{action}</Button></div>
    </Modal>
  );
}
const TONE: Record<OrderStatus, string> = { placed: 'bg-orchid-100 text-plum-700', confirmed: 'bg-orchid-200 text-plum-800', packed: 'bg-orchid-200 text-plum-800', shipped: 'bg-[#f5ead6] text-champagne-ink', delivered: 'bg-plum-700 text-white', cancelled: 'bg-danger-soft text-danger' };
export const StatusBadge = ({ status }: { status: OrderStatus }) => <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${TONE[status]}`}>{cap(status)}</span>;
export function Stars({ value, count }: { value: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted">
      <span role="img" aria-label={`${value} out of 5 stars`} className="relative inline-flex text-sand">{[0, 1, 2, 3, 4].map((i) => <Star key={i} className="size-4 fill-current" aria-hidden />)}
        <span aria-hidden className="absolute inset-y-0 left-0 flex overflow-hidden text-champagne" style={{ width: `${value * 20}%` }}>{[0, 1, 2, 3, 4].map((i) => <Star key={i} className="size-4 shrink-0 fill-current" />)}</span></span>
      {count !== undefined && <span>{count ? `${value.toFixed(1)} (${count})` : 'No reviews yet'}</span>}
    </span>
  );
}
export function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-3">
      <IconButton icon={ChevronLeft} label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} />
      <span className="text-sm text-muted">Page {page} of {pages}</span>
      <IconButton icon={ChevronRight} label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)} />
    </nav>
  );
}
export const Empty = ({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode }) => (
  <div className="flex flex-col items-center px-4 py-16 text-center"><span className="mb-5 grid size-16 place-items-center rounded-full bg-orchid-100 text-plum-700"><Icon className="size-7" aria-hidden /></span><h2 className="display text-2xl">{title}</h2><p className="mt-2 mb-6 max-w-sm text-muted">{children}</p>{action}</div>
);
export const Failed = ({ error, retry }: { error: unknown; retry: () => void }) => <Empty icon={CircleAlert} title="This did not load" action={<Button look="outline" onClick={retry}>Try again</Button>}>{messageOf(error)}</Empty>;
export const Rows = ({ n = 5 }: { n?: number }) => <div aria-busy="true" aria-label="Loading" className="space-y-3">{Array.from({ length: n }, (_, i) => <div key={i} className="skeleton h-16" />)}</div>;
export const PageTitle = ({ title, children }: { title: string; children?: ReactNode }) => <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><h1 className="display text-3xl sm:text-4xl">{title}</h1>{children}</div>;
export function Avatar({ name, url, size = 'size-10' }: { name: string; url: string | null; size?: string }) {
  return url ? <img src={url} alt="" className={`${size} shrink-0 rounded-full object-cover`} /> : <span aria-hidden className={`${size} grid shrink-0 place-items-center rounded-full bg-orchid-200 font-semibold text-plum-800`}>{name.charAt(0).toUpperCase()}</span>;
}
