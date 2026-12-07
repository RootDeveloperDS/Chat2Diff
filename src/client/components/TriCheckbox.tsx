import { useEffect, useRef } from 'react';

export function TriCheckbox({
  state,
  onChange,
  ariaLabel,
}: {
  state: 'checked' | 'unchecked' | 'indeterminate';
  onChange: () => void;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = state === 'indeterminate';
    }
  }, [state]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={state === 'checked'}
      onChange={onChange}
      aria-label={ariaLabel}
      className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)] cursor-pointer shrink-0"
    />
  );
}
