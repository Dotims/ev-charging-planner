// Clean sources first, in an order whose neighbours stay apart for colour-blind readers.
export const FUEL_ORDER = [
  'wind',
  'hydro',
  'solar',
  'nuclear',
  'biomass',
  'imports',
  'other',
  'gas',
  'coal',
];

export const fuelColor = (fuel: string) =>
  FUEL_ORDER.includes(fuel) ? `var(--fuel-${fuel})` : 'var(--fuel-other)';

export function sortFuels<T extends { fuel: string }>(fuels: T[]): T[] {
  const rank = (fuel: string) => {
    const index = FUEL_ORDER.indexOf(fuel);
    return index === -1 ? FUEL_ORDER.length : index;
  };
  return [...fuels].sort((a, b) => rank(a.fuel) - rank(b.fuel));
}

export const chargerColor = (index: number) => `var(--charger-${(index % 4) + 1})`;
