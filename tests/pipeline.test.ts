import assert from "node:assert/strict";
import { test } from "node:test";
import { chunkPages } from "../lib/chunk";
import { reciprocalRankFusion } from "../lib/rrf";

test("chunks respect the size limit and keep page numbers", () => {
    const chunks = chunkPages(["word ".repeat(500), "", "short page"]);
    assert.ok(chunks.every((c) => c.content.length <= 800));
    assert.equal(chunks.at(-1)!.page, 3);
    assert.ok(!chunks.some((c) => c.page === 2));
});

test("neighbouring chunks overlap", () => {
    const text = Array.from({ length: 300 }, (_, i) => `w${i}`).join(" ");
    const [first, second] = chunkPages([text]);
    assert.ok(first.content.includes(second.content.split(" ")[0]));
});

test("RRF puts an item found by both searches first", () => {
    const result = reciprocalRankFusion([[{ id: "a" }, { id: "b" }], [{ id: "b" }, { id: "c" }]]);
    assert.equal(result[0].id, "b");
});