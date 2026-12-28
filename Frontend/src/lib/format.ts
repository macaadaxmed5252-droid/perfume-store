const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
/** "Cash on delivery", "EVC Plus (test)" or "Mastercard ending 4444 (test)". */
export const payName = (p: { method: string; provider: string; last4: string }) => (p.method === 'cod' ? 'Cash on delivery' : `${p.provider}${p.last4 && ` ending ${p.last4}`} (test)`);
export const money = (cents: number) => usd.format(cents / 100);
export const moneyShort = (cents: number) => usd0.format(cents / 100);
export const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const dateTime = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** "Just now", "12 min ago", "3 h 5 min ago", "2 days ago". */
export const ago = (iso: string, now: number) => {
  const min = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000)), h = Math.floor(min / 60), d = Math.floor(h / 24);
  return min < 1 ? 'Just now' : `${d ? `${d} ${d === 1 ? 'day' : 'days'}` : h ? `${h} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`} ago`;
};
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "12.50" -> 1250. Anything that is not a price becomes NaN, which the schema refuses. */
export const toCents = (v: string) => (/^\d{1,6}(\.\d{1,2})?$/.test(v.trim()) ? Math.round(Number(v) * 100) : Number.NaN);
export const toWhole = (v: string) => (/^\d{1,7}$/.test(v.trim()) ? Number(v) : Number.NaN);
/** Only follow redirects that stay on this site. */
export const safeNext = (v: string | null) => (v && /^\/(?![/\\])[^\\]*$/.test(v) ? v : null);
