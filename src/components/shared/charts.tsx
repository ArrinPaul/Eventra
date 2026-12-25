'use client';

import { format, parseISO } from 'date-fns';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="p-5">
      <dt className="text-caption text-notion-ink-muted">{label}</dt>
      <dd className="tabular mt-1 text-h1 text-notion-ink">{value}</dd>
      {note && <dd className="text-caption text-notion-ink-muted">{note}</dd>}
    </div>
  );
}

/** Stats side by side in one box. */
export function StatRow({ children }: { children: React.ReactNode }) {
  return <dl className="grid grid-cols-2 divide-border overflow-hidden rounded-xl border border-border bg-card max-lg:[&>*:nth-child(n+3)]:border-t lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none lg:divide-x [&>*]:border-border">{children}</dl>;
}

export function Panel({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-5">
      <h2 className="text-title text-notion-ink">{title}</h2>
      {note && <p className="text-caption text-notion-ink-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Horizontal bars with the number written next to each. */
export function BarList({ rows, empty = 'Nothing yet.' }: { rows: { label: string; value: number; note?: string }[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="text-body-sm text-notion-ink-muted">{empty}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((row, i) => (
        <li key={i} title={`${row.label}: ${row.value}${row.note ? `, ${row.note}` : ''}`}>
          <div className="flex items-baseline justify-between gap-4 text-body-sm">
            <span className="truncate text-notion-ink">{row.label}</span>
            <span className="tabular shrink-0 font-mono text-caption text-notion-ink-secondary">{row.value.toLocaleString()}{row.note && <span className="text-notion-ink-muted"> {row.note}</span>}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-r-xs bg-muted"><div className="h-2 rounded-r-xs bg-brand" style={{ width: `${(row.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** One number per day. Days that are missing in the data count as zero. */
export function DayChart({ data, name, days = 30 }: { data: { date: string; count: number }[]; name: string; days?: number }) {
  const known = new Map(data.map((d) => [d.date, d.count]));
  const points = Array.from({ length: days }, (_, i) => {
    const date = new Date(Date.now() - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return { date, count: known.get(date) ?? 0 };
  });
  return (
    <div className="h-64" role="img" aria-label={`${name} per day, ${points.reduce((sum, p) => sum + p.count, 0)} in the last ${days} days`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
          <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
          <XAxis dataKey="date" tickFormatter={(d) => format(parseISO(d), 'd MMM')} minTickGap={48} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'hsl(var(--notion-ink-muted))' }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'hsl(var(--notion-ink-muted))' }} />
          <Tooltip
            cursor={{ stroke: 'hsl(var(--input))' }}
            content={({ active, payload }) => active && payload?.[0] ? (
              <div className="rounded-md border border-border bg-popover px-3 py-2 text-caption shadow-notion-elevated">
                <p className="text-notion-ink-muted">{format(parseISO(payload[0].payload.date), 'EEE d MMM')}</p>
                <p className="font-medium text-notion-ink">{payload[0].payload.count} {name.toLowerCase()}</p>
              </div>
            ) : null}
          />
          <Area type="linear" dataKey="count" name={name} stroke="hsl(var(--brand))" strokeWidth={2} fill="hsl(var(--brand))" fillOpacity={0.1} isAnimationActive={false} activeDot={{ r: 4, stroke: 'hsl(var(--card))', strokeWidth: 2 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
