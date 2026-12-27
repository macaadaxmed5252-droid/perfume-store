import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Tags, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { taxonomySchema } from '@shared/schemas.ts';
import type { Taxonomy } from '@shared/types.ts';
import { useToast } from '../../components/toast.tsx';
import { Button, Confirm, Empty, Failed, Field, FormError, IconButton, Modal, PageTitle, Rows } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { useForm } from '../../lib/form.ts';

function Editor({ kind, item, onDone }: { kind: string; item: Taxonomy | null; onDone: () => Promise<void> }) {
  const f = useForm(taxonomySchema, { name: item?.name ?? '', description: item?.description ?? '' }, async (d) => { await (item ? api.put(`/admin/${kind}/${item.id}`, d) : api.post(`/admin/${kind}`, d)); await onDone(); });
  return <form noValidate onSubmit={f.onSubmit} className="space-y-4"><Field label="Name" maxLength={50} {...f.text('name')} /><Field label="Description (optional)" rows={3} maxLength={300} {...f.text('description')} /><FormError>{f.errors['form']}</FormError><Button type="submit" busy={f.busy}>Save</Button></form>;
}
export default function Taxonomies({ kind }: { kind: 'brands' | 'categories' }) {
  const one = kind === 'brands' ? 'brand' : 'category', qc = useQueryClient(), toast = useToast(), [edit, setEdit] = useState<Taxonomy | 'new' | null>(null), [drop, setDrop] = useState<Taxonomy | null>(null);
  const q = useQuery({ queryKey: ['admin', kind], queryFn: () => api.get<{ items: Taxonomy[] }>(`/admin/${kind}`).then((r) => r.items) });
  const refresh = async (m: string) => { toast(m); await Promise.all(['admin', 'catalog', 'products', 'product'].map((k) => qc.invalidateQueries({ queryKey: [k] }))); };
  const add = <Button onClick={() => setEdit('new')}>Add {one}</Button>;
  return (
    <><PageTitle title={kind === 'brands' ? 'Brands' : 'Categories'}>{add}</PageTitle>
      {q.isPending ? <Rows /> : q.isError ? <Failed error={q.error} retry={() => void q.refetch()} /> : !q.data.length ? <Empty icon={Tags} title={`No ${kind} yet`}>Add one before you add products.</Empty> : <ul className="panel divide-y divide-sand">{q.data.map((t) => <li key={t.id} className="flex items-center gap-4 px-5 py-3"><div className="min-w-0 flex-1"><p className="font-semibold">{t.name}</p><p className="text-sm break-words text-muted">{t.description || 'No description'}</p></div><span className="shrink-0 text-sm text-muted">{t.productCount} products</span><span className="flex"><IconButton icon={Pencil} label={`Edit ${t.name}`} onClick={() => setEdit(t)} /><IconButton icon={Trash2} label={`Delete ${t.name}`} onClick={() => setDrop(t)} /></span></li>)}</ul>}
      <Modal open={edit !== null} onClose={() => setEdit(null)} title={edit === 'new' ? `New ${one}` : `Edit ${one}`}><Editor kind={kind} item={edit === 'new' ? null : edit} onDone={async () => { setEdit(null); await refresh('Saved'); }} /></Modal>
      <Confirm open={drop !== null} onClose={() => setDrop(null)} title={`Delete ${drop?.name ?? ''}?`} text={`You can delete a ${one} only when no product uses it.`} action={`Delete ${one}`} onConfirm={async () => { await api.del(`/admin/${kind}/${drop!.id}`); await refresh('Deleted'); }} />
    </>
  );
}
