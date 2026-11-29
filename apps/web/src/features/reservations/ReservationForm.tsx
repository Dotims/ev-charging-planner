import { DateTime } from 'luxon';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ApiError } from '../../api/client';
import { useCreateReservation, useTimeline } from '../../api/queries';
import type { Charger, SlotTakenDetails } from '../../api/types';
import { buttonClass } from '../../components/button';
import { ErrorNotice, HoursPicker, Panel } from '../../components/ui';
import { useErrorText } from '../../components/error-text';
import { percent } from '../../lib/format';
import {
  DAY_SLOTS,
  UK_ZONE,
  formatRange,
  isoToUkWallTime,
  ukToday,
  ukWallTimeToIso,
} from '../../lib/time';
import { useNow } from '../../lib/now';
import { chargerColor } from '../energy/fuels';
import { forecastFor } from './forecast';

export interface Prefill {
  start?: string;
  hours?: number;
  chargerId?: number;
  fromWindow?: boolean;
}

const BOOKING_DAYS_AHEAD = 30;

function nextSlot(now = new Date()): string {
  const slot = 30 * 60 * 1000;
  return new Date(Math.ceil(now.getTime() / slot) * slot).toISOString();
}

export function ReservationForm({ chargers, prefill }: { chargers: Charger[]; prefill: Prefill }) {
  const { t, i18n } = useTranslation();
  const errorText = useErrorText();
  const create = useCreateReservation();
  const timeline = useTimeline();
  const days = {
    today: t('day.today'),
    tomorrow: t('day.tomorrow'),
    dayAfterTomorrow: t('day.dayAfterTomorrow'),
  };

  const now = useNow();
  const [initial] = useState(() => isoToUkWallTime(prefill.start ?? nextSlot()));
  const [chargerId, setChargerId] = useState(prefill.chargerId ?? chargers[0]?.id);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [hours, setHours] = useState(prefill.hours ?? 2);

  const today = ukToday(new Date(now));
  const lastDay = DateTime.fromISO(today, { zone: UK_ZONE })
    .plus({ days: BOOKING_DAYS_AHEAD })
    .toISODate()!;
  const times =
    date === today
      ? DAY_SLOTS.filter((slot) => Date.parse(ukWallTimeToIso(date, slot)) >= now)
      : DAY_SLOTS;
  const start = date && time ? ukWallTimeToIso(date, time) : null;
  const end = start ? new Date(Date.parse(start) + hours * 60 * 60 * 1000).toISOString() : null;
  const inPast = start !== null && Date.parse(start) < now;
  const forecast =
    start && end && timeline.data ? forecastFor(timeline.data.slots, start, end) : null;
  const charger = chargers.find((candidate) => candidate.id === chargerId);

  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      create.reset();
      set(value);
    };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!start || !end || chargerId === undefined || inPast) return;
    create.mutate(
      { chargerId, start, hours },
      {
        onSuccess: (booked) =>
          toast.success(
            t('form.success', {
              charger: charger?.code ?? chargerId,
              range: formatRange(booked.start, booked.end, i18n.language, days),
            }),
          ),
      },
    );
  }

  function takeStart(iso: string) {
    const next = isoToUkWallTime(iso);
    create.reset();
    setDate(next.date);
    setTime(next.time);
  }

  const conflict =
    create.error instanceof ApiError && create.error.code === 'SLOT_TAKEN'
      ? (create.error.details as SlotTakenDetails)
      : null;

  return (
    <Panel>
      <h2 className="mb-5 text-xl font-semibold tracking-tight">{t('form.title')}</h2>
      {prefill.fromWindow && (
        <p className="mb-5 border-l-2 border-accent pl-3 text-sm">{t('form.fromWindow')}</p>
      )}
      <form onSubmit={submit} className="space-y-5" noValidate>
        <fieldset>
          <legend className="mb-2 text-sm text-muted">{t('form.charger')}</legend>
          <div className="grid gap-2">
            {chargers.map((option, index) => (
              <label
                key={option.id}
                className="flex cursor-pointer items-center gap-3 rounded-md border border-line px-3 py-2.5 transition-colors hover:border-line-strong has-checked:border-fg has-checked:bg-surface-2 has-focus-visible:outline-2 has-focus-visible:outline-accent"
              >
                <input
                  type="radio"
                  name="charger"
                  value={option.id}
                  checked={chargerId === option.id}
                  onChange={() => change(setChargerId)(option.id)}
                  className="sr-only"
                />
                <span
                  className="size-2.5 shrink-0"
                  style={{ background: chargerColor(index) }}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">
                    {option.code} · {option.name}
                  </span>
                  <span className="block truncate text-xs text-muted">{option.location}</span>
                </span>
                <span className="text-xs tabular-nums text-muted">{option.powerKw} kW</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm text-muted">
            {t('form.date')}
            <input
              type="date"
              value={date}
              min={today}
              max={lastDay}
              onChange={(event) => change(setDate)(event.target.value)}
              className="mt-1.5 block w-full rounded-md border border-line bg-bg px-3 py-2 text-fg tabular-nums hover:border-line-strong"
              required
            />
          </label>
          <label className="text-sm text-muted">
            {t('form.start')}
            <select
              value={time}
              onChange={(event) => change(setTime)(event.target.value)}
              className="mt-1.5 block w-full rounded-md border border-line bg-bg px-3 py-2 text-fg tabular-nums hover:border-line-strong"
            >
              {(times.includes(time) ? times : [time, ...times]).map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </label>
        </div>

        <HoursPicker
          label={t('form.duration')}
          name="booking-hours"
          value={hours}
          onChange={change(setHours)}
        />

        {start && end && (
          <div className="space-y-1 border-t border-line pt-4 text-sm" aria-live="polite">
            <p className="font-medium">
              {t('form.range', { range: formatRange(start, end, i18n.language, days) })}
            </p>
            {forecast !== null && (
              <p className="text-muted">
                {t('form.forecast', { share: percent(forecast, i18n.language) })}
              </p>
            )}
            {inPast && <p className="text-danger">{t('form.past')}</p>}
          </div>
        )}

        {conflict && charger ? (
          <ConflictNotice
            charger={charger}
            chargers={chargers}
            details={conflict}
            hours={hours}
            onTakeStart={takeStart}
            onTakeCharger={(id) => change(setChargerId)(id)}
          />
        ) : (
          create.isError && <ErrorNotice message={errorText(create.error)} />
        )}

        <button
          type="submit"
          disabled={create.isPending || inPast || !start}
          className={`${buttonClass.primary} w-full`}
        >
          {create.isPending ? t('form.submitting') : t('form.submit')}
        </button>
      </form>
    </Panel>
  );
}

function ConflictNotice({
  charger,
  chargers,
  details,
  hours,
  onTakeStart,
  onTakeCharger,
}: {
  charger: Charger;
  chargers: Charger[];
  details: SlotTakenDetails;
  hours: number;
  onTakeStart: (iso: string) => void;
  onTakeCharger: (id: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const days = {
    today: t('day.today'),
    tomorrow: t('day.tomorrow'),
    dayAfterTomorrow: t('day.dayAfterTomorrow'),
  };
  const range = (start: string, end: string) => formatRange(start, end, i18n.language, days);
  const nextEnd = new Date(
    Date.parse(details.nextFreeStart) + hours * 60 * 60 * 1000,
  ).toISOString();
  const free = chargers.filter((candidate) => details.freeChargerIds.includes(candidate.id));

  return (
    <div role="alert" className="space-y-3 border-l-2 border-danger bg-danger-soft p-4 text-sm">
      <p className="font-semibold">
        {t('conflict.title', { charger: `${charger.code} ${charger.name}` })}
      </p>
      {details.conflicts.length > 0 && (
        <p>
          {t('conflict.busy', {
            ranges: details.conflicts.map((busy) => range(busy.start, busy.end)).join(', '),
          })}
        </p>
      )}
      <button
        type="button"
        onClick={() => onTakeStart(details.nextFreeStart)}
        className="block rounded-md border border-line bg-surface px-3 py-2 text-left font-medium hover:border-line-strong"
      >
        {t('conflict.next', { range: range(details.nextFreeStart, nextEnd) })}
      </button>
      {free.length > 0 ? (
        <div>
          <p className="mb-1.5">{t('conflict.free')}</p>
          <div className="flex flex-wrap gap-2">
            {free.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => onTakeCharger(option.id)}
                className="rounded-md border border-line bg-surface px-3 py-1.5 font-medium hover:border-line-strong"
              >
                {option.code} · {option.name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p>{t('conflict.none')}</p>
      )}
    </div>
  );
}
