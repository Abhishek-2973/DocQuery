import { and, cosineDistance, desc, eq, sql } from "drizzle-orm";
import { config } from "./config";
import { db } from "./db";
import { chunks, documents } from "./db/schema";
import { reciprocalRankFusion } from "./rrf";

const columns = { id: chunks.id, fileName: documents.fileName, page: chunks.page, content: chunks.content };

const visibleTo = (visitorId: string) =>
    and(eq(chunks.visitorId, visitorId), eq(documents.status, "ready"));

/** Finds chunks with a similar meaning. */
export function vectorSearch(visitorId: string, embedding: number[], limit: number) {
    return db
        .select(columns)
        .from(chunks)
        .innerJoin(documents, eq(chunks.documentId, documents.id))
        .where(visibleTo(visitorId))
        .orderBy(cosineDistance(chunks.embedding, embedding))
        .limit(limit);
}

/** Finds chunks containing any of the important words in the question. */
export function keywordSearch(visitorId: string, question: string, limit: number) {
    // plainto_tsquery joins words with AND. That is too strict for questions, so use OR.
    const query = sql`replace(plainto_tsquery('english', ${question})::text, '&', '|')::tsquery`;
    return db
        .select(columns)
        .from(chunks)
        .innerJoin(documents, eq(chunks.documentId, documents.id))
        .where(and(visibleTo(visitorId), sql`${chunks.search} @@ ${query}`))
        .orderBy(desc(sql`ts_rank_cd(${chunks.search}, ${query})`))
        .limit(limit);
}

export async function hybridSearch(visitorId: string, question: string, embedding: number[]) {
    const [byMeaning, byWords] = await Promise.all([
        vectorSearch(visitorId, embedding, config.candidatesPerSearch),
        keywordSearch(visitorId, question, config.candidatesPerSearch),
    ]);
    return reciprocalRankFusion([byMeaning, byWords]).slice(0, config.topK);
}