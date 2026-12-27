import { Check, X } from 'lucide-react';
import { PASSWORD_RULES } from '@shared/schemas.ts';
import { Field } from './ui.tsx';

/** New password with a live checklist: a tick for each rule that is met, an X for each one still missing. */
export function PasswordField({ label, value, ...rest }: { label: string; name: string; value: string; onChange: (v: string) => void; error?: string | undefined; placeholder?: string }) {
  const met = PASSWORD_RULES.map((r) => r.test(value)), score = met.filter(Boolean).length, typed = value !== '';
  return (
    <div>
      <Field label={label} type="password" autoComplete="new-password" maxLength={72} value={value} {...rest} />
      <div aria-hidden className="mt-3 flex gap-1.5">{PASSWORD_RULES.map((r, i) => <span key={r.label} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${typed && i < score ? (score === met.length ? 'bg-plum-700' : 'bg-champagne') : 'bg-sand'}`} />)}</div>
      <ul aria-label="Password rules" className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
        {PASSWORD_RULES.map((r, i) => {
          const ok = met[i], state = !typed ? 'empty' : ok ? 'met' : 'missing';
          return <li key={r.label} data-state={state} className={`flex items-center gap-2.5 transition-colors ${state === 'met' ? 'font-medium text-plum-700' : state === 'missing' ? 'text-danger' : 'text-muted'}`}>
            <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-full transition duration-300 ${state === 'met' ? 'bg-plum-700 text-white' : state === 'missing' ? 'bg-danger-soft text-danger' : 'border border-orchid-300'}`}>{state === 'met' ? <Check className="size-3.5" strokeWidth={3} /> : state === 'missing' ? <X className="size-3.5" strokeWidth={3} /> : null}</span>
            {r.label}{typed && <span className="sr-only">{ok ? ', done' : ', still missing'}</span>}
          </li>;
        })}
      </ul>
    </div>
  );
}
