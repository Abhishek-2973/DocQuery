export const config = {
    chatModel: process.env.GEMINI_CHAT_MODEL || "gemini-flash-latest",
    embeddingModel: process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001",
    embeddingDimensions: 768, // must match vector(768) in db/setup.sql
    chunkSize: 800,
    chunkOverlap: 150,
    maxFileBytes: 4 * 1024 * 1024,
    maxChunksPerDocument: 300,
    maxDocumentsPerVisitor: 10,
    candidatesPerSearch: 20,
    topK: 6,
};