import type { HelpRequest } from '@shared/types.ts';
import { dateTime } from '../lib/format.ts';

export const HelpBadge = ({ status }: { status: HelpRequest['status'] }) => <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${status === 'open' ? 'bg-[#f5ead6] text-champagne-ink' : 'bg-plum-700 text-white'}`}>{status === 'open' ? 'Open' : 'Solved'}</span>;
/** The reader's own messages are on the right. */
export function Conversation({ help, side }: { help: HelpRequest; side: 'customer' | 'store' }) {
  const other = side === 'store' ? (help.customer?.name ?? 'Customer') : 'Udgoon';
  return <ol className="space-y-4">{help.messages.map((m, i) => { const mine = m.from === side; return <li key={i} className={`flex ${mine ? 'justify-end' : ''}`}><div className={`max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[70%] ${mine ? 'rounded-br-md bg-plum-700 text-white' : 'rounded-bl-md bg-orchid-100'}`}><p className="break-words whitespace-pre-line">{m.text}</p><p className={`mt-1.5 text-xs ${mine ? 'text-orchid-200' : 'text-muted'}`}>{mine ? 'You' : other}, {dateTime(m.at)}</p></div></li>; })}</ol>;
}
