import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as typeof globalThis & {
  __aetherPool?: Pool;
  __aetherDb?: NodePgDatabase<typeof schema>;
};

// The pool is created lazily on first use instead of at import time. This keeps
// `next build` (which evaluates route modules during page-data collection) from
// crashing when DATABASE_URL is not yet set, and lets the connection be created
// only when a request actually touches the database.
function getPool(): Pool {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }
  if (!globalForDb.__aetherPool) {
    globalForDb.__aetherPool = new Pool({ connectionString: databaseUrl });
  }
  return globalForDb.__aetherPool;
}

export const pool = new Proxy({} as Pool, {
  get(_target, prop, receiver) {
    return Reflect.get(getPool(), prop, receiver);
  },
});

const dbBase =
  globalForDb.__aetherDb ??
  new Proxy({} as NodePgDatabase<typeof schema>, {
    get(_target, prop, receiver) {
      const instance =
        globalForDb.__aetherDb ??
        (globalForDb.__aetherDb = drizzle(getPool(), { schema }));
      return Reflect.get(instance, prop, receiver);
    },
  });

export const db = dbBase;
