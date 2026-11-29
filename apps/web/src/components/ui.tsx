import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-md border border-line bg-surface p-4 sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-5">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {subtitle && <p className="mt-1 max-w-3xl text-sm text-muted">{subtitle}</p>}
    </header>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-sm bg-surface-2 ${className}`} />;
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-sm bg-danger-soft px-4 py-3 text-sm"
    >
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="font-medium text-danger underline underline-offset-2"
        >
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}

export function HoursPicker({
  value,
  onChange,
  label,
  name,
}: {
  value: number;
  onChange: (hours: number) => void;
  label: string;
  name: string;
}) {
  const { t } = useTranslation();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-6 gap-1 rounded-sm bg-surface-2 p-1">
        {[1, 2, 3, 4, 5, 6].map((hours) => (
          <label key={hours} className="relative">
            <input
              type="radio"
              name={name}
              value={hours}
              checked={value === hours}
              onChange={() => onChange(hours)}
              className="peer sr-only"
              aria-label={t('common.hours', { count: hours })}
            />
            <span className="block cursor-pointer rounded-sm py-2 text-center text-sm font-medium text-muted transition peer-checked:bg-surface peer-checked:text-fg peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
              {t('common.hoursShort', { count: hours })}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirm,
  cancel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: string;
  confirm: string;
  cancel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  if (!open) return null;
  return (
    <dialog
      ref={ref}
      open={
        typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal
          ? true
          : undefined
      }
      onClose={onClose}
      aria-labelledby="confirm-title"
      className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-md border border-line bg-surface p-6 text-fg backdrop:bg-black/40"
    >
      <h2 id="confirm-title" className="font-display text-lg font-semibold">
        {title}
      </h2>
      <p className="mt-2 text-sm text-muted">{body}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-sm px-4 py-2 text-sm font-medium hover:bg-surface-2"
        >
          {cancel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-sm bg-danger px-4 py-2 text-sm font-medium text-white dark:text-black"
        >
          {confirm}
        </button>
      </div>
    </dialog>
  );
}
