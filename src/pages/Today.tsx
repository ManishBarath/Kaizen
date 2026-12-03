import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { challengeApi, goalApi, scorecardApi, taskApi } from '../api/client';
import { ReminderButton } from '../components/ReminderButton';
import { loadTrackedHabits, type TrackedHabit } from '../habits';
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

  return (
    <div className="page">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">{date === today ? 'Today' : 'Selected day'}</p>
          <h1 className="page-title mt-1">{fromKey(date).toLocaleDateString('default', { weekday: 'long', month: 'long', day: 'numeric' })}</h1>
        </div>
        <ReminderButton />
      </div>
      {error && <p role="alert" className="rounded-xl border border-danger px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <MonthCalendar selected={date} today={today} openTasks={openTasks} onSelect={setDate} onMonthChange={setMonth} />
          <JournalEditor key={date} dateKey={date} />
        </div>

        <div className="order-first space-y-4 lg:order-none lg:col-span-7">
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
              <h2 className="font-semibold">Daily habits</h2>
              <Link to="/monthly" className="text-sm text-accent">Manage</Link>
            </div>
            {daily.map((h) => (
              <div key={h.id} className="flex items-center gap-3 pt-3">
                <CheckButton checked={h.done.has(date)} disabled={isFuture} label={h.name} onClick={() => toggleHabit(h)} />
                <span className="min-w-0 flex-1 truncate">{h.name}</span>
                {h.reminderMinutes != null && <span className="text-sm text-muted">{toTime(h.reminderMinutes)}</span>}
              </div>
            ))}
            {daily.length === 0 && <p className="pt-3 text-sm text-muted">No daily habits yet.</p>}
          </section>

          <section className="card">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Weekly plan</h2>
              <Link to="/weekly" className="text-sm text-accent">Manage</Link>
            </div>
            {weekly.map((h) => {
              const count = week.filter((d) => h.done.has(d)).length;
              const target = weeklyTarget(h);
              return (
                <div key={h.id} className="flex items-center gap-3 pt-3">
                  <CheckButton checked={h.done.has(date)} disabled={isFuture} label={h.name} onClick={() => toggleHabit(h)} />
                  <span className="min-w-0 flex-1 truncate">{h.name}</span>
                  {h.reminderMinutes != null && <span className="text-sm text-muted">{toTime(h.reminderMinutes)}</span>}
                  {isPlanned(h) && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">planned</span>}
                  <span className={`text-sm ${target && count >= target ? 'font-semibold text-accent' : 'text-muted'}`}>{count}{target ? ` / ${target}` : ''} this week</span>
                </div>
              );
            })}
            {weekly.length === 0 && <p className="pt-3 text-sm text-muted">Plan one such as "Running" on Mon, Wed and Fri.</p>}
          </section>

          <section className="card">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Goals for {fromKey(date).getFullYear()}</h2>
              <Link to="/goals" className="text-sm text-accent">Manage</Link>
            </div>
            {activeGoals.map((goal) => (
              <div key={goal.id} className="pt-3">
                <p className="break-words font-medium">{goal.title}</p>
                <p className="text-sm text-muted">
                  {habits.filter((h) => h.goalId === goal.id).map((h) => `${h.name} ${week.filter((d) => h.done.has(d)).length}${h.frequency === 'Daily' ? '/7' : weeklyTarget(h) ? `/${weeklyTarget(h)}` : ''}`).join(' · ') || 'No habits linked yet'}
                </p>
              </div>
            ))}
            {activeGoals.length === 0 && <p className="pt-3 text-sm text-muted">No active goals for this year.</p>}
          </section>

          <section className="card">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Active challenges</h2>
              <Link to="/challenges" className="text-sm text-accent">View all</Link>
            </div>
            {running.map(({ c, p }) => (
              <div key={c.id} className="flex items-center gap-3 pt-3">
                <CheckButton checked={p.doneSet.has(date)} disabled={isFuture} label={c.name} onClick={() => run(() => challengeApi.setCheckin(c.id, date, !p.doneSet.has(date)), loadChallenges, 'Could not save the check-in.')} />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                <span className="text-sm text-muted">{p.done} / {c.targetDays} days</span>
              </div>
            ))}
            {running.length === 0 && <p className="pt-3 text-sm text-muted">No challenge running on this day.</p>}
          </section>
        </div>
      </div>
    </div>
  );
};
