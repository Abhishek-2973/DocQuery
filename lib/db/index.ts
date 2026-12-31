import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

// prepare: false is needed for Neon's pooled connection.
export const client = postgres(process.env.DATABASE_URL ?? "", { prepare: false, max: 5 });
export const db = drizzle(client);