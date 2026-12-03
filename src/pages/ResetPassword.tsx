import { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { authApi } from '../api/client';
import { endSession } from '../api/session';

export const ResetPassword = () => {
  const [token] = useState(() => window.location.hash.slice(1));
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState(token ? '' : 'This link is incomplete. Ask for a new one.');
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== repeat) return setError('The two passwords differ.');
    setSaving(true);
    setError('');
    try {
      await authApi.resetPassword(token, password);
      endSession();
      setDone(true);
    } catch (err) {
      setError((axios.isAxiosError(err) && err.response?.data?.error) || 'Could not reset the password. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="card w-full max-w-sm space-y-4 !p-8">
        <h1 className="page-title">Choose a new password</h1>
        {error && <p role="alert" className="rounded-xl border border-danger px-3 py-2 text-sm text-danger">{error}</p>}
        {done ? <p className="text-sm">Password changed. You can sign in now.</p> : (
          <form onSubmit={submit} className="space-y-4">
            <label className="block text-sm font-medium">New password (8 characters or more)
              <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="field mt-1 block w-full" />
            </label>
            <label className="block text-sm font-medium">Repeat it
              <input type="password" required minLength={8} autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} className="field mt-1 block w-full" />
            </label>
            <button type="submit" disabled={saving || !token} className="btn btn-primary w-full">Save password</button>
          </form>
        )}
        <Link to="/auth" className="block text-center text-sm font-medium text-accent">Back to sign in</Link>
      </div>
    </div>
  );
};
