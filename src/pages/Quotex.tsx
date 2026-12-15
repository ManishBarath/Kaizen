import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Trash2 } from 'lucide-react';
import { quotexApi } from '../api/client';
import { quotexSummary } from '../quotex';
import type { QuotexData } from '../types';
import { fromKey, toKey } from '../utils';

const money = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const signed = (n: number) => `${n > 0 ? '+' : ''}${money(n)}`;
const label = (key: string) => fromKey(key).toLocaleDateString('default', { month: 'short', day: 'numeric', year: 'numeric' });

export const Quotex = () => {
  const today = toKey(new Date());
  const [data, setData] = useState<QuotexData | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [date, setDate] = useState(today);
  const [capital, setCapital] = useState('');
  const [deposit, setDeposit] = useState('');
  const [withdrawal, setWithdrawal] = useState('');
  const [editing, setEditing] = useState(false);
  const [goal, setGoal] = useState<string | null>(null); // null until the user starts typing
  const [invested, setInvested] = useState('');
  const [startingBalance, setStartingBalance] = useState('');

  const load = useCallback(async () => {
    setData((await quotexApi.get()).data);
  }, []);

  useEffect(() => {
    load().catch((err) => {
      console.error(err);
      setError('Could not load your trading log.');
    });
  }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    if (saving) return false; // a double click must not log a trade twice
    setSaving(true);
    setError('');
    try {
      await action();
      await load();
      return true;
    } catch (err) {
      console.error(err);
      setError((axios.isAxiosError(err) && err.response?.data?.error) || 'Could not save. Please try again.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => quotexApi.saveAccount(Number(invested), Number(startingBalance)))) setEditing(false);
  };

  const addDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => quotexApi.addEntry({ date: today, type: 'deposit', amount: Number(deposit) }))) setDeposit('');
  };

  const addWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => quotexApi.addEntry({ date: today, type: 'withdrawal', amount: -Math.abs(Number(withdrawal)) }))) setWithdrawal('');
  };

  const saveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (goal !== null && (await run(() => quotexApi.setGoal(Number(goal))))) setGoal(null);
  };

  const header = (
    <div>
      <p className="eyebrow">Quotex</p>
      <h1 className="page-title mt-1">Trading log</h1>
    </div>
  );
  const alert = error && <p role="alert" className="rounded-xl border border-danger px-3 py-2 text-sm text-danger">{error}</p>;

  if (!data) return <div className="page">{header}{alert || <p className="text-sm text-muted">Loading…</p>}</div>;

  const s = quotexSummary(data, today);
  // Profit or loss is the gap between the entered capital and the balance at the end of the chosen date.
  const balanceThen = s.days.find((d) => d.date <= date)?.end ?? data.account?.startingBalance ?? 0;
  const change = capital === '' ? 0 : Math.round((Number(capital) - balanceThen) * 100) / 100;

  const logCapital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!change) return;
    if (await run(() => quotexApi.addEntry({ date, type: 'result', amount: change }))) setCapital('');
  };

  const accountForm = (
    <form onSubmit={saveAccount} className="card grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <label className="text-sm font-medium">{data.account ? 'Invested before any logged deposits' : 'Total invested so far'}
        <input type="number" min={0} step="0.01" required value={invested} onChange={(e) => setInvested(e.target.value)} className="field mt-1 block w-full" />
      </label>
      <label className="text-sm font-medium">{data.account ? 'Balance before any logged entries' : 'Current balance'}
        <input type="number" min={0} step="0.01" required value={startingBalance} onChange={(e) => setStartingBalance(e.target.value)} className="field mt-1 block w-full" />
      </label>
      <button type="submit" disabled={saving} className="btn btn-primary">Save</button>
    </form>
  );

  if (!data.account) return <div className="page">{header}{alert}<p className="text-sm text-muted">Enter your starting figures.</p>{accountForm}</div>;

  const stats = [
    ['Current balance', money(s.balance)],
    ['Total invested', money(s.invested)],
    ['Yet to reach invested', money(s.toRecover)],
    ...(s.withdrawn > 0 ? [['Total withdrawn', money(s.withdrawn)]] : []),
    [`Winning days needed at ${s.goalPercent}%`, s.daysNeeded === null ? '–' : String(s.daysNeeded)],
  ];
  const progress = s.today.target > 0 ? Math.min(100, Math.max(0, (s.today.result / s.today.target) * 100)) : 0;

  return (
    <div className="page">
      {header}
      {alert}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([title, value]) => (
          <div key={title} className="card">
            <p className="eyebrow">{title}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <section className="card">
        <h2 className="font-semibold">Today's goal: {s.goalPercent}% = {money(s.today.target)}</h2>
        <form onSubmit={saveGoal} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-sm font-medium">Daily goal (%)
            <input type="number" min={0.1} max={100} step={0.01} required value={goal ?? s.goalPercent} onChange={(e) => setGoal(e.target.value)} className="field mt-1 block w-28" />
          </label>
          <button type="submit" disabled={saving || goal === null || Number(goal) === s.goalPercent} className="btn">Update goal</button>
        </form>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-subtle">
          <div className="h-full bg-accent" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-2 text-sm text-muted">
          Today <span className={s.today.result < 0 ? 'text-danger' : 'text-ink'}>{signed(s.today.result)}</span>
          {' · '}{s.today.met ? 'goal reached' : `${money(s.todayRemaining)} to go`}
        </p>

        <form onSubmit={logCapital} className="mt-4 grid gap-3 sm:grid-cols-[auto_1fr_auto] sm:items-end">
          <label className="text-sm font-medium">Date
            <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} className="field mt-1 block w-full" />
          </label>
          <label className="text-sm font-medium">Current capital
            <input type="number" min={0} step="0.01" required inputMode="decimal" value={capital} onChange={(e) => setCapital(e.target.value)} className="field mt-1 block w-full" />
          </label>
          <button type="submit" disabled={saving || !change} className="btn btn-primary">{change > 0 ? 'Log profit' : change < 0 ? 'Log loss' : 'Log'}</button>
        </form>
        {capital !== '' && (
          <p aria-live="polite" className={`mt-2 text-sm ${change < 0 ? 'text-danger' : 'text-muted'}`}>
            {change ? `${change > 0 ? 'Profit' : 'Loss'} ${signed(change)} from ${money(balanceThen)}` : `No change from ${money(balanceThen)}`}
          </p>
        )}
      </section>

      <form onSubmit={addDeposit} className="card grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="text-sm font-medium">Add investment (raises invested and balance)
          <input type="number" min={0.01} step="0.01" required value={deposit} onChange={(e) => setDeposit(e.target.value)} className="field mt-1 block w-full" />
        </label>
        <button type="submit" disabled={saving} className="btn">Add investment</button>
      </form>

      <form onSubmit={addWithdrawal} className="card grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="text-sm font-medium">Withdraw money (lowers balance, counts as recovered)
          <input type="number" min={0.01} max={Math.max(0.01, s.balance)} step="0.01" required value={withdrawal} onChange={(e) => setWithdrawal(e.target.value)} className="field mt-1 block w-full" />
        </label>
        <button type="submit" disabled={saving} className="btn">Withdraw</button>
      </form>

      <h2 className="font-semibold">Daily history</h2>
      {s.days.length === 0 && <p className="text-sm text-muted">Nothing logged yet.</p>}
      {s.days.map((day) => (
        <article key={day.date} className="card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">{label(day.date)}</h3>
            <span className={`rounded-full px-2 py-1 text-xs font-medium ${day.met ? 'bg-accent-soft text-accent' : 'bg-subtle text-muted'}`}>
              {day.met ? 'Goal reached' : day.date === today ? 'In progress' : 'Goal missed'}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            {signed(day.result)}{day.start > 0 && ` (${((day.result / day.start) * 100).toFixed(1)}%)`} · goal {money(day.target)} · closed at {money(day.end)}
          </p>
          <ul className="mt-2">
            {data.entries.filter((e) => e.date === day.date).map((entry) => (
              <li key={entry.id} className="flex items-center justify-between border-t border-line py-1 text-sm">
                <span>{entry.type === 'deposit' ? 'Investment' : entry.type === 'withdrawal' ? 'Withdrawal' : entry.amount > 0 ? 'Profit' : 'Loss'} <span className={entry.amount < 0 ? 'text-danger' : ''}>{signed(entry.amount)}</span></span>
                <button className="icon-btn hover:text-danger" aria-label={`Delete entry ${signed(entry.amount)} on ${day.date}`} onClick={() => { if (window.confirm('Delete this entry?')) void run(() => quotexApi.removeEntry(entry.id)); }}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </article>
      ))}

      {editing ? accountForm : (
        <button className="btn" onClick={() => { setInvested(String(data.account!.invested)); setStartingBalance(String(data.account!.startingBalance)); setEditing(true); }}>Correct starting figures</button>
      )}
    </div>
  );
};
