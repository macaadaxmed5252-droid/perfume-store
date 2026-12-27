import { MapPin, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Address, Me } from '@shared/types.ts';
import { AddressForm } from '../../components/account-forms.tsx';
import { useToast } from '../../components/toast.tsx';
import { Button, Confirm, Empty, IconButton, Modal, PageTitle } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { useSession } from '../../lib/session.tsx';

export default function Addresses() {
  const { user, setUser } = useSession(), toast = useToast(), [edit, setEdit] = useState<Address | 'new' | null>(null), [drop, setDrop] = useState<Address | null>(null);
  const list = user!.addresses, add = <Button onClick={() => setEdit('new')}>Add address</Button>;
  return (
    <><PageTitle title="Addresses">{list.length > 0 && add}</PageTitle>
      {list.length === 0 ? <Empty icon={MapPin} title="No address yet" action={add}>Save one now and checkout takes seconds.</Empty> : <ul className="grid gap-4 sm:grid-cols-2">{list.map((a) => <li key={a.id} className="panel p-5"><div className="mb-2 flex items-center justify-between"><p className="font-semibold">{a.label}{a.isDefault && <span className="ml-2 rounded-full bg-orchid-200 px-2.5 py-0.5 text-xs text-plum-800">Default</span>}</p><span className="-mr-2 flex"><IconButton icon={Pencil} label={`Edit ${a.label}`} onClick={() => setEdit(a)} /><IconButton icon={Trash2} label={`Delete ${a.label}`} onClick={() => setDrop(a)} /></span></div><p className="text-sm break-words text-ink/85">{a.fullName}<br />{a.street}<br />{a.district}, {a.city}<br />{a.phone}</p></li>)}</ul>}
      <Modal open={edit !== null} onClose={() => setEdit(null)} title={edit === 'new' ? 'New address' : 'Edit address'} wide><AddressForm address={edit === 'new' || !edit ? undefined : edit} onDone={() => { setEdit(null); toast('Address saved'); }} /></Modal>
      <Confirm open={drop !== null} onClose={() => setDrop(null)} title="Delete this address?" text="Orders you already placed keep their address." action="Delete address" onConfirm={async () => { setUser((await api.del<{ user: Me }>(`/account/addresses/${drop!.id}`)).user); toast('Address deleted'); }} />
    </>
  );
}
