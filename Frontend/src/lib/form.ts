import { useState, type FormEvent } from 'react';
import type { z } from 'zod';
import { ApiError, messageOf } from './api.ts';

export type Errors = Record<string, string>;
export function issuesOf(error: z.ZodError): Errors {
  const out: Errors = {};
  for (const i of error.issues) out[i.path.join('.') || 'form'] ??= i.message;
  return out;
}
/** Runs the same schema as the API before anything is sent. `toInput` turns text fields into typed values. */
export function useForm<V extends object, S extends z.ZodType>(schema: S, initial: V, submit: (data: z.output<S>) => Promise<unknown>, toInput: (v: V) => unknown = (v) => v) {
  const [values, setValues] = useState<V>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof V>(key: K, value: V[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'form' && !k.split('.').includes(String(key)))));
  };
  const onSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    const form = e?.currentTarget as HTMLFormElement | undefined;
    const focusFirst = () => requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    const result = schema.safeParse(toInput(values));
    if (!result.success) { setErrors(issuesOf(result.error)); focusFirst(); return; }
    setBusy(true); setErrors({});
    try { await submit(result.data); }
    catch (err) {
      const fields = err instanceof ApiError ? err.fields : {};
      setErrors(Object.keys(fields).length ? fields : { form: messageOf(err) });
      focusFirst();
    } finally { setBusy(false); }
  };
  const text = (key: keyof V & string) => ({ name: key, value: String(values[key] ?? ''), error: errors[key], onChange: (v: string) => set(key, v as V[typeof key]) });
  return { values, set, setValues, errors, busy, onSubmit, text };
}
