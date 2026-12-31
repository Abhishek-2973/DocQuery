"use client";

import { useCallback, useEffect, useState } from "react";
import type { DocumentInfo } from "@/lib/types";

type Props = { onReadyChange: (ready: boolean) => void; onDeleted: () => void; locked: boolean };

export function DocumentPanel({ onReadyChange, onDeleted, locked }: Props) {
    const [docs, setDocs] = useState<DocumentInfo[] | null>(null);
    const [error, setError] = useState("");
    const [uploading, setUploading] = useState(false);

    const refresh = useCallback(async () => {
        try {
            const response = await fetch("/api/documents");
            const data = await response.json();
            if (!response.ok) throw new Error(data.error);
            setDocs(data.documents);
            onReadyChange(data.documents.some((d: DocumentInfo) => d.status === "ready"));
        } catch {
            setError("Could not load documents. Reload the page to try again.");
            setDocs((current) => current ?? []);
        }
    }, [onReadyChange]);

    useEffect(() => {
        refresh();
    }, [refresh]);

    // Poll only while something is processing.
    const processing = docs?.some((d) => d.status === "processing");
    useEffect(() => {
        if (!processing) return;
        const timer = setInterval(refresh, 2000);
        return () => clearInterval(timer);
    }, [processing, refresh]);

    async function upload(file: File) {
        setError("");
        if (file.size > 4 * 1024 * 1024) return setError("The file is larger than 4 MB.");
        setUploading(true);
        try {
            const form = new FormData();
            form.append("file", file);
            const response = await fetch("/api/documents", { method: "POST", body: form });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) setError(data.error || "Upload failed.");
            await refresh();
        } catch {
            setError("Upload failed. Check your connection.");
        } finally {
            setUploading(false);
        }
    }

    async function remove(doc: DocumentInfo) {
        if (!confirm(`Delete "${doc.fileName}"?`)) return;
        setError("");
        const response = await fetch(`/api/documents/${doc.id}`, { method: "DELETE" }).catch(() => null);
        if (!response?.ok) return setError("Could not delete the document.");
        onDeleted();
        await refresh();
    }

    return (
        <div className="flex h-full flex-col gap-3 overflow-y-auto p-4">
            <h2 className="font-semibold">Documents</h2>
            <label className="cursor-pointer rounded border border-accent px-3 py-2 text-center text-sm text-accent focus-within:outline-2">
                {uploading ? "Uploading..." : "Upload PDF (max 4 MB)"}
                <input
                    type="file"
                    accept="application/pdf"
                    className="sr-only"
                    disabled={uploading}
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) upload(file);
                        e.target.value = "";
                    }}
                />
            </label>

            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            {docs === null && <p className="text-sm">Loading documents...</p>}
            {docs?.length === 0 && <p className="text-sm">No documents yet.</p>}

            <ul className="flex flex-col gap-2">
                {docs?.map((doc) => (
                    <li key={doc.id} className="rounded border border-line p-2 text-sm">
                        <p className="break-words font-medium">{doc.fileName}</p>
                        <p className={doc.status === "failed" ? "text-red-700" : "opacity-70"}>
                            {doc.status === "ready" && `Ready. ${doc.pageCount} pages, ${doc.chunkCount} chunks.`}
                            {doc.status === "processing" && "Processing..."}
                            {doc.status === "failed" && doc.error}
                        </p>
                        <button onClick={() => remove(doc)} disabled={locked} className="mt-1 underline disabled:opacity-40">
                            Delete
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}