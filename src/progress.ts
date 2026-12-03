// Streaks and completion rates, worked out from the days a habit was done.
import type { TrackedHabit } from './habits';
import { addDays, plannedDays, weekStart, weekdayIndex, weeklyTarget } from './utils';

const daysOfWeek = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i));
const doneInWeek = (h: TrackedHabit, start: string) => daysOfWeek(start).filter((d) => h.done.has(d)).length;

export const habitProgress = (h: TrackedHabit, today: string) => {
    const daily = h.frequency === 'Daily';
    const planned = plannedDays(h);
    const target = weeklyTarget(h);
    // A weekly habit with a number of times but no fixed days is counted in weeks.
    const byWeek = !daily && planned.length === 0 && target > 0;
    const scheduled = (d: string) => daily || planned.includes(weekdayIndex(d));
    const first = [...h.done].sort()[0];
    let current = 0;
    let best = 0;

    if (first && byWeek) {
        for (let w = weekStart(first); w <= today; w = addDays(w, 7)) {
            if (doneInWeek(h, w) >= target) current++;
            else if (w !== weekStart(today)) current = 0; // the running week only breaks a streak once it is over
            best = Math.max(best, current);
        }
    } else if (first) {
        for (let d = first; d <= today; d = addDays(d, 1)) {
            if (!scheduled(d)) continue;
            if (h.done.has(d)) current++;
            else if (d !== today) current = 0;
            best = Math.max(best, current);
        }
    }

    // Habits are measured from the first time they were done.
    let rate: number | null = null;
    if (first) {
        let done = 0;
        let due = 0;
        const monthAgo = addDays(today, -29);
        for (let d = first > monthAgo ? first : monthAgo; d <= today; d = addDays(d, 1)) {
            if (byWeek) {
                due += target / 7;
                if (h.done.has(d)) done++;
            } else if (scheduled(d) && (d !== today || h.done.has(d))) {
                due++;
                if (h.done.has(d)) done++;
            }
        }
        if (due > 0) rate = Math.min(100, Math.round((done / Math.max(1, due)) * 100));
    }

    const weeks = Array.from({ length: 12 }, (_, i) => {
        const start = addDays(weekStart(today), (i - 11) * 7);
        const goal = daily ? daysOfWeek(start).filter((d) => d <= today).length : target;
        return { start, percent: goal ? Math.min(100, Math.round((doneInWeek(h, start) / goal) * 100)) : 0 };
    });

    return { current, best, unit: byWeek ? 'weeks' : 'days', rate, weeks };
};

export const span = (n: number, unit: string) => `${n} ${n === 1 ? unit.slice(0, -1) : unit}`;

export const dailyCompletions = (habits: TrackedHabit[], today: string, days = 30) =>
    Array.from({ length: days }, (_, i) => {
        const day = addDays(today, i - days + 1);
        return { day, count: habits.filter((h) => h.done.has(day)).length };
    });
