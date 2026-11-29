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
import { formatDate, formatTime, inUk } from '../../lib/time';

const SIX_HOURS = 6 * 60 * 60 * 1000;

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

  const tick = (value: number) => {
    const iso = new Date(value).toISOString();
    return inUk(iso).hour === 0 ? formatDate(iso, locale) : formatTime(iso, locale);
  };

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={[start, end]}
            ticks={ticks}
            tickFormatter={tick}
            stroke="var(--muted)"
            fontSize={12}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tickFormatter={(value: number) => `${value}%`}
            stroke="var(--muted)"
            fontSize={12}
            tickLine={false}
            axisLine={false}
          />
          {best && (
            <ReferenceArea
              x1={Date.parse(best.start)}
              x2={Date.parse(best.end)}
              fill="var(--accent)"
              fillOpacity={0.18}
              stroke="var(--accent)"
              strokeOpacity={0.6}
            />
          )}
          {now > start && now < end && (
            <ReferenceLine
              x={now}
              stroke="var(--muted)"
              strokeDasharray="4 4"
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
            fillOpacity={0.12}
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
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-sm">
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
