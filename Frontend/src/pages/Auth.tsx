import type { ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { changePasswordSchema, loginSchema, registerSchema } from '@shared/schemas.ts';
import type { Me } from '@shared/types.ts';
import { PasswordField } from '../components/PasswordField.tsx';
import { Button, Field, FormError } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { safeNext } from '../lib/format.ts';
import { useForm } from '../lib/form.ts';
import { useSession } from '../lib/session.tsx';

const homeOf = (u: Me, next: string | null) => (u.mustChangePassword ? '/new-password' : u.role === 'admin' ? (next?.startsWith('/admin') ? next : '/admin') : next && !next.startsWith('/admin') ? next : '/account');
function Shell({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="wrap grid items-stretch gap-10 pt-8 lg:grid-cols-2 lg:pt-12">
      <div className="relative hidden min-h-[40rem] overflow-hidden rounded-[2rem] bg-[#823242] lg:block"><img src="/scenes/about-m.webp" alt="" className="absolute inset-0 size-full object-cover object-bottom" /></div>
      <div className="mx-auto w-full max-w-md py-4 lg:py-12"><h1 className="display text-4xl">{title}</h1><p className="mt-2 mb-7 text-muted">{text}</p>{children}</div>
    </div>
  );
}
function useNext() { const [p] = useSearchParams(), next = safeNext(p.get('next')); return { next, suffix: next ? `?next=${encodeURIComponent(next)}` : '' }; }
const reason = (next: string | null, other: string) => (next === '/checkout' ? 'Sign in to finish your order. Your bag is saved.' : other);

export function Login() {
  const { user, setUser } = useSession(), { next, suffix } = useNext();
  const f = useForm(loginSchema, { email: '', password: '' }, async (d) => setUser((await api.post<{ user: Me }>('/auth/login', d)).user));
  if (user) return <Navigate replace to={homeOf(user, next)} />;
  return <Shell title="Welcome back" text={reason(next, 'Sign in to shop, track orders and save favourites.')}><form noValidate onSubmit={f.onSubmit} className="space-y-4"><Field label="Email" type="email" autoComplete="email" placeholder="name@example.com" {...f.text('email')} /><Field label="Password" type="password" autoComplete="current-password" placeholder="Your password" {...f.text('password')} /><FormError>{f.errors['form']}</FormError><Button type="submit" busy={f.busy} className="w-full">Sign in</Button></form><p className="mt-6 text-muted">New here? <Link to={`/register${suffix}`} className="link">Create an account</Link></p><p className="mt-2 text-sm text-muted">Forgot your password? Ask the store to give you a temporary one.</p></Shell>;
}
export function Register() {
  const { user, setUser } = useSession(), { next, suffix } = useNext();
  const f = useForm(registerSchema, { name: '', email: '', password: '' }, async (d) => setUser((await api.post<{ user: Me }>('/auth/register', d)).user));
  if (user) return <Navigate replace to={homeOf(user, next)} />;
  return <Shell title="Create your account" text={next === '/checkout' ? 'One quick step before checkout. Your bag is saved.' : 'Save favourites, order faster and follow every delivery.'}><form noValidate onSubmit={f.onSubmit} className="space-y-4"><Field label="Full name" autoComplete="name" placeholder="Your first and last name" {...f.text('name')} /><Field label="Email" type="email" autoComplete="email" placeholder="name@example.com" {...f.text('email')} /><PasswordField label="Password" placeholder="Create a strong password" {...f.text('password')} /><FormError>{f.errors['form']}</FormError><Button type="submit" busy={f.busy} className="w-full">Create account</Button></form><p className="mt-6 text-muted">Already have an account? <Link to={`/login${suffix}`} className="link">Sign in</Link></p></Shell>;
}
export function PasswordForm({ onDone }: { onDone: (u: Me) => void }) {
  const { setUser } = useSession();
  const f = useForm(changePasswordSchema, { currentPassword: '', newPassword: '' }, async (d) => { const { user } = await api.post<{ user: Me }>('/auth/password', d); setUser(user); f.setValues({ currentPassword: '', newPassword: '' }); onDone(user); });
  return <form noValidate onSubmit={f.onSubmit} className="space-y-4"><Field label="Current password" type="password" autoComplete="current-password" placeholder="The one you use now" {...f.text('currentPassword')} /><PasswordField label="New password" placeholder="Create a strong password" {...f.text('newPassword')} /><FormError>{f.errors['form']}</FormError><Button type="submit" busy={f.busy}>Change password</Button></form>;
}
export function NewPassword() {
  const { user, loading } = useSession(), navigate = useNavigate();
  if (loading) return null;
  if (!user) return <Navigate replace to="/login" />;
  return <Shell title="Choose a new password" text="You signed in with a temporary password. Set your own to continue."><PasswordForm onDone={(u) => navigate(homeOf(u, null), { replace: true })} /></Shell>;
}
