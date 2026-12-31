import { useState } from "react";
import type { Message } from "@/lib/types";

export function useChat() {
    const [messages, setMessages] = useState<Message[]>([]);
    const [busy, setBusy] = useState(false);

    async function ask(question: string) {
        const history = messages.filter((m) => !m.error && m.content).slice(-6)
            .map(({ role, content }) => ({ role, content }));
        let reply: Message = { role: "assistant", content: "" };
        const before: Message[] = [...messages, { role: "user", content: question }];
        const show = (change: Partial<Message>) => {
            reply = { ...reply, ...change };
            setMessages([...before, reply]);
        };
        show({});
        setBusy(true);

        try {
            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question, history }),
            });
            if (!response.ok || !response.body) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.error || "The request failed.");
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";
            let finished = false;
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split("\n");
                buffer = lines.pop()!; // keep the incomplete line for later
                for (const line of lines) {
                    const event = JSON.parse(line);
                    if (event.type === "sources") show({ sources: event.sources });
                    if (event.type === "text") show({ content: reply.content + event.text });
                    if (event.type === "error") throw new Error(event.error);
                    if (event.type === "done") finished = true;
                }
            }
            if (!finished) throw new Error("The connection ended early. Please try again.");
        } catch (error) {
            show({ error: error instanceof Error ? error.message : "Something went wrong." });
        } finally {
            setBusy(false);
        }
    }

    return { messages, busy, ask, clear: () => setMessages([]) };
}