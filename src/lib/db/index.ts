import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/env.server";
import { relations } from "./schema";

const isWorkersRuntime = navigator.userAgent === "Cloudflare-Workers";
const workers = isWorkersRuntime ? await import("cloudflare:workers") : null;

let localDb: Db | undefined;

export function getDb() {
  if (workers) {
    // Workers can't share a socket between requests, so every call makes a new client. Hyperdrive pools the connections.
    return createDrizzleClient(workers.env.HYPERDRIVE.connectionString);
  }

  if (!env.DATABASE_URL) {
    throw new Error("Set DATABASE_URL in .env to use the database in local development");
  }

  localDb ??= createDrizzleClient(env.DATABASE_URL);
  return localDb;
}

function createDrizzleClient(connectionString: string) {
  const pool = new Pool({ connectionString, max: 1 });
  // Without a listener, losing an idle connection crashes the process.
  pool.on("error", (error) => console.error("Idle database connection failed", error));
  return drizzle({ client: pool, relations });
}

export type Db = ReturnType<typeof createDrizzleClient>;
