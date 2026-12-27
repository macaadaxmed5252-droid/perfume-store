import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { AdminUser } from '@shared/types.ts';
import { SearchBox, Table, useAdminList } from '../../components/admin-ui.tsx';
import { useToast } from '../../components/toast.tsx';
import { Avatar, Button, Confirm, Modal, PageTitle, Select } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { date } from '../../lib/format.ts';
import { useSession } from '../../lib/session.tsx';

type Act = 'role' | 'access' | 'password';
export default function Users() {
  const [role, setRole] = useState(''), [open, setOpen] = useState<AdminUser | null>(null), [act, setAct] = useState<Act | null>(null), [temp, setTemp] = useState('');
  const { user: me } = useSession(), qc = useQueryClient(), toast = useToast(), { list, text, setText, setPage } = useAdminList<AdminUser>('users', { role });
  const u = open, isAdmin = u?.role === 'admin';
  const copy: Record<Act, [title: string, text: string, action: string]> = {
    role: isAdmin ? ['Make this person a customer?', 'They lose access to the admin area at once.', 'Make customer'] : ['Make this person an admin?', 'They will be able to manage products, orders and users.', 'Make admin'],
    access: u?.isActive ? ['Turn off access?', 'They are signed out everywhere and cannot sign in.', 'Turn off access'] : ['Turn access back on?', 'They will be able to sign in again.', 'Turn on access'],
    password: ['Reset the password?', 'They are signed out everywhere and get a temporary password that you share with them.', 'Reset password'],
  };
  const [title, body, action] = act ? copy[act] : ['', '', ''];
  return (
    <><PageTitle title="Users" /><div className="mb-4 flex flex-wrap gap-3"><SearchBox label="Search name or email" value={text} onChange={setText} /><div className="w-44"><Select hideLabel label="Role" placeholder="Every role" value={role} onChange={setRole} options={[['user', 'Customers'], ['admin', 'Admins']]} /></div></div>
      <Table list={list} setPage={setPage} empty="No user matches." head={['User', 'Role', 'Orders', 'Joined', 'Access', '']} row={(x) => [<span className="flex items-center gap-3"><Avatar name={x.name} url={x.avatarUrl} /><span className="min-w-0"><span className="block font-semibold">{x.name}</span><span className="break-all text-muted">{x.email}</span></span></span>, x.role === 'admin' ? 'Admin' : 'Customer', x.orderCount, date(x.createdAt), x.isActive ? 'On' : <span className="font-semibold text-danger">Off</span>, x.id === me!.id ? <span className="text-muted">You</span> : <Button small look="soft" onClick={() => { setTemp(''); setOpen(x); }}>Manage</Button>]} />
      <Modal open={open !== null && !act} onClose={() => { setOpen(null); setTemp(''); }} title={u?.name ?? ''}>{temp ? <div><p className="text-muted">Share this temporary password privately. It is shown only once.</p><p className="my-5 rounded-xl bg-orchid-100 p-4 text-center font-mono text-xl font-semibold select-all">{temp}</p><Button onClick={() => { setOpen(null); setTemp(''); }}>Done</Button></div> : <div className="grid gap-2"><Button look="soft" onClick={() => setAct('role')}>{isAdmin ? 'Make customer' : 'Make admin'}</Button><Button look="soft" onClick={() => setAct('password')}>Reset password</Button><Button look={u?.isActive ? 'danger' : 'soft'} onClick={() => setAct('access')}>{u?.isActive ? 'Turn off access' : 'Turn on access'}</Button></div>}</Modal>
      <Confirm open={act !== null} onClose={() => setAct(null)} title={title} text={body} action={action} onConfirm={async () => {
        if (act === 'password') setTemp((await api.post<{ temporaryPassword: string }>(`/admin/users/${u!.id}/reset-password`)).temporaryPassword);
        else { await api.patch(`/admin/users/${u!.id}`, act === 'role' ? { role: isAdmin ? 'user' : 'admin' } : { isActive: !u!.isActive }); setOpen(null); toast('User updated'); }
        await qc.invalidateQueries({ queryKey: ['admin'] });
      }} />
    </>
  );
}
