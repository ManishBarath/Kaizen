import { useSyncExternalStore } from 'react';
import { CloudOff, RefreshCw, X } from 'lucide-react';
import { dismissProblem, flush, status, subscribe } from '../offline/offline';

export const OfflineStatus = () => {
  const { offline, pending, problem } = JSON.parse(useSyncExternalStore(subscribe, status)) as { offline: boolean; pending: number; problem: string };
  if (!offline && !pending && !problem) return null;

  return (
    <div role="status" className="flex items-center gap-2 border-b border-line bg-subtle px-4 py-2 text-sm">
      {offline ? <CloudOff className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
      <span className="flex-1">
        {problem || (offline ? 'Offline. Changes are saved on this device' : 'Sending changes')}
        {pending > 0 && ` · ${pending} waiting`}
      </span>
      {pending > 0 && <button className="btn px-2 py-1 text-xs" onClick={() => void flush()}>Sync now</button>}
      {problem && <button className="icon-btn" onClick={dismissProblem} aria-label="Dismiss"><X className="h-4 w-4" /></button>}
    </div>
  );
};
