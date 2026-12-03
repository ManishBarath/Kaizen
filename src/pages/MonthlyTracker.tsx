import { useState, useEffect, useCallback } from 'react';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';
import { habitApi, scorecardApi } from '../api/client';
import { HabitTime } from '../components/HabitTime';
import { MonthNotes } from '../components/MonthNotes';
import { loadSetting, saveSetting } from '../settings';
import { fromTime } from '../utils';
import { Check, Loader2, Trash2, Plus, GripVertical } from 'lucide-react';
import type { Habit, ScorecardLog } from '../types';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

export type MonthlyHabitData = Habit & {
  logs: Record<string, ScorecardLog>;
  goalForMonth: number;
  completedThisMonth: number;
};

const CircularProgress = ({ percentage }: { percentage: number }) => (
  <div className="relative flex h-16 w-16 items-center justify-center">
    <svg className="h-full w-full -rotate-90">
      <circle cx="32" cy="32" r="28" strokeWidth="6" className="fill-transparent stroke-subtle" />
      <circle cx="32" cy="32" r="28" strokeWidth="6" strokeLinecap="round" strokeDasharray="175.9" strokeDashoffset={175.9 - (percentage / 100) * 175.9} className="fill-transparent stroke-accent transition-all duration-700" />
    </svg>
    <span className="absolute text-sm font-semibold">{percentage}%</span>
  </div>
);

function SortableHabitRow({ habit, displayedDays, getWeekData, isCurrentMonthYear, viewMode, handleToggleLog, handleDeleteHabit, reload }: any) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: habit.id });
  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 100 : 'auto',
    position: 'relative'
  };

  return (
    <tr ref={setNodeRef} style={style} className={`group border-t border-line ${isDragging ? 'bg-subtle shadow-lg' : ''}`}>
      <td className="sticky left-0 z-10 border-r border-line bg-surface px-2 py-2 font-medium sm:px-4">
        <div className="flex w-36 items-center justify-between gap-1 sm:w-44">
          <div className="flex min-w-0 items-center gap-2">
            <div {...attributes} {...listeners} className="cursor-move touch-none text-muted" aria-label="Reorder habit">
              <GripVertical className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <span className="block truncate" title={habit.name}>{habit.name}</span>
              <div className="whitespace-normal"><HabitTime habit={habit} onSaved={reload} /></div>
            </div>
          </div>
          <button
            onClick={() => { if (window.confirm(`Delete "${habit.name}" and its history?`)) handleDeleteHabit(habit.id); }}
            className="icon-btn p-1 hover:text-danger md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
            aria-label="Delete habit"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </td>
      {displayedDays.map((day: number) => {
        const checked = habit.logs[day]?.completionStatus === 'Completed';
        const { isEndOfWeek } = getWeekData(day);
        const isToday = new Date().getDate() === day && isCurrentMonthYear;
        return (
          <td key={day} className={`px-0.5 py-1 text-center ${isEndOfWeek ? 'border-r border-line' : ''} ${isToday ? 'bg-accent-soft' : ''}`}>
            <button
              onClick={() => handleToggleLog(habit.id, day)}
              aria-label={`${habit.name}, day ${day}`}
              aria-pressed={checked}
              className={`inline-flex items-center justify-center rounded-md border transition ${viewMode === 'weekly' ? 'h-8 w-8' : 'h-5 w-5'} ${checked ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface hover:border-accent'}`}
            >
              {checked && <Check className="h-4 w-4" strokeWidth={3} />}
            </button>
          </td>
        );
      })}
      <td className="border-l border-line px-3 text-right text-xs text-muted">
        <span className="font-semibold text-ink">{habit.completedThisMonth}</span> / {habit.goalForMonth}
      </td>
    </tr>
  );
}

