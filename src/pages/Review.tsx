import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { challengeApi, journalApi, taskApi } from '../api/client';
import { loadTrackedHabits, type TrackedHabit } from '../habits';
import type { Challenge, Task } from '../types';
import { WEEKDAYS, addDays, fromKey, toKey, weekStart, weeklyTarget } from '../utils';

const label = (key: string) => fromKey(key).toLocaleDateString('default', { month: 'short', day: 'numeric' });
const percent = (done: number, total: number) => (total ? Math.round((done / total) * 100) : null);
const show = (value: number | null) => (value === null ? '–' : `${value}%`);

type Data = { start: string; tasks: Task[]; habits: TrackedHabit[]; challenges: Challenge[]; journal: Set<string> };

// Days of a week that have already happened (or are happening).
const elapsedDays = (start: string, today: string) =>
  Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => d <= today);

const summarize = (data: Data, start: string, today: string) => {
  const days = elapsedDays(start, today);
  const tasks = data.tasks.filter((t) => days.includes(t.date));
  const habitRows = data.habits.map((h) => {
    const done = days.filter((d) => h.done.has(d)).length;
    // Habits created mid-week cannot be told apart, so a daily habit is measured against every elapsed day.
    const target = h.frequency === 'Daily' ? days.length : weeklyTarget(h);
    return { habit: h, done, target };
  });
  const counted = habitRows.filter((r) => r.target > 0);
  const habitDone = counted.reduce((sum, r) => sum + Math.min(r.done, r.target), 0);
  const habitTarget = counted.reduce((sum, r) => sum + r.target, 0);
  return {
    days,
    tasksDone: tasks.filter((t) => t.isDone).length,
    tasksTotal: tasks.length,
    habitRows,
    habitScore: percent(habitDone, habitTarget),
  };
};

export const Review = () => {
  const today = toKey(new Date());
  const [start, setStart] = useState(weekStart(today));
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const days = elapsedDays(start, today);
      const [tasks, habits, challenges, entries] = await Promise.all([
        taskApi.getRange(addDays(start, -7), addDays(start, 6)),
        loadTrackedHabits(),
        challengeApi.getAll(),
        Promise.all(days.map((d) => journalApi.getEntry(d))),
      ]);
      if (cancelled) return;
      setError('');
      setData({ start, tasks: tasks.data, habits, challenges: challenges.data, journal: new Set(days.filter((_, i) => entries[i].data?.content?.trim())) });
    };
    load().catch((err) => {
      console.error(err);
      if (!cancelled) setError('Could not load the review.');
    });
    return () => {
      cancelled = true;
    };
  }, [start, today]);

  const ready = data?.start === start;
  const week = ready ? summarize(data, start, today) : null;
  const previous = ready ? summarize(data, addDays(start, -7), today) : null;

  const challengeRows = ready && week
    ? data.challenges
      .map((c) => {
        const end = c.abandonedOn ?? addDays(c.startDate, c.durationDays - 1);
        const days = week.days.filter((d) => d >= c.startDate && d <= end);
        return { c, done: days.filter((d) => c.completedDates.includes(d)).length, total: days.length };
      })
      .filter((r) => r.total > 0)
    : [];

  const best = week?.habitRows.filter((r) => r.target > 0).sort((a, b) => b.done / b.target - a.done / a.target) ?? [];

  const compare = (now: number | null, before: number | null) =>
    now === null || before === null ? 'No earlier week to compare' : now === before ? 'Same as the week before' : `${now > before ? 'Up' : 'Down'} ${Math.abs(now - before)} points on the week before`;

  return (
    <div className="page">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Weekly review</p>
          <h1 className="page-title mt-1">{label(start)} – {label(addDays(start, 6))}</h1>
        </div>
        <div className="flex gap-1">
          <button className="btn" onClick={() => setStart(addDays(start, -7))} aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></button>
          <button className="btn" onClick={() => setStart(weekStart(today))}>This week</button>
          <button className="btn" disabled={start >= weekStart(today)} onClick={() => setStart(addDays(start, 7))} aria-label="Next week"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
      {error && <p role="alert" className="rounded-xl border border-danger px-3 py-2 text-sm text-danger">{error}</p>}
      {!ready && !error && <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-accent" /></div>}

      {ready && week && previous && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card">
              <p className="eyebrow">Habits</p>
              <p className="mt-2 text-2xl font-semibold">{show(week.habitScore)}</p>
              <p className="mt-1 text-xs text-muted">{compare(week.habitScore, previous.habitScore)}</p>
            </div>
            <div className="card">
              <p className="eyebrow">Tasks done</p>
              <p className="mt-2 text-2xl font-semibold">{week.tasksDone} / {week.tasksTotal}</p>
              <p className="mt-1 text-xs text-muted">Week before: {previous.tasksDone} / {previous.tasksTotal}</p>
            </div>
            <div className="card">
              <p className="eyebrow">Journal</p>
              <p className="mt-2 text-2xl font-semibold">{data.journal.size} / {week.days.length} days</p>
              <p className="mt-1 text-xs text-muted">{week.days.map((d, i) => (data.journal.has(d) ? WEEKDAYS[i] : null)).filter(Boolean).join(', ') || 'No entries'}</p>
            </div>
          </div>

          {best.length > 1 && (
            <div className="card text-sm">
              <p>Strongest: <span className="font-semibold">{best[0].habit.name}</span></p>
              <p className="mt-1">Needs attention: <span className="font-semibold">{best[best.length - 1].habit.name}</span></p>
            </div>
          )}

          <section className="card">
            <h2 className="font-semibold">Habits and weekly plan</h2>
            {week.habitRows.length === 0 && <p className="pt-3 text-sm text-muted">No habits yet.</p>}
            {week.habitRows.map(({ habit, done, target }) => (
              <div key={habit.id} className="pt-3">
                <div className="flex justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">{habit.name}</span>
                  <span className="text-muted">{done}{target ? ` / ${target}` : ''}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-subtle">
                  <div className="h-full bg-accent" style={{ width: `${target ? Math.min(100, (done / target) * 100) : 0}%` }} />
                </div>
              </div>
            ))}
          </section>

          <section className="card">
            <h2 className="font-semibold">Challenges</h2>
            {challengeRows.length === 0 && <p className="pt-3 text-sm text-muted">No challenge ran this week.</p>}
            {challengeRows.map(({ c, done, total }) => (
              <div key={c.id} className="flex justify-between gap-3 pt-3 text-sm">
                <span className="min-w-0 truncate">{c.name}</span>
                <span className="text-muted">{done} / {total} days</span>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
};
