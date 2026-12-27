const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const money = (cents: number) => usd.format(cents / 100);
export const moneyShort = (cents: number) => usd0.format(cents / 100);
export const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const dateTime = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "12.50" -> 1250. Anything that is not a price becomes NaN, which the schema refuses. */
export const toCents = (v: string) => (/^\d{1,6}(\.\d{1,2})?$/.test(v.trim()) ? Math.round(Number(v) * 100) : Number.NaN);
export const toWhole = (v: string) => (/^\d{1,7}$/.test(v.trim()) ? Number(v) : Number.NaN);
/** Only follow redirects that stay on this site. */
export const safeNext = (v: string | null) => (v && /^\/(?![/\\])[^\\]*$/.test(v) ? v : null);
