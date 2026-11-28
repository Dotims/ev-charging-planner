import type { UkDay } from '../time.js';
import type { GenerationInterval } from './carbon-client.js';

export const CLEAN_FUELS = new Set(['biomass', 'nuclear', 'hydro', 'wind', 'solar']);

// A day with fewer slots than this is shown but not ranked: its average covers only part of the day.
const MIN_COVERAGE_TO_RANK = 0.9;

export interface FuelShare {
  fuel: string;
  share: number;
  clean: boolean;
}

export interface DayMix {
  date: string;
  slots: { available: number; expected: number };
  dataFrom: Date | null;
  dataUntil: Date | null;
  mix: FuelShare[] | null;
  cleanShare: number | null;
}

export function cleanShareOf(mix: Record<string, number>): number {
  let sum = 0;
  for (const [fuel, share] of Object.entries(mix)) {
    if (CLEAN_FUELS.has(fuel)) sum += share;
  }
  return sum;
}

export function dayMix(intervals: GenerationInterval[], day: UkDay): DayMix {
  const inDay = intervals.filter(
    (interval) => interval.from >= day.start && interval.from < day.end,
  );
  const slots = { available: inDay.length, expected: day.expectedSlots };
  const first = inDay[0];
  const last = inDay[inDay.length - 1];
  if (!first || !last) {
    return { date: day.date, slots, dataFrom: null, dataUntil: null, mix: null, cleanShare: null };
  }

  const fuels = new Set(inDay.flatMap((interval) => Object.keys(interval.mix)));
  const mix = [...fuels]
    .map((fuel) => ({
      fuel,
      share: average(inDay.map((interval) => interval.mix[fuel] ?? 0)),
      clean: CLEAN_FUELS.has(fuel),
    }))
    .sort((a, b) => b.share - a.share);

  return {
    date: day.date,
    slots,
    dataFrom: first.from,
    dataUntil: last.to,
    mix,
    cleanShare: average(inDay.map((interval) => cleanShareOf(interval.mix))),
  };
}

export function cleanestDay(days: DayMix[]): string | null {
  const withData = days.filter((day) => day.cleanShare !== null);
  const ranked = withData.filter(
    (day) => day.slots.available >= day.slots.expected * MIN_COVERAGE_TO_RANK,
  );
  const candidates = ranked.length > 0 ? ranked : withData;
  let best: DayMix | null = null;
  for (const day of candidates) {
    if (best === null || (day.cleanShare ?? 0) > (best.cleanShare ?? 0)) best = day;
  }
  return best?.date ?? null;
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
