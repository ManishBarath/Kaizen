// How a change looks in data already on this device. Used for changes that are waiting to be sent.

export interface Change {
    method: string; // post, put or delete
    path: string; // e.g. /tasks/123
    body: Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
}

type Item = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const upsert = (list: Item[], item: Item) =>
    list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? { ...x, ...item } : x)) : [...list, item];
const patch = (list: Item[], id: string, values: Item) => list.map((x) => (x.id === id ? { ...x, ...values } : x));
const without = (list: Item[], id: string) => list.filter((x) => x.id !== id);

// `key` names the cached data (a GET path; all tasks share "/tasks").
export const applyChange = (key: string, data: any, change: Change): any => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const { method, path, body } = change;
    const [, root, a, b, c] = path.split('/');
    const resource = key.split('?')[0];

    if (resource === '/tasks' && root === 'tasks') {
        if (method === 'delete') return without(data, a);
        const { today: _today, ...fields } = body!; // eslint-disable-line @typescript-eslint/no-unused-vars
        return upsert(data, { ...fields, id: a ?? body!.id, repeat: body!.repeat ?? '' });
    }
    if (resource === '/habits' && root === 'habits') {
        if (method === 'delete') return without(data, a);
        if (method === 'post') return upsert(data, { goalId: null, currentStreak: 0, longestStreak: 0, reminderMinutes: null, ...body });
        if (b === 'goal') return patch(data, a, { goalId: body!.goalId });
        if (b === 'reminder') return patch(data, a, { reminderMinutes: body!.minutes });
        return patch(data, a, body!);
    }
    if (resource.startsWith('/scorecard/habit/') && path === '/scorecard/log') {
        if (resource !== `/scorecard/habit/${body!.habitId}`) return data;
        const day = body!.logDate.slice(0, 10);
        return [...data.filter((l: Item) => l.logDate.slice(0, 10) !== day), { id: `local-${day}`, ...body }];
    }
    if (resource === '/goals' && root === 'goals') {
        if (method === 'delete') return without(data, a);
        if (method === 'post') return upsert(data, { motivationWhy: null, status: 'Active', ...body });
        return patch(data, a, body!);
    }
    if (resource === '/challenges' && root === 'challenges') {
        if (method === 'post' && !a) return upsert(data, { completedDates: [], abandonedOn: null, ...body });
        if (b === 'checkins') {
            return data.map((x: Item) => x.id !== a ? x : {
                ...x,
                completedDates: method === 'put' ? [...new Set([...x.completedDates, c])] : x.completedDates.filter((d: string) => d !== c),
            });
        }
        if (b === 'abandon') return patch(data, a, { abandonedOn: c });
        return without(data, a);
    }
    if (resource.startsWith('/journal/') && path === '/journal') {
        return resource === `/journal/${body!.logDate}` ? { logDate: body!.logDate, content: body!.content } : data;
    }
    if (resource === '/whiteboard' && path === '/whiteboard/sync') return body!.notes;
    if (resource === '/settings' && root === 'settings') {
        const next = { ...data };
        if (body!.value) next[a] = body!.value;
        else delete next[a];
        return next;
    }
    if (resource === '/quotex' && root === 'quotex') {
        if (a === 'account') return { ...data, account: { dailyGoalPercent: 8, ...data.account, ...body } };
        if (a === 'goal') return { ...data, account: data.account && { ...data.account, dailyGoalPercent: body!.percent } };
        if (method === 'delete') return { ...data, entries: without(data.entries, b) };
        return { ...data, entries: upsert(data.entries, body!) };
    }
    return data;
};

// Changes that replace the same thing, so only the latest one needs sending.
export const replaces = (change: Change) =>
    change.path === '/whiteboard/sync' || change.path.startsWith('/settings/') ? change.path
        : change.path === '/journal' ? `/journal/${change.body!.logDate}`
            : null;
