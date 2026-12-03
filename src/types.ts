export interface Habit {
    id: string;
    goalId?: string | null;
    name: string;
    description: string;
    type: string;
    frequency: string;
    currentStreak: number;
    longestStreak: number;
}

export interface Goal {
    id: string;
    title: string;
    motivationWhy: string | null;
    termType: string;
    targetDate: string | null;
    status: string;
}

export interface ScorecardLog {
    id: string;
    logDate: string;
    completionStatus: string;
    metricValue: number | null;
    contextNotes: string | null;
}


export interface Task {
    id: string;
    date: string;
    title: string;
    isDone: boolean;
    repeat: string;
}

export interface Challenge {
    id: string;
    name: string;
    description: string;
    startDate: string;
    durationDays: number;
    targetDays: number;
    abandonedOn: string | null;
    completedDates: string[];
}
