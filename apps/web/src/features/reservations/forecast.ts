import type { TimelineSlot } from '../../api/types';

// Average clean share over a booking, only when the forecast covers every half hour of it.
export function forecastFor(slots: TimelineSlot[], start: string, end: string): number | null {
  const from = Date.parse(start);
  const to = Date.parse(end);
  const inside = slots.filter((slot) => Date.parse(slot.from) >= from && Date.parse(slot.to) <= to);
  const expected = (to - from) / (30 * 60 * 1000);
  if (inside.length === 0 || inside.length !== expected) return null;
  return inside.reduce((sum, slot) => sum + slot.cleanShare, 0) / inside.length;
}
