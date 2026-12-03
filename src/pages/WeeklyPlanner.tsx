import { useCallback, useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { habitApi, scorecardApi } from '../api/client';
import { DayPicker } from '../components/DayPicker';
import { HabitTime } from '../components/HabitTime';
import type { Habit, ScorecardLog } from '../types';
import { WEEKDAYS, addDays, fromKey, fromTime, plannedDays, toKey, weekStart, weeklyTarget } from '../utils';

type PlannedHabit = Habit & { done: Set<string> };

const label = (key: string) => fromKey(key).toLocaleDateString('default', { month: 'short', day: 'numeric' });
const describe = (days: number[]) => `Days:${days.join(',')}`;

export const WeeklyPlanner = () => {
  const today = toKey(new Date());
  const [start, setStart] = useState(weekStart(today));
  const [habits, setHabits] = useState<PlannedHabit[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [days, setDays] = useState<number[]>([]);
  const [time, setTime] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string; days: number[] } | null>(null);

  const load = useCallback(async () => {
    const { data } = await habitApi.getUserHabits();
    const weekly = data.filter((h: Habit) => h.frequency === 'Weekly');
    const logs = await Promise.all(weekly.map((h: Habit) => scorecardApi.getHabitScorecard(h.id)));
    setHabits(weekly.map((h: Habit, i: number) => ({
      ...h,
      done: new Set(logs[i].data.filter((l: ScorecardLog) => l.completionStatus === 'Completed').map((l: ScorecardLog) => toKey(new Date(l.logDate)))),
    })));
  }, []);

  useEffect(() => {
    load()
      .catch((err) => {
        console.error(err);
        setError('Could not load your weekly plan.');
      })
      .finally(() => setLoading(false));
  }, [load]);

  // One change at a time, so quick repeated taps cannot create duplicates or arrive out of order.
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await action();
      await load();
      return true;
    } catch (err) {
      console.error(err);
      setError('Could not save. Please try again.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || days.length === 0) return;
    if (await run(() => habitApi.createHabit({ name: name.trim(), description: describe(days), frequency: 'Weekly', type: 'Positive', reminderMinutes: fromTime(time) }))) {
      setName('');
      setDays([]);
      setTime('');
    }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim() || editing.days.length === 0) return;
    const { id } = editing;
    if (await run(() => habitApi.updateHabit(id, { id, name: editing.name.trim(), description: describe(editing.days) }))) setEditing(null);
  };

  const toggle = (habit: PlannedHabit, date: string) =>
    run(() => scorecardApi.logScorecard({
      habitId: habit.id,
      logDate: fromKey(date).toISOString(),
      completionStatus: habit.done.has(date) ? 'Skipped' : 'Completed',
    }));

  if (loading) return <div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-accent" /></div>;

  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  return (
    <div className="page">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Weekly plan</p>
          <h1 className="page-title mt-1">{label(week[0])} – {label(week[6])}</h1>
        </div>
        <div className="flex gap-1">
          <button className="btn" onClick={() => setStart(addDays(start, -7))} aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></button>
          <button className="btn" onClick={() => setStart(weekStart(today))}>This week</button>
          <button className="btn" onClick={() => setStart(addDays(start, 7))} aria-label="Next week"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
      {error && <p role="alert" className="rounded-xl border border-danger px-3 py-2 text-sm text-danger">{error}</p>}

      <form onSubmit={add} className="card space-y-3">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="What do you want to do? e.g. Running" aria-label="Task name" className="field block w-full" />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <DayPicker value={days} onChange={setDays} />
          <label className="flex items-center gap-2 text-sm text-muted">Remind at
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="field" />
          </label>
          <button type="submit" disabled={busy || !name.trim() || days.length === 0} className="btn btn-primary"><Plus className="h-4 w-4" />Add to week</button>
        </div>
        <p className="text-sm text-muted">{days.length === 0 ? 'Pick the days you want to do it.' : `${days.length} time${days.length > 1 ? 's' : ''} a week`}</p>
      </form>

      {habits.length === 0 && <p className="text-center text-sm text-muted">Nothing planned yet.</p>}
      <div className="grid gap-4 xl:grid-cols-2">
        {habits.map((habit) => {
          const planned = plannedDays(habit);
          const count = week.filter((d) => habit.done.has(d)).length;
          const target = weeklyTarget(habit);
          return (
            <article key={habit.id} className="card">
              {editing?.id === habit.id ? (
                <form onSubmit={saveEdit} className="space-y-3">
                  <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} aria-label="Edit name" className="field block w-full" />
                  <DayPicker value={editing.days} onChange={(next) => setEditing({ ...editing, days: next })} />
                  <div className="flex gap-2">
                    <button type="submit" disabled={busy || editing.days.length === 0} className="btn btn-primary">Save</button>
                    <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <h2 className="min-w-0 flex-1 truncate font-semibold">{habit.name}</h2>
                    <span className={`text-sm ${target && count >= target ? 'font-semibold text-accent' : 'text-muted'}`}>{count}{target ? ` / ${target}` : ''} done</span>
                    <button className="icon-btn" onClick={() => setEditing({ id: habit.id, name: habit.name, days: planned })} aria-label={`Edit ${habit.name}`}><Pencil className="h-4 w-4" /></button>
                    <button className="icon-btn hover:text-danger" disabled={busy} onClick={() => { if (window.confirm(`Delete "${habit.name}" and its history?`)) void run(() => habitApi.deleteHabit(habit.id)); }} aria-label={`Delete ${habit.name}`}><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <div className="mt-3 grid grid-cols-7 gap-1">
                    {week.map((date, i) => {
                      const done = habit.done.has(date);
                      const isPlanned = planned.includes(i);
                      return (
                        <button
                          key={date}
                          onClick={() => toggle(habit, date)}
                          disabled={busy || date > today}
                          aria-label={`${habit.name}, ${WEEKDAYS[i]}`}
                          aria-pressed={done}
                          className={`flex h-14 flex-col items-center justify-center rounded-xl border text-xs ${done ? 'border-accent bg-accent text-accent-ink' : isPlanned ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted'} ${date === today ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface' : ''} ${date > today && !isPlanned ? 'opacity-40' : ''}`}
                        >
                          <span className="font-medium">{WEEKDAYS[i]}</span>
                          {done ? <Check className="h-4 w-4" strokeWidth={3} /> : <span>{fromKey(date).getDate()}</span>}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2"><HabitTime habit={habit} onSaved={load} /></div>
                  {planned.length === 0 && <p className="mt-2 text-xs text-muted">No fixed days yet. Edit to choose them.</p>}
                </>
              )}
            </article>
          );
        })}
      </div>
      <p className="text-xs text-muted">Shaded days are planned. Tap a day to mark it done.</p>
    </div>
  );
};
