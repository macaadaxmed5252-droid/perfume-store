import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Stats } from '@shared/types.ts';
import { SalesPerformance } from '../../components/SalesPerformance.tsx';
import { NewOrders } from '../../components/NewOrders.tsx';
import { Failed, PageTitle, Rows } from '../../components/ui.tsx';
import { api } from '../../lib/api.ts';
import { cap, money, moneyShort } from '../../lib/format.ts';

/** Each way to pay keeps its colour, whatever its rank. */
const PAY: Record<string, string> = { 'Cash on delivery': '#7b3f94', 'EVC Plus': '#c08a30', eDahab: '#cf5577', ZAAD: '#8f4216', Sahal: '#b48fd6', Mastercard: '#2f7f86' };
const MARK = '#7b3f94', INK = '#6c5d72', LINE = '#ece1d9';
const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const axis = { tick: { fill: INK, fontSize: 12 }, tickLine: false, axisLine: false } as const;

function Tip({ active, payload, label, format }: { active?: boolean; payload?: readonly { value?: unknown }[]; label?: unknown; format: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  const l = String(label);
  return <div className="rounded-xl border border-sand bg-white px-3.5 py-2.5 text-sm shadow-lg"><p className="text-base font-semibold">{format(Number(payload[0]!.value))}</p><p className="text-muted">{/^\d{4}-/.test(l) ? day(l) : l}</p></div>;
}
function Chart({ title, note, rows, head, height = 260, empty, children }: { title: string; note: string; head: readonly [string, string]; rows: (readonly [string, string])[]; height?: number; empty: boolean; children: ReactNode }) {
  const [table, setTable] = useState(false);
  return (
    <section className="panel min-w-0 p-5"><div className="mb-4 flex items-start justify-between gap-3"><div><h2 className="font-semibold">{title}</h2><p className="text-sm text-muted">{note}</p></div>{!empty && <button type="button" onClick={() => setTable(!table)} className="link shrink-0 text-sm">{table ? 'Show chart' : 'Show table'}</button>}</div>
      {empty ? <p className="grid place-items-center text-muted" style={{ height }}>No data in this period yet</p> : table ? <div className="overflow-y-auto" style={{ height }} tabIndex={0} role="region" aria-label={`${title} table`}><table className="w-full text-sm"><thead><tr>{head.map((h) => <th key={h} scope="col" className="sticky top-0 bg-white py-1.5 text-left text-muted last:text-right">{h}</th>)}</tr></thead><tbody>{rows.map(([a, b]) => <tr key={a}><td className="border-t border-sand py-1.5">{a}</td><td className="border-t border-sand py-1.5 text-right tabular-nums">{b}</td></tr>)}</tbody></table></div> : <div style={{ height }}><ResponsiveContainer width="100%" height="100%">{children as never}</ResponsiveContainer></div>}
    </section>
  );
}
function Kpi({ label, value, now, before }: { label: string; value: string; now?: number; before?: number }) {
  const change = before ? Math.round(((now! - before) / before) * 100) : null, Icon = (change ?? 0) >= 0 ? ArrowUpRight : ArrowDownRight;
  return <div className="px-5"><dt className="text-sm text-muted">{label}</dt><dd className="mt-1 text-2xl font-semibold sm:text-3xl">{value}</dd>{now !== undefined && <dd className={`mt-1 flex items-center gap-1 text-sm ${change !== null && change < 0 ? 'text-danger' : 'text-muted'}`}>{change === null ? 'No earlier data' : <><Icon className="size-4" aria-hidden />{Math.abs(change)}% {change >= 0 ? 'up' : 'down'}</>}</dd>}</div>;
}
/** Bars from left to right, longest first, each with its value. */
function Bars({ title, note, rows, format, unit, height = 260 }: { title: string; note: string; rows: { name: string; value: number }[]; format: (v: number) => string; unit: string; height?: number }) {
  return (
    <Chart title={title} note={note} head={[title.replace(/^.* by /, '').replace(/^./, (c) => c.toUpperCase()), unit]} rows={rows.map((x) => [x.name, format(x.value)] as const)} empty={!rows.length} height={height}>
      <BarChart data={rows} layout="vertical" margin={{ left: 0, right: 52 }}><XAxis type="number" hide /><YAxis type="category" dataKey="name" width={104} {...axis} /><Tooltip content={<Tip format={format} />} cursor={{ fill: '#f3eaf6' }} /><Bar dataKey="value" fill={MARK} maxBarSize={16} radius={[0, 4, 4, 0]}><LabelList dataKey="value" position="right" fill={INK} fontSize={12} formatter={(v) => format(Number(v))} /></Bar></BarChart></Chart>
  );
}
function Payments({ rows }: { rows: Stats['byPayment'] }) {
  const all = rows.reduce((n, x) => n + x.salesCents, 0);
  return (
    <section className="panel flex min-w-0 flex-col p-5"><h2 className="font-semibold">How customers pay</h2><p className="text-sm text-muted">Share of sales</p>
      {!all ? <p className="grid flex-1 place-items-center py-16 text-muted">No data in this period yet</p> : <>
        <div className="relative mx-auto my-4 w-fit"><PieChart width={196} height={196}><Pie data={rows} dataKey="salesCents" nameKey="name" innerRadius="68%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="#fff" strokeWidth={2}>{rows.map((x) => <Cell key={x.name} fill={PAY[x.name] ?? INK} />)}</Pie><Tooltip content={({ active, payload }) => (active && payload?.length ? <div className="rounded-xl border border-sand bg-white px-3.5 py-2.5 text-sm shadow-lg"><p className="text-base font-semibold">{money(Number(payload[0]!.value))}</p><p className="text-muted">{String(payload[0]!.name)}</p></div> : null)} /></PieChart><p className="pointer-events-none absolute inset-0 grid place-content-center text-center"><span className="text-2xl font-semibold">{moneyShort(all)}</span><span className="text-sm text-muted">sales</span></p></div>
        <table className="mt-auto w-full text-sm"><caption className="sr-only">Sales by payment method</caption><tbody>{rows.map((x) => <tr key={x.name}><th scope="row" className="py-1 text-left font-normal"><span aria-hidden className="mr-2 inline-block size-2.5 rounded-full" style={{ backgroundColor: PAY[x.name] ?? INK }} />{x.name}</th><td className="py-1 text-right text-muted tabular-nums">{moneyShort(x.salesCents)}</td><td className="w-14 py-1 text-right font-semibold tabular-nums">{Math.round((x.salesCents / all) * 100)}%</td></tr>)}</tbody></table></>}
    </section>
  );
}
function Money({ money: m }: { money: Stats['money'] }) {
  const parts = [['Received', m.receivedCents, '#7b3f94'], ['Waiting for delivery', m.waitingCents, '#c08a30'], ['Refunded', m.refundedCents, '#cf5577']] as const, all = parts.reduce((n, p) => n + p[1], 0);
  return (
    <section className="panel p-5"><h2 className="font-semibold">Where the money is</h2><p className="text-sm text-muted">Orders placed in this period</p>
      {all > 0 && <div aria-hidden className="mt-4 flex h-4 gap-0.5 overflow-hidden rounded">{parts.filter((p) => p[1]).map(([l, v, c]) => <span key={l} title={`${l}: ${money(v)}`} className="min-w-1" style={{ width: `${(v / all) * 100}%`, backgroundColor: c }} />)}</div>}
      <dl className="mt-4 grid gap-4 sm:grid-cols-3">{parts.map(([l, v, c]) => <div key={l}><dt className="flex items-center gap-2 text-sm text-muted"><span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: c }} />{l}</dt><dd className="mt-0.5 text-xl font-semibold tabular-nums">{money(v)}</dd></div>)}</dl></section>
  );
}
/** A full year has too many days for one chart, so it is shown week by week. */
function weekly(days: Stats['daily']): Stats['daily'] {
  const out: Stats['daily'] = [];
  for (let i = days.length; i > 0; i -= 7) { const w = days.slice(Math.max(0, i - 7), i); out.unshift({ date: w[0]!.date, salesCents: w.reduce((n, d) => n + d.salesCents, 0), orders: w.reduce((n, d) => n + d.orders, 0), users: w.reduce((n, d) => n + d.users, 0), visitors: w.reduce((n, d) => n + d.visitors, 0) }); }
  return out;
}
export default function StatsPage() {
  const [days, setDays] = useState(30);
  const q = useQuery({ queryKey: ['admin', 'stats', days], queryFn: () => api.get<Stats>(`/admin/stats?days=${days}`), placeholderData: keepPreviousData, refetchInterval: 60_000 });
  if (q.isPending) return <Rows />;
  if (q.isError) return <Failed error={q.error} retry={() => void q.refetch()} />;
  const s = q.data, k = s.kpis, long = s.days > 90, series = long ? weekly(s.daily) : s.daily, per = long ? 'week' : 'day', first = long ? 'Week from' : 'Day', gap = Math.max(0, Math.ceil(series.length / 7) - 1), status = s.byStatus.map((x) => ({ ...x, name: cap(x.status) }));
  const xAxis = <XAxis dataKey="date" tickFormatter={day} interval={gap} minTickGap={16} {...axis} />;
  return (
    <div className={`transition-opacity ${q.isPlaceholderData ? 'opacity-60' : ''}`}>
      <PageTitle title="Dashboard"><div role="group" aria-label="Period" className="flex rounded-full border border-sand bg-white p-1">{[7, 30, 90, 365].map((d) => <button key={d} type="button" aria-pressed={d === days} onClick={() => setDays(d)} className="min-h-9 rounded-full px-4 text-sm font-medium transition aria-pressed:bg-plum-700 aria-pressed:text-white">{d === 365 ? '1 year' : `${d} days`}</button>)}</div></PageTitle>
      <NewOrders />
      <dl className="panel mb-6 grid grid-cols-2 gap-y-6 py-5 xl:grid-cols-5 xl:divide-x max-xl:[&>:first-child]:col-span-2 xl:divide-sand"><Kpi label="Sales" value={money(k.salesCents)} now={k.salesCents} before={k.prevSalesCents} /><Kpi label="Visitors" value={k.visitors.toLocaleString('en-US')} now={k.visitors} before={k.prevVisitors} /><Kpi label="Orders" value={String(k.orders)} now={k.orders} before={k.prevOrders} /><Kpi label="New customers" value={String(k.customers)} now={k.customers} before={k.prevCustomers} /><Kpi label="Average order" value={money(k.averageCents)} /></dl>
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2"><SalesPerformance /></div>
        <Payments rows={s.byPayment} />
        <div className="min-w-0 xl:col-span-2"><Chart title={`Sales per ${per}`} note="Order totals, cancelled orders excluded" head={[first, 'Sales']} rows={series.map((d) => [day(d.date), money(d.salesCents)] as const)} empty={!k.salesCents} height={300}>
          <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke={LINE} />{xAxis}<YAxis width={56} tickFormatter={(v: number) => moneyShort(v)} {...axis} /><Tooltip content={<Tip format={money} />} cursor={{ stroke: MARK, strokeWidth: 1 }} /><Area type="linear" dataKey="salesCents" stroke={MARK} strokeWidth={2} fill={MARK} fillOpacity={0.12} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} /></AreaChart></Chart></div>
        <Chart title="Orders by status" note="Orders placed in this period" head={['Status', 'Orders']} rows={status.map((x) => [x.name, String(x.count)] as const)} empty={status.every((x) => !x.count)} height={300}>
          <BarChart data={status} layout="vertical" margin={{ left: 0, right: 32 }}><XAxis type="number" hide allowDecimals={false} /><YAxis type="category" dataKey="name" width={82} {...axis} /><Tooltip content={<Tip format={(v) => `${v} orders`} />} cursor={{ fill: '#f3eaf6' }} /><Bar dataKey="count" fill={MARK} barSize={16} radius={[0, 4, 4, 0]}><LabelList dataKey="count" position="right" fill={INK} fontSize={12} /></Bar></BarChart></Chart>
        <Bars title="Sales by scent family" note="Perfumes only, without delivery" unit="Sales" rows={s.byFamily.map((x) => ({ name: x.name, value: x.salesCents }))} format={moneyShort} />
        <Bars title="Sales by brand" note="Perfumes only, without delivery" unit="Sales" rows={s.byBrand.map((x) => ({ name: x.name, value: x.salesCents }))} format={moneyShort} />
        <Bars title="Sales by city" note="Where orders are delivered" unit="Sales" rows={s.byCity.map((x) => ({ name: x.name, value: x.salesCents }))} format={moneyShort} />
        <div className="min-w-0 xl:col-span-3"><Chart title={`Visitors per ${per}`} note={`${s.daily.at(-1)!.visitors} today. Each person counts once a day. ${k.signedInVisitors} of ${k.visitors} were signed in as customers.`} head={[first, 'Visitors']} rows={series.map((d) => [day(d.date), String(d.visitors)] as const)} empty={!k.visitors} height={240}>
          <BarChart data={series} margin={{ top: 8, right: 0, left: 0 }}><CartesianGrid vertical={false} stroke={LINE} />{xAxis}<YAxis width={36} allowDecimals={false} {...axis} /><Tooltip content={<Tip format={(v) => `${v} ${v === 1 ? 'visitor' : 'visitors'}`} />} cursor={{ fill: '#f3eaf6' }} /><Bar dataKey="visitors" fill={MARK} maxBarSize={22} radius={[4, 4, 0, 0]} /></BarChart></Chart></div>
        <div className="min-w-0 xl:col-span-2"><Chart title="Best sellers" note="Bottles sold" head={['Perfume', 'Bottles and sales']} rows={s.topProducts.map((p) => [p.name, `${p.quantity} (${money(p.salesCents)})`] as const)} empty={!s.topProducts.length}>
          <BarChart data={s.topProducts} layout="vertical" margin={{ left: 0, right: 32 }}><XAxis type="number" hide allowDecimals={false} /><YAxis type="category" dataKey="name" width={124} {...axis} /><Tooltip content={<Tip format={(v) => `${v} bottles`} />} cursor={{ fill: '#f3eaf6' }} /><Bar dataKey="quantity" fill={MARK} barSize={18} radius={[0, 4, 4, 0]}><LabelList dataKey="quantity" position="right" fill={INK} fontSize={12} /></Bar></BarChart></Chart></div>
        <Chart title={`New customers per ${per}`} note="Accounts created" head={[first, 'Customers']} rows={series.map((d) => [day(d.date), String(d.users)] as const)} empty={!k.customers}>
          <BarChart data={series} margin={{ top: 8, right: 0, left: 0 }}><CartesianGrid vertical={false} stroke={LINE} />{xAxis}<YAxis width={28} allowDecimals={false} {...axis} /><Tooltip content={<Tip format={(v) => `${v} new`} />} cursor={{ fill: '#f3eaf6' }} /><Bar dataKey="users" fill={MARK} maxBarSize={22} radius={[4, 4, 0, 0]} /></BarChart></Chart>
      </div>
      <div className="mt-5 grid items-start gap-5 xl:grid-cols-3">
        <Chart title="Busiest days" note="Orders by day of the week" head={['Day', 'Orders']} rows={s.byWeekday.map((d) => [d.name, String(d.orders)] as const)} empty={!k.orders}>
          <BarChart data={s.byWeekday} margin={{ top: 18, right: 0, left: 0 }}><CartesianGrid vertical={false} stroke={LINE} /><XAxis dataKey="name" interval={0} {...axis} /><YAxis width={28} allowDecimals={false} {...axis} /><Tooltip content={<Tip format={(v) => `${v} orders`} />} cursor={{ fill: '#f3eaf6' }} /><Bar dataKey="orders" fill={MARK} maxBarSize={26} radius={[4, 4, 0, 0]}><LabelList dataKey="orders" position="top" fill={INK} fontSize={12} /></Bar></BarChart></Chart>
        <section className="panel p-5 xl:col-span-2"><h2 className="font-semibold">Best customers</h2><p className="text-sm text-muted">By order total in this period</p>{s.topCustomers.length ? <ol className="mt-2 divide-y divide-sand">{s.topCustomers.map((c, i) => <li key={c.id} className="flex items-center gap-3 py-2.5"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-orchid-100 text-sm font-semibold text-plum-700">{i + 1}</span><div className="min-w-0 flex-1"><p className="truncate font-medium">{c.name}</p><p className="truncate text-sm text-muted">{c.email}</p></div><p className="text-right text-sm"><span className="block font-semibold tabular-nums">{money(c.salesCents)}</span><span className="text-muted">{c.orders} {c.orders === 1 ? 'order' : 'orders'}</span></p></li>)}</ol> : <p className="py-10 text-center text-muted">No data in this period yet</p>}</section>
      </div>
      <div className="mt-5"><Money money={s.money} /></div>
      <section className="panel mt-5 p-5"><h2 className="font-semibold">Running low</h2>{s.lowStock.length ? <ul className="mt-2 divide-y divide-sand">{s.lowStock.map((p) => <li key={p.id + p.sizeMl} className="flex items-center justify-between gap-3 py-2.5 text-sm"><Link to={`/admin/products/${p.id}`} className="link">{p.name}, {p.sizeMl} ml</Link><span className={p.stock ? '' : 'font-semibold text-danger'}>{p.stock ? `${p.stock} left` : 'Sold out'}</span></li>)}</ul> : <p className="mt-1 text-sm text-muted">Every size has more than 5 bottles.</p>}</section>
    </div>
  );
}
