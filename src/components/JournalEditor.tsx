import { useCallback, useEffect, useRef, useState } from 'react';
import { Save } from 'lucide-react';
import { journalApi } from '../api/client';

// Saves run one at a time so an older request can never overwrite a newer one,
// and a reload of a date waits for its pending save.
let saveQueue: Promise<unknown> = Promise.resolve();

const queueSave = (logDate: string, content: string) => {
  const request = saveQueue.then(() => journalApi.saveEntry({ logDate, content }));
  saveQueue = request.catch(() => undefined);
  return request;
};

const AUTOSAVE_DELAY_MS = 1500;

export const JournalEditor = ({ dateKey }: { dateKey: string }) => {
  const [text, setText] = useState('');
  const [status, setStatus] = useState('Loading...');
  const [isLoaded, setIsLoaded] = useState(false);
  const unsaved = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    saveQueue
      .then(() => journalApi.getEntry(dateKey))
      .then((res) => {
        if (cancelled) return;
        setText(res.data?.content || '');
        setIsLoaded(true);
        setStatus('');
      })
      .catch((err) => {
        console.error('Failed to fetch journal entry', err);
        // The editor stays locked so an empty box cannot replace the saved entry.
        if (!cancelled) setStatus('Could not load. Reload to retry.');
      });
    return () => {
      cancelled = true;
    };
  }, [dateKey]);

  const save = useCallback(() => {
    const content = unsaved.current;
    if (content === null) return;
    unsaved.current = null;
    setStatus('Saving...');
    queueSave(dateKey, content)
      .then(() => setStatus(unsaved.current === null ? 'Saved' : 'Unsaved changes'))
      .catch((err) => {
        console.error('Failed to save journal', err);
        unsaved.current ??= content;
        setStatus('Error saving');
      });
  }, [dateKey]);

  useEffect(() => {
    if (unsaved.current === null) return;
    const timer = setTimeout(save, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, save]);

  // Flush when switching date or page; warn if the tab is closed with unsaved text.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (unsaved.current !== null) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      save();
    };
  }, [save]);

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-sky-50 dark:bg-slate-950 p-6 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Reflection</p>
          <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">Write your thoughts</h3>
        </div>
        <div className="flex items-center gap-3">
          {status && (
            <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              {status}
            </span>
          )}
          <button
            onClick={save}
            disabled={!isLoaded}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            Save
          </button>
        </div>
      </div>

      <div className="mt-6 flex-1 rounded-2xl border border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <textarea
          value={text}
          disabled={!isLoaded}
          onChange={(e) => {
            unsaved.current = e.target.value;
            setText(e.target.value);
            setStatus('Unsaved changes');
          }}
          placeholder="How was your day? What did you accomplish? Any thoughts or reflections?"
          className="h-full min-h-64 w-full resize-none bg-transparent text-sm font-medium leading-relaxed text-black outline-none placeholder:text-slate-400 dark:text-slate-200 dark:placeholder:text-slate-500"
        />
      </div>
    </div>
  );
};
