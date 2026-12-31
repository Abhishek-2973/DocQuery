import "dotenv/config";
import { readFileSync } from "node:fs";
import postgres from "postgres";

async function main() {
    const sql = postgres(process.env.DATABASE_URL!);
    await sql.unsafe(readFileSync("lib/db/setup.sql", "utf8"));
    await sql.end();
    console.log("Database is ready.");
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});