import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** A page section: a hairline, a heading and its content, without a box around it. */
export function Section({
  title,
  subtitle,
  actions,
  children,
  className = '',
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`border-t border-line pt-6 ${className}`}>
      <header className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="mr-auto max-w-3xl">
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

/** A raised surface for things that belong together, like a form. */
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-line bg-surface p-5 sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-md bg-surface-2 ${className}`} />;
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-l-2 border-danger bg-danger-soft px-4 py-3 text-sm"
    >
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="font-medium text-danger underline underline-offset-4"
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
      <legend className="mb-2 text-sm text-muted">{label}</legend>
      <div className="grid grid-cols-6 divide-x divide-line overflow-hidden rounded-md border border-line">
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
            <span className="block cursor-pointer py-2.5 text-center text-sm tabular-nums text-muted transition-colors hover:bg-surface-2 hover:text-fg peer-checked:bg-fg peer-checked:font-medium peer-checked:text-bg peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-accent">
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
      className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-lg border border-line bg-surface p-6 text-fg shadow-2xl backdrop:bg-black/50"
    >
      <h2 id="confirm-title" className="text-lg font-semibold">
        {title}
      </h2>
      <p className="mt-2 text-sm text-muted">{body}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-4 py-2 text-sm font-medium hover:bg-surface-2"
        >
          {cancel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-md bg-danger px-4 py-2 text-sm font-medium text-white dark:text-black"
        >
          {confirm}
        </button>
      </div>
    </dialog>
  );
}
