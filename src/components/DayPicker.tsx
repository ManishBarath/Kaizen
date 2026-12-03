import { WEEKDAYS } from '../utils';

export const DayPicker = ({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) => (
  <div className="flex gap-1" role="group" aria-label="Days of the week">
    {WEEKDAYS.map((day, i) => {
      const on = value.includes(i);
      return (
        <button
          key={day}
          type="button"
          aria-pressed={on}
          onClick={() => onChange(on ? value.filter((d) => d !== i) : [...value, i].sort())}
          className={`h-10 min-w-0 flex-1 rounded-lg border text-xs font-medium sm:w-12 sm:flex-none ${on ? 'border-accent bg-accent text-accent-ink' : 'border-line text-muted hover:border-accent'}`}
        >
          {day}
        </button>
      );
    })}
  </div>
);
