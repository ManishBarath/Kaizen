import { Check } from 'lucide-react';

export const CheckButton = ({ checked, label, onClick, disabled }: {
  checked: boolean;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    aria-pressed={checked}
    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition disabled:opacity-40 ${checked ? 'border-accent bg-accent text-accent-ink' : 'border-line hover:border-accent'}`}
  >
    {checked && <Check className="h-4 w-4" strokeWidth={3} />}
  </button>
);
