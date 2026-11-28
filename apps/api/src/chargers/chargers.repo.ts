import type { Db } from '../db/pool.js';

export interface Charger {
  id: number;
  code: string;
  name: string;
  location: string;
  powerKw: number;
}

interface ChargerRow {
  id: number;
  code: string;
  name: string;
  location: string;
  power_kw: number;
}

const COLUMNS = 'c.id, c.code, c.name, c.location, c.power_kw';

function toCharger(row: ChargerRow): Charger {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    location: row.location,
    powerKw: row.power_kw,
  };
}

export async function listChargers(db: Db): Promise<Charger[]> {
  const { rows } = await db.query<ChargerRow>(`SELECT ${COLUMNS} FROM chargers c ORDER BY c.id`);
  return rows.map(toCharger);
}

export async function findCharger(db: Db, id: number): Promise<Charger | null> {
  const { rows } = await db.query<ChargerRow>(`SELECT ${COLUMNS} FROM chargers c WHERE c.id = $1`, [
    id,
  ]);
  return rows[0] ? toCharger(rows[0]) : null;
}

export async function listFreeChargers(db: Db, start: Date, end: Date): Promise<Charger[]> {
  const { rows } = await db.query<ChargerRow>(
    `SELECT ${COLUMNS} FROM chargers c
     WHERE NOT EXISTS (
       SELECT 1 FROM reservations r
       WHERE r.charger_id = c.id
         AND r.cancelled_at IS NULL
         AND tstzrange(r.starts_at, r.ends_at) && tstzrange($1, $2)
     )
     ORDER BY c.id`,
    [start, end],
  );
  return rows.map(toCharger);
}
