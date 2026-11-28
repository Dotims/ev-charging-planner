import { readFile } from 'node:fs/promises';
import pg from 'pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env or export it.');
  process.exit(1);
}

const sql = await readFile(new URL('../db/init.sql', import.meta.url), 'utf8');
const client = new pg.Client({ connectionString });
await client.connect();
try {
  await client.query(sql);
  const { rows } = await client.query<{ count: string }>('SELECT count(*) FROM chargers');
  console.log(`Database ready, ${rows[0]?.count ?? 0} chargers.`);
} finally {
  await client.end();
}
