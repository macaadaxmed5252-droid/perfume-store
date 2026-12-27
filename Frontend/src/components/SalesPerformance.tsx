import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { Performance } from '@shared/types.ts';
import { api, messageOf } from '../lib/api.ts';
import { money } from '../lib/format.ts';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SALES = '#12c3a0', REVENUE = '#b04ce8', H = 300, TOP = 30, FLOOR = 256, BOX = { w: 142, h: 98 };
const short = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const usd = (cents: number) => `$${short.format(cents / 100)}`;
const change = (now: number, before: number) => (before > 0 ? ((now - before) / before) * 100 : null);
const percent = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`;
/** The top of an axis with five equal, round steps. */
function ceiling(max: number, whole = false) {
  const raw = Math.max(max, whole ? 5 : 100) / 5, power = 10 ** Math.floor(Math.log10(raw));
  return 5 * power * ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * power >= raw && (!whole || Number.isInteger(s * power))) ?? 10);
}
/** A smooth line that never rises above or falls below the real values (monotone cubic). */
function curve(p: readonly (readonly [number, number])[]) {
  if (p.length < 2) return p[0] ? `M${p[0][0]} ${p[0][1]}` : '';
  const d = p.slice(1).map(([x, y], i) => (y - p[i]![1]) / (x - p[i]![0]));
  const m = p.map((_, i) => { const a = d[i - 1], b = d[i]; if (a === undefined) return b!; if (b === undefined) return a; return a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
  return `M${p[0]![0]} ${p[0]![1]}${p.slice(1).map(([x, y], i) => { const [x0, y0] = p[i]!, h = (x - x0) / 3; return `C${x0 + h} ${y0 + m[i]! * h} ${x - h} ${y - m[i + 1]! * h} ${x} ${y}`; }).join('')}`;
}
const Delta = ({ value, className = '' }: { value: number | null; className?: string }) => (value === null ? null : <span className={`font-medium ${value < 0 ? 'text-[#e8506a]' : 'text-[#2fc56b]'} ${className}`}>{percent(value)}</span>);

/** Bottles sold (right scale) and order totals (left scale) for each month of a year, straight from the orders. */
export function SalesPerformance() {
  const [year, setYear] = useState<number | ''>(''), [picked, setPicked] = useState<number | null>(null), [width, setWidth] = useState(0), box = useRef<HTMLDivElement>(null), id = useId();
  const q = useQuery({ queryKey: ['admin', 'performance', year], queryFn: () => api.get<Performance>(`/admin/performance${year ? `?year=${year}` : ''}`), placeholderData: keepPreviousData, refetchInterval: 60_000 });
  useEffect(() => { const el = box.current; if (!el) return; const o = new ResizeObserver(([e]) => setWidth(Math.round(e!.contentRect.width))); o.observe(el); return () => o.disconnect(); }, []);
  const p = q.data, this_ = p?.years[0], name = (y: number) => (y === this_ ? 'This Year' : y === this_! - 1 ? 'Last Year' : String(y));

  const left = 46, right = width - 34, x = (i: number) => left + ((right - left) * i) / 11;
  const months = p?.months ?? [], known = months.flatMap((m, i) => (m ? [{ ...m, i }] : []));
  const topMoney = ceiling(Math.max(0, ...known.map((m) => m.revenueCents / 100))) * 100, 
    topBottles = ceiling(1.7 * Math.max(0, ...known.map((m) => m.bottles)), true); // Room above the green line keeps the two lines apart.
  const yMoney = (v: number) => FLOOR - (v / topMoney) * (FLOOR - TOP), yBottles = (v: number) => FLOOR - (v / topBottles) * (FLOOR - TOP);
  const revenue = curve(known.map((m) => [x(m.i), yMoney(m.revenueCents)])), sales = curve(known.map((m) => [x(m.i), yBottles(m.bottles)]));
  const last = known.at(-1)?.i ?? 0, at = Math.min(picked ?? last, last), now = months[at], prior = at > 0 ? months[at - 1] : p?.before;
  const under = (line: string) => `${line}L${x(last)} ${FLOOR}L${left} ${FLOOR}Z`;

  const dots = now ? [yMoney(now.revenueCents), yBottles(now.bottles)] : [0, 0], high = Math.min(...dots), fits = high - 16 - BOX.h >= 0;
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const boxLeft = fits ? clamp(x(at) - BOX.w / 2, 0, width - BOX.w) : x(at) > width / 2 ? x(at) - BOX.w - 18 : x(at) + 18, boxTop = fits ? high - 16 - BOX.h : 0;
  const nearest = (clientX: number) => { const r = box.current!.getBoundingClientRect(); setPicked(clamp(Math.round(((clientX - r.left - left) / (right - left)) * 11), 0, last)); };

  return (
    <section aria-labelledby={`${id}t`} className="h-full rounded-xl border border-white/30 bg-[radial-gradient(120%_90%_at_50%_100%,#0a0d24,#04050f_65%)] p-5 text-white shadow-[0_24px_60px_-30px_rgb(4_5_15/0.9)] sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={`${id}t`} className="text-[1.35rem] font-semibold">Sales Performance</h2>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
            {([['Total Sales', SALES, p && short.format(p.total.bottles), p && change(p.total.bottles, p.previous.bottles), p && `${p.total.bottles} bottles sold, cancelled orders excluded`], ['Total Revenue', REVENUE, p && usd(p.total.revenueCents), p && change(p.total.revenueCents, p.previous.revenueCents), p && `${money(p.total.revenueCents)} in orders, cancelled orders excluded`]] as const).map(([l, c, v, d, full]) => (
              <div key={l} title={full}><dt className="flex items-center gap-1.5 text-[15px] font-medium text-white/90"><span aria-hidden className="size-3 rounded-full" style={{ backgroundColor: c }} />{l}</dt><dd className="mt-1 text-[1.65rem] leading-tight font-bold tabular-nums">{v ?? <span className="inline-block h-7 w-24 animate-pulse rounded bg-white/10" />}<Delta value={d ?? null} className="ml-1.5 align-[0.15em] text-[15px]" /></dd></div>))}
          </dl>
        </div>
        <div className="relative"><select aria-label="Year" value={year || this_ || ''} onChange={(e) => { setYear(Number(e.target.value)); setPicked(null); }} className="min-h-11 cursor-pointer appearance-none rounded-lg bg-[#3a3a3c] pr-10 pl-4 font-medium text-white transition hover:bg-[#48484a]">{(p?.years ?? []).map((y) => <option key={y} value={y} className="bg-[#1c1c22] text-white">{name(y)}</option>)}</select><ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4.5 -translate-y-1/2" aria-hidden /></div>
      </div>
      <div ref={box} className={`relative mt-6 transition-opacity ${q.isPlaceholderData ? 'opacity-50' : ''}`} style={{ height: H }}>
        {q.isError ? <p className="grid h-full place-items-center text-white/70">{messageOf(q.error)}</p> : p && width > 0 && <>
          <svg width={width} height={H} aria-hidden className="absolute inset-0 touch-pan-y" onPointerMove={(e) => nearest(e.clientX)} onPointerDown={(e) => nearest(e.clientX)}>
            <defs>
              <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8478ff" stopOpacity=".95" /><stop offset=".5" stopColor="#3a35b5" stopOpacity=".8" /><stop offset="1" stopColor="#0a1238" stopOpacity=".25" /></linearGradient>
              <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#12c3a0" stopOpacity=".5" /><stop offset="1" stopColor="#0a4a6a" stopOpacity=".12" /></linearGradient>
            </defs>
            <rect width={width} height={H} fill="transparent" />
            <path d={under(revenue)} fill={`url(#${id}r)`} /><path d={under(sales)} fill={`url(#${id}s)`} />
            {[0, 1, 2, 3, 4, 5].map((n) => { const y = FLOOR - (n / 5) * (FLOOR - TOP); return <g key={n}><line x1={left} x2={right} y1={y} y2={y} stroke="#fff" strokeOpacity=".5" strokeWidth="1.2" strokeDasharray="4 3.5" /><text x={left - 9} y={y + 5} textAnchor="end" fill="#fff" fontSize="13.5">{n ? usd((topMoney * n) / 5) : '0'}</text><text x={right + 7} y={y + 5} fill="#5fdcc4" fontSize="12.5">{n ? short.format((topBottles * n) / 5) : ''}</text></g>; })}
            <text x={width} y={TOP - 16} textAnchor="end" fill="#5fdcc4" fontSize="12.5">Bottles</text>
            <path d={revenue} fill="none" stroke={REVENUE} strokeWidth="2.6" /><path d={sales} fill="none" stroke={SALES} strokeWidth="2.6" />
            {now && <g><line x1={x(at)} x2={x(at)} y1={high} y2={H - 30} stroke="#b04ce8" strokeWidth="1.5" strokeDasharray="4 4" /><circle cx={x(at)} cy={dots[0]} r="7" fill="#05060f" stroke="#d3a8f5" strokeWidth="2" /><circle cx={x(at)} cy={dots[1]} r="7" fill="#05060f" stroke={SALES} strokeWidth="2" /></g>}
          </svg>
          {now && <div role="status" className="pointer-events-none absolute rounded-lg border border-[#6d35a0]/70 bg-[#07060f]/95 px-3 py-2.5 text-center transition-[left,top] duration-200 ease-silk" style={{ width: BOX.w, height: BOX.h, left: boxLeft, top: boxTop }}>
            {([[REVENUE, usd(now.revenueCents), change(now.revenueCents, prior?.revenueCents ?? 0), 'revenue'], [SALES, short.format(now.bottles), change(now.bottles, prior?.bottles ?? 0), 'bottles sold']] as const).map(([c, v, d, l]) => <p key={l} className="flex items-center gap-1.5 leading-7"><span aria-hidden className="size-3 rounded-full" style={{ backgroundColor: c }} /><span className="text-[1.05rem] font-bold tabular-nums">{v}<span className="sr-only"> {l}</span></span><Delta value={d} className="ml-auto text-xs" /></p>)}
            <p className="mt-0.5 text-[13px] text-white/85">{MONTHS[at]} {p.year}</p></div>}
          <div className="absolute inset-x-0 bottom-0 h-8">{MONTHS.map((m, i) => { const w = Math.min(60, (right - left) / 11 - 2), on = i === at; return <button key={m} type="button" disabled={i > last} aria-pressed={on} aria-label={`${m} ${p.year}`} onClick={() => setPicked(i)} onFocus={() => setPicked(i)} className={`absolute top-0 grid h-8 place-items-center rounded text-[clamp(10px,1.1vw,14px)] font-medium transition-colors disabled:text-white/35 ${on ? 'bg-[#a845f0] text-white' : 'text-white/90 hover:bg-white/10'}`} style={{ width: w, left: clamp(x(i) - w / 2, left - w * 0.4, width - w) }}>{m.slice(0, 3)}</button>; })}</div>
          <table className="sr-only"><caption>Sales and revenue for each month of {p.year}</caption><thead><tr><th>Month</th><th>Bottles sold</th><th>Revenue</th></tr></thead><tbody>{known.map((m) => <tr key={m.i}><th>{MONTHS[m.i]}</th><td>{m.bottles}</td><td>{money(m.revenueCents)}</td></tr>)}</tbody></table>
        </>}
      </div>
    </section>
  );
}
