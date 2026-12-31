import { cookies } from "next/headers";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);

/** An anonymous ID in an httpOnly cookie. It decides which documents you can see. */
export async function getVisitorId() {
    const jar = await cookies();
    const existing = jar.get("visitor_id")?.value;
    if (existing && isUuid(existing)) return existing;

    const id = crypto.randomUUID();
    jar.set("visitor_id", id, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
    });
    return id;
}