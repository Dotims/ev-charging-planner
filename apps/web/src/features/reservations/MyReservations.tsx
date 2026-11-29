import { CalendarPlus, Download } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useCancelReservation, useMyReservations } from '../../api/queries';
import type { Charger, Reservation } from '../../api/types';
import { Card, ConfirmDialog, ErrorNotice, Skeleton } from '../../components/ui';
import { useErrorText } from '../../components/error-text';
import { download } from '../../lib/download';
import { formatRange } from '../../lib/time';
import { chargerColor } from '../energy/fuels';
import { reservationsCsv, reservationsIcs } from './export';

const ACTIVE = new Set(['upcoming', 'in_progress']);

export function MyReservations({ chargers }: { chargers: Charger[] }) {
  const { t, i18n } = useTranslation();
  const errorText = useErrorText();
  const mine = useMyReservations();
  const cancel = useCancelReservation();
  const [toCancel, setToCancel] = useState<Reservation | null>(null);
  const days = {
    today: t('day.today'),
    tomorrow: t('day.tomorrow'),
    dayAfterTomorrow: t('day.dayAfterTomorrow'),
  };
  const range = (reservation: Reservation) =>
    formatRange(reservation.start, reservation.end, i18n.language, days);
  const chargerOf = (reservation: Reservation) =>
    chargers.find((charger) => charger.id === reservation.chargerId);

  const all = mine.data ?? [];
  const active = all.filter((reservation) => ACTIVE.has(reservation.status));
  const history = all.filter((reservation) => !ACTIVE.has(reservation.status)).reverse();

  function confirmCancel() {
    if (!toCancel) return;
    const reservation = toCancel;
    setToCancel(null);
    cancel.mutate(reservation.id, {
      onSuccess: () => toast.success(t('mine.cancelled')),
      onError: (error) => toast.error(errorText(error)),
    });
  }

  const row = (reservation: Reservation) => {
    const charger = chargerOf(reservation);
    const index = chargers.findIndex((candidate) => candidate.id === reservation.chargerId);
    return (
      <li
        key={reservation.id}
        className="flex flex-wrap items-center gap-3 border-t border-line py-3 first:border-t-0"
      >
        <span
          className="size-3 shrink-0 rounded-full"
          style={{ background: chargerColor(index) }}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">
            {charger ? `${charger.code} · ${charger.name}` : reservation.chargerId}
          </p>
          <p className="text-xs text-muted">
            {range(reservation)} ({t('common.ukTime')}) · {charger?.location}
          </p>
        </div>
        <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs">
          {t(`status.${reservation.status}`)}
        </span>
        {reservation.status === 'upcoming' && (
          <button
            type="button"
            onClick={() => setToCancel(reservation)}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-danger hover:bg-danger-soft"
          >
            {t('mine.cancel')}
          </button>
        )}
      </li>
    );
  };

  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h2 className="text-lg font-semibold tracking-tight">{t('mine.title')}</h2>
          <p className="mt-1 text-sm text-muted">{t('mine.note')}</p>
        </div>
        {all.length > 0 && (
          <>
            <button
              type="button"
              onClick={() =>
                download(
                  'reservations.csv',
                  'text/csv;charset=utf-8',
                  reservationsCsv(all, chargers),
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-surface-2"
            >
              <Download size={14} aria-hidden /> {t('mine.exportCsv')}
            </button>
            <button
              type="button"
              onClick={() =>
                download(
                  'reservations.ics',
                  'text/calendar;charset=utf-8',
                  reservationsIcs(all, chargers),
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-surface-2"
            >
              <CalendarPlus size={14} aria-hidden /> {t('mine.exportIcs')}
            </button>
          </>
        )}
      </div>

      {mine.isError ? (
        <ErrorNotice message={errorText(mine.error)} onRetry={() => void mine.refetch()} />
      ) : mine.isPending ? (
        <Skeleton className="h-20" />
      ) : all.length === 0 ? (
        <p className="py-4 text-sm text-muted">{t('mine.empty')}</p>
      ) : (
        <>
          {active.length > 0 && <ul>{active.map(row)}</ul>}
          {history.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer py-2 text-sm text-muted hover:text-fg">
                {t('mine.history', { count: history.length })}
              </summary>
              <ul>{history.map(row)}</ul>
            </details>
          )}
        </>
      )}

      <ConfirmDialog
        open={toCancel !== null}
        title={t('mine.confirmTitle')}
        body={
          toCancel
            ? t('mine.confirmBody', {
                charger: chargerOf(toCancel)?.code ?? toCancel.chargerId,
                range: range(toCancel),
              })
            : ''
        }
        confirm={t('mine.confirmYes')}
        cancel={t('mine.confirmNo')}
        onConfirm={confirmCancel}
        onClose={() => setToCancel(null)}
      />
    </Card>
  );
}
