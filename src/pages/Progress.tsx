import { useEffect, useState } from 'react';
import { Flame, Loader2 } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { loadTrackedHabits, type TrackedHabit } from '../habits';
import { dailyCompletions, habitProgress, span } from '../progress';
import { fromKey, toKey } from '../utils';

const label = (key: string) => fromKey(key).toLocaleDateString('default', { month: 'short', day: 'numeric' });

const Bars = ({ data, max, unit, height }: { data: { name: string; value: number }[]; max: number; unit: string; height: number }) => (
  <div className="text-accent" style={{ height }}>
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted)' }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
        <YAxis hide domain={[0, max]} />
        <Tooltip cursor={{ fill: 'var(--subtle)' }} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--ink)' }} formatter={(v) => [`${v}${unit}`, '']} separator="" />
        <Bar dataKey="value" fill="currentColor" radius={3} minPointSize={2} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  </div>
);

export const Progress = () => {
  const today = toKey(new Date());
  const [habits, setHabits] = useState<TrackedHabit[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    loadTrackedHabits().then(setHabits).catch((err) => {
      console.error(err);
      setError('Could not load your progress.');
    });
  }, []);

  const month = habits ? dailyCompletions(habits, today) : [];
  const rows = (habits ?? []).map((h) => ({ h, p: habitProgress(h, today) })).sort((a, b) => b.p.current - a.p.current);

  return (
    <div className="page">
      <div>
        <p className="eyebrow">Progress</p>
        <h1 className="page-title mt-1">Streaks and charts</h1>
      </div>
      {error && <p role="alert" className="rounded-xl border border-danger px-3 py-2 text-sm text-danger">{error}</p>}
      {!habits && !error && <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-accent" /></div>}
      {habits?.length === 0 && <p className="text-sm text-muted">Add habits to see your progress.</p>}

      {habits && habits.length > 0 && (
        <section className="card">
          <div className="flex justify-between gap-3">
            <h2 className="font-semibold">Last 30 days</h2>
            <span className="text-sm text-muted">{month.reduce((sum, d) => sum + d.count, 0)} completions</span>
          </div>
          <div className="mt-3"><Bars data={month.map((d) => ({ name: label(d.day), value: d.count }))} max={habits.length} unit=" done" height={160} /></div>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {rows.map(({ h, p }) => (
          <article key={h.id} className="card">
            <div className="flex items-center justify-between gap-3">
              <h3 className="min-w-0 truncate font-semibold">{h.name}</h3>
              <span className={`flex items-center gap-1 text-sm font-semibold ${p.current ? 'text-accent' : 'text-muted'}`}>
                <Flame className="h-4 w-4" />{span(p.current, p.unit)}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted">Best {span(p.best, p.unit)} · {p.rate === null ? 'not started yet' : `${p.rate}% in the last 30 days`}</p>
            <div className="mt-3"><Bars data={p.weeks.map((w) => ({ name: label(w.start), value: w.percent }))} max={100} unit="%" height={110} /></div>
            <p className="eyebrow mt-1">Last 12 weeks</p>
          </article>
        ))}
      </div>
    </div>
  );
};
