"use client";

import type { Source } from "@/lib/types";

type Props = { sources: Source[]; selected: number | null; onSelect: (index: number) => void };

export function SourcePanel({ sources, selected, onSelect }: Props) {
    return (
        <div className="h-full overflow-y-auto p-4">
            <h2 className="mb-3 font-semibold">Sources</h2>
            {sources.length === 0 && <p className="text-sm">Sources for an answer appear here.</p>}
            <ol className="flex flex-col gap-2">
                {sources.map((source, i) => (
                    <li key={source.id} className={`rounded border text-sm ${selected === i ? "border-accent" : "border-line"}`}>
                        <button onClick={() => onSelect(i)} aria-expanded={selected === i} className="w-full p-2 text-left">
                            [{i + 1}] {source.fileName}, page {source.page}
                        </button>
                        {selected === i && <p className="break-words border-t border-line p-2">{source.content}</p>}
                    </li>
                ))}
            </ol>
        </div>
    );
}