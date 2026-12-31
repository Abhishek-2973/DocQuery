import { eq } from "drizzle-orm";
import { chunkPages } from "./chunk";
import { config } from "./config";
import { db } from "./db";
import { chunks, documents } from "./db/schema";
import { embed } from "./gemini";
import { extractPages } from "./pdf";

class UserError extends Error { }

/** PDF -> pages -> chunks -> embeddings -> database. */
export async function processDocument(documentId: string, visitorId: string, data: Uint8Array) {
    try {
        const pages = await extractPages(data).catch(() => {
            throw new UserError("Could not read this PDF. It may be damaged or password protected.");
        });
        const pieces = chunkPages(pages, config.chunkSize, config.chunkOverlap);
        if (pieces.length === 0) throw new UserError("No selectable text found. Scanned PDFs are not supported.");
        if (pieces.length > config.maxChunksPerDocument) throw new UserError("This PDF has too much text.");

        const vectors = await embed(pieces.map((p) => p.content), "RETRIEVAL_DOCUMENT");

        await db.transaction(async (tx) => {
            await tx.insert(chunks).values(
                pieces.map((piece, i) => ({ ...piece, documentId, visitorId, embedding: vectors[i] })),
            );
            await tx
                .update(documents)
                .set({ status: "ready", pageCount: pages.length, chunkCount: pieces.length })
                .where(eq(documents.id, documentId));
        });
    } catch (error) {
        console.error("Processing failed", error);
        const message = error instanceof UserError ? error.message : "Processing failed. Please try again later.";
        await db.update(documents).set({ status: "failed", error: message }).where(eq(documents.id, documentId));
    }
}