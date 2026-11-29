import type { UseQueryResult } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { BestWindow, Timeline } from '../../api/types';
import { buttonClass } from '../../components/button';
import { ErrorNotice, HoursPicker, Skeleton } from '../../components/ui';
import { useErrorText } from '../../components/error-text';
import { percent } from '../../lib/format';
import { formatRange, rangeParts } from '../../lib/time';
import { CleanTimeline } from './CleanTimeline';

/** The page's answer first: when to charge for the chosen time, and the forecast behind it. */
export function BestWindowCard({
  hours,
  onHoursChange,
  query,
  timeline,
}: {
  hours: number;
  onHoursChange: (hours: number) => void;
  query: UseQueryResult<BestWindow>;
  timeline: UseQueryResult<Timeline>;
}) {
  const { t, i18n } = useTranslation();
  const errorText = useErrorText();
  const locale = i18n.language;
  const days = {
    today: t('day.today'),
    tomorrow: t('day.tomorrow'),
    dayAfterTomorrow: t('day.dayAfterTomorrow'),
  };
  const best = query.data;
  const parts = best && rangeParts(best.start, best.end, locale, days);

  return (
    <section aria-labelledby="window-title">
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end">
        <header>
          <h1
            id="window-title"
            className="text-[2rem] leading-tight font-semibold tracking-tight sm:text-5xl"
          >
            {t('window.title')}
          </h1>
          <p className="mt-3 max-w-xl text-muted">{t('window.subtitle')}</p>
        </header>
        <HoursPicker
          label={t('window.hoursLabel')}
          name="window-hours"
          value={hours}
          onChange={onHoursChange}
        />
      </div>

      <div
        className="mt-10 border-t border-line pt-8"
        aria-live="polite"
        aria-busy={query.isFetching}
      >
        {query.isError ? (
          <ErrorNotice
            message={errorText(query.error, { hours })}
            onRetry={() => void query.refetch()}
          />
        ) : !best || !parts ? (
          <Skeleton className="h-36" />
        ) : (
          <div
            className={`flex flex-wrap items-end gap-x-14 gap-y-8 transition-opacity ${query.isPlaceholderData ? 'opacity-50' : ''}`}
          >
            <p className="sr-only">{formatRange(best.start, best.end, locale, days)}</p>
            <dl className="grid grid-cols-2 gap-x-10 gap-y-8 sm:flex sm:gap-x-14">
              <Figure label={t('window.from')} value={parts.from} note={parts.day} day hidden />
              <Figure
                label={t('window.to')}
                value={parts.to}
                note={parts.endDay ?? parts.day}
                day
                hidden
              />
              <Figure
                label={t('window.clean')}
                value={percent(best.cleanShare, locale)}
                note={
                  best.cleanShare - best.averageCleanShare >= 0.5
                    ? t('window.better', {
                        diff: Math.round(best.cleanShare - best.averageCleanShare),
                        average: percent(best.averageCleanShare, locale),
                      })
                    : t('window.same')
                }
              />
            </dl>
            <Link
              to={`/reservations?start=${encodeURIComponent(best.start)}&hours=${best.hours}`}
              className={`${buttonClass.primary} lg:ml-auto`}
            >
              {t('window.book')} <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        )}
      </div>

      <div className="mt-12">
        {timeline.isError ? (
          <ErrorNotice
            message={errorText(timeline.error)}
            onRetry={() => void timeline.refetch()}
          />
        ) : !timeline.data ? (
          <Skeleton className="h-64" />
        ) : (
          <CleanTimeline timeline={timeline.data} best={best} />
        )}
      </div>
    </section>
  );
}

function Figure({
  label,
  value,
  note,
  day = false,
  hidden = false,
}: {
  label: string;
  value: string;
  note: ReactNode;
  day?: boolean;
  hidden?: boolean;
}) {
  return (
    <div aria-hidden={hidden || undefined} className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="figure mt-3 text-5xl sm:text-6xl">{value}</dd>
      <dd className={`mt-3 text-sm text-muted ${day ? 'first-letter:uppercase' : ''}`}>{note}</dd>
    </div>
  );
}
