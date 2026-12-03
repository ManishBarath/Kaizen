import { settingsApi } from './api/client';

// Reads a shared setting. A value saved only in this browser (before syncing existed) is uploaded once.
export const loadSetting = async (key: string, localKey: string) => {
    const all = (await settingsApi.getAll()).data;
    if (all[key] !== undefined) {
        localStorage.removeItem(localKey);
        return all[key];
    }
    const local = localStorage.getItem(localKey);
    if (!local) return '';
    await saveSetting(key, local); // queued, so two loads cannot upload at the same moment
    localStorage.removeItem(localKey);
    return local;
};

// Saves run one at a time so an older request can never overwrite a newer one.
let queue: Promise<unknown> = Promise.resolve();

export const saveSetting = (key: string, value: string) => {
    const result = queue.then(() => settingsApi.set(key, value));
    queue = result.catch(() => undefined);
    return result;
};

export const settingsSaved = () => queue;
