import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Check, Calendar, Trash2, Loader2, Plus } from 'lucide-react';
import { habitApi, scorecardApi } from '../api/client';
import type { Habit, ScorecardLog } from '../types';

type WeeklyRow = {
  id: string;
  action: string;
  logs: Record<number, ScorecardLog>;
  goal: string;
  isBackend: boolean;
};

export const GoalsTracker = () => {
  const [rows, setRows] = useState<WeeklyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const rowsRef = useRef<WeeklyRow[]>([]);
  // Saves for one row run in order, so a second blur cannot create a duplicate habit.
  const saveChains = useRef(new Map<string, Promise<string | null>>());
  const serverIds = useRef(new Map<string, string>());
  const days = ['MON', 'TUES', 'WED', 'THUR', 'FRI', 'SAT', 'SUN'];

  // Current week calculation (Start = Monday, End = Sunday)
  const { startOfWeek, endOfWeek } = useMemo(() => {
    const currentTempDate = new Date();
    const dayOfWeek = currentTempDate.getDay() === 0 ? 7 : currentTempDate.getDay();
    const start = new Date(currentTempDate);
    start.setDate(currentTempDate.getDate() - dayOfWeek + 1);
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    
    return {
      startOfWeek: start,
      endOfWeek: end
    };
  }, []);

  const getDateForDayIndex = (index: number) => {
    const d = new Date(startOfWeek);
    d.setDate(d.getDate() + index);
    return d;
  };

  const fetchData = useCallback(async () => {
    try {
      const { data: userHabits } = await habitApi.getUserHabits();
      const weeklyHabits = userHabits.filter((h: Habit) => h.frequency === 'Weekly');

      const logPromises = weeklyHabits.map((h: Habit) => scorecardApi.getHabitScorecard(h.id));
      const logResponses = await Promise.all(logPromises);

      const enrichedRows: WeeklyRow[] = weeklyHabits.map((habit: Habit, idx: number) => {
        const logsArray = logResponses[idx].data || [];
        const logsMap: Record<number, ScorecardLog> = {};
        
        logsArray.forEach((log: ScorecardLog) => {
          const logDate = new Date(log.logDate);
          logDate.setHours(0,0,0,0);
          
          // Check if this log belongs to the current week
          if (logDate >= startOfWeek && logDate <= endOfWeek) {
            // Find what day index (0-6)
            const dayDiff = Math.floor((logDate.getTime() - startOfWeek.getTime()) / (1000 * 60 * 60 * 24));
            if (dayDiff >= 0 && dayDiff <= 6) {
              logsMap[dayDiff] = log;
            }
          }
        });

        // Simple hack: we store the numeric goal in Description as "Goal:5"
        let parsedGoal = '';
        if (habit.description?.startsWith('Goal:')) {
          parsedGoal = habit.description.replace('Goal:', '');
        }

        return {
          id: habit.id,
          action: habit.name,
          logs: logsMap,
          goal: parsedGoal,
          isBackend: true
        };
      });

      // Maintain at least 5 empty rows if none exist
      if (enrichedRows.length < 5) {
        const emptyRows = Array.from({ length: 5 - enrichedRows.length }, (_, i) => ({
          id: `temp-${Date.now()}-${i}`,
          action: '',
          logs: {},
          goal: '',
          isBackend: false
        }));
        setRows([...enrichedRows, ...emptyRows]);
      } else {
        setRows(enrichedRows);
      }
    } catch (error) {
      console.error('Failed to fetch weekly goals:', error);
    } finally {
      setLoading(false);
    }
  }, [startOfWeek, endOfWeek]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  const handleActionChange = (id: string, value: string) => {
    setRows(prev => prev.map(row => row.id === id ? { ...row, action: value } : row));
  };

  const handleGoalChange = (id: string, value: string) => {
    setRows(prev => prev.map(row => row.id === id ? { ...row, goal: value } : row));
  };

  const serverIdOf = (row: WeeklyRow) => (row.isBackend ? row.id : serverIds.current.get(row.id) ?? null);

  // The row keeps its local id after creation (so inputs keep focus); the server id is tracked separately.
  const persistRow = async (id: string) => {
    const row = rowsRef.current.find(r => r.id === id);
    if (!row) return null;
    const serverId = serverIdOf(row);
    if (!row.action.trim()) return serverId;

    const fields = { name: row.action.trim(), description: row.goal ? `Goal:${row.goal}` : '' };
    try {
      setIsSaving(true);
      if (serverId) {
        await habitApi.updateHabit(serverId, { id: serverId, ...fields });
        return serverId;
      }
      const res = await habitApi.createHabit({ ...fields, frequency: 'Weekly', type: 'Positive' });
      serverIds.current.set(id, res.data.id);
      return res.data.id as string;
    } catch (error) {
      console.error('Failed to create/update habit:', error);
      return serverId;
    } finally {
      setIsSaving(false);
    }
  };

  const saveRow = (id: string) => {
    const next = (saveChains.current.get(id) ?? Promise.resolve(null)).then(() => persistRow(id));
    saveChains.current.set(id, next);
    return next;
  };

  const handleDeleteRow = async (id: string) => {
    await saveChains.current.get(id);
    const row = rowsRef.current.find(r => r.id === id);
    const serverId = row && serverIdOf(row);
    if (serverId) {
      try {
        await habitApi.deleteHabit(serverId);
      } catch (error) {
        console.error('Failed to delete backend habit:', error);
        return;
      }
    }
    setRows(prev => prev.filter(r => r.id !== id));
  };

  const handleToggleDaily = async (rowId: string, dayIndex: number) => {
    const row = rowsRef.current.find(r => r.id === rowId);
    if (!row) return;

    const habitId = serverIdOf(row) ?? await saveRow(rowId);
    if (!habitId) return; // Cannot check an empty unsaved row

    const existingLog = row.logs[dayIndex];
    const newStatus = existingLog?.completionStatus === 'Completed' ? 'Skipped' : 'Completed';
    const setLog = (log: ScorecardLog | undefined) => setRows(prev => prev.map(r => {
      if (r.id !== rowId) return r;
      const logs = { ...r.logs };
      if (log) logs[dayIndex] = log;
      else delete logs[dayIndex];
      return { ...r, logs };
    }));

    // Optimistic update
    setLog({ ...existingLog, completionStatus: newStatus } as ScorecardLog);

    try {
      await scorecardApi.logScorecard({
        habitId,
        logDate: getDateForDayIndex(dayIndex).toISOString(),
        completionStatus: newStatus
      });
    } catch (error) {
      console.error('Failed to toggle:', error);
      setLog(existingLog);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      // If we are on the last row and it's not empty, add a new row
      if (index === rows.length - 1 && rows[index].action.trim() !== '') {
        const newId = `temp-${Date.now()}`;
        setRows([...rows, { id: newId, action: '', logs: {}, goal: '', isBackend: false }]);
        
        setTimeout(() => {
          const nextInput = document.getElementById(`action-input-${newId}`);
          if (nextInput) nextInput.focus();
        }, 0);
      } else if (index < rows.length - 1) {
        const nextInput = document.getElementById(`action-input-${rows[index + 1].id}`);
        if (nextInput) nextInput.focus();
      }
    }
  };

  if (loading) {
    return <div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-accent" /></div>;
  }

  const totalAchieved = rows.reduce((acc, row) => acc + Object.values(row.logs).filter(l => l.completionStatus === 'Completed').length, 0);
  const totalGoal = rows.reduce((acc, row) => acc + (parseInt(row.goal) || 0), 0);

  return (
    <div className="page">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Times per week</p>
          <h1 className="page-title mt-1">This week</h1>
        </div>
        <p className="flex items-center gap-2 text-sm text-muted">
          <Calendar className="h-4 w-4" />
          {startOfWeek.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – {endOfWeek.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </p>
      </div>

      <div className="card overflow-x-auto !p-0">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              <th className="eyebrow sticky left-0 z-10 bg-surface px-4 py-3">Action</th>
              {days.map(day => <th key={day} className="eyebrow px-1 text-center">{day.slice(0, 3)}</th>)}
              <th className="eyebrow px-2 text-center">Done</th>
              <th className="eyebrow px-2 text-center">Target</th>
              <th className="eyebrow px-2 text-center">Net</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const achieved = Object.values(row.logs).filter(l => l.completionStatus === 'Completed').length;
              const goal = parseInt(row.goal) || 0;
              const net = goal > 0 ? achieved - goal : 0;

              return (
                <tr key={row.id} className="group border-t border-line">
                  <td className="sticky left-0 z-10 min-w-40 border-r border-line bg-surface sm:min-w-52">
                    <input
                      id={`action-input-${row.id}`}
                      type="text"
                      placeholder="e.g. Running"
                      value={row.action}
                      onChange={(e) => handleActionChange(row.id, e.target.value)}
                      onBlur={() => void saveRow(row.id)}
                      onKeyDown={(e) => handleKeyDown(e, index)}
                      className="h-12 w-full bg-transparent pl-4 pr-10 outline-none placeholder:text-muted focus:bg-subtle"
                    />
                    <button
                      onClick={() => { if (!row.isBackend || window.confirm(`Delete "${row.action}" and its history?`)) handleDeleteRow(row.id); }}
                      className="icon-btn absolute right-1 top-2 p-1.5 hover:text-danger md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                      aria-label="Delete action"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                  {days.map((day, i) => {
                    const checked = row.logs[i]?.completionStatus === 'Completed';
                    return (
                      <td key={day} className="px-1 text-center">
                        <button
                          onClick={() => handleToggleDaily(row.id, i)}
                          aria-label={`${row.action || 'Action'}, ${day}`}
                          aria-pressed={checked}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-md border ${checked ? 'border-accent bg-accent text-accent-ink' : 'border-line hover:border-accent'}`}
                        >
                          {checked && <Check className="h-4 w-4" strokeWidth={3} />}
                        </button>
                      </td>
                    );
                  })}
                  <td className="text-center font-semibold">{achieved}</td>
                  <td>
                    <input type="text" inputMode="numeric" value={row.goal} onChange={(e) => handleGoalChange(row.id, e.target.value)} onBlur={() => void saveRow(row.id)} placeholder="-" aria-label="Times per week" className="h-12 w-14 bg-transparent text-center outline-none focus:bg-subtle" />
                  </td>
                  <td className={`px-2 text-center font-semibold ${net > 0 ? 'text-accent' : net < 0 ? 'text-danger' : 'text-muted'}`}>{net > 0 ? `+${net}` : net}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button onClick={() => setRows([...rows, { id: `temp-${Date.now()}`, action: '', logs: {}, goal: '', isBackend: false }])} className="btn">
          <Plus className="h-4 w-4" />Add row
        </button>
        <p className="flex items-center gap-4 text-sm text-muted">
          {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Done {totalAchieved}</span>
          <span>Goal {totalGoal}</span>
          <span>Net {totalAchieved - totalGoal}</span>
        </p>
      </div>
    </div>
  );
};
