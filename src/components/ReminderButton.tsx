import { useState } from 'react';
import { Bell } from 'lucide-react';
import { googleReminderUrl, reminderFile } from '../reminder';

export const ReminderButton = () => {
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState(() => localStorage.getItem('REMINDER_TIME') || '07:30');
  const appUrl = `${window.location.origin}/today`;

  const change = (value: string) => {
    setTime(value);
    localStorage.setItem('REMINDER_TIME', value);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([reminderFile(time, appUrl)], { type: 'text/calendar' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kaizen-reminder.ics';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="relative">
      <button className="btn" onClick={() => setOpen(!open)} aria-expanded={open}><Bell className="h-4 w-4" />Daily reminder</button>
      {open && (
        <div className="card absolute left-0 z-40 mt-2 w-72 space-y-3 shadow-lg sm:left-auto sm:right-0">
          <label className="block text-sm font-medium">Remind me at
            <input type="time" value={time} onChange={(e) => change(e.target.value)} className="field mt-1 block w-full" />
          </label>
          {time && (
            <>
              <a className="btn btn-primary w-full" href={googleReminderUrl(time, appUrl)} target="_blank" rel="noreferrer">Add to Google Calendar</a>
              <button className="btn w-full" onClick={download}>Download for other calendars</button>
            </>
          )}
          <p className="text-xs text-muted">Creates a daily event in your calendar. Check that event notifications are on. To change the time, edit or delete that event.</p>
        </div>
      )}
    </div>
  );
};
