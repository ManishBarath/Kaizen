import { useCallback, useEffect, useRef, useState } from 'react';
import { loadSetting, saveSetting, settingsSaved } from '../settings';

// Remount with a key per month.
export const MonthNotes = ({ year, month }: { year: number; month: number }) => {
  const key = `notes:${year}-${String(month + 1).padStart(2, '0')}`;
  const [text, setText] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState('Loading…');
  const pending = useRef<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    settingsSaved()
      .then(() => loadSetting(key, `NOTES_${year}_${month}`))
      .then((value) => {
        if (cancelled) return;
        setText(value);
        setLoaded(true);
        setStatus('');
      })
      // The box stays locked so empty text cannot replace saved notes.
      .catch(() => { if (!cancelled) setStatus('Could not load. Reload the page.'); });
    return () => { cancelled = true; };
  }, [key, year, month]);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const value = pending.current;
    if (value === null) return;
    pending.current = null;
    saveSetting(key, value).then(() => setStatus('Saved')).catch(() => {
      pending.current ??= value;
      setStatus('Not saved');
    });
  }, [key]);

  useEffect(() => flush, [flush]);

  const change = (value: string) => {
    setText(value);
    pending.current = value;
    setStatus('Unsaved');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 1000);
  };

  return (
    <>
      <div className="flex justify-between">
        <label htmlFor="month-notes" className="eyebrow">Notes for this month</label>
        <span className="text-xs text-muted">{status}</span>
      </div>
      <textarea id="month-notes" value={text} disabled={!loaded} maxLength={20000} onChange={(e) => change(e.target.value)} onBlur={flush} placeholder="Add some notes" className="field mt-3 flex-1 resize-none" />
    </>
  );
};
