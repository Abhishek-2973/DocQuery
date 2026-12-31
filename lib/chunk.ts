export type Chunk = { page: number; position: number; content: string };

/** Splits each page separately, so every chunk has exactly one page number. */
export function chunkPages(pages: string[], size = 800, overlap = 150): Chunk[] {
  const chunks: Chunk[] = [];

  pages.forEach((raw, index) => {
    const text = raw.replace(/\u0000/g, "").replace(/\s+/g, " ").trim();
    let start = 0;

    while (start < text.length) {
      let end = Math.min(start + size, text.length);
      // Prefer to cut at a space, not inside a word.
      if (end < text.length) {
        const space = text.lastIndexOf(" ", end);
        if (space > start + size / 2) end = space;
      }
      chunks.push({ page: index + 1, position: chunks.length, content: text.slice(start, end).trim() });
      if (end === text.length) break;

      // Step back to create the overlap, then move to the next whole word.
      let next = end - overlap;
      const space = text.indexOf(" ", next);
      if (space !== -1 && space < end) next = space + 1;
      start = next;
    }
  });

  return chunks;
}