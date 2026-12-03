import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { WEEKDAYS, addDays, fromKey, weekStart } from '../utils';

export const WeekStrip = ({ selected, today, openTasks, expanded, onToggle, onSelect }: {
  selected: string;
  today: string;
  openTasks: Record<string, number>;
  expanded: boolean;
  onToggle: () => void;
  onSelect: (date: string) => void;
}) => (
  <div className="card !p-3">
    <div className="flex items-center justify-between">
      <button className="icon-btn" onClick={() => onSelect(addDays(selected, -7))} aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></button>
      <div className="flex gap-2">
        {selected !== today && <button className="btn px-2 py-1 text-xs" onClick={() => onSelect(today)}>Back to today</button>}
        <button className="btn px-2 py-1 text-xs" onClick={onToggle} aria-expanded={expanded}><CalendarDays className="h-4 w-4" />{expanded ? 'Hide month' : 'Month'}</button>
      </div>
      <button className="icon-btn" onClick={() => onSelect(addDays(selected, 7))} aria-label="Next week"><ChevronRight className="h-4 w-4" /></button>
    </div>
    <div className="mt-2 grid grid-cols-7 gap-1">
      {Array.from({ length: 7 }, (_, i) => addDays(weekStart(selected), i)).map((day, i) => (
        <button
          key={day}
          onClick={() => onSelect(day)}
          aria-label={`Show ${day}`}
          aria-pressed={day === selected}
          className={`flex h-14 flex-col items-center justify-center rounded-xl text-xs ${day === selected ? 'bg-accent font-semibold text-accent-ink' : day === today ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-subtle'}`}
        >
          <span>{WEEKDAYS[i]}</span>
          <span className="text-sm">{fromKey(day).getDate()}</span>
          <span className={`h-1 w-1 rounded-full ${openTasks[day] ? 'bg-current' : ''}`} />
        </button>
      ))}
    </div>
  </div>
);
