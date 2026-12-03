import { X } from 'lucide-react';
import type { Goal, Habit } from '../types';

export const GoalHabits = ({ goal, habits, busy, onLink }: {
  goal: Goal;
  habits: Habit[];
  busy: boolean;
  onLink: (habitId: string, goalId: string | null) => void;
}) => {
  const linked = habits.filter((h) => h.goalId === goal.id);
  const free = habits.filter((h) => !h.goalId);

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 pl-10">
      {linked.map((habit) => (
        <span key={habit.id} className="inline-flex items-center gap-1 rounded-full bg-accent-soft py-1 pl-3 pr-1 text-xs font-medium text-accent">
          {habit.name}
          <button disabled={busy} onClick={() => onLink(habit.id, null)} aria-label={`Unlink ${habit.name}`} className="rounded-full p-0.5"><X className="h-3 w-3" /></button>
        </span>
      ))}
      {free.length > 0 && (
        <select value="" disabled={busy} onChange={(e) => onLink(e.target.value, goal.id)} aria-label={`Link a habit to ${goal.title}`} className="field max-w-full py-1 text-xs">
          <option value="" disabled>+ Link habit</option>
          {free.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </select>
      )}
      {habits.length === 0 && <span className="text-xs text-muted">Add habits to link them here.</span>}
    </div>
  );
};
