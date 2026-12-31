import { and, count, desc, eq, lt } from "drizzle-orm";
import { after } from "next/server";
import { config } from "@/lib/config";
import { db } from "@/lib/db";
import { documents } from "@/lib/db/schema";
import { processDocument } from "@/lib/ingest";
import { checkRateLimit } from "@/lib/rateLimit";
import { getVisitorId } from "@/lib/visitor";

export const maxDuration = 60;

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function GET() {
    try {
        const visitorId = await getVisitorId();
        // If a server function was stopped mid-way, do not show "processing" forever.
        await db
            .update(documents)
            .set({ status: "failed", error: "Processing timed out. Delete it and try a smaller file." })
            .where(and(
                eq(documents.visitorId, visitorId),
                eq(documents.status, "processing"),
                lt(documents.createdAt, new Date(Date.now() - 5 * 60 * 1000)),
            ));

        const rows = await db
            .select({
                id: documents.id, fileName: documents.fileName, status: documents.status,
                error: documents.error, pageCount: documents.pageCount, chunkCount: documents.chunkCount,
            })
            .from(documents)
            .where(eq(documents.visitorId, visitorId))
            .orderBy(desc(documents.createdAt));
        return Response.json({ documents: rows });
    } catch (error) {
        console.error(error);
        return fail("Could not load documents.", 500);
    }
}

export async function POST(request: Request) {
    try {
        const visitorId = await getVisitorId();
        if (Number(request.headers.get("content-length")) > config.maxFileBytes + 100_000) {
            return fail("The file is larger than 4 MB.", 413);
        }
        if (!(await checkRateLimit(request, "upload"))) return fail("Upload limit reached. Try again later.", 429);

        const file = (await request.formData()).get("file");
        if (!(file instanceof File)) return fail("Choose a PDF file.", 400);
        if (file.size > config.maxFileBytes) return fail("The file is larger than 4 MB.", 413);
        const data = new Uint8Array(await file.arrayBuffer());
        if (new TextDecoder().decode(data.slice(0, 5)) !== "%PDF-") return fail("This is not a PDF file.", 400);

        const [{ total }] = await db
            .select({ total: count() })
            .from(documents)
            .where(eq(documents.visitorId, visitorId));
        if (total >= config.maxDocumentsPerVisitor) return fail("Document limit reached. Delete one first.", 400);

        const [doc] = await db
            .insert(documents)
            .values({ visitorId, fileName: file.name.slice(0, 200) })
            .returning({ id: documents.id });

        // Reply now and keep processing. The browser polls for the status.
        after(() => processDocument(doc.id, visitorId, data));
        return Response.json({ id: doc.id }, { status: 202 });
    } catch (error) {
        console.error(error);
        return fail("Upload failed.", 500);
    }
}