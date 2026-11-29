import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { BestWindow, Timeline } from '../../api/types';
import { percent } from '../../lib/format';
import { useNow } from '../../lib/now';
import { formatDate, formatTime, inUk, relativeDay } from '../../lib/time';

const GRID = [25, 50, 75, 100];
const TICK_HOURS = new Set([6, 12, 18]);

type Slot = Timeline['slots'][number];

/** Clean share of every half hour as a column; the chosen window in green, the past dimmed. */
export function CleanTimeline({ timeline, best }: { timeline: Timeline; best?: BestWindow }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const now = useNow();
  const [active, setActive] = useState<number | null>(null);
  const slots = timeline.slots;
  const first = slots[0];
  const last = slots.at(-1);
  if (!first || !last) return null;

  const start = Date.parse(first.from);
  const span = Date.parse(last.to) - start;
  const x = (ms: number) => ((ms - start) / span) * 100;
  const bestFrom = best ? Date.parse(best.start) : Number.NaN;
  const bestTo = best ? Date.parse(best.end) : Number.NaN;
  const inBest = (slot: Slot) => Date.parse(slot.from) >= bestFrom && Date.parse(slot.to) <= bestTo;
  const atHour = (slot: Slot, hours: (hour: number) => boolean) => {
    const time = inUk(slot.from);
    return time.minute === 0 && hours(time.hour);
  };
  const midnights = slots.filter((slot) => atHour(slot, (hour) => hour === 0));
  const ticks = slots.filter((slot) => atHour(slot, (hour) => TICK_HOURS.has(hour)));
  const dayName = (iso: string) => {
    const label = relativeDay(iso, new Date(now));
    return label ? t(`dayTitle.${label}`) : formatDate(iso, locale);
  };
  const nowX = now > start && now < start + span ? x(now) : null;
  const shown = active === null ? null : slots[active];

  function point(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const ms = start + ((event.clientX - box.left) / box.width) * span;
    const index = slots.findIndex((slot) => Date.parse(slot.to) > ms);
    setActive(index === -1 ? slots.length - 1 : index);
  }

  function step(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
    if (event.key === 'Home') setActive(0);
    else if (event.key === 'End') setActive(slots.length - 1);
    else if (event.key in moves) {
      const from = active ?? slots.findIndex((slot) => Date.parse(slot.to) > now);
      setActive(Math.min(slots.length - 1, Math.max(0, from + moves[event.key]!)));
    } else return;
    event.preventDefault();
  }

  return (
    <figure className="select-none">
      <div className="relative mb-2 h-5 text-xs font-medium" aria-hidden>
        {midnights.map((slot) => (
          <span
            key={slot.from}
            className="absolute top-0 pl-1.5"
            style={{ left: `${x(Date.parse(slot.from))}%` }}
          >
            {dayName(slot.from)}
          </span>
        ))}
      </div>

      <div className="flex">
        <div
          className="relative h-44 flex-1 touch-pan-y border-b border-line-strong outline-offset-4 sm:h-56"
          tabIndex={0}
          role="group"
          aria-label={t('timeline.label')}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={() => setActive(null)}
          onKeyDown={step}
          onBlur={() => setActive(null)}
        >
          {GRID.map((line) => (
            <div
              key={line}
              aria-hidden
              className="absolute inset-x-0 border-t border-line"
              style={{ bottom: `${line}%` }}
            />
          ))}
          {midnights.map((slot) => (
            <div
              key={slot.from}
              aria-hidden
              className="absolute top-[-1.75rem] bottom-0 border-l border-line-strong"
              style={{ left: `${x(Date.parse(slot.from))}%` }}
            />
          ))}
          {best && (
            <div
              aria-hidden
              className="absolute -top-2.5 border-t-2 border-accent"
              style={{ left: `${x(bestFrom)}%`, width: `${x(bestTo) - x(bestFrom)}%` }}
            />
          )}

          {slots.map((slot, index) => {
            const left = x(Date.parse(slot.from));
            const width = x(Date.parse(slot.to)) - left;
            const tone = inBest(slot)
              ? 'bg-accent'
              : Date.parse(slot.to) <= now
                ? 'bg-bar opacity-45'
                : 'bg-bar';
            return (
              <div
                key={slot.from}
                aria-hidden
                className="absolute bottom-0 top-0"
                style={{ left: `${left}%`, width: `${width}%` }}
              >
                <div
                  className={`absolute inset-x-px bottom-0 rounded-t-[2px] max-sm:inset-x-[0.5px] ${tone} ${active === index ? 'brightness-125 dark:brightness-150' : ''}`}
                  style={{ height: `${slot.cleanShare}%` }}
                />
              </div>
            );
          })}

          {nowX !== null && (
            <div
              aria-hidden
              className="absolute inset-y-0 border-l border-muted"
              style={{ left: `${nowX}%` }}
            >
              <span className="absolute top-1 left-1.5 text-[0.6875rem] text-muted">
                {t('timeline.now')}
              </span>
            </div>
          )}

          {shown && active !== null && (
            <Readout slot={shown} left={x(Date.parse(shown.from))} locale={locale} />
          )}
        </div>
        <div
          className="relative w-11 shrink-0 text-right text-xs tabular-nums text-muted"
          aria-hidden
        >
          {GRID.map((line) => (
            <span
              key={line}
              className="absolute right-0 translate-y-1/2"
              style={{ bottom: `${line}%` }}
            >
              {line}%
            </span>
          ))}
        </div>
      </div>

      <div className="relative mr-11 h-6 text-xs tabular-nums text-muted" aria-hidden>
        {ticks.map((slot) => (
          <span
            key={slot.from}
            className={`absolute top-1.5 -translate-x-1/2 ${inUk(slot.from).hour === 12 ? '' : 'max-sm:hidden'}`}
            style={{ left: `${x(Date.parse(slot.from))}%` }}
          >
            {formatTime(slot.from, locale)}
          </span>
        ))}
      </div>

      <p className="sr-only" aria-live="polite">
        {shown &&
          `${formatDate(shown.from, locale)} ${formatTime(shown.from, locale)}: ${t('timeline.tooltip', { share: percent(shown.cleanShare, locale) })}`}
      </p>

      <figcaption className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
        <Key className="bg-accent">{t('timeline.keyBest')}</Key>
        <Key className="bg-bar">{t('timeline.keyOther')}</Key>
        <Key className="bg-bar opacity-45">{t('timeline.keyPast')}</Key>
        <span className="sm:ml-auto">
          {t('energy.updated', { time: formatTime(timeline.generatedAt, locale) })}
        </span>
      </figcaption>
    </figure>
  );
}

function Key({ className, children }: { className: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`size-2.5 ${className}`} aria-hidden />
      {children}
    </span>
  );
}

function Readout({ slot, left, locale }: { slot: Slot; left: number; locale: string }) {
  // Near an edge the readout hangs inwards instead of spilling out of the chart.
  const align = left < 12 ? 'translate-x-0' : left > 82 ? '-translate-x-full' : '-translate-x-1/2';
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute z-10 w-max rounded-md border border-line bg-surface px-3 py-2 shadow-lg ${align}`}
      style={{ left: `${left}%`, bottom: `calc(${Math.min(slot.cleanShare, 88)}% + 0.75rem)` }}
    >
      <p className="text-sm font-semibold tabular-nums">{percent(slot.cleanShare, locale)}</p>
      <p className="text-xs text-muted">
        {formatDate(slot.from, locale)}, {formatTime(slot.from, locale)}
      </p>
    </div>
  );
}
