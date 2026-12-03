import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { challengeApi, goalApi, scorecardApi, taskApi } from '../api/client';
import { WeekStrip } from '../components/WeekStrip';
import { loadTrackedHabits, type TrackedHabit } from '../habits';
import { habitProgress } from '../progress';
import { CheckButton } from '../components/CheckButton';
import { JournalEditor } from '../components/JournalEditor';
import { MonthCalendar, monthGrid } from '../components/MonthCalendar';
import { TaskList } from '../components/TaskList';
import type { Challenge, Goal, Habit, Task } from '../types';
import { addDays, challengeProgress, fromKey, plannedDays, toKey, toTime, weekdayIndex, weekStart, weeklyTarget } from '../utils';

export const Today = () => {
  const today = toKey(new Date());
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [tasks, setTasks] = useState<Task[]>([]);
  const [overdue, setOverdue] = useState<Task[]>([]);
  const [habits, setHabits] = useState<TrackedHabit[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [error, setError] = useState('');
  const [showMonth, setShowMonth] = useState(false);

  const fail = useCallback((message: string) => (err: unknown) => {
    console.error(message, err);
    setError(message);
  }, []);

  const loadTasks = useCallback(async () => {
    const grid = monthGrid(month);
    const [inView, selected, recent] = await Promise.all([
      taskApi.getRange(grid[0], grid[41]),
      taskApi.getRange(date, date),
      taskApi.getRange(addDays(today, -30), addDays(today, -1)),
    ]);
    const byId = new Map([...inView.data, ...selected.data].map((t) => [t.id, t]));
    setTasks([...byId.values()]);
    setOverdue(recent.data.filter((t) => !t.isDone));
  }, [month, date, today]);

  const loadHabits = useCallback(async () => {
    setHabits(await loadTrackedHabits());
  }, []);

  const loadGoals = useCallback(async () => {
    setGoals((await goalApi.getUserGoals()).data);
  }, []);

  const loadChallenges = useCallback(async () => {
    setChallenges((await challengeApi.getAll()).data);
  }, []);

  useEffect(() => {
    loadTasks().catch(fail('Could not load tasks.'));
  }, [loadTasks, fail]);

  useEffect(() => {
    loadHabits().catch(fail('Could not load habits.'));
    loadChallenges().catch(fail('Could not load challenges.'));
    loadGoals().catch(fail('Could not load goals.'));
  }, [loadHabits, loadChallenges, loadGoals, fail]);

  const run = async (action: () => Promise<unknown>, reload: () => Promise<void>, message: string) => {
    setError('');
    try {
      await action();
      await reload();
      return true;
    } catch (err) {
      fail(message)(err);
      return false;
    }
  };

  const toggleHabit = (habit: TrackedHabit) =>
    run(
      () => scorecardApi.logScorecard({
        habitId: habit.id,
        logDate: fromKey(date).toISOString(),
        completionStatus: habit.done.has(date) ? 'Skipped' : 'Completed',
      }),
      loadHabits,
      'Could not save the habit.',
    );

  const openTasks: Record<string, number> = {};
  tasks.filter((t) => !t.isDone).forEach((t) => { openTasks[t.date] = (openTasks[t.date] ?? 0) + 1; });

  const isFuture = date > today;
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(date), i));
  const daily = habits.filter((h) => h.frequency === 'Daily');
  const isPlanned = (h: Habit) => plannedDays(h).includes(weekdayIndex(date));
  const weekly = habits.filter((h) => h.frequency === 'Weekly').sort((a, b) => Number(isPlanned(b)) - Number(isPlanned(a)));
  const activeGoals = goals.filter((g) => g.status === 'Active' && (!g.targetDate || new Date(g.targetDate).getUTCFullYear() === fromKey(date).getFullYear()));
  const running = challenges
    .map((c) => ({ c, p: challengeProgress(c, today) }))
    .filter(({ c, p }) => !c.abandonedOn && date >= c.startDate && date <= p.end);

  // Habits that belong to this day: every daily one, and weekly ones planned for it or already done.
  const byTime = (a: Habit, b: Habit) => (a.reminderMinutes ?? 1440) - (b.reminderMinutes ?? 1440);
  const dueHabits = [...daily, ...weekly.filter((h) => isPlanned(h) || h.done.has(date))].sort(byTime);
  const otherHabits = weekly.filter((h) => !dueHabits.includes(h));
  const dayTasks = tasks.filter((t) => t.date === date);
  const total = dayTasks.length + dueHabits.length + running.length;
  const completed = dayTasks.filter((t) => t.isDone).length + dueHabits.filter((h) => h.done.has(date)).length
    + running.filter(({ p }) => p.doneSet.has(date)).length;

  const habitRow = (h: TrackedHabit) => {
    const count = week.filter((d) => h.done.has(d)).length;
    const target = weeklyTarget(h);
    const streak = habitProgress(h, today);
    return (
      <div key={h.id} className="flex items-center gap-3 pt-3">
        <CheckButton checked={h.done.has(date)} disabled={isFuture} label={h.name} onClick={() => toggleHabit(h)} />
        <span className={`min-w-0 flex-1 truncate ${h.done.has(date) ? 'text-muted line-through' : ''}`}>{h.name}</span>
        {streak.current >= 2 && <span className="text-sm text-accent" title={`Streak: ${streak.current} ${streak.unit}`}>🔥 {streak.current}</span>}
        {h.reminderMinutes != null && <span className="text-sm text-muted">{toTime(h.reminderMinutes)}</span>}
        {h.frequency === 'Weekly' && <span className={`text-sm ${target && count >= target ? 'font-semibold text-accent' : 'text-muted'}`}>{count}{target ? `/${target}` : ''} wk</span>}
      </div>
    );
  };

  return (
    <div className="page">
      <div>
        <p className="eyebrow">{date === today ? 'Today' : 'Selected day'}</p>
        <h1 className="page-title mt-1">{fromKey(date).toLocaleDateString('default', { weekday: 'long', month: 'long', day: 'numeric' })}</h1>
        {total > 0 && (
          <div className="mt-3">
            <p className="text-sm text-muted">{completed === total ? 'Everything done.' : `${completed} of ${total} done`}</p>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-valuenow={completed} aria-valuemin={0} aria-valuemax={total}>
              <div className="h-full bg-accent transition-all" style={{ width: `${(completed / total) * 100}%` }} />
            </div>
          </div>
        )}
      </div>
      {error && <p role="alert" className="rounded-xl border border-danger px-3 py-2 text-sm text-danger">{error}</p>}

      <WeekStrip selected={date} today={today} openTasks={openTasks} expanded={showMonth} onToggle={() => { setShowMonth(!showMonth); setMonth(date.slice(0, 7)); }} onSelect={(d) => { setDate(d); setMonth(d.slice(0, 7)); }} />
      {showMonth && <MonthCalendar selected={date} today={today} openTasks={openTasks} onSelect={(d) => { setDate(d); setShowMonth(false); }} onMonthChange={setMonth} />}

      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <TaskList
            date={date}
            today={today}
            tasks={tasks.filter((t) => t.date === date)}
            overdue={overdue}
            onAdd={(title, repeat) => run(() => taskApi.create({ date, title, repeat, isDone: false }), loadTasks, 'Could not add the task.')}
            onChange={(task) => run(() => taskApi.update(task, today), loadTasks, 'Could not update the task.')}
            onMoveAll={() => run(async () => {
              try {
                for (const task of overdue) await taskApi.update({ ...task, date: today }, today);
              } catch (err) {
                await loadTasks(); // show whatever did move
                throw err;
              }
            }, loadTasks, 'Could not move every task.')}
            onRemove={(task) => run(() => taskApi.remove(task.id), loadTasks, 'Could not delete the task.')}
          />

          <section className="card">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Habits</h2>
              <Link to="/monthly" className="text-sm text-accent">Manage</Link>
            </div>
            {dueHabits.map(habitRow)}
            {dueHabits.length === 0 && <p className="pt-3 text-sm text-muted">No habits for this day.</p>}
            {otherHabits.length > 0 && (
              <details className="pt-3">
                <summary className="cursor-pointer text-sm text-muted">Not planned for this day ({otherHabits.length})</summary>
                {otherHabits.map(habitRow)}
              </details>
            )}
          </section>

          {running.length > 0 && (
            <section className="card">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Challenges</h2>
                <Link to="/challenges" className="text-sm text-accent">View all</Link>
              </div>
              {running.map(({ c, p }) => (
                <div key={c.id} className="flex items-center gap-3 pt-3">
                  <CheckButton checked={p.doneSet.has(date)} disabled={isFuture} label={c.name} onClick={() => run(() => challengeApi.setCheckin(c.id, date, !p.doneSet.has(date)), loadChallenges, 'Could not save the check-in.')} />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="text-sm text-muted">{p.done} / {c.targetDays} days</span>
                </div>
              ))}
            </section>
          )}
        </div>

        <div className="space-y-4 lg:col-span-5">
          <JournalEditor key={date} dateKey={date} />
          {activeGoals.length > 0 && (
            <details className="card">
              <summary className="cursor-pointer font-semibold">Goals for {fromKey(date).getFullYear()} ({activeGoals.length})</summary>
              {activeGoals.map((goal) => (
                <div key={goal.id} className="pt-3">
                  <p className="break-words font-medium">{goal.title}</p>
                  <p className="text-sm text-muted">
                    {habits.filter((h) => h.goalId === goal.id).map((h) => `${h.name} ${week.filter((d) => h.done.has(d)).length}${h.frequency === 'Daily' ? '/7' : weeklyTarget(h) ? `/${weeklyTarget(h)}` : ''}`).join(' · ') || 'No habits linked yet'}
                  </p>
                </div>
              ))}
              <Link to="/goals" className="mt-3 block text-sm text-accent">Manage</Link>
            </details>
          )}
        </div>
      </div>
    </div>
  );
};
