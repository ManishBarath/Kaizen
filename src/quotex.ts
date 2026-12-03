import type { QuotexData, QuotexEntry } from './types';

export const DEFAULT_GOAL_PERCENT = 8;

const round = (n: number) => Math.round(n * 100) / 100;

export interface TradingDay {
    date: string;
    start: number; // balance the day's goal is based on, including that day's deposits
    deposit: number;
    result: number;
    end: number;
    target: number;
    met: boolean;
}

const summarise = (date: string, opening: number, entries: QuotexEntry[], rate: number): TradingDay => {
    const total = (type: QuotexEntry['type']) =>
        round(entries.filter((e) => e.type === type).reduce((sum, e) => sum + e.amount, 0));
    const deposit = total('deposit');
    const result = total('result');
    const start = round(opening + deposit);
    const target = round(start * rate);
    return { date, start, deposit, result, end: round(start + result), target, met: target > 0 && result >= target };
};

export const quotexSummary = ({ account, entries }: QuotexData, today: string) => {
    const goalPercent = account?.dailyGoalPercent ?? DEFAULT_GOAL_PERCENT;
    const rate = goalPercent / 100;
    const dates = [...new Set(entries.map((e) => e.date))].sort();
    let balance = account?.startingBalance ?? 0;
    let todayOpening = balance;
    const days = dates.map((date) => {
        const day = summarise(date, balance, entries.filter((e) => e.date === date), rate);
        balance = day.end;
        if (date < today) todayOpening = day.end;
        return day;
    });

    const invested = round((account?.invested ?? 0) + days.reduce((sum, d) => sum + d.deposit, 0));
    const current = days.find((d) => d.date === today) ?? summarise(today, todayOpening, [], rate);
    const toRecover = round(Math.max(0, invested - balance));
    // Winning days in a row needed to get back to the invested amount at the daily goal.
    const daysNeeded = toRecover === 0 ? 0 : balance > 0 ? Math.ceil(Math.log(invested / balance) / Math.log(1 + rate)) : null;

    return {
        goalPercent,
        invested,
        balance: round(balance),
        toRecover,
        daysNeeded,
        today: current,
        todayRemaining: round(Math.max(0, current.target - current.result)),
        days: days.reverse(),
    };
};
