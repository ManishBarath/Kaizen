import { useState } from 'react';
import { ArrowRight, Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import { CheckButton } from './CheckButton';
import type { Task } from '../types';
import { addDays } from '../utils';

const REPEAT_OPTIONS = [
  ['', 'Once'],
  ['daily', 'Daily'],
  ['weekdays', 'Weekdays'],
  ['weekly', 'Weekly'],
];

const RepeatSelect = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Repeat" className="field">
    {REPEAT_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
  </select>
);

export const TaskList = ({ date, today, tasks, overdue, onAdd, onChange, onMoveAll, onRemove }: {
  date: string;
  today: string;
  tasks: Task[];
  overdue: Task[];
  onAdd: (title: string, repeat: string) => Promise<boolean>;
  onChange: (task: Task) => Promise<boolean>;
  onMoveAll: () => void;
  onRemove: (task: Task) => void;
}) => {
  const [title, setTitle] = useState('');
  const [repeat, setRepeat] = useState('');
  const [editing, setEditing] = useState<Task | null>(null);
  const done = tasks.filter((t) => t.isDone).length;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = title.trim();
    if (!value) return;
    setTitle('');
    if (await onAdd(value, repeat)) setRepeat('');
    else setTitle(value);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title.trim()) return;
    if (await onChange(editing)) setEditing(null);
  };

  const moveLabel = date < today ? 'Move to today' : 'Move to next day';

  return (
    <section className="card">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Tasks</h2>
        <span className="text-sm text-muted">{done} / {tasks.length}</span>
      </div>
      <form onSubmit={submit} className="mt-3 flex flex-wrap gap-2">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} placeholder={date === today ? 'What do you want to do today?' : 'Plan something for this day'} aria-label="New task" className="field min-w-48 flex-1" />
        <RepeatSelect value={repeat} onChange={setRepeat} />
        <button className="btn btn-primary" type="submit" aria-label="Add task"><Plus className="h-4 w-4" /></button>
      </form>
      <ul className="mt-2">
        {tasks.map((task) => (
          <li key={task.id} className="border-t border-line py-2 first:border-t-0">
            {editing?.id === task.id ? (
              <form onSubmit={saveEdit} className="flex flex-wrap gap-2">
                <input autoFocus value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null); }} maxLength={300} aria-label="Task title" className="field min-w-48 flex-1" />
                <RepeatSelect value={editing.repeat} onChange={(value) => setEditing({ ...editing, repeat: value })} />
                <button type="submit" className="btn btn-primary">Save</button>
                <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <CheckButton checked={task.isDone} label={`Done: ${task.title}`} onClick={() => void onChange({ ...task, isDone: !task.isDone })} />
                <span className={`min-w-0 flex-1 break-words pl-1 ${task.isDone ? 'text-muted line-through' : ''}`}>
                  {task.title}
                  {task.repeat && <Repeat className="ml-2 inline h-3.5 w-3.5 text-muted" aria-label={`Repeats ${task.repeat}`} />}
                </span>
                <button className="icon-btn p-1.5" onClick={() => setEditing({ ...task, repeat: task.repeat || '' })} aria-label={`Edit ${task.title}`}><Pencil className="h-4 w-4" /></button>
                {!task.isDone && (
                  <button className="icon-btn p-1.5" onClick={() => void onChange({ ...task, date: date < today ? today : addDays(date, 1) })} aria-label={moveLabel} title={moveLabel}><ArrowRight className="h-4 w-4" /></button>
                )}
                <button className="icon-btn p-1.5 hover:text-danger" onClick={() => onRemove(task)} aria-label={`Delete ${task.title}`}><Trash2 className="h-4 w-4" /></button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {tasks.length === 0 && <p className="py-4 text-center text-sm text-muted">Nothing planned yet.</p>}
      {date === today && overdue.length > 0 && (
        <div className="mt-3 rounded-xl bg-subtle p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="eyebrow">Unfinished from earlier</p>
            <button className="btn btn-primary px-2 py-1 text-xs" onClick={onMoveAll}>Move all to today</button>
          </div>
          {overdue.map((task) => (
            <div key={task.id} className="flex items-center gap-2 pt-2 text-sm">
              <span className="min-w-0 flex-1 break-words">{task.title}</span>
              <button className="btn px-2 py-1 text-xs" onClick={() => void onChange({ ...task, date: today })}>Move</button>
              <button className="icon-btn hover:text-danger" onClick={() => onRemove(task)} aria-label={`Delete ${task.title}`}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
