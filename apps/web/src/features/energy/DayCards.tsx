import { useTranslation } from 'react-i18next';
import type { DailyMix, DayMix } from '../../api/types';
import { percent } from '../../lib/format';
import { formatDate, formatTime } from '../../lib/time';
import { FUEL_ORDER, fuelColor, sortFuels } from './fuels';

// The same share of slots the API needs before it ranks a day.
const RANKED_COVERAGE = 0.9;

/** One row per day: the clean share, then the whole mix as one bar split into sources. */
export function DayCards({ data }: { data: DailyMix }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {data.days.map((day) => (
        <DayRow key={day.date} day={day} cleanest={data.cleanest === day.date} />
      ))}
    </ul>
  );
}

function DayRow({ day, cleanest }: { day: DayMix; cleanest: boolean }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const partial = day.slots.available < day.slots.expected;
  const ranked = day.slots.available >= day.slots.expected * RANKED_COVERAGE;
  const date = formatDate(`${day.date}T12:00:00Z`, locale);

  return (
    <li
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 py-5 md:grid-cols-[9rem_8.5rem_minmax(0,1fr)]"
      aria-label={`${t(`dayTitle.${day.label}`)}, ${date}`}
    >
      <div>
        <p className="font-semibold">{t(`dayTitle.${day.label}`)}</p>
        <p className="text-sm text-muted">{date}</p>
        {cleanest && <p className="mt-1 text-xs font-medium text-accent">{t('energy.cleanest')}</p>}
      </div>

      {day.cleanShare === null || day.mix === null ? (
        <p className="col-span-2 text-sm text-muted md:col-span-1">{t('energy.noData')}</p>
      ) : (
        <>
          <p className="text-right md:text-left">
            <span className="figure block text-4xl">{percent(day.cleanShare, locale)}</span>
            <span className="mt-1.5 block text-xs text-muted">{t('energy.clean')}</span>
          </p>
          <div className="col-span-2 md:col-span-1">
            <MixBar mix={day.mix} />
            {partial && day.dataUntil && (
              <p className="mt-2.5 flex gap-2 text-xs text-muted">
                <span className="mt-1 size-1.5 shrink-0 bg-warning" aria-hidden />
                <span>
                  {t('energy.partial', {
                    time: formatTime(day.dataUntil, locale),
                    available: day.slots.available,
                    expected: day.slots.expected,
                  })}{' '}
                  {!ranked && t('energy.notCompared')}
                </span>
              </p>
            )}
          </div>
        </>
      )}
    </li>
  );
}

function MixBar({ mix }: { mix: NonNullable<DayMix['mix']> }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const total = mix.reduce((sum, fuel) => sum + fuel.share, 0) || 1;
  const name = (fuel: string) => t(`fuel.${fuel}`, { defaultValue: fuel });
  return (
    <div
      className="flex h-7 gap-[2px]"
      role="img"
      aria-label={sortFuels(mix)
        .map((fuel) => `${name(fuel.fuel)} ${percent(fuel.share, locale)}`)
        .join(', ')}
    >
      {sortFuels(mix)
        .filter((fuel) => fuel.share > 0)
        .map((fuel) => {
          const known = FUEL_ORDER.includes(fuel.fuel) ? fuel.fuel : 'other';
          // A share prints inside its block only where it fits; the table has every value.
          const label =
            fuel.share >= 14 ? 'inline' : fuel.share >= 8 ? 'hidden sm:inline' : 'hidden';
          return (
            <span
              key={fuel.fuel}
              title={`${name(fuel.fuel)}: ${percent(fuel.share, locale)}`}
              className="flex min-w-0 items-center overflow-hidden rounded-[4px] pl-1.5"
              style={{
                width: `${(fuel.share / total) * 100}%`,
                background: fuelColor(fuel.fuel),
                color: `var(--ink-${known})`,
              }}
            >
              <span className={`${label} text-[0.6875rem] font-medium tabular-nums`}>
                {percent(fuel.share, locale)}
              </span>
            </span>
          );
        })}
    </div>
  );
}
