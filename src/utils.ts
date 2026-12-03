import type { Challenge, Habit } from './types';

// Calendar days are handled as local YYYY-MM-DD strings.
export const toKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const fromKey = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
};

export const addDays = (key: string, n: number) => {
    const d = fromKey(key);
    d.setDate(d.getDate() + n);
    return toKey(d);
};

export const daysBetween = (from: string, to: string) =>
    Math.round((fromKey(to).getTime() - fromKey(from).getTime()) / 86_400_000);

export const weekStart = (key: string) => addDays(key, -((fromKey(key).getDay() + 6) % 7));

// Weekly habits keep their times-per-week target in the description as "Goal:N".
export const weeklyTarget = (habit: Habit) =>
    habit.description?.startsWith('Goal:') ? parseInt(habit.description.slice(5)) || 0 : 0;

export type ChallengeStatus = 'upcoming' | 'active' | 'succeeded' | 'failed' | 'abandoned';

export const challengeProgress = (c: Challenge, today: string) => {
    const end = addDays(c.startDate, c.durationDays - 1);
    const done = c.completedDates.length;
    const elapsed = Math.min(c.durationDays, Math.max(0, daysBetween(c.startDate, today) + 1));
    const doneSet = new Set(c.completedDates);
    // Today only counts against you once it is over.
    const closedDays = today <= end && !doneSet.has(today) ? Math.max(0, elapsed - 1) : elapsed;
    const rate = closedDays === 0 ? null : Math.round((done / closedDays) * 100);

    let streak = 0;
    let cursor = doneSet.has(today) ? today : addDays(today, -1);
    while (doneSet.has(cursor)) {
        streak++;
        cursor = addDays(cursor, -1);
    }

    let status: ChallengeStatus;
    if (c.abandonedOn) status = 'abandoned';
    else if (today < c.startDate) status = 'upcoming';
    else if (today <= end) status = 'active';
    else status = done >= c.targetDays ? 'succeeded' : 'failed';

    return { end, done, elapsed, missed: closedDays - done, rate, streak, status, doneSet };
};
