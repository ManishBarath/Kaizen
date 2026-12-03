import { useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { CheckButton } from './CheckButton';
import type { Task } from '../types';
import { addDays } from '../utils';

export const TaskList = ({ date, today, tasks, overdue, onAdd, onChange, onRemove }: {
  date: string;
  today: string;
  tasks: Task[];
  overdue: Task[];
  onAdd: (title: string) => Promise<boolean>;
  onChange: (task: Task) => void;
  onRemove: (task: Task) => void;
}) => {
  const [title, setTitle] = useState('');
  const done = tasks.filter((t) => t.isDone).length;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = title.trim();
    if (!value) return;
    setTitle('');
    if (!(await onAdd(value))) setTitle(value);
  };

  return (
    <section className="card">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Tasks</h2>
        <span className="text-sm text-muted">{done} / {tasks.length}</span>
      </div>
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} placeholder={date === today ? 'What do you want to do today?' : 'Plan something for this day'} aria-label="New task" className="field min-w-0 flex-1" />
        <button className="btn btn-primary" type="submit" aria-label="Add task"><Plus className="h-4 w-4" /></button>
      </form>
      <ul className="mt-2">
        {tasks.map((task) => (
          <li key={task.id} className="flex items-center gap-3 border-t border-line py-2 first:border-t-0">
            <CheckButton checked={task.isDone} label={`Done: ${task.title}`} onClick={() => onChange({ ...task, isDone: !task.isDone })} />
            <span className={`min-w-0 flex-1 break-words ${task.isDone ? 'text-muted line-through' : ''}`}>{task.title}</span>
            {!task.isDone && (
              <button className="icon-btn" onClick={() => onChange({ ...task, date: date < today ? today : nextDay(date) })} aria-label={date < today ? 'Move to today' : 'Move to next day'} title={date < today ? 'Move to today' : 'Move to next day'}>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <button className="icon-btn hover:text-danger" onClick={() => onRemove(task)} aria-label={`Delete ${task.title}`}><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
      {tasks.length === 0 && <p className="py-4 text-center text-sm text-muted">Nothing planned yet.</p>}
      {date === today && overdue.length > 0 && (
        <div className="mt-3 rounded-xl bg-subtle p-3">
          <p className="eyebrow">Unfinished from earlier</p>
          {overdue.map((task) => (
            <div key={task.id} className="flex items-center gap-2 pt-2 text-sm">
              <span className="min-w-0 flex-1 break-words">{task.title}</span>
              <button className="btn px-2 py-1 text-xs" onClick={() => onChange({ ...task, date: today })}>Move to today</button>
              <button className="icon-btn hover:text-danger" onClick={() => onRemove(task)} aria-label={`Delete ${task.title}`}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

const nextDay = (key: string) => addDays(key, 1);
