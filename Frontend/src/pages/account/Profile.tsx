import { useRef, useState } from 'react';
import { profileSchema } from '@shared/schemas.ts';
import type { Me } from '@shared/types.ts';
import { useToast } from '../../components/toast.tsx';
import { Avatar, Button, Field, FormError, PageTitle } from '../../components/ui.tsx';
import { api, ApiError, messageOf } from '../../lib/api.ts';
import { date } from '../../lib/format.ts';
import { useForm } from '../../lib/form.ts';
import { prepareImage } from '../../lib/image.ts';
import { useSession } from '../../lib/session.tsx';

export default function Profile() {
  const { user, setUser } = useSession(), toast = useToast(), file = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const f = useForm(profileSchema, { name: user!.name, phone: user!.phone }, async (d) => { setUser((await api.patch<{ user: Me }>('/account', d)).user); toast('Profile saved'); });
  const photo = async (work: () => Promise<{ user: Me }>, done: string) => { setBusy(true); setError(''); try { setUser((await work()).user); toast(done); } catch (e) { setError(e instanceof ApiError ? messageOf(e) : (e as Error).message); } finally { setBusy(false); } };
  return (
    <><PageTitle title="Profile" />
      <div className="panel max-w-2xl p-5 sm:p-8">
        <div className="mb-8 flex flex-wrap items-center gap-5"><Avatar name={user!.name} url={user!.avatarUrl} size="size-24 text-3xl" />
          <div><div className="flex flex-wrap gap-2"><Button small look="outline" busy={busy} onClick={() => file.current?.click()}>{user!.avatarUrl ? 'Change photo' : 'Upload photo'}</Button>{user!.avatarUrl && <Button small look="ghost" disabled={busy} onClick={() => void photo(() => api.del('/account/avatar'), 'Photo removed')}>Remove</Button>}</div><p className={`mt-2 text-sm ${error ? 'text-danger' : 'text-muted'}`} role={error ? 'alert' : undefined}>{error || 'JPEG, PNG or WebP'}</p></div>
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Profile photo" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) void photo(async () => api.put('/account/avatar', await prepareImage(x, 512)), 'Photo updated'); }} /></div>
        <form noValidate onSubmit={f.onSubmit} className="space-y-4"><Field label="Full name" autoComplete="name" {...f.text('name')} /><Field label="Phone (optional)" type="tel" autoComplete="tel" placeholder="+252612345678" allow={/^[+\d\s()-]*$/} {...f.text('phone')} /><p className="text-sm text-muted">Email: <span className="text-ink">{user!.email}</span><br />Member since {date(user!.createdAt)}</p><FormError>{f.errors['form']}</FormError><Button type="submit" busy={f.busy}>Save profile</Button></form>
      </div></>
  );
}
