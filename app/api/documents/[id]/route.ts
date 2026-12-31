import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { documents } from "@/lib/db/schema";
import { getVisitorId, isUuid } from "@/lib/visitor";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        if (!isUuid(id)) return Response.json({ error: "Invalid ID." }, { status: 400 });
        const visitorId = await getVisitorId();
        // The visitor check stops people deleting each other's files. Chunks are deleted by cascade.
        await db.delete(documents).where(and(eq(documents.id, id), eq(documents.visitorId, visitorId)));
        return Response.json({ ok: true });
    } catch (error) {
        console.error(error);
        return Response.json({ error: "Could not delete the document." }, { status: 500 });
    }
}