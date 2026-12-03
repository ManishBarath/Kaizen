import { useState } from 'react';
import axios from 'axios';
import { accountApi } from '../api/client';
import { startSession } from '../api/session';
import { ReminderButton } from '../components/ReminderButton';

export const Account = () => {
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      startSession((await accountApi.changePassword(current, password)).data.token);
      setCurrent('');
      setPassword('');
      setMessage('Password changed. Other devices have been signed out.');
    } catch (err) {
      setError((axios.isAxiosError(err) && err.response?.data?.error) || 'Could not change the password. Check your connection.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <div>
        <p className="eyebrow">Account</p>
        <h1 className="page-title mt-1">Your account</h1>
      </div>
      <form onSubmit={submit} className="card max-w-md space-y-4">
        <h2 className="font-semibold">Change password</h2>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {message && <p role="status" className="text-sm text-accent">{message}</p>}
        <label className="block text-sm font-medium">Current password (leave empty if you only use Google)
          <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className="field mt-1 block w-full" />
        </label>
        <label className="block text-sm font-medium">New password (8 characters or more)
          <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="field mt-1 block w-full" />
        </label>
        <button type="submit" disabled={saving} className="btn btn-primary">Change password</button>
      </form>
      <div className="card max-w-md space-y-3">
        <h2 className="font-semibold">Calendar reminder</h2>
        <p className="text-sm text-muted">Habit reminders come from the phone app. This adds one daily event to your calendar.</p>
        <ReminderButton />
      </div>
    </div>
  );
};
