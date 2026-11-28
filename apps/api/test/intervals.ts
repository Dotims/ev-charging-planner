import type { GenerationInterval } from '../src/energy/carbon-client.js';
import { SLOT_MS } from '../src/time.js';

// Consecutive half-hour slots from `fromIso`; each clean share is wind, the rest is gas.
export function slotsFrom(fromIso: string, cleanShares: number[]): GenerationInterval[] {
  const start = Date.parse(fromIso);
  return cleanShares.map((clean, index) => {
    const from = new Date(start + index * SLOT_MS);
    return { from, to: new Date(from.getTime() + SLOT_MS), mix: { wind: clean, gas: 100 - clean } };
  });
}

export function apiPeriod(fromIso: string, mix: Record<string, number>) {
  const from = new Date(fromIso);
  const to = new Date(from.getTime() + SLOT_MS);
  const short = (date: Date) => `${date.toISOString().slice(0, 16)}Z`;
  return {
    from: short(from),
    to: short(to),
    generationmix: Object.entries(mix).map(([fuel, perc]) => ({ fuel, perc })),
  };
}
