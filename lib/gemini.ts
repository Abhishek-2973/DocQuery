import { GoogleGenAI } from "@google/genai";
import { config } from "./config";
import { buildContents, SYSTEM_PROMPT } from "./prompt";
import type { Message, Source } from "./types";

let cached: GoogleGenAI | undefined;
const ai = () => (cached ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));

/** Retries when Gemini says it is busy (503) or we are over the rate limit (429). */
async function withRetry<T>(call: () => Promise<T>): Promise<T> {
    const delays = [2000, 5000, 10000];
    for (let attempt = 0; ; attempt++) {
        try {
            return await call();
        } catch (error) {
            const status = (error as { status?: number }).status;
            if (attempt >= delays.length || (status !== 429 && status !== 503)) throw error;
            await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
        }
    }
}

export async function embed(texts: string[], taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY") {
    const vectors: number[][] = [];
    for (let i = 0; i < texts.length; i += 20) {
        const response = await withRetry(() =>
            ai().models.embedContent({
                model: config.embeddingModel,
                contents: texts.slice(i, i + 20),
                config: { taskType, outputDimensionality: config.embeddingDimensions },
            }),
        );
        for (const item of response.embeddings ?? []) vectors.push(item.values!);
    }
    if (vectors.length !== texts.length) throw new Error("Embedding count does not match text count");
    return vectors;
}

/** Turns a follow-up such as "what about its price?" into a standalone search query. */
export async function rewriteQuestion(history: Message[], question: string) {
    const transcript = history.map((m) => `${m.role}: ${m.content}`).join("\n");
    try {
        const response = await ai().models.generateContent({
            model: config.chatModel,
            contents: `Conversation:\n${transcript}\n\nFollow-up: ${question}\n\nRewrite the follow-up as one standalone question. Reply with the question only.`,
            config: { temperature: 0 },
        });
        return response.text?.trim() || question;
    } catch {
        return question; // search still works with the original question
    }
}

export function streamAnswer(history: Message[], question: string, sources: Source[]) {
    return withRetry(() =>
        ai().models.generateContentStream({
            model: config.chatModel,
            contents: buildContents(history, question, sources),
            config: { systemInstruction: SYSTEM_PROMPT, temperature: 0.1 },
        }),
    );
}