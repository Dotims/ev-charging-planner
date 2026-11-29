import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { useChargers } from '../../api/queries';
import { ErrorNotice, Skeleton } from '../../components/ui';
import { useErrorText } from '../../components/error-text';
import { MyReservations } from './MyReservations';
import { ReservationCalendar } from './ReservationCalendar';
import { ReservationForm, type Prefill } from './ReservationForm';

// A link from the best window carries its start and length: /reservations?start=...&hours=3
function prefillFrom(params: URLSearchParams): Prefill {
  const start = params.get('start');
  const hours = Number(params.get('hours'));
  if (!start || Number.isNaN(Date.parse(start))) return {};
  return {
    start,
    hours: Number.isInteger(hours) && hours >= 1 && hours <= 6 ? hours : undefined,
    fromWindow: true,
  };
}

export function ReservationsPage() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [params] = useSearchParams();
  const chargers = useChargers();
  // Every new prefill mounts a fresh form, so the form keeps its own state in between.
  const [prefill, setPrefill] = useState(() => ({ ...prefillFrom(params), key: 0 }));

  return (
    <div className="space-y-16">
      <header>
        <h1 className="text-[2rem] leading-tight font-semibold tracking-tight sm:text-5xl">
          {t('reservations.title')}
        </h1>
        <p className="mt-3 max-w-2xl text-muted">{t('reservations.subtitle')}</p>
      </header>
      {chargers.isError ? (
        <ErrorNotice message={errorText(chargers.error)} onRetry={() => void chargers.refetch()} />
      ) : !chargers.data ? (
        <Skeleton className="h-96" />
      ) : (
        <>
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)]">
            <ReservationForm key={prefill.key} chargers={chargers.data} prefill={prefill} />
            <ReservationCalendar
              chargers={chargers.data}
              onSelect={(start, hours) =>
                setPrefill((current) => ({ start, hours, key: current.key + 1 }))
              }
            />
          </div>
          <MyReservations chargers={chargers.data} />
        </>
      )}
    </div>
  );
}
