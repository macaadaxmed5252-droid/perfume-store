import type { AuditEntry } from '@shared/types.ts';
import { Table, useAdminList } from '../../components/admin-ui.tsx';
import { PageTitle } from '../../components/ui.tsx';
import { dateTime } from '../../lib/format.ts';

export default function Activity() {
  const { list, setPage } = useAdminList<AuditEntry>('audit');
  return <><PageTitle title="Activity" /><Table list={list} setPage={setPage} empty="Changes made by admins are recorded here." head={['Action', 'Item', 'Admin', 'When']} row={(a) => [<span className="font-semibold">{a.action}</span>, a.target, a.actor, dateTime(a.at)]} /></>;
}
