import type { BestWindow, Charger, DailyMix, Timeline } from '../api/types';

export const NOW = '2026-11-29T09:10:00Z';

export const chargers: Charger[] = [
  { id: 1, code: 'LDN-01', name: "King's Cross Hub", location: 'London, Goods Way', powerKw: 150 },
  {
    id: 2,
    code: 'MAN-02',
    name: 'Piccadilly Station',
    location: 'Manchester, Fairfield Street',
    powerKw: 50,
  },
  { id: 3, code: 'EDI-03', name: 'Leith Docks', location: 'Edinburgh, Ocean Drive', powerKw: 22 },
];

const meta = { timezone: 'Europe/London', generatedAt: '2026-11-29T09:00:00.000Z', stale: false };

export const dailyMix: DailyMix = {
  ...meta,
  cleanest: '2026-11-30',
  days: [
    {
      label: 'today',
      date: '2026-11-29',
      slots: { available: 48, expected: 48 },
      dataFrom: '2026-11-29T00:00:00.000Z',
      dataUntil: '2026-11-30T00:00:00.000Z',
      cleanShare: 61.2,
      mix: [
        { fuel: 'wind', share: 40.1, clean: true },
        { fuel: 'gas', share: 30.5, clean: false },
        { fuel: 'nuclear', share: 21.1, clean: true },
        { fuel: 'imports', share: 8.3, clean: false },
      ],
    },
    {
      label: 'tomorrow',
      date: '2026-11-30',
      slots: { available: 48, expected: 48 },
      dataFrom: '2026-11-30T00:00:00.000Z',
      dataUntil: '2026-12-01T00:00:00.000Z',
      cleanShare: 72.4,
      mix: [
        { fuel: 'wind', share: 55, clean: true },
        { fuel: 'nuclear', share: 17.4, clean: true },
        { fuel: 'gas', share: 27.6, clean: false },
      ],
    },
    {
      label: 'dayAfterTomorrow',
      date: '2026-12-01',
      slots: { available: 18, expected: 48 },
      dataFrom: '2026-12-01T00:00:00.000Z',
      dataUntil: '2026-12-01T09:00:00.000Z',
      cleanShare: 80,
      mix: [
        { fuel: 'wind', share: 80, clean: true },
        { fuel: 'gas', share: 20, clean: false },
      ],
    },
  ],
};

export const timeline: Timeline = {
  ...meta,
  slots: Array.from({ length: 8 }, (_, i) => ({
    from: new Date(Date.parse('2026-11-30T01:00:00Z') + i * 30 * 60 * 1000).toISOString(),
    to: new Date(Date.parse('2026-11-30T01:30:00Z') + i * 30 * 60 * 1000).toISOString(),
    cleanShare: 70 + i,
  })),
};

export function bestWindow(hours: number): BestWindow {
  return {
    ...meta,
    hours,
    start: '2026-11-30T01:00:00.000Z',
    end: new Date(Date.parse('2026-11-30T01:00:00Z') + hours * 60 * 60 * 1000).toISOString(),
    cleanShare: 84.3,
    averageCleanShare: 68.9,
    searched: { from: '2026-11-29T09:30:00.000Z', until: '2026-12-01T09:10:00.000Z' },
  };
}
