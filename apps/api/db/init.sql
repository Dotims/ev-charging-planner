-- Safe to run many times: creates what is missing and seeds the chargers once.
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS chargers (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  location text NOT NULL,
  power_kw integer NOT NULL CHECK (power_kw > 0)
);

CREATE TABLE IF NOT EXISTS reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  charger_id integer NOT NULL REFERENCES chargers (id),
  owner_id uuid NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  CONSTRAINT reservation_full_hours CHECK (
    ends_at - starts_at BETWEEN interval '1 hour' AND interval '6 hours'
    AND date_trunc('hour', ends_at - starts_at) = ends_at - starts_at
  ),
  CONSTRAINT reservation_no_overlap EXCLUDE USING gist (
    charger_id WITH =,
    tstzrange(starts_at, ends_at) WITH &&
  ) WHERE (cancelled_at IS NULL)
);

CREATE INDEX IF NOT EXISTS reservations_owner_idx ON reservations (owner_id, starts_at);

INSERT INTO chargers (code, name, location, power_kw) VALUES
  ('LDN-01', 'King''s Cross Hub', 'London, Goods Way', 150),
  ('MAN-02', 'Piccadilly Station', 'Manchester, Fairfield Street', 50),
  ('EDI-03', 'Leith Docks', 'Edinburgh, Ocean Drive', 22),
  ('BRS-04', 'Temple Quay', 'Bristol, Temple Back', 75)
ON CONFLICT (code) DO NOTHING;
