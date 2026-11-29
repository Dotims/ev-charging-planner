import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBestWindow, useDailyMix, useTimeline } from '../../api/queries';
import { ErrorNotice, Section, Skeleton } from '../../components/ui';
import { useErrorText } from '../../components/error-text';
import { percent } from '../../lib/format';
import { formatTime } from '../../lib/time';
import { BestWindowCard } from './BestWindowCard';
import { DayCards } from './DayCards';
import { MixLegend, MixTable } from './MixTable';

export function EnergyPage() {
  const { t, i18n } = useTranslation();
  const errorText = useErrorText();
  const [hours, setHours] = useState(3);
  const mix = useDailyMix();
  const timeline = useTimeline();
  const best = useBestWindow(hours);
  const cleanest = mix.data?.days.find((day) => day.date === mix.data?.cleanest);

  return (
    <div className="space-y-20">
      <BestWindowCard hours={hours} onHoursChange={setHours} query={best} timeline={timeline} />

      <Section
        title={t('energy.title')}
        subtitle={
          cleanest?.cleanShare != null
            ? t('energy.summary', {
                day: t(`day.${cleanest.label}`),
                Day: t(`dayTitle.${cleanest.label}`),
                share: percent(cleanest.cleanShare, i18n.language),
              })
            : undefined
        }
      >
        {mix.isError ? (
          <ErrorNotice message={errorText(mix.error)} onRetry={() => void mix.refetch()} />
        ) : !mix.data ? (
          <Skeleton className="h-72" />
        ) : (
          <div className="space-y-5">
            {mix.data.stale && (
              <p role="status" className="border-l-2 border-warning pl-3 text-sm">
                {t('energy.stale', { time: formatTime(mix.data.generatedAt, i18n.language) })}
              </p>
            )}
            <DayCards data={mix.data} />
            <MixLegend />
            <p className="max-w-3xl text-xs text-muted">{t('energy.subtitle')}</p>
            <MixTable data={mix.data} />
          </div>
        )}
      </Section>
    </div>
  );
}
