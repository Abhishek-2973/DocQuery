import { customType, integer, pgTable, primaryKey, text, timestamp, uuid, vector } from "drizzle-orm/pg-core";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

export const documents = pgTable("documents", {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: text("visitor_id").notNull(),
    fileName: text("file_name").notNull(),
    status: text("status", { enum: ["processing", "ready", "failed"] }).notNull().default("processing"),
    error: text("error"),
    pageCount: integer("page_count").notNull().default(0),
    chunkCount: integer("chunk_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const chunks = pgTable("chunks", {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
    visitorId: text("visitor_id").notNull(),
    page: integer("page").notNull(),
    position: integer("position").notNull(),
    content: text("content").notNull(),
    embedding: vector("embedding", { dimensions: 768 }).notNull(),
    // Filled in by PostgreSQL itself (see db/setup.sql).
    search: tsvector("search").generatedAlwaysAs("to_tsvector('english', content)"),
});

export const rateLimits = pgTable(
    "rate_limits",
    {
        key: text("key").notNull(),
        windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
        count: integer("count").notNull(),
    },
    (table) => [primaryKey({ columns: [table.key, table.windowStart] })],
);