// Lets the app work without a connection: data is kept on this device, and changes made
// offline wait in a queue until the server can be reached again.
import axios, { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { endSession, getToken } from '../api/session';
import { applyChange, replaces, type Change } from './overlay';

type Queued = Change & { opId: string; failures: number };

const network = axios.getAdapter(['xhr', 'fetch']);
const BYPASS = ['/auth', '/account'];
const CREATES = ['/tasks', '/habits', '/goals', '/challenges', '/quotex/entries'];

const userId = () => {
    try {
        const part = getToken()!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        return JSON.parse(atob(part)).sub as string;
    } catch {
        return null;
    }
};
const prefix = () => `offline:${userId()}:`;

const read = <T>(name: string): T | undefined => {
    const raw = localStorage.getItem(prefix() + name);
    return raw === null ? undefined : (JSON.parse(raw) as T);
};
const write = (name: string, value: unknown) => localStorage.setItem(prefix() + name, JSON.stringify(value));

const cacheKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(`${prefix()}cache:`));
const readCache = (key: string) => read<unknown>(`cache:${key}`);
const writeCache = (key: string, value: unknown) => {
    try {
        write(`cache:${key}`, value);
    } catch {
        cacheKeys().forEach((k) => localStorage.removeItem(k)); // storage full: start the cache again
    }
};

const queue = () => read<Queued[]>('queue') ?? [];

// ---- status shown to the user ----
let unreachableUntil = 0;
let problem = '';
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());
export const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
};
let snapshot = '';
export const status = () => {
    const next = JSON.stringify({ offline: !navigator.onLine || Date.now() < unreachableUntil, pending: getToken() ? queue().length : 0, problem });
    if (next !== snapshot) snapshot = next;
    return snapshot;
};
export const dismissProblem = () => { problem = ''; changed(); };
export const pendingCount = () => queue().length;
export const forgetOfflineData = () => Object.keys(localStorage).filter((k) => k.startsWith(prefix())).forEach((k) => localStorage.removeItem(k));

const unreachable = (error: unknown) => {
    const response = (error as AxiosError).response;
    return !response || response.status >= 500 || response.status === 429;
};
const markUnreachable = () => { unreachableUntil = Date.now() + 20_000; changed(); };
const markReachable = () => { if (unreachableUntil) { unreachableUntil = 0; changed(); } };
const isDown = () => !navigator.onLine || Date.now() < unreachableUntil;

const send = (config: InternalAxiosRequestConfig, timeout: number) => network({ ...config, timeout });

const parse = (data: unknown) => (typeof data === 'string' ? (data ? JSON.parse(data) : null) : data);
const reply = (config: InternalAxiosRequestConfig, data: unknown): AxiosResponse =>
    ({ data, status: 200, statusText: 'OK (offline)', headers: {}, config });

const keysTouchedBy = () => cacheKeys().map((k) => k.slice(`${prefix()}cache:`.length));
const applyToCache = (change: Change) => keysTouchedBy().forEach((key) => {
    const before = readCache(key);
    if (before === null || before === undefined) {
        if (key === `/journal/${change.body?.logDate}`) writeCache(key, applyChange(key, before, change));
        return;
    }
    writeCache(key, applyChange(key, before, change));
});

// All tasks are cached together, so any date range can be shown offline.
const inRange = (path: string) => {
    const query = new URLSearchParams(path.split('?')[1]);
    return (t: { date: string }) => t.date >= query.get('from')! && t.date <= query.get('to')!;
};

const fromCache = (path: string) => {
    const isTasks = path.startsWith('/tasks?');
    const key = isTasks ? '/tasks' : path;
    let data = readCache(key);
    const waiting = queue();
    if (data === undefined) {
        // A habit created offline has no history yet.
        if (path.startsWith('/scorecard/habit/') && waiting.some((c) => c.path === '/habits' && c.body?.id === path.split('/')[3])) data = [];
        else if (path.startsWith('/journal/') && waiting.some((c) => c.path === '/journal' && `/journal/${c.body?.logDate}` === path)) data = null;
        else return undefined;
    }
    for (const change of waiting) data = applyChange(key, data, change);
    return isTasks ? (data as { date: string }[]).filter(inRange(path)) : data;
};

