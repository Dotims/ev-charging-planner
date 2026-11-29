export type DayLabel = 'today' | 'tomorrow' | 'dayAfterTomorrow';

export interface FuelShare {
  fuel: string;
  share: number;
  clean: boolean;
}

interface Forecast {
  timezone: string;
  generatedAt: string;
  stale: boolean;
}

export interface DayMix {
  label: DayLabel;
  date: string;
  slots: { available: number; expected: number };
  dataFrom: string | null;
  dataUntil: string | null;
  cleanShare: number | null;
  mix: FuelShare[] | null;
}

export interface DailyMix extends Forecast {
  cleanest: string | null;
  days: DayMix[];
}

export interface TimelineSlot {
  from: string;
  to: string;
  cleanShare: number;
}

export interface Timeline extends Forecast {
  slots: TimelineSlot[];
}

export interface BestWindow extends Forecast {
  hours: number;
  start: string;
  end: string;
  cleanShare: number;
  averageCleanShare: number;
  searched: { from: string; until: string };
}

export interface Charger {
  id: number;
  code: string;
  name: string;
  location: string;
  powerKw: number;
}

export type ReservationStatus = 'upcoming' | 'in_progress' | 'finished' | 'cancelled';

export interface Reservation {
  id: string;
  chargerId: number;
  start: string;
  end: string;
  hours: number;
  status: ReservationStatus;
  mine: boolean;
  createdAt: string;
}

export interface NewReservation {
  chargerId: number;
  start: string;
  hours: number;
}

export interface SlotTakenDetails {
  conflicts: { start: string; end: string }[];
  nextFreeStart: string;
  freeChargerIds: number[];
}
