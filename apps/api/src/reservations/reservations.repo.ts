import type { Db } from '../db/pool.js';

export interface Reservation {
  id: string;
  chargerId: number;
  ownerId: string;
  start: Date;
  end: Date;
  createdAt: Date;
  cancelledAt: Date | null;
}

interface ReservationRow {
  id: string;
  charger_id: number;
  owner_id: string;
  starts_at: Date;
  ends_at: Date;
  created_at: Date;
  cancelled_at: Date | null;
}

const COLUMNS = 'id, charger_id, owner_id, starts_at, ends_at, created_at, cancelled_at';
const EXCLUSION_VIOLATION = '23P01';

function toReservation(row: ReservationRow): Reservation {
  return {
    id: row.id,
    chargerId: row.charger_id,
    ownerId: row.owner_id,
    start: row.starts_at,
    end: row.ends_at,
    createdAt: row.created_at,
    cancelledAt: row.cancelled_at,
  };
}

// Returns null when the charger is already booked: the database constraint decides, even for parallel requests.
export async function insertReservation(
  db: Db,
  input: { chargerId: number; ownerId: string; start: Date; end: Date },
): Promise<Reservation | null> {
  try {
    const { rows } = await db.query<ReservationRow>(
      `INSERT INTO reservations (charger_id, owner_id, starts_at, ends_at)
       VALUES ($1, $2, $3, $4)
       RETURNING ${COLUMNS}`,
      [input.chargerId, input.ownerId, input.start, input.end],
    );
    return toReservation(rows[0]);
  } catch (error) {
    if ((error as { code?: string }).code === EXCLUSION_VIOLATION) return null;
    throw error;
  }
}

export async function listActive(
  db: Db,
  range: { from: Date; to: Date; chargerId?: number },
): Promise<Reservation[]> {
  const { rows } = await db.query<ReservationRow>(
    `SELECT ${COLUMNS} FROM reservations
     WHERE cancelled_at IS NULL
       AND tstzrange(starts_at, ends_at) && tstzrange($1, $2)
       AND ($3::integer IS NULL OR charger_id = $3)
     ORDER BY starts_at`,
    [range.from, range.to, range.chargerId ?? null],
  );
  return rows.map(toReservation);
}

export async function listByOwner(db: Db, ownerId: string): Promise<Reservation[]> {
  const { rows } = await db.query<ReservationRow>(
    `SELECT ${COLUMNS} FROM reservations WHERE owner_id = $1 ORDER BY starts_at`,
    [ownerId],
  );
  return rows.map(toReservation);
}

export async function findReservation(db: Db, id: string): Promise<Reservation | null> {
  const { rows } = await db.query<ReservationRow>(
    `SELECT ${COLUMNS} FROM reservations WHERE id = $1`,
    [id],
  );
  return rows[0] ? toReservation(rows[0]) : null;
}

export async function markCancelled(db: Db, id: string, at: Date): Promise<void> {
  await db.query(
    'UPDATE reservations SET cancelled_at = $2 WHERE id = $1 AND cancelled_at IS NULL',
    [id, at],
  );
}
