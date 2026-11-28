import { describe, expect, it } from 'vitest';
import { slotsFrom } from '../../test/intervals.js';
import { ukDays } from '../time.js';
import { cleanShareOf, cleanestDay, dayMix, type DayMix } from './daily-mix.js';

const NOW = new Date('2026-11-29T09:00:00Z');
const [today] = ukDays(NOW, 1);

describe('cleanShareOf', () => {
  it('adds biomass, nuclear, hydro, wind and solar', () => {
    const mix = {
      biomass: 5,
      nuclear: 15,
      hydro: 2,
      wind: 40,
      solar: 3,
      gas: 25,
      coal: 1,
      imports: 8,
      other: 1,
    };
    expect(cleanShareOf(mix)).toBe(65);
  });
});

describe('dayMix', () => {
  it('averages every fuel over the day and sums the clean ones', () => {
    const intervals = [
      ...slotsFrom('2026-11-29T00:00:00Z', [60]),
      { ...slotsFrom('2026-11-29T00:30:00Z', [0])[0], mix: { wind: 20, solar: 10, gas: 70 } },
    ];
    const day = dayMix(intervals, today);
    expect(day.slots).toEqual({ available: 2, expected: 48 });
    expect(day.cleanShare).toBe(45);
    expect(day.mix).toEqual([
      { fuel: 'gas', share: 55, clean: false },
      { fuel: 'wind', share: 40, clean: true },
      { fuel: 'solar', share: 5, clean: true },
    ]);
  });

  it('leaves out the slot the API returns from before midnight', () => {
    const intervals = slotsFrom('2026-11-28T23:30:00Z', [0, 80]);
    const day = dayMix(intervals, today);
    expect(day.slots.available).toBe(1);
    expect(day.cleanShare).toBe(80);
    expect(day.dataFrom?.toISOString()).toBe('2026-11-29T00:00:00.000Z');
  });

  it('reports a partial day with the time its data ends', () => {
    const day = dayMix(slotsFrom('2026-11-29T00:00:00Z', [50, 50, 50, 50]), today);
    expect(day.slots).toEqual({ available: 4, expected: 48 });
    expect(day.dataUntil?.toISOString()).toBe('2026-11-29T02:00:00.000Z');
  });

  it('returns an empty day without numbers when there is no data', () => {
    expect(dayMix([], today)).toMatchObject({ mix: null, cleanShare: null, dataFrom: null });
  });
});

describe('cleanestDay', () => {
  const day = (date: string, cleanShare: number | null, available = 48): DayMix => ({
    date,
    slots: { available, expected: 48 },
    dataFrom: null,
    dataUntil: null,
    mix: [],
    cleanShare,
  });

  it('picks the day with the highest clean share', () => {
    expect(cleanestDay([day('2026-11-29', 60), day('2026-11-30', 72), day('2026-12-01', 65)])).toBe(
      '2026-11-30',
    );
  });

  it('does not rank a day that has only a few hours of data', () => {
    expect(
      cleanestDay([day('2026-11-29', 60), day('2026-11-30', 62), day('2026-12-01', 95, 4)]),
    ).toBe('2026-11-30');
  });

  it('falls back to partial days when no day is complete, and to null without data', () => {
    expect(cleanestDay([day('2026-11-29', 40, 10), day('2026-11-30', 70, 6)])).toBe('2026-11-30');
    expect(cleanestDay([day('2026-11-29', null, 0)])).toBeNull();
  });
});
