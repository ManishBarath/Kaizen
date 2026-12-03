import axios from 'axios';
import { endSession, getToken } from './session';
import { flush, offlineAdapter, reconnected, setSender } from '../offline/offline';
import type { Challenge, Goal, QuotexData, QuotexEntry, Task } from '../types';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5181/api', // .NET API URL
    headers: {
        'Content-Type': 'application/json'
    },
    adapter: offlineAdapter
});

api.interceptors.request.use((config) => {
    const token = getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// An expired or invalid token sends the user back to sign in.
api.interceptors.response.use(undefined, (error) => {
    if (error.response?.status === 401) {
        endSession();
        window.location.assign('/auth');
    }
    return Promise.reject(error);
});

// Waiting changes go straight to the server, not back through the offline queue.
const direct = axios.create({ baseURL: api.defaults.baseURL, headers: { 'Content-Type': 'application/json' }, timeout: 90_000 });
setSender((change) => direct.request({
    method: change.method,
    url: change.path,
    data: change.body ?? undefined,
    headers: { Authorization: `Bearer ${getToken()}` },
}));
window.addEventListener('online', reconnected);
window.addEventListener('focus', reconnected);
// The browser's online event is not always reliable, so waiting changes are also retried regularly.
window.setInterval(() => void flush(), 10_000);

export const accountApi = {
    changePassword: (currentPassword: string, newPassword: string) =>
        api.post<{ token: string }>('/account/password', { currentPassword, newPassword }),
};

export const authApi = {
    forgotPassword: (email: string) => api.post('/auth/forgot-password', { email }),
    resetPassword: (token: string, password: string) => api.post('/auth/reset-password', { token, password }),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    login: (data: any) => api.post('/auth/login', data),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    register: (data: any) => api.post('/auth/register', data),
};

export const habitApi = {
    getUserHabits: () => api.get('/habits'),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    createHabit: (data: any) => api.post('/habits', data),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    updateHabit: (habitId: string, data: any) => api.put(`/habits/${habitId}`, data),
    deleteHabit: (habitId: string) => api.delete(`/habits/${habitId}`),
};

export const habitGoalApi = {
    set: (habitId: string, goalId: string | null) => api.put(`/habits/${habitId}/goal`, { goalId }),
};

export const habitReminderApi = {
    set: (habitId: string, minutes: number | null) => api.put(`/habits/${habitId}/reminder`, { minutes }),
};

// Preferences shared with the mobile app.
export const settingsApi = {
    getAll: () => api.get<Record<string, string>>('/settings'),
    set: (key: string, value: string) => api.put(`/settings/${key}`, { value }),
};

export const scorecardApi = {
    logScorecard: (data: { habitId: string, logDate: string, completionStatus: string }) => 
        api.post('/scorecard/log', data),
    getHabitScorecard: (habitId: string) => api.get(`/scorecard/habit/${habitId}`),
};

export const goalApi = {
    getUserGoals: () => api.get('/goals'),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    createGoal: (data: any) => api.post('/goals', data),
    updateGoal: ({ id, ...data }: Goal) => api.put(`/goals/${id}`, data),
    deleteGoal: (id: string) => api.delete(`/goals/${id}`),
};

export const journalApi = {
    getEntry: (date: string) => api.get(`/journal/${date}`),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    saveEntry: (data: any) => api.post('/journal', data),
};

export const whiteboardApi = {
    getNotes: () => api.get('/whiteboard'),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    syncNotes: (data: any) => api.post('/whiteboard/sync', data),
};

export const taskApi = {
    getRange: (from: string, to: string) => api.get<Task[]>('/tasks', { params: { from, to } }),
    create: (data: Omit<Task, 'id'>) => api.post<Task>('/tasks', { ...data, repeat: data.repeat || null }),
    update: ({ id, ...data }: Task, today: string) => api.put(`/tasks/${id}`, { ...data, repeat: data.repeat || null, today }),
    remove: (id: string) => api.delete(`/tasks/${id}`),
};

export const challengeApi = {
    getAll: () => api.get<Challenge[]>('/challenges'),
    create: (data: Pick<Challenge, 'name' | 'description' | 'startDate' | 'durationDays' | 'targetDays'>) =>
        api.post('/challenges', data),
    setCheckin: (id: string, date: string, done: boolean) =>
        done ? api.put(`/challenges/${id}/checkins/${date}`) : api.delete(`/challenges/${id}/checkins/${date}`),
    abandon: (id: string, date: string) => api.post(`/challenges/${id}/abandon/${date}`),
    remove: (id: string) => api.delete(`/challenges/${id}`),
};

export const quotexApi = {
    get: () => api.get<QuotexData>('/quotex'),
    saveAccount: (invested: number, startingBalance: number) => api.put('/quotex/account', { invested, startingBalance }),
    setGoal: (percent: number) => api.put('/quotex/goal', { percent }),
    addEntry: (data: Omit<QuotexEntry, 'id'>) => api.post('/quotex/entries', data),
    removeEntry: (id: string) => api.delete(`/quotex/entries/${id}`),
};
