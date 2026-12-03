import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, fromKey, toKey, weekStart } from '../utils';

export const monthGrid = (month: string) => {
  const start = weekStart(`${month}-01`);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
};

export const MonthCalendar = ({ selected, today, openTasks, onSelect, onMonthChange }: {
  selected: string;
  today: string;
  openTasks: Record<string, number>;
  onSelect: (date: string) => void;
  onMonthChange: (month: string) => void;
}) => {
  const [month, setMonth] = useState(selected.slice(0, 7));

  const show = (next: string) => {
    setMonth(next);
    onMonthChange(next);
  };
  const shift = (n: number) => {
    const d = fromKey(`${month}-01`);
    d.setMonth(d.getMonth() + n);
    show(toKey(d).slice(0, 7));
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{fromKey(`${month}-01`).toLocaleDateString('default', { month: 'long', year: 'numeric' })}</h2>
        <div className="flex items-center">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button>
          <button className="btn px-2 py-1 text-xs" onClick={() => { show(today.slice(0, 7)); onSelect(today); }}>Today</button>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Next month"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i} className="eyebrow pb-1">{d}</div>)}
        {monthGrid(month).map((key) => (
          <button
            key={key}
            onClick={() => onSelect(key)}
            aria-label={key}
            aria-pressed={key === selected}
            className={`flex h-10 flex-col items-center justify-center rounded-lg text-sm ${key === selected ? 'bg-accent font-semibold text-accent-ink' : key === today ? 'bg-accent-soft text-accent' : 'hover:bg-subtle'} ${key.startsWith(month) ? '' : 'opacity-40'}`}
          >
            {fromKey(key).getDate()}
            <span className={`h-1 w-1 rounded-full ${openTasks[key] ? 'bg-current' : ''}`} />
          </button>
        ))}
      </div>
    </div>
  );
};
