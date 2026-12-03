import axios from 'axios';
import { endSession, getToken } from './session';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5181/api', // .NET API URL
    headers: {
        'Content-Type': 'application/json'
    }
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

export const authApi = {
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

export const scorecardApi = {
    logScorecard: (data: { habitId: string, logDate: string, completionStatus: string }) => 
        api.post('/scorecard/log', data),
    getHabitScorecard: (habitId: string) => api.get(`/scorecard/habit/${habitId}`),
};

export const goalApi = {
    getUserGoals: () => api.get('/goals'),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    createGoal: (data: any) => api.post('/goals', data),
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
