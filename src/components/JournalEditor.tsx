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
    <div className="card flex h-full min-h-96 flex-col">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">Reflection</p>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted" role="status">{status}</span>
          <button onClick={save} disabled={!isLoaded} className="btn btn-primary">
            <Save className="h-4 w-4" />
            Save
          </button>
        </div>
      </div>
      <textarea
        value={text}
        disabled={!isLoaded}
        onChange={(e) => {
          unsaved.current = e.target.value;
          setText(e.target.value);
          setStatus('Unsaved changes');
        }}
        placeholder="How was your day? What did you accomplish?"
        aria-label="Journal entry"
        className="mt-4 w-full flex-1 resize-none bg-transparent leading-7 outline-none placeholder:text-muted"
      />
    </div>
  );
};
