"use client";

import { useState } from "react";
import { ChatPanel } from "@/components/ChatPanel";
import { DocumentPanel } from "@/components/DocumentPanel";
import { SourcePanel } from "@/components/SourcePanel";
import { useChat } from "@/components/useChat";
import { NOT_FOUND } from "@/lib/types";

const TABS = ["Documents", "Chat", "Sources"] as const;

export default function Home() {
  const chat = useChat();
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Chat");
  const [cited, setCited] = useState<{ message: number; source: number } | null>(null);

  // Show the cited answer's sources, or else the latest answer's.
  const shown = cited ? chat.messages[cited.message] : chat.messages.at(-1);
  const sources = shown && !shown.content.startsWith(NOT_FOUND) ? (shown.sources ?? []) : [];

  // All panels stay mounted; on small screens only one is visible.
  const panel = (name: string) => `${tab === name ? "block" : "hidden"} min-h-0 bg-white lg:block`;

  return (
    <main className="flex h-dvh flex-col">
      <header className="border-b border-line px-4 py-3 font-semibold">DocQuery</header>
      <nav className="flex border-b border-line lg:hidden">
        {TABS.map((name) => (
          <button
            key={name}
            onClick={() => setTab(name)}
            className={`flex-1 border-b-2 py-2 text-sm ${tab === name ? "border-accent text-accent" : "border-transparent"}`}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-1 lg:grid-cols-[18rem_1fr_22rem]">
        <section className={`${panel("Documents")} border-r border-line`}>
          <DocumentPanel
            onReadyChange={setReady}
            locked={chat.busy}
            onDeleted={() => {
              chat.clear();
              setCited(null);
            }}
          />
        </section>
        <section className={panel("Chat")}>
          <ChatPanel
            messages={chat.messages}
            busy={chat.busy}
            ready={ready}
            onAsk={(question) => {
              setCited(null);
              chat.ask(question);
            }}
            onCite={(message, source) => {
              setCited({ message, source });
              setTab("Sources");
            }}
          />
        </section>
        <section className={`${panel("Sources")} border-l border-line`}>
          <SourcePanel
            sources={sources}
            selected={cited?.source ?? null}
            onSelect={(source) =>
              setCited({ message: cited?.message ?? chat.messages.length - 1, source })
            }
          />
        </section>
      </div>
    </main>
  );
}