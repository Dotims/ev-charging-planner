import { AppError } from '../http/errors.js';
import { HOUR_MS, UK_ZONE, nextSlotStart, ukDays } from '../time.js';
import { findBestWindow, type CleanSlot } from './best-window.js';
import type { CarbonClient, GenerationInterval } from './carbon-client.js';
import { cleanShareOf, cleanestDay, dayMix } from './daily-mix.js';

const DAY_LABELS = ['today', 'tomorrow', 'dayAfterTomorrow'] as const;
const WINDOW_HORIZON_MS = 48 * HOUR_MS;

interface Forecast {
  intervals: GenerationInterval[];
  fetchedAt: Date;
  stale: boolean;
}

export interface EnergyServiceOptions {
  carbon: CarbonClient;
  now: () => Date;
  cacheTtlMs?: number;
  staleLimitMs?: number;
}

export type EnergyService = ReturnType<typeof createEnergyService>;

export function createEnergyService({
  carbon,
  now,
  cacheTtlMs = 10 * 60 * 1000,
  staleLimitMs = 6 * HOUR_MS,
}: EnergyServiceOptions) {
  let cached: { dayKey: string; fetchedAt: Date; intervals: GenerationInterval[] } | null = null;
  let pending: Promise<Forecast> | null = null;

  async function load(): Promise<Forecast> {
    const current = now();
    const [today, , dayAfterTomorrow] = ukDays(current, 3);
    const age = cached ? current.getTime() - cached.fetchedAt.getTime() : Infinity;
    if (cached && cached.dayKey === today.date && age < cacheTtlMs) {
      return { intervals: cached.intervals, fetchedAt: cached.fetchedAt, stale: false };
    }

    try {
      const intervals = await carbon.getGeneration(today.start, dayAfterTomorrow.end);
      cached = { dayKey: today.date, fetchedAt: current, intervals };
      return { intervals, fetchedAt: current, stale: false };
    } catch (error) {
      if (cached && age < staleLimitMs) {
        return { intervals: cached.intervals, fetchedAt: cached.fetchedAt, stale: true };
      }
      throw new AppError(
        502,
        'UPSTREAM_UNAVAILABLE',
        'Carbon Intensity API is unavailable',
        undefined,
        {
          cause: error,
        },
      );
    }
  }

  // Requests that arrive while the forecast is loading share one call to the API.
  function forecast(): Promise<Forecast> {
    pending ??= load().finally(() => {
      pending = null;
    });
    return pending;
  }

  return {
    async dailyMix() {
      const { intervals, fetchedAt, stale } = await forecast();
      const days = ukDays(now(), 3).map((day, index) => ({
        label: DAY_LABELS[index],
        ...dayMix(intervals, day),
      }));
      return {
        timezone: UK_ZONE,
        generatedAt: fetchedAt.toISOString(),
        stale,
        cleanest: cleanestDay(days),
        days: days.map((day) => ({
          label: day.label,
          date: day.date,
          slots: day.slots,
          dataFrom: day.dataFrom?.toISOString() ?? null,
          dataUntil: day.dataUntil?.toISOString() ?? null,
          cleanShare: day.cleanShare === null ? null : round(day.cleanShare),
          mix: day.mix?.map((fuel) => ({ ...fuel, share: round(fuel.share) })) ?? null,
        })),
      };
    },

    async timeline() {
      const { intervals, fetchedAt, stale } = await forecast();
      const [today, , dayAfterTomorrow] = ukDays(now(), 3);
      const slots = intervals
        .filter((interval) => interval.from >= today.start && interval.from < dayAfterTomorrow.end)
        .map(toCleanSlot);
      return {
        timezone: UK_ZONE,
        generatedAt: fetchedAt.toISOString(),
        stale,
        slots: slots.map((slot) => ({
          from: slot.from.toISOString(),
          to: slot.to.toISOString(),
          cleanShare: round(slot.cleanShare),
        })),
      };
    },

    async bestWindow(hours: number) {
      const { intervals, fetchedAt, stale } = await forecast();
      const current = now();
      const from = nextSlotStart(current);
      const until = new Date(current.getTime() + WINDOW_HORIZON_MS);
      const candidates = intervals
        .filter((interval) => interval.from >= from && interval.to <= until)
        .map(toCleanSlot);

      const window = findBestWindow(candidates, hours * 2);
      if (!window) {
        throw new AppError(404, 'NO_WINDOW', `The forecast has no ${hours} h of consecutive data`, {
          hours,
          availableSlots: candidates.length,
        });
      }
      const averageCleanShare =
        candidates.reduce((sum, slot) => sum + slot.cleanShare, 0) / candidates.length;

      return {
        timezone: UK_ZONE,
        hours,
        start: window.start.toISOString(),
        end: window.end.toISOString(),
        cleanShare: round(window.cleanShare),
        averageCleanShare: round(averageCleanShare),
        searched: { from: from.toISOString(), until: until.toISOString() },
        generatedAt: fetchedAt.toISOString(),
        stale,
      };
    },
  };
}

function toCleanSlot(interval: GenerationInterval): CleanSlot {
  return { from: interval.from, to: interval.to, cleanShare: cleanShareOf(interval.mix) };
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
