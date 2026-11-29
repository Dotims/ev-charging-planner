import type { UseQueryResult } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { BestWindow } from '../../api/types';
import { Card, ErrorNotice, HoursPicker, SectionTitle, Skeleton } from '../../components/ui';
import { useErrorText } from '../../components/error-text';
import { percent } from '../../lib/format';
import { formatDate, formatRange, rangeParts } from '../../lib/time';

export function BestWindowCard({
  hours,
  onHoursChange,
  query,
}: {
  hours: number;
  onHoursChange: (hours: number) => void;
  query: UseQueryResult<BestWindow>;
}) {
  const { t, i18n } = useTranslation();
  const errorText = useErrorText();
  const days = {
    today: t('day.today'),
    tomorrow: t('day.tomorrow'),
    dayAfterTomorrow: t('day.dayAfterTomorrow'),
  };
  const best = query.data;

  return (
    <Card>
      <SectionTitle title={t('window.title')} subtitle={t('window.subtitle')} />
      <div className="grid gap-6 md:grid-cols-[minmax(0,20rem)_1fr] md:items-center">
        <HoursPicker
          label={t('window.hoursLabel')}
          name="window-hours"
          value={hours}
          onChange={onHoursChange}
        />
        <div aria-live="polite" aria-busy={query.isFetching}>
          {query.isError ? (
            <ErrorNotice
              message={errorText(query.error, { hours })}
              onRetry={() => void query.refetch()}
            />
          ) : !best ? (
            <Skeleton className="h-24" />
          ) : (
            <div className={`transition-opacity ${query.isPlaceholderData ? 'opacity-50' : ''}`}>
              <p className="text-sm text-muted">
                {t('window.best')} · {formatDate(best.start, i18n.language)} · {t('common.ukTime')}
              </p>
              <WindowTime start={best.start} end={best.end} days={days} />
              <p className="mt-2 text-sm">
                <span className="font-semibold text-accent">
                  {t('window.share', { share: percent(best.cleanShare, i18n.language) })}
                </span>
                <span className="text-muted">
                  {', '}
                  {best.cleanShare - best.averageCleanShare >= 0.5
                    ? t('window.better', {
                        diff: Math.round(best.cleanShare - best.averageCleanShare),
                        average: percent(best.averageCleanShare, i18n.language),
                      })
                    : t('window.same')}
                </span>
              </p>
              <Link
                to={`/reservations?start=${encodeURIComponent(best.start)}&hours=${best.hours}`}
                className="mt-5 inline-flex items-center gap-2 rounded-sm bg-accent px-4 py-2.5 text-sm font-medium text-accent-text transition-opacity hover:opacity-90"
              >
                {t('window.book')} <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function WindowTime({
  start,
  end,
  days,
}: {
  start: string;
  end: string;
  days: Parameters<typeof formatRange>[3];
}) {
  const { i18n } = useTranslation();
  const parts = rangeParts(start, end, i18n.language, days);
  return (
    <p className="mt-1">
      <span className="sr-only">{formatRange(start, end, i18n.language, days)}</span>
      <span aria-hidden className="flex flex-wrap items-baseline gap-x-3">
        <span className="first-letter:uppercase text-lg text-muted">{parts.day}</span>
        <span className="font-display text-5xl font-medium sm:text-6xl">
          {parts.from}
          <span className="px-2 text-muted">–</span>
          {parts.endDay && (
            <span className="pr-2 text-lg font-normal tracking-normal text-muted">
              {parts.endDay}
            </span>
          )}
          {parts.to}
        </span>
      </span>
    </p>
  );
}
