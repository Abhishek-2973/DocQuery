export const NOT_FOUND = "I could not find this in your documents.";

export type Source = { id: string; fileName: string; page: number; content: string };

export type DocumentInfo = {
    id: string;
    fileName: string;
    status: "processing" | "ready" | "failed";
    error: string | null;
    pageCount: number;
    chunkCount: number;
};

export type Message = { role: "user" | "assistant"; content: string; sources?: Source[]; error?: string };