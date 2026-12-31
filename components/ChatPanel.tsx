"use client";

import { useEffect, useRef, useState } from "react";
import type { Message } from "@/lib/types";

type Props = {
    messages: Message[];
    busy: boolean;
    ready: boolean;
    onAsk: (question: string) => void;
    onCite: (messageIndex: number, sourceIndex: number) => void;
};

export function ChatPanel({ messages, busy, ready, onAsk, onCite }: Props) {
    const [input, setInput] = useState("");
    const end = useRef<HTMLDivElement>(null);

    useEffect(() => {
        end.current?.scrollIntoView({ block: "nearest" });
    }, [messages]);

    /** Turns [1] or [1, 2] in the answer into buttons. */
    function renderAnswer(message: Message, messageIndex: number) {
        return message.content.split(/(\[\d+(?:\s*,\s*\d+)*\])/).map((part, i) => {
            if (!/^\[[\d,\s]+\]$/.test(part)) return part;
            return part.match(/\d+/g)!.map((n) => {
                const source = message.sources?.[Number(n) - 1];
                if (!source) return null;
                return (
                    <button
                        key={`${i}-${n}`}
                        onClick={() => onCite(messageIndex, Number(n) - 1)}
                        className="mx-0.5 rounded border border-line px-1 text-xs text-accent"
                    >
                        {source.fileName}, p. {source.page}
                    </button>
                );
            });
        });
    }

    return (
        <div className="flex h-full flex-col">
            <div className="flex-1 overflow-y-auto p-4" aria-live="polite">
                {messages.length === 0 && (
                    <p className="text-sm">
                        {ready ? "Ask a question about your documents." : "Upload a PDF and wait until it is ready."}
                    </p>
                )}
                {messages.map((message, i) => (
                    <div key={i} className="mb-4">
                        <p className="text-xs font-semibold opacity-60">{message.role === "user" ? "You" : "DocQuery"}</p>
                        <div className="whitespace-pre-wrap break-words">
                            {message.role === "user" ? message.content : renderAnswer(message, i)}
                        </div>
                        {busy && i === messages.length - 1 && !message.content && (
                            <p className="text-sm opacity-70">Searching your documents...</p>
                        )}
                        {message.error && <p role="alert" className="text-sm text-red-700">{message.error}</p>}
                    </div>
                ))}
                <div ref={end} />
            </div>

            <form
                className="flex gap-2 border-t border-line p-3"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (!input.trim() || busy || !ready) return;
                    onAsk(input.trim());
                    setInput("");
                }}
            >
                <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    maxLength={1000}
                    disabled={!ready}
                    aria-label="Question"
                    placeholder="Question"
                    className="min-w-0 flex-1 rounded border border-line bg-white px-3 py-2"
                />
                <button
                    disabled={!ready || busy || !input.trim()}
                    className="rounded bg-accent px-4 py-2 text-white disabled:opacity-40"
                >
                    Ask
                </button>
            </form>
        </div>
    );
}