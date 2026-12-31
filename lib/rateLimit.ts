import { sql } from "drizzle-orm";
import { db } from "./db";
import { rateLimits } from "./db/schema";

/** Fixed-window counter in PostgreSQL, so it works across serverless instances. */
async function allow(key: string, limit: number, windowSeconds: number) {
    const size = windowSeconds * 1000;
    const windowStart = new Date(Math.floor(Date.now() / size) * size);
    const [row] = await db
        .insert(rateLimits)
        .values({ key, windowStart, count: 1 })
        .onConflictDoUpdate({
            target: [rateLimits.key, rateLimits.windowStart],
            set: { count: sql`${rateLimits.count} + 1` },
        })
        .returning({ count: rateLimits.count });
    return row.count <= limit;
}

const RULES = {
    chat: { perIp: 10, seconds: 60, perDay: 200 },
    upload: { perIp: 5, seconds: 3600, perDay: 30 },
};

export async function checkRateLimit(request: Request, action: keyof typeof RULES) {
    const rule = RULES[action];
    // Vercel sets this header. Other hosts may need a different one.
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    return (
        (await allow(`${action}:${ip}`, rule.perIp, rule.seconds)) &&
        (await allow(`${action}:all`, rule.perDay, 86400))
    );
}