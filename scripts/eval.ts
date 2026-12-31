import "dotenv/config";
import { readFileSync, writeFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { config } from "../lib/config";
import { client, db } from "../lib/db";
import { documents } from "../lib/db/schema";
import { embed } from "../lib/gemini";
import { processDocument } from "../lib/ingest";
import { extractPages } from "../lib/pdf";
import { chunkPages } from "../lib/chunk";
import { hybridSearch, vectorSearch } from "../lib/search";

// Usage: npm run eval                          (built-in test document)
//        npm run eval -- file.pdf questions.json   (your own; JSON is [{question, expect}])
async function main() {
    const [pdfPath, questionsPath] = process.argv.slice(2);
    const dataset = JSON.parse(readFileSync(questionsPath ?? "eval/dataset.json", "utf8"));
    const questions: { question: string; expect: string }[] = questionsPath ? dataset : dataset.pages && dataset.questions;
    const pages: string[] = pdfPath ? await extractPages(new Uint8Array(readFileSync(pdfPath))) : dataset.pages;

    const visitorId = `eval-${crypto.randomUUID()}`;
    const methods = { "Vector only": [] as number[], Hybrid: [] as number[] };

    try {
        const [doc] = await db.insert(documents).values({ visitorId, fileName: "eval" }).returning();

        if (pdfPath) {
            await processDocument(doc.id, visitorId, new Uint8Array(readFileSync(pdfPath)));
        } else {
            const { chunks } = await import("../lib/db/schema");
            const pieces = chunkPages(pages);
            const vectors = await embed(pieces.map((p) => p.content), "RETRIEVAL_DOCUMENT");
            await db.insert(chunks).values(
                pieces.map((p, i) => ({ ...p, documentId: doc.id, visitorId, embedding: vectors[i] })),
            );
            await db.update(documents).set({ status: "ready" }).where(eq(documents.id, doc.id));
        }

        const [saved] = await db.select().from(documents).where(eq(documents.id, doc.id));
        if (saved.status !== "ready") throw new Error(saved.error ?? "Document was not processed");

        for (const { question, expect } of questions) {
            const [vector] = await embed([question], "RETRIEVAL_QUERY");
            const results = {
                "Vector only": await vectorSearch(visitorId, vector, config.topK),
                Hybrid: await hybridSearch(visitorId, question, vector),
            };
            for (const name of ["Vector only", "Hybrid"] as const) {
                const rank = results[name].findIndex((c) => c.content.toLowerCase().includes(expect.toLowerCase())) + 1;
                methods[name].push(rank); // 0 means not found
                console.log(`${name.padEnd(12)} rank ${rank || "-"}  ${question}`);
            }
        }

        const rows = Object.entries(methods).map(([name, ranks]) => {
            const hits = (k: number) => `${ranks.filter((r) => r > 0 && r <= k).length}/${ranks.length}`;
            const mrr = ranks.reduce((sum, r) => sum + (r ? 1 / r : 0), 0) / ranks.length;
            return `| ${name} | ${hits(1)} | ${hits(3)} | ${mrr.toFixed(3)} |`;
        });
        const report = [
            `Date: ${new Date().toISOString().slice(0, 10)}. Embedding model: ${config.embeddingModel}.`,
            `Source: ${pdfPath ?? "eval/dataset.json"}`,
            "",
            "| Method | Hit@1 | Hit@3 | MRR |",
            "|---|---|---|---|",
            ...rows,
        ].join("\n");
        writeFileSync("eval/results.md", report + "\n");
        console.log("\n" + report);
    } finally {
        await db.delete(documents).where(eq(documents.visitorId, visitorId));
        await client.end();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});