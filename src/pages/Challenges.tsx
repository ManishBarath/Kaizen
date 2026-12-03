import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { challengeApi } from '../api/client';
import type { Challenge } from '../types';
import { addDays, challengeProgress, fromKey, toKey } from '../utils';

const label = (key: string) => fromKey(key).toLocaleDateString('default', { month: 'short', day: 'numeric' });

export const Challenges = () => {
  const today = toKey(new Date());
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [duration, setDuration] = useState(30);
  const [target, setTarget] = useState(30);

  const load = useCallback(async () => {
    setChallenges((await challengeApi.getAll()).data);
  }, []);

  useEffect(() => {
    load().catch((err) => {
      console.error(err);
      setError('Could not load challenges.');
    });
  }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setError('');
    try {
      await action();
      await load();
      return true;
    } catch (err) {
      console.error(err);
      setError('Could not save. Please try again.');
      return false;
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (await run(() => challengeApi.create({ name: name.trim(), description: '', startDate, durationDays: duration, targetDays: target }))) setName('');
  };

  const items = challenges.map((c) => ({ c, p: challengeProgress(c, today) }));
  const current = items.filter(({ p }) => p.status === 'active' || p.status === 'upcoming');
  const past = items.filter(({ p }) => p.status !== 'active' && p.status !== 'upcoming');
  const succeeded = past.filter(({ p }) => p.status === 'succeeded').length;
  const rated = items.filter(({ p }) => p.rate !== null);
  const consistency = rated.length ? Math.round(rated.reduce((sum, { p }) => sum + p.rate!, 0) / rated.length) : null;

  const stats = [
    ['Active', String(items.filter(({ p }) => p.status === 'active').length)],
    ['Success rate', past.length ? `${Math.round((succeeded / past.length) * 100)}%` : '–'],
    ['Succeeded', `${succeeded} / ${past.length}`],
    ['Day consistency', consistency === null ? '–' : `${consistency}%`],
  ];

  return (
    <div className="page">
      <div>
        <p className="eyebrow">Challenges</p>
        <h1 className="page-title mt-1">Your challenges</h1>
      </div>
      {error && <p role="alert" className="rounded-xl border border-danger px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([title, value]) => (
          <div key={title} className="card">
            <p className="eyebrow">{title}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <form onSubmit={create} className="card grid gap-3 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-end">
        <label className="text-sm font-medium">New challenge
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={150} required placeholder="No sugar for 30 days" className="field mt-1 block w-full" />
        </label>
        <label className="text-sm font-medium">Starts
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required className="field mt-1 block w-full" />
        </label>
        <label className="text-sm font-medium">Days
          <input type="number" min={1} max={3650} value={duration || ''} onChange={(e) => { const n = Number(e.target.value); setDuration(n); setTarget(n); }} required className="field mt-1 block w-full sm:w-20" />
        </label>
        <label className="text-sm font-medium">Needed to win
          <input type="number" min={1} max={duration || 1} value={target || ''} onChange={(e) => setTarget(Number(e.target.value))} required className="field mt-1 block w-full sm:w-28" />
        </label>
        <button type="submit" className="btn btn-primary"><Plus className="h-4 w-4" />Start</button>
      </form>

      <h2 className="font-semibold">Current</h2>
      {current.length === 0 && <p className="text-sm text-muted">No current challenges. Start one above.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {current.map(({ c, p }) => (
          <article key={c.id} className="card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{c.name}</h3>
                <p className="text-sm text-muted">{label(c.startDate)} – {label(p.end)} · {p.status === 'upcoming' ? 'upcoming' : `day ${p.elapsed} of ${c.durationDays}`}</p>
              </div>
              <button className="btn px-2 py-1 text-xs" onClick={() => { if (window.confirm(`Give up on "${c.name}"?`)) void run(() => challengeApi.abandon(c.id, today)); }}>Give up</button>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-subtle">
              <div className="h-full bg-accent" style={{ width: `${Math.min(100, (p.done / c.targetDays) * 100)}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted">{p.done} / {c.targetDays} days done · {p.missed} missed · streak {p.streak} · {p.rate === null ? 'no data yet' : `${p.rate}% consistency`}</p>
            <div className="mt-3 flex flex-wrap gap-1">
              {Array.from({ length: c.durationDays }, (_, i) => addDays(c.startDate, i)).map((day, i) => {
                const done = p.doneSet.has(day);
                return (
                  <button
                    key={day}
                    disabled={day > today}
                    onClick={() => run(() => challengeApi.setCheckin(c.id, day, !done))}
                    title={label(day)}
                    aria-label={`${c.name}, ${day}`}
                    aria-pressed={done}
                    className={`h-7 w-7 rounded-md border text-[11px] disabled:opacity-40 ${done ? 'border-accent bg-accent text-accent-ink' : day < today ? 'border-danger text-danger' : 'border-line'} ${day === today ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface' : ''}`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </article>
        ))}
      </div>

      <h2 className="font-semibold">Past</h2>
      {past.length === 0 && <p className="text-sm text-muted">Finished challenges will appear here.</p>}
      {past.length > 0 && (
        <div className="card !py-1">
          {past.map(({ c, p }) => (
            <div key={c.id} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{c.name}</p>
                <p className="text-sm text-muted">{label(c.startDate)} – {label(p.end)} · {p.done} / {c.targetDays} days</p>
              </div>
              <span className={`rounded-full px-2 py-1 text-xs font-medium capitalize ${p.status === 'succeeded' ? 'bg-accent-soft text-accent' : 'bg-subtle text-muted'}`}>{p.status}</span>
              <button className="icon-btn hover:text-danger" onClick={() => { if (window.confirm(`Delete "${c.name}" and its history?`)) void run(() => challengeApi.remove(c.id)); }} aria-label={`Delete ${c.name}`}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
