import { challengeApi, goalApi, habitApi, journalApi, quotexApi, scorecardApi, settingsApi, taskApi, whiteboardApi } from '../api/client';
import type { Habit } from '../types';
import { addDays, toKey } from '../utils';
import { flush } from './offline';

let last = 0;

// Fetches everything once, so every page can open without a connection later.
export const prepareOffline = async () => {
    await flush();
    if (!navigator.onLine || Date.now() - last < 600_000) return;
    last = Date.now();
    const today = toKey(new Date());
    try {
        const habits: Habit[] = (await habitApi.getUserHabits()).data;
        await Promise.allSettled([
            ...habits.map((h) => scorecardApi.getHabitScorecard(h.id)),
            taskApi.getRange(addDays(today, -45), addDays(today, 60)),
            challengeApi.getAll(),
            goalApi.getUserGoals(),
            settingsApi.getAll(),
            whiteboardApi.getNotes(),
            quotexApi.get(),
            ...Array.from({ length: 15 }, (_, i) => journalApi.getEntry(addDays(today, i - 7))),
        ]);
    } catch {
        last = 0;
    }
};