const remember = (path: string, data: unknown) => {
    if (!path.startsWith('/tasks?')) return writeCache(path, data);
    const matches = inRange(path);
    const others = ((readCache('/tasks') as { date: string }[] | undefined) ?? []).filter((t) => !matches(t));
    writeCache('/tasks', [...others, ...(data as { date: string }[])]);
};

const get = async (config: InternalAxiosRequestConfig, path: string) => {
    const cached = fromCache(path);
    if (cached === undefined || !isDown()) {
        try {
            // With a copy at hand, do not keep the user waiting for a slow server.
            const response = await send(config, cached === undefined ? 90_000 : 8_000);
            markReachable();
            remember(path, parse(response.data));
            return reply(config, fromCache(path));
        } catch (error) {
            if (!unreachable(error)) throw error;
            markUnreachable();
            if (cached === undefined) throw error;
        }
    }
    return reply(config, fromCache(path));
};

const enqueue = (change: Change) => {
    const target = replaces(change);
    const kept = queue().filter((c) => !target || replaces(c) !== target);
    write('queue', [...kept, { ...change, opId: crypto.randomUUID(), failures: 0 }]);
    if (change.path === '/journal') {
        const key = `/journal/${change.body!.logDate}`;
        if (readCache(key) === undefined) writeCache(key, null);
    }
    changed();
};

const mutate = async (config: InternalAxiosRequestConfig, path: string) => {
    const method = config.method!.toLowerCase();
    const body = config.data ? JSON.parse(config.data as string) : null;
    // The id is chosen here, so sending a change twice cannot create two things.
    if (method === 'post' && CREATES.includes(path)) {
        body.id ??= crypto.randomUUID();
        config.data = JSON.stringify(body);
    }
    const change: Change = { method, path, body };

    if (queue().length === 0 && !isDown()) {
        try {
            const response = await send(config, 15_000);
            markReachable();
            applyToCache(change);
            return response;
        } catch (error) {
            if (!unreachable(error)) throw error;
            markUnreachable();
        }
    }
    enqueue(change);
    void flush();
    return reply(config, body);
};

export const offlineAdapter: AxiosAdapter = (config) => {
    const url = config.url ?? '';
    if (!userId() || BYPASS.some((p) => url.startsWith(p))) return network(config);
    const query = config.params ? `?${new URLSearchParams(config.params)}` : '';
    const path = url + query;
    return config.method?.toLowerCase() === 'get' ? get(config, path) : mutate(config, path);
};

let flushing = false;
let sender: ((change: Change) => Promise<unknown>) | null = null;
export const setSender = (next: (change: Change) => Promise<unknown>) => { sender = next; };

// Called when the connection or the page comes back.
export const reconnected = () => {
    unreachableUntil = 0;
    changed();
    void flush();
};

// Sends waiting changes in the order they were made.
export const flush = async () => {
    if (flushing || !sender || !userId() || !navigator.onLine) return;
    flushing = true;
    const owner = userId();
    try {
        for (let next = queue()[0]; next && userId() === owner; next = queue()[0]) {
            const remove = () => write('queue', queue().filter((c) => c.opId !== next.opId));
            try {
                await sender(next);
                markReachable();
                remove();
                applyToCache(next);
            } catch (error) {
                const code = (error as AxiosError).response?.status;
                if (code === 401) {
                    endSession(); // the queue is kept and sent after signing in again
                    window.location.assign('/auth');
                    break;
                }
                if (unreachable(error)) {
                    // Give up on a change the server keeps failing on, so it cannot block the rest.
                    if (code && code >= 500 && next.failures >= 5) {
                        remove();
                        problem = 'One offline change could not be saved by the server.';
                    } else {
                        if (code) write('queue', queue().map((c) => (c.opId === next.opId ? { ...c, failures: c.failures + 1 } : c)));
                        markUnreachable();
                        break;
                    }
                } else {
                    remove();
                    if (!(code === 404 && next.method === 'delete')) problem = 'One offline change was rejected and has been dropped.';
                }
            }
            changed();
        }
    } finally {
        flushing = false;
        changed();
    }
};
