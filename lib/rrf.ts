/**
 * Reciprocal Rank Fusion: each list gives an item 1 / (k + rank).
 * It uses positions only, so different scoring scales do not matter.
 */
export function reciprocalRankFusion<T extends { id: string }>(lists: T[][], k = 60): T[] {
    const scores = new Map<string, { item: T; score: number }>();

    for (const list of lists) {
        list.forEach((item, index) => {
            const entry = scores.get(item.id) ?? { item, score: 0 };
            entry.score += 1 / (k + index + 1);
            scores.set(item.id, entry);
        });
    }

    return [...scores.values()].sort((a, b) => b.score - a.score).map((e) => e.item);
}