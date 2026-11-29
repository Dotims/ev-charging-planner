import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import type { BestWindow, Timeline } from '../../api/types';
import { percent } from '../../lib/format';
import { useNow } from '../../lib/now';
import { formatDate, formatTime, inUk, relativeDay } from '../../lib/time';

const SIX_HOURS = 6 * 60 * 60 * 1000;
const WIDE = '(min-width: 640px)';

// On a phone the band is too narrow for its name, so the subtitle explains it instead.
function useWide() {
  return useSyncExternalStore(
    (onChange) => {
      const query = matchMedia(WIDE);
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => matchMedia(WIDE).matches,
  );
}

interface Point {
  t: number;
  clean: number;
  from: string;
  to: string;
}

export function CleanTimeline({ timeline, best }: { timeline: Timeline; best?: BestWindow }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const now = useNow();
  const wide = useWide();
  const points: Point[] = timeline.slots.map((slot) => ({
    t: Date.parse(slot.from),
    clean: slot.cleanShare,
    from: slot.from,
    to: slot.to,
  }));
  const last = points.at(-1);
  if (!last) return null;
  // A step chart draws each value until the next point, so the last half hour needs its end too.
  const end = Date.parse(last.to);
  const data = [...points, { ...last, t: end }];
  const start = points[0]!.t;
  const ticks = Array.from(
    { length: Math.floor((end - start) / SIX_HOURS) + 1 },
    (_, i) => start + i * SIX_HOURS,
  );

  // Midnights get a rule with the day's name; the axis keeps only the hours.
  const midnights = ticks.filter((value) => inUk(new Date(value).toISOString()).hour === 0);
  const tick = (value: number) =>
    midnights.includes(value) ? '' : formatTime(new Date(value).toISOString(), locale);
  const dayName = (value: number) => {
    const iso = new Date(value).toISOString();
    const label = relativeDay(iso, new Date(now));
    return label ? t(`dayTitle.${label}`) : formatDate(iso, locale);
  };

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 28, right: 0, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="2 4" />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={[start, end]}
            ticks={ticks}
            tickFormatter={tick}
            stroke="var(--line)"
            tick={{ fill: 'var(--muted)', fontSize: 12 }}
            tickLine={false}
            tickMargin={8}
          />
          <YAxis
            orientation="right"
            domain={[0, 100]}
            ticks={[25, 50, 75, 100]}
            tickFormatter={(value: number) => `${value}%`}
            tick={{ fill: 'var(--muted)', fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          {midnights.map((value) => (
            <ReferenceLine
              key={value}
              x={value}
              stroke="var(--line)"
              label={{
                value: dayName(value),
                position: 'insideTopLeft',
                offset: 0,
                dy: -22,
                dx: 6,
                fill: 'var(--text)',
                fontSize: 12,
                fontWeight: 600,
              }}
            />
          ))}
          {best && (
            <ReferenceArea
              x1={Date.parse(best.start)}
              x2={Date.parse(best.end)}
              y1={0}
              y2={100}
              fill="var(--accent)"
              fillOpacity={0.14}
              ifOverflow="hidden"
              label={
                wide && {
                  value: t('timeline.best'),
                  position: 'insideTop',
                  fill: 'var(--accent)',
                  fontSize: 11,
                  fontWeight: 600,
                }
              }
            />
          )}
          {now > start && now < end && (
            <ReferenceLine
              x={now}
              stroke="var(--muted)"
              strokeDasharray="3 3"
              label={{
                value: t('timeline.now'),
                position: 'insideTopLeft',
                fill: 'var(--muted)',
                fontSize: 11,
              }}
            />
          )}
          <Tooltip
            cursor={{ stroke: 'var(--muted)', strokeWidth: 1 }}
            content={(props: TooltipContentProps) => <TimelineTooltip {...props} />}
          />
          <Area
            type="stepAfter"
            dataKey="clean"
            stroke="var(--accent)"
            strokeWidth={2}
            fill="var(--accent)"
            fillOpacity={0.06}
            isAnimationActive={false}
            activeDot={{ r: 4, stroke: 'var(--surface)', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function TimelineTooltip({ active, payload }: TooltipContentProps) {
  const { t, i18n } = useTranslation();
  const point = payload?.[0]?.payload as Point | undefined;
  if (!active || !point) return null;
  const locale = i18n.language;
  return (
    <div className="rounded-sm border border-line bg-surface px-3 py-2 text-xs shadow-md">
      <p className="text-muted">
        {formatDate(point.from, locale)} {formatTime(point.from, locale)}–
        {formatTime(point.to, locale)}
      </p>
      <p className="mt-0.5 font-semibold">
        {t('timeline.tooltip', { share: percent(point.clean, locale) })}
      </p>
    </div>
  );
}
