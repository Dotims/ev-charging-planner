import enGbLocale from '@fullcalendar/core/locales/en-gb';
import plLocale from '@fullcalendar/core/locales/pl';
import type { DateSelectArg, DatesSetArg } from '@fullcalendar/core';
import interactionPlugin from '@fullcalendar/interaction';
import listPlugin from '@fullcalendar/list';
import luxon3Plugin from '@fullcalendar/luxon3';
import FullCalendar from '@fullcalendar/react';
import timeGridPlugin from '@fullcalendar/timegrid';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useReservationsBetween } from '../../api/queries';
import type { Charger } from '../../api/types';
import { Card, ErrorNotice } from '../../components/ui';
import { useErrorText } from '../../components/error-text';
import { UK_ZONE } from '../../lib/time';
import { chargerColor } from '../energy/fuels';

const HOUR = 60 * 60 * 1000;
const narrowScreen = () => window.matchMedia('(max-width: 767px)').matches;

export function ReservationCalendar({
  chargers,
  onSelect,
}: {
  chargers: Charger[];
  onSelect: (start: string, hours: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const errorText = useErrorText();
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [shown, setShown] = useState<number | 'all'>('all');
  const [narrow] = useState(narrowScreen);
  const reservations = useReservationsBetween(range);

  const indexOf = (id: number) => chargers.findIndex((charger) => charger.id === id);
  const events = (reservations.data ?? [])
    .filter((reservation) => shown === 'all' || reservation.chargerId === shown)
    .map((reservation) => {
      const charger = chargers[indexOf(reservation.chargerId)];
      const color = chargerColor(indexOf(reservation.chargerId));
      return {
        id: reservation.id,
        start: reservation.start,
        end: reservation.end,
        title: `${charger?.code ?? reservation.chargerId} · ${reservation.mine ? t('calendar.mine') : t('calendar.taken')}`,
        backgroundColor: color,
        borderColor: color,
        textColor: '#ffffff',
        classNames: [reservation.mine ? 'ev-mine' : 'ev-other'],
      };
    });

  function changeDates(arg: DatesSetArg) {
    setRange((current) =>
      current?.from === arg.startStr && current.to === arg.endStr
        ? current
        : { from: arg.startStr, to: arg.endStr },
    );
  }

  function select(arg: DateSelectArg) {
    arg.view.calendar.unselect();
    if (arg.start.getTime() < Date.now()) {
      toast.error(t('calendar.pastSelection'));
      return;
    }
    const hours = Math.min(
      6,
      Math.max(1, Math.round((arg.end.getTime() - arg.start.getTime()) / HOUR)),
    );
    onSelect(arg.start.toISOString(), hours);
  }

  const chip = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${active ? 'border-fg bg-fg text-bg' : 'border-line text-muted hover:text-fg'}`;

  return (
    <Card className="min-w-0">
      <header className="mb-3">
        <h2 className="text-lg font-semibold tracking-tight">{t('calendar.title')}</h2>
        <p className="mt-1 text-sm text-muted">
          {t('calendar.hint')} ({t('common.ukTime')})
        </p>
      </header>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={t('form.charger')}>
        <button
          type="button"
          className={chip(shown === 'all')}
          aria-pressed={shown === 'all'}
          onClick={() => setShown('all')}
        >
          {t('calendar.all')}
        </button>
        {chargers.map((charger, index) => (
          <button
            key={charger.id}
            type="button"
            className={chip(shown === charger.id)}
            aria-pressed={shown === charger.id}
            onClick={() => setShown(charger.id)}
          >
            <span
              className="size-2.5 rounded-full"
              style={{ background: chargerColor(index) }}
              aria-hidden
            />
            {charger.code}
          </button>
        ))}
      </div>
      {reservations.isError && (
        <div className="mb-3">
          <ErrorNotice
            message={errorText(reservations.error)}
            onRetry={() => void reservations.refetch()}
          />
        </div>
      )}
      <FullCalendar
        plugins={[timeGridPlugin, interactionPlugin, listPlugin, luxon3Plugin]}
        timeZone={UK_ZONE}
        locales={[plLocale, enGbLocale]}
        locale={i18n.language === 'pl' ? 'pl' : 'en-gb'}
        views={{
          nextDays: { type: 'timeGrid', duration: { days: 7 }, buttonText: t('calendar.week') },
        }}
        initialView={narrow ? 'timeGridDay' : 'nextDays'}
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: narrow ? 'timeGridDay,listWeek' : 'nextDays,timeGridDay,listWeek',
        }}
        firstDay={1}
        slotDuration="00:30:00"
        slotLabelFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
        eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
        allDaySlot={false}
        nowIndicator
        selectable
        selectMirror
        selectOverlap
        scrollTime={`${String(Math.max(0, new Date().getUTCHours() - 1)).padStart(2, '0')}:00:00`}
        height={narrow ? 560 : 640}
        events={events}
        datesSet={changeDates}
        select={select}
      />
    </Card>
  );
}
