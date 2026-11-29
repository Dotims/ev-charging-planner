import { Suspense, lazy, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBestWindow, useDailyMix, useTimeline } from '../../api/queries';
import { Card, ErrorNotice, SectionTitle, Skeleton } from '../../components/ui';
import { useErrorText } from '../../components/error-text';
import { percent } from '../../lib/format';
import { formatTime } from '../../lib/time';
import { BestWindowCard } from './BestWindowCard';
import { DayCards } from './DayCards';
import { MixLegend, MixTable } from './MixTable';

// Recharts is large; the page shows the window and the day cards before the chart arrives.
const CleanTimeline = lazy(async () => ({
  default: (await import('./CleanTimeline')).CleanTimeline,
}));

export function EnergyPage() {
  const { t, i18n } = useTranslation();
  const errorText = useErrorText();
  const [hours, setHours] = useState(3);
  const mix = useDailyMix();
  const timeline = useTimeline();
  const best = useBestWindow(hours);
  const cleanest = mix.data?.days.find((day) => day.date === mix.data?.cleanest);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="max-w-3xl font-display text-3xl font-semibold text-balance sm:text-4xl">
          {t('app.tagline')}
        </h1>
      </div>

      <BestWindowCard hours={hours} onHoursChange={setHours} query={best} />

      <Card>
        <SectionTitle title={t('energy.title')} subtitle={t('energy.subtitle')} />
        {mix.isError ? (
          <ErrorNotice message={errorText(mix.error)} onRetry={() => void mix.refetch()} />
        ) : !mix.data ? (
          <div className="grid gap-3 md:grid-cols-3">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-52" />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {mix.data.stale && (
              <p role="status" className="border-l-2 border-[var(--fuel-solar)] pl-3 text-sm">
                {t('energy.stale', { time: formatTime(mix.data.generatedAt, i18n.language) })}
              </p>
            )}
            {cleanest?.cleanShare != null && (
              <p className="text-sm">
                {t('energy.summary', {
                  day: t(`day.${cleanest.label}`),
                  Day: t(`dayTitle.${cleanest.label}`),
                  share: percent(cleanest.cleanShare, i18n.language),
                })}
              </p>
            )}
            <DayCards data={mix.data} />
            <MixLegend />
            <MixTable data={mix.data} />
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle title={t('timeline.title')} subtitle={t('timeline.subtitle')} />
        {timeline.isError ? (
          <ErrorNotice
            message={errorText(timeline.error)}
            onRetry={() => void timeline.refetch()}
          />
        ) : !timeline.data ? (
          <Skeleton className="h-64" />
        ) : (
          <>
            <Suspense fallback={<Skeleton className="h-64" />}>
              <CleanTimeline timeline={timeline.data} best={best.data} />
            </Suspense>
            <p className="mt-2 text-xs text-muted">
              {t('energy.updated', { time: formatTime(timeline.data.generatedAt, i18n.language) })}
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
