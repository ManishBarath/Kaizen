import { useState } from 'react';
import { AlarmClock } from 'lucide-react';
import { habitReminderApi } from '../api/client';
import type { Habit } from '../types';
import { fromTime, toTime } from '../utils';

// The time at which the mobile app reminds you of a habit.
export const HabitTime = ({ habit, onSaved }: { habit: Habit; onSaved: () => unknown }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = toTime(habit.reminderMinutes);

  const save = async (time: string) => {
    setSaving(true);
    setFailed(false);
    try {
      await habitReminderApi.set(habit.id, fromTime(time));
      await onSaved();
      setDraft(null);
    } catch (err) {
      console.error(err);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  if (draft === null) {
    return (
      <button type="button" className={`icon-btn gap-1 p-1 text-xs ${current ? 'text-accent' : ''}`} onClick={() => setDraft(current)} aria-label={`Reminder time for ${habit.name}`} title="Reminder time (phone app)">
        <AlarmClock className="h-4 w-4" />{current}
      </button>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-1">
      <input type="time" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={`Time for ${habit.name}`} className="field px-2 py-1 text-xs" />
      <button type="button" className="btn px-2 py-1 text-xs" disabled={saving || !draft} onClick={() => save(draft)}>Set</button>
      {current && <button type="button" className="btn px-2 py-1 text-xs" disabled={saving} onClick={() => save('')}>Remove</button>}
      <button type="button" className="btn px-2 py-1 text-xs" onClick={() => setDraft(null)}>Cancel</button>
      {failed && <span role="alert" className="text-xs text-danger">Not saved</span>}
    </span>
  );
};
