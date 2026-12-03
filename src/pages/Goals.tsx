import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { goalApi, habitApi, habitGoalApi } from '../api/client';
import { CheckButton } from '../components/CheckButton';
import { GoalHabits } from '../components/GoalHabits';
import type { Goal, Habit } from '../types';

const TERMS = [
  { id: 'ShortTerm', title: 'Short term' },
  { id: 'MidTerm', title: 'Mid term' },
  { id: 'LongTerm', title: 'Long term' },
];

// A goal belongs to the year of its target date. Noon UTC keeps the year stable in every timezone.
const yearEnd = (year: number) => `${year}-12-31T12:00:00Z`;
const goalYear = (goal: Goal) => (goal.targetDate ? new Date(goal.targetDate).getUTCFullYear() : new Date().getFullYear());

export const Goals = () => {
  const [year, setYear] = useState(new Date().getFullYear());
  const [goals, setGoals] = useState<Goal[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Goal | null>(null);

  const load = useCallback(async () => {
    const [goalList, habitList] = await Promise.all([goalApi.getUserGoals(), habitApi.getUserHabits()]);
    setGoals(goalList.data);
    setHabits(habitList.data);
  }, []);

  useEffect(() => {
    load().catch((err) => {
      console.error(err);
      setError('Could not load goals.');
    });
  }, [load]);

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

  const add = async (e: React.FormEvent, termType: string) => {
    e.preventDefault();
    const title = drafts[termType]?.trim();
    if (!title || busy) return;
    if (await run(() => goalApi.createGoal({ title, termType, targetDate: yearEnd(year) }))) {
      setDrafts((d) => ({ ...d, [termType]: '' }));
    }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title.trim()) return;
    if (await run(() => goalApi.updateGoal(editing))) setEditing(null);
  };

  const inYear = goals.filter((g) => goalYear(g) === year);
  const completed = inYear.filter((g) => g.status === 'Completed').length;

  return (
    <div className="page">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Goals</p>
          <h1 className="page-title mt-1">My {year}</h1>
          <p className="mt-1 text-sm text-muted">{completed} of {inYear.length} achieved</p>
        </div>
        <div className="flex items-center gap-1">
          <button className="btn" onClick={() => setYear(year - 1)} aria-label="Previous year"><ChevronLeft className="h-4 w-4" /></button>
          <span className="w-16 text-center font-semibold">{year}</span>
          <button className="btn" onClick={() => setYear(year + 1)} aria-label="Next year"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
      {error && <p role="alert" className="rounded-xl border border-danger px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        {TERMS.map((term) => (
          <section key={term.id} className="card">
            <h2 className="font-semibold">{term.title}</h2>
            <form onSubmit={(e) => add(e, term.id)} className="mt-3 flex gap-2">
              <input value={drafts[term.id] ?? ''} onChange={(e) => setDrafts((d) => ({ ...d, [term.id]: e.target.value }))} maxLength={200} placeholder="New goal" aria-label={`New ${term.title} goal`} className="field min-w-0 flex-1" />
              <button type="submit" disabled={busy} className="btn btn-primary" aria-label={`Add ${term.title} goal`}><Plus className="h-4 w-4" /></button>
            </form>
            {inYear.filter((g) => g.termType === term.id).map((goal) => (
              <div key={goal.id} className="mt-3 border-t border-line pt-3">
                {editing?.id === goal.id ? (
                  <form onSubmit={saveEdit} className="space-y-2">
                    <input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} maxLength={200} aria-label="Goal title" className="field block w-full" />
                    <textarea value={editing.motivationWhy ?? ''} onChange={(e) => setEditing({ ...editing, motivationWhy: e.target.value })} maxLength={1000} placeholder="Why does this matter to you?" aria-label="Why" className="field block w-full" rows={3} />
                    <div className="flex flex-wrap gap-2">
                      <select value={editing.termType} onChange={(e) => setEditing({ ...editing, termType: e.target.value })} aria-label="Term" className="field">
                        {TERMS.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                      </select>
                      <select value={goalYear(editing)} onChange={(e) => setEditing({ ...editing, targetDate: yearEnd(Number(e.target.value)) })} aria-label="Year" className="field">
                        {Array.from({ length: 12 }, (_, i) => goalYear(goal) - 1 + i).map((y) => <option key={y} value={y}>{y}</option>)}
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <button type="submit" disabled={busy} className="btn btn-primary">Save</button>
                      <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
                    </div>
                  </form>
                ) : (
                  <>
                  <div className="flex items-start gap-3">
                    <CheckButton checked={goal.status === 'Completed'} disabled={busy} label={`Achieved: ${goal.title}`} onClick={() => run(() => goalApi.updateGoal({ ...goal, status: goal.status === 'Completed' ? 'Active' : 'Completed' }))} />
                    <div className="min-w-0 flex-1">
                      <p className={`break-words font-medium ${goal.status === 'Completed' ? 'text-muted line-through' : ''}`}>{goal.title}</p>
                      {goal.motivationWhy && <p className="break-words text-sm text-muted">{goal.motivationWhy}</p>}
                    </div>
                    <button className="icon-btn p-1" onClick={() => setEditing(goal)} aria-label={`Edit ${goal.title}`}><Pencil className="h-4 w-4" /></button>
                    <button className="icon-btn p-1 hover:text-danger" disabled={busy} onClick={() => { if (window.confirm(`Delete "${goal.title}"?`)) void run(() => goalApi.deleteGoal(goal.id)); }} aria-label={`Delete ${goal.title}`}><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <GoalHabits goal={goal} habits={habits} busy={busy} onLink={(habitId, goalId) => run(() => habitGoalApi.set(habitId, goalId))} />
                  </>
                )}
              </div>
            ))}
            {inYear.every((g) => g.termType !== term.id) && <p className="mt-3 text-sm text-muted">No goals yet.</p>}
          </section>
        ))}
      </div>
    </div>
  );
};
