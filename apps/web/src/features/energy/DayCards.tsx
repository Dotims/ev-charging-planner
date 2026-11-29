import { Leaf } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { DailyMix, DayMix } from '../../api/types';
import { percent } from '../../lib/format';
import { formatDate, formatTime } from '../../lib/time';
import { fuelColor, sortFuels } from './fuels';

// The same share of slots the API needs before it ranks a day.
const RANKED_COVERAGE = 0.9;

export function DayCards({ data }: { data: DailyMix }) {
  return (
    <ul className="grid gap-3 md:grid-cols-3">
      {data.days.map((day) => (
        <DayCard key={day.date} day={day} cleanest={data.cleanest === day.date} />
      ))}
    </ul>
  );
}

function DayCard({ day, cleanest }: { day: DayMix; cleanest: boolean }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const partial = day.slots.available < day.slots.expected;
  const ranked = day.slots.available >= day.slots.expected * RANKED_COVERAGE;

  return (
    <li
      className={`flex flex-col gap-3 rounded-xl border p-4 ${cleanest ? 'border-accent bg-accent-soft/40' : 'border-line'}`}
      aria-label={`${t(`dayTitle.${day.label}`)}, ${formatDate(`${day.date}T12:00:00Z`, locale)}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{t(`dayTitle.${day.label}`)}</p>
          <p className="text-sm text-muted">{formatDate(`${day.date}T12:00:00Z`, locale)}</p>
        </div>
        {cleanest && (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-text">
            <Leaf size={12} aria-hidden />
            {t('energy.cleanest')}
          </span>
        )}
      </div>

      {day.cleanShare === null || day.mix === null ? (
        <p className="text-sm text-muted">{t('energy.noData')}</p>
      ) : (
        <>
          <p>
            <span className="text-4xl font-semibold tabular-nums tracking-tight">
              {percent(day.cleanShare, locale)}
            </span>{' '}
            <span className="text-sm text-muted">{t('energy.clean')}</span>
          </p>
          <MixBar mix={day.mix} />
          <ul className="space-y-1 text-sm">
            {day.mix.slice(0, 3).map((fuel) => (
              <li key={fuel.fuel} className="flex items-center gap-2">
                <span
                  className="size-2.5 rounded-sm"
                  style={{ background: fuelColor(fuel.fuel) }}
                  aria-hidden
                />
                <span className="flex-1">
                  {t(`fuel.${fuel.fuel}`, { defaultValue: fuel.fuel })}
                </span>
                <span className="tabular-nums text-muted">{percent(fuel.share, locale)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {partial && day.dataUntil && (
        <p className="mt-auto rounded-lg bg-warning-soft px-3 py-2 text-xs">
          {t('energy.partial', {
            time: formatTime(day.dataUntil, locale),
            available: day.slots.available,
            expected: day.slots.expected,
          })}{' '}
          {!ranked && t('energy.notCompared')}
        </p>
      )}
    </li>
  );
}

function MixBar({ mix }: { mix: NonNullable<DayMix['mix']> }) {
  const { t, i18n } = useTranslation();
  const total = mix.reduce((sum, fuel) => sum + fuel.share, 0) || 1;
  return (
    <div
      className="flex h-3 gap-[2px] overflow-hidden rounded-full"
      role="img"
      aria-label={mix
        .map(
          (fuel) =>
            `${t(`fuel.${fuel.fuel}`, { defaultValue: fuel.fuel })} ${percent(fuel.share, i18n.language)}`,
        )
        .join(', ')}
    >
      {sortFuels(mix)
        .filter((fuel) => fuel.share > 0)
        .map((fuel) => (
          <span
            key={fuel.fuel}
            title={`${t(`fuel.${fuel.fuel}`, { defaultValue: fuel.fuel })}: ${percent(fuel.share, i18n.language)}`}
            style={{ width: `${(fuel.share / total) * 100}%`, background: fuelColor(fuel.fuel) }}
          />
        ))}
    </div>
  );
}
