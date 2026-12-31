# DocQuery

Upload PDFs, ask questions, and get answers based on those documents, with file and page citations.

## Features
- PDF upload (max 4 MB), processing status, delete
- Page-aware chunking (800 characters, 150 overlap)
- Hybrid search: pgvector + PostgreSQL full-text search, merged with Reciprocal Rank Fusion
- Streaming answers with clickable citations
- Says when the answer is not in the documents
- Follow-up questions
- Per-visitor document isolation and rate limiting

## Tech stack
Next.js, TypeScript, Tailwind CSS, PostgreSQL + pgvector, Drizzle ORM, Gemini API, unpdf, Vercel, Neon.

## Architecture
```mermaid
flowchart LR
  subgraph Upload
    A[PDF] --> B[Extract pages] --> C[Chunk] --> D[Embed] --> E[(PostgreSQL)]
  end
  subgraph Ask
    Q[Question] --> R[Rewrite follow-up] --> V[Vector search]
    R --> K[Full-text search]
    V --> F[Rank fusion]
    K --> F
    F --> G[Gemini] --> S[Streamed answer + sources]
  end
  E --> V
  E --> K
```

## Folder structure
```
app/            page and API routes
components/     three panels and the chat hook
lib/            RAG pipeline (pdf, chunk, gemini, search, rrf, prompt, ingest)
lib/db/         Drizzle schema and connection
db/setup.sql    tables and indexes
scripts/        database setup and evaluation
eval/           test document, questions, results
tests/          unit tests
```

## Local setup
1. `npm install`
2. Copy `.env.example` to `.env` and fill it in.
3. `npm run db:setup` (enables pgvector and creates tables)
4. `npm run dev` and open http://localhost:3000

## Environment variables
See `.env.example`.

## Evaluation
`npm run eval` compares vector-only and hybrid retrieval and writes `eval/results.md`.
The built-in test set is small (12 one-chunk pages, 12 questions), so it is a basic check, not a benchmark.

Results: not yet measured. Replace this line with the contents of `eval/results.md`.

## Limitations
- No OCR, so scanned PDFs fail. Tables and columns may extract badly.
- Chunks never cross pages, so a sentence split across pages is separated.
- Full-text search is configured for English.
- Citations are produced by the model. They point to real retrieved text, but are not automatically verified.
- "Not found" behavior depends on the model following the prompt.
- Prompt injection from document text is reduced, not prevented.
- Clearing cookies loses access to your documents. Old data is not automatically deleted.
- Chat history is lost on reload.
- Processing runs inside one serverless function, so very slow or rate-limited uploads can time out.
- Document text is sent to Google. Do not upload private documents. Check Google's free-tier data terms.

## Future improvements
OCR, a job queue, user accounts, reranking, automatic cleanup, a larger evaluation set, answer-quality evaluation.