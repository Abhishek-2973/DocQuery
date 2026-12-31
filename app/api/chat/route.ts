import { embed, rewriteQuestion, streamAnswer } from "@/lib/gemini";
import { checkRateLimit } from "@/lib/rateLimit";
import { hybridSearch } from "@/lib/search";
import { NOT_FOUND, type Message } from "@/lib/types";
import { getVisitorId } from "@/lib/visitor";

export const maxDuration = 60;

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Never trust the browser: keep only a short, well-formed history. */
function cleanHistory(value: unknown): Message[] {
    if (!Array.isArray(value)) return [];
    return value
        .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content)
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
}

export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        const question = typeof body?.question === "string" ? body.question.trim() : "";
        if (!question || question.length > 1000) return fail("Ask a question of up to 1000 characters.", 400);

        const visitorId = await getVisitorId();
        if (!(await checkRateLimit(request, "chat"))) return fail("Question limit reached. Try again later.", 429);

        const history = cleanHistory(body.history);
        const query = history.length ? await rewriteQuestion(history, question) : question;
        const [queryVector] = await embed([query], "RETRIEVAL_QUERY");
        const sources = await hybridSearch(visitorId, query, queryVector);
        const answer = sources.length ? await streamAnswer(history, question, sources) : null;

        const encoder = new TextEncoder();
        const stream = new ReadableStream({
            async start(controller) {
                // One JSON object per line.
                const send = (data: object) => controller.enqueue(encoder.encode(JSON.stringify(data) + "\n"));
                try {
                    send({ type: "sources", sources });
                    if (!answer) send({ type: "text", text: NOT_FOUND });
                    else for await (const part of answer) if (part.text) send({ type: "text", text: part.text });
                    send({ type: "done" });
                } catch (error) {
                    console.error(error);
                    send({ type: "error", error: "The answer was interrupted. Please try again." });
                }
                controller.close();
            },
        });
        return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
    } catch (error) {
        console.error(error);
        const busy = (error as { status?: number }).status === 429;
        return busy ? fail("The AI service limit was reached. Try again later.", 429) : fail("Could not answer. Please try again.", 500);
    }
}