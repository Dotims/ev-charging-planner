import type { UseQueryResult } from '@tanstack/react-query';
import { ArrowRight, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { BestWindow } from '../../api/types';
import { Card, ErrorNotice, HoursPicker, SectionTitle, Skeleton } from '../../components/ui';
import { useErrorText } from '../../components/error-text';
import { percent } from '../../lib/format';
import { formatRange } from '../../lib/time';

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
              <p className="flex items-center gap-1.5 text-sm text-muted">
                <Clock size={14} aria-hidden /> {t('window.best')} ({t('common.ukTime')})
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
                {formatRange(best.start, best.end, i18n.language, days)}
              </p>
              <p className="mt-1 text-sm">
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
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-text hover:opacity-90"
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
