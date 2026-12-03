import { useState } from 'react';
import { JournalEditor } from '../components/JournalEditor';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const DailyJournal = () => {
  const [selectedDate, setSelectedDate] = useState(new Date());

  // Format date to YYYY-MM-DD for storage keys
  const formatDateKey = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const navigateDay = (direction: 'prev' | 'next') => {
    const newDate = new Date(selectedDate);
    newDate.setDate(selectedDate.getDate() + (direction === 'next' ? 1 : -1));
    setSelectedDate(newDate);
  };

  // Calendar Helpers
  const currentMonth = selectedDate.getMonth();
  const currentYear = selectedDate.getFullYear();
  const daysInMonthCount = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  const startOffset = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1; // Mon = 0
  const calendarDays = Array.from({ length: 42 }, (_, i) => {
    const day = i - startOffset + 1;
    if (day > 0 && day <= daysInMonthCount) return day;
    return null;
  });

  const weekDayNames = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  const todayDate = new Date();

  return (
    <div className="page">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Journal</p>
          <h1 className="page-title mt-1">{selectedDate.toLocaleDateString('default', { weekday: 'long', month: 'long', day: 'numeric' })}</h1>
        </div>
        <div className="flex items-center gap-1">
          <button className="btn" onClick={() => navigateDay('prev')} aria-label="Previous day"><ChevronLeft className="h-4 w-4" /></button>
          <button className="btn" onClick={() => setSelectedDate(new Date())}>Today</button>
          <button className="btn" onClick={() => navigateDay('next')} aria-label="Next day"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="order-2 card self-start lg:order-1 lg:col-span-4">
          <h2 className="font-semibold">{selectedDate.toLocaleDateString('default', { month: 'long', year: 'numeric' })}</h2>
          <div className="mt-4 grid grid-cols-7 gap-1 text-center">
            {weekDayNames.map((day, i) => <div key={i} className="eyebrow pb-1">{day}</div>)}
            {calendarDays.map((day, i) => {
              if (!day) return <div key={i} className="h-9" />;
              const isSelected = day === selectedDate.getDate();
              const isToday = day === todayDate.getDate() && currentMonth === todayDate.getMonth() && currentYear === todayDate.getFullYear();
              return (
                <button
                  key={i}
                  onClick={() => setSelectedDate(new Date(currentYear, currentMonth, day))}
                  aria-pressed={isSelected}
                  className={`h-9 rounded-lg text-sm ${isSelected ? 'bg-accent font-semibold text-accent-ink' : isToday ? 'bg-accent-soft text-accent' : 'hover:bg-subtle'}`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
        <div className="order-1 lg:order-2 lg:col-span-8">
          <JournalEditor key={formatDateKey(selectedDate)} dateKey={formatDateKey(selectedDate)} />
        </div>
      </div>
    </div>
  );
};
