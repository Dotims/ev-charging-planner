export interface CleanSlot {
  from: Date;
  to: Date;
  cleanShare: number;
}

export interface ChargingWindow {
  start: Date;
  end: Date;
  cleanShare: number;
}

// Sums of equal shares can differ in the last float digits; such windows count as a tie.
const TIE_TOLERANCE = 1e-9;

// Sliding window over slots in time order. A gap in the data starts a new run; ties go to the earlier window.
export function findBestWindow(slots: CleanSlot[], slotCount: number): ChargingWindow | null {
  let best: ChargingWindow | null = null;
  let runStart = 0;
  let sum = 0;

  for (let index = 0; index < slots.length; index++) {
    const slot = slots[index];
    if (index > 0 && slots[index - 1].to.getTime() !== slot.from.getTime()) {
      runStart = index;
      sum = 0;
    }

    sum += slot.cleanShare;
    const runLength = index - runStart + 1;
    if (runLength > slotCount) sum -= slots[index - slotCount].cleanShare;
    if (runLength < slotCount) continue;

    const cleanShare = sum / slotCount;
    if (best === null || cleanShare > best.cleanShare + TIE_TOLERANCE) {
      best = { start: slots[index - slotCount + 1].from, end: slot.to, cleanShare };
    }
  }

  return best;
}
