import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '@/lib/db/schema';

/** A real Postgres in memory with every migration applied. Use it in place of '@/lib/db'. */
export async function createTestDb() {
  const client = new PGlite({ extensions: { vector } });
  // Mirror Supabase: its public API roles get access to new tables by default.
  await client.exec(`
    create extension if not exists vector;
    create role anon;
    create role authenticated;
    grant usage on schema public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: 'drizzle' });
  return { db, client };
}
