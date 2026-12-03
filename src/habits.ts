import { habitApi, scorecardApi } from './api/client';
import type { Habit, ScorecardLog } from './types';
import { toKey } from './utils';

export type TrackedHabit = Habit & { done: Set<string> };

export const loadTrackedHabits = async (): Promise<TrackedHabit[]> => {
    const habits: Habit[] = (await habitApi.getUserHabits()).data;
    const logs = await Promise.all(habits.map((h) => scorecardApi.getHabitScorecard(h.id)));
    return habits.map((h, i) => ({
        ...h,
        done: new Set<string>(logs[i].data
            .filter((l: ScorecardLog) => l.completionStatus === 'Completed')
            .map((l: ScorecardLog) => toKey(new Date(l.logDate)))),
    }));
};