export const MonthlyTracker = () => {
  const [habitsData, setHabitsData] = useState<MonthlyHabitData[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Habit State
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitTime, setNewHabitTime] = useState('');

  // Month and Year State
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [viewMode, setViewMode] = useState<'monthly' | 'weekly'>(() => (window.innerWidth < 768 ? 'weekly' : 'monthly'));

  // Dynamic calculations based on state
  const daysInMonthCount = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysInMonth = Array.from({ length: daysInMonthCount }, (_, i) => i + 1);
  
  // Calculate real calendar weeks (Monday as first day of week)
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  const adjustedFirstDay = firstDayOfMonth === 0 ? 7 : firstDayOfMonth; // 1(Mon) - 7(Sun)
  
  const weeks: [string, number][] = [];
  let currentDay = 1;
  let weekNum = 1;
  
  const daysInFirstWeek = 8 - adjustedFirstDay; // If Wed(3), 8-3 = 5 days
  if (daysInFirstWeek > 0 && daysInFirstWeek <= 7) {
    weeks.push(['WEEK-1', daysInFirstWeek]);
    currentDay += daysInFirstWeek;
    weekNum++;
  }
  
  while (currentDay <= daysInMonthCount) {
    const remainingDays = daysInMonthCount - currentDay + 1;
    const span = remainingDays >= 7 ? 7 : remainingDays;
    weeks.push([`WEEK-${weekNum}`, span]);
    currentDay += span;
    weekNum++;
  }

  // Handle Weekly / Monthly bounds
  const today = new Date();
  const isCurrentMonthYear = today.getMonth() === currentMonth && today.getFullYear() === currentYear;
  
  let displayedDays = daysInMonth;
  
  if (viewMode === 'weekly') {
    const targetDay = isCurrentMonthYear ? today.getDate() : 1;
    let startDayIdx = 1;
    for (let i = 0; i < weeks.length; i++) {
      const span = weeks[i][1];
      if (targetDay >= startDayIdx && targetDay < startDayIdx + span) {
        displayedDays = Array.from({ length: span }, (_, j) => startDayIdx + j);
        break;
      }
      startDayIdx += span;
    }
  }

  const getWeekData = (day: number) => {
    let curr = 1;
    for (let i = 0; i < weeks.length; i++) {
      const span = weeks[i][1];
      if (day >= curr && day < curr + span) {
        return { weekIdx: Math.min(4, i), isEndOfWeek: day === curr + span - 1 };
      }
      curr += span;
    }
    return { weekIdx: 0, isEndOfWeek: false };
  };
  
  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setCurrentYear(Number(e.target.value));
  };

  const handleMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setCurrentMonth(Number(e.target.value));
  };

  const fetchData = useCallback(async () => {
    try {
      const { data: userHabits } = await habitApi.getUserHabits();
      const dailyHabits = userHabits.filter((h: Habit) => h.frequency === 'Daily');
      const enrichedHabits: MonthlyHabitData[] = [];
      
      // Fetch scorecard concurrently for all habits
      const logPromises = dailyHabits.map((h: Habit) => scorecardApi.getHabitScorecard(h.id));
      const logResponses = await Promise.all(logPromises);
      
      dailyHabits.forEach((habit: Habit, idx: number) => {
        const logsArray = logResponses[idx].data || [];
        const logsMap: Record<string, ScorecardLog> = {};
        let completedThisMonth = 0;
        
        logsArray.forEach((log: ScorecardLog) => {
          const logDate = new Date(log.logDate);
          if (logDate.getFullYear() === currentYear && logDate.getMonth() === currentMonth) {
            logsMap[logDate.getDate()] = log;
            if (log.completionStatus === 'Completed') completedThisMonth++;
          }
        });
        
        enrichedHabits.push({ ...habit, logs: logsMap, goalForMonth: daysInMonthCount, completedThisMonth });
      });

      try {
        // An older server has no shared settings yet, so fall back to this browser's order.
        const saved = await loadSetting('habitOrder', 'HABITS_ORDER').catch(() => localStorage.getItem('HABITS_ORDER') ?? '');
        const order: string[] = saved ? JSON.parse(saved) : [];
        const rank = (id: string) => (order.indexOf(id) === -1 ? order.length : order.indexOf(id));
        enrichedHabits.sort((a, b) => rank(a.id) - rank(b.id));
      } catch (e) {
        console.error('Failed to read habit order', e);
      }

      setHabitsData(enrichedHabits);
    } catch (error) {
      console.error('Failed to load monthly data:', error);
    } finally {
      setLoading(false);
    }
  }, [currentYear, currentMonth, daysInMonthCount]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleToggleLog = async (habitId: string, day: number) => {
    const dateStr = new Date(currentYear, currentMonth, day).toISOString();
    
    // Find current status
    const habit = habitsData.find(h => h.id === habitId);
    if (!habit) return;
    const currentLog = habit.logs[day];
    const newStatus = currentLog?.completionStatus === 'Completed' ? 'Failed' : 'Completed';
    
    // Optimistic UI updates
    setHabitsData(prev => prev.map(h => {
      if (h.id === habitId) {
        const logCopy = { ...h.logs };
        if (newStatus === 'Completed') {
          logCopy[day] = { id: 'temp', logDate: dateStr, completionStatus: 'Completed', metricValue: null, contextNotes: null };
          return { ...h, logs: logCopy, completedThisMonth: h.completedThisMonth + 1 };
        } else {
          logCopy[day] = { id: 'temp', logDate: dateStr, completionStatus: 'Failed', metricValue: null, contextNotes: null };
          return { ...h, logs: logCopy, completedThisMonth: h.completedThisMonth - 1 };
        }
      }
      return h;
    }));

    try {
      await scorecardApi.logScorecard({ habitId, logDate: dateStr, completionStatus: newStatus });
      // we can optionally re-fetch here if needed
    } catch (error) {
      console.error('Error saving scorecard:', error);
      void fetchData(); // Rollback on error
    }
  };

  // Generate chart data dynamic to month
  const handleAddNewHabit = async (e: React.FormEvent | React.KeyboardEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) return;

    try {
      await habitApi.createHabit({
        name: newHabitName,
        description: '',
        frequency: 'Daily',
        type: 'Positive',
        reminderMinutes: fromTime(newHabitTime)
      });
      setNewHabitName('');
      setNewHabitTime('');
      void fetchData(); // Refresh table
    } catch (error) {
      console.error('Failed to create new habit:', error);
    }
  };

  const handleDeleteHabit = async (habitId: string) => {
    try {
      await habitApi.deleteHabit(habitId);
      void fetchData(); // Refresh
    } catch (error) {
      console.error('Failed to delete habit:', error);
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setHabitsData((items) => {
        const oldIndex = items.findIndex(h => h.id === active.id);
        const newIndex = items.findIndex(h => h.id === over.id);
        const newItems = arrayMove(items, oldIndex, newIndex);
        saveSetting('habitOrder', JSON.stringify(newItems.map(h => h.id))).catch((e) => console.error('Failed to save habit order', e));
        return newItems;
      });
    }
  };

  const chartData = daysInMonth.map(day => {
    let completedCount = 0;
    habitsData.forEach(h => {
      if (h.logs[day]?.completionStatus === 'Completed') completedCount++;
    });
    return { name: day.toString(), completed: completedCount };
  });

  const totalGoals = habitsData.length * daysInMonthCount;
  const totalCompleted = habitsData.reduce((acc, h) => acc + h.completedThisMonth, 0);
  const overallScoreScore = totalGoals === 0 ? 0 : Math.round((totalCompleted / totalGoals) * 100);

  let currentStartDayForScore = 1;
  const weeklyScores = weeks.map(([name, span]) => {
    const weekDays = Number(span);
    const startDay = currentStartDayForScore;
    currentStartDayForScore += weekDays;

    if (habitsData.length === 0) return { name, score: 0 };

    let completedThisWeek = 0;
    for (let day = startDay; day < startDay + weekDays; day++) {
      habitsData.forEach(h => {
        if (h.logs[day]?.completionStatus === 'Completed') completedThisWeek++;
      });
    }

    const maxWeekGoals = habitsData.length * weekDays;
    return {
      name: String(name),
      score: Math.round((completedThisWeek / maxWeekGoals) * 100)
    };
  });

  if (loading) return (
    <div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-accent" /></div>
  );

  return (
    <div className="page">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Habits</p>
          <h1 className="page-title mt-1">Your month</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={currentMonth} onChange={handleMonthChange} className="field" aria-label="Month">
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i}>{new Date(2000, i, 1).toLocaleString('default', { month: 'long' })}</option>
            ))}
          </select>
          <select value={currentYear} onChange={handleYearChange} className="field" aria-label="Year">
            {Array.from({ length: 10 }, (_, i) => {
              const year = new Date().getFullYear() - 5 + i;
              return <option key={year} value={year}>{year}</option>;
            })}
          </select>
          <div className="flex rounded-xl bg-subtle p-1 text-sm font-medium">
            {(['weekly', 'monthly'] as const).map((mode) => (
              <button key={mode} onClick={() => setViewMode(mode)} aria-pressed={viewMode === mode} className={`rounded-lg px-3 py-1 capitalize ${viewMode === mode ? 'bg-surface shadow-sm' : 'text-muted'}`}>
                {mode === 'weekly' ? 'Week' : 'Month'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <div className="card lg:col-span-3">
          <p className="eyebrow">Daily completions</p>
          <div className="mt-3 h-28 text-accent">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                <Area type="monotone" dataKey="completed" stroke="currentColor" strokeWidth={2} fill="currentColor" fillOpacity={0.12} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card flex items-center justify-between lg:flex-col lg:justify-center lg:gap-3">
          <p className="eyebrow">Month score</p>
          <CircularProgress percentage={overallScoreScore} />
        </div>
      </div>

      <div className="card overflow-hidden !p-0">
        <form onSubmit={handleAddNewHabit} className="flex flex-wrap gap-2 border-b border-line p-3">
          <input value={newHabitName} onChange={(e) => setNewHabitName(e.target.value)} placeholder="Add a daily habit" aria-label="New habit name" className="field min-w-0 flex-1" />
          <input type="time" value={newHabitTime} onChange={(e) => setNewHabitTime(e.target.value)} aria-label="Reminder time (optional)" title="Reminder time for the phone app (optional)" className="field" />
          <button type="submit" className="btn btn-primary"><Plus className="h-4 w-4" />Add</button>
        </form>
        {habitsData.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-muted">No habits yet. Add your first one above.</p>
        ) : (
          <div className="overflow-x-auto">
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <table className="w-full whitespace-nowrap text-left text-sm">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-20 border-r border-line bg-surface px-4 py-2 eyebrow">Habit</th>
                    {displayedDays.map((day) => {
                      const isToday = new Date().getDate() === day && isCurrentMonthYear;
                      return (
                        <th key={day} className={`px-0.5 py-2 text-center text-xs font-medium ${getWeekData(day).isEndOfWeek ? 'border-r border-line' : ''} ${isToday ? 'bg-accent-soft text-accent' : 'text-muted'}`}>
                          {viewMode === 'weekly' && <span className="block text-[10px] uppercase">{new Date(currentYear, currentMonth, day).toLocaleString('default', { weekday: 'short' })}</span>}
                          {day}
                        </th>
                      );
                    })}
                    <th className="border-l border-line px-3 text-right eyebrow">Done</th>
                  </tr>
                </thead>
                <SortableContext items={habitsData.map(h => h.id)} strategy={verticalListSortingStrategy}>
                  <tbody>
                    {habitsData.map((habit) => (
                      <SortableHabitRow key={habit.id} habit={habit} displayedDays={displayedDays} getWeekData={getWeekData} isCurrentMonthYear={isCurrentMonthYear} viewMode={viewMode} handleToggleLog={handleToggleLog} handleDeleteHabit={handleDeleteHabit} reload={fetchData} />
                    ))}
                  </tbody>
                </SortableContext>
              </table>
            </DndContext>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <p className="eyebrow">Weekly scores</p>
          <div className="mt-4 flex flex-wrap justify-between gap-4">
            {weeklyScores.map((week) => (
              <div key={week.name} className="flex flex-col items-center gap-2">
                <CircularProgress percentage={week.score} />
                <span className="eyebrow">{week.name.replace('-', ' ')}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card flex min-h-48 flex-col">
          <MonthNotes key={`${currentYear}-${currentMonth}`} year={currentYear} month={currentMonth} />
        </div>
      </div>
    </div>
  );
};
