import enGbLocale from '@fullcalendar/core/locales/en-gb';
import plLocale from '@fullcalendar/core/locales/pl';
import type { DateSelectArg, DatesSetArg } from '@fullcalendar/core';
import interactionPlugin from '@fullcalendar/interaction';
import listPlugin from '@fullcalendar/list';
import luxon3Plugin from '@fullcalendar/luxon3';
import FullCalendar from '@fullcalendar/react';
import timeGridPlugin from '@fullcalendar/timegrid';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useReservationsBetween } from '../../api/queries';
import type { Charger } from '../../api/types';
import { buttonClass } from '../../components/button';
import { ErrorNotice, Section } from '../../components/ui';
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
  const calendar = useRef<FullCalendar>(null);
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [shown, setShown] = useState<number | 'all'>('all');
  const [narrow] = useState(narrowScreen);
  const [initialView] = useState(narrow ? 'timeGridDay' : 'nextDays');
  const [view, setView] = useState({ title: '', type: initialView });
  const reservations = useReservationsBetween(range);
  const api = () => calendar.current?.getApi();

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
        title: String(charger?.code ?? reservation.chargerId),
        // Yours are solid; other people's are a tint with the charger's colour on the edge.
        backgroundColor: reservation.mine
          ? color
          : `color-mix(in srgb, ${color} 20%, var(--surface))`,
        borderColor: color,
        classNames: [reservation.mine ? 'ev-mine' : 'ev-other'],
      };
    });

  function changeDates(arg: DatesSetArg) {
    // FullCalendar calls this again after every render it causes, so only real changes count.
    setView((current) =>
      current.title === arg.view.title && current.type === arg.view.type
        ? current
        : { title: arg.view.title, type: arg.view.type },
    );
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

  const views = [
    ...(narrow ? [] : [{ type: 'nextDays', label: t('calendar.week') }]),
    { type: 'timeGridDay', label: t('calendar.day') },
    { type: 'listWeek', label: t('calendar.list') },
  ];
  const chip = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors ${active ? 'border-fg bg-fg font-medium text-bg' : 'border-line text-muted hover:border-line-strong hover:text-fg'}`;
  const iconButton =
    'grid size-8 place-items-center rounded-md border border-line text-muted transition-colors hover:border-line-strong hover:text-fg';

  return (
    <Section
      className="min-w-0 lg:border-t-0 lg:pt-0"
      title={t('calendar.title')}
      subtitle={`${t('calendar.hint')} (${t('common.ukTime')})`}
    >
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className={iconButton}
            onClick={() => api()?.prev()}
            aria-label={t('calendar.prev')}
          >
            <ChevronLeft size={16} aria-hidden />
          </button>
          <button
            type="button"
            className={iconButton}
            onClick={() => api()?.next()}
            aria-label={t('calendar.next')}
          >
            <ChevronRight size={16} aria-hidden />
          </button>
          <button type="button" className={buttonClass.quiet} onClick={() => api()?.today()}>
            {t('calendar.today')}
          </button>
        </div>
        <p className="text-sm font-semibold" aria-live="polite">
          {view.title}
        </p>
        <div
          className="ml-auto flex divide-x divide-line overflow-hidden rounded-md border border-line"
          role="group"
          aria-label={t('calendar.views')}
        >
          {views.map((option) => (
            <button
              key={option.type}
              type="button"
              aria-pressed={view.type === option.type}
              onClick={() => api()?.changeView(option.type)}
              className={`px-3 py-1.5 text-xs transition-colors ${view.type === option.type ? 'bg-fg font-medium text-bg' : 'text-muted hover:bg-surface-2 hover:text-fg'}`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label={t('form.charger')}>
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
              className="size-2 shrink-0"
              style={{ background: chargerColor(index) }}
              aria-hidden
            />
            {charger.code}
          </button>
        ))}
      </div>

      {reservations.isError && (
        <div className="mb-4">
          <ErrorNotice
            message={errorText(reservations.error)}
            onRetry={() => void reservations.refetch()}
          />
        </div>
      )}

      <FullCalendar
        ref={calendar}
        plugins={[timeGridPlugin, interactionPlugin, listPlugin, luxon3Plugin]}
        timeZone={UK_ZONE}
        locales={[plLocale, enGbLocale]}
        locale={i18n.language === 'pl' ? 'pl' : 'en-gb'}
        views={{ nextDays: { type: 'timeGrid', duration: { days: 7 } } }}
        initialView={initialView}
        headerToolbar={false}
        dayHeaderFormat={{ weekday: 'short', day: 'numeric' }}
        firstDay={1}
        slotDuration="00:30:00"
        slotLabelInterval="01:00"
        slotLabelFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
        eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
        displayEventEnd={false}
        slotEventOverlap={false}
        allDaySlot={false}
        nowIndicator
        selectable
        selectMirror
        selectOverlap
        scrollTime={`${String(Math.max(0, new Date().getUTCHours() - 1)).padStart(2, '0')}:00:00`}
        height={narrow ? 560 : 660}
        events={events}
        datesSet={changeDates}
        select={select}
      />
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 bg-[var(--charger-1)]" aria-hidden />
          {t('calendar.keyMine')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-3 border-l-2 border-[var(--charger-1)] bg-[color-mix(in_srgb,var(--charger-1)_25%,var(--surface))]"
            aria-hidden
          />
          {t('calendar.keyOther')}
        </span>
      </p>
    </Section>
  );
}
