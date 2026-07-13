"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { createClient } from "@/lib/supabase/client";
import { apiRequest } from "@/lib/api";
import type { Note, StudyDocument } from "@/lib/types";
import Spinner from "@/components/Spinner";
import ReadAloud from "@/components/ReadAloud";
import Whiteboard from "@/components/Whiteboard";

export default function NotesPanel({ doc }: { doc: StudyDocument }) {
  const [note, setNote] = useState<Note | null | undefined>(undefined);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [whiteboardOpen, setWhiteboardOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("notes")
      .select("*")
      .eq("document_id", doc.id)
      .maybeSingle()
      .then(({ data }) => setNote(data ?? null));
  }, [doc.id]);

  async function generateNotes() {
    setGenerating(true);
    setError(null);
    try {
      const json = await apiRequest<{ note: Note }>("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: doc.id }),
      });
      setNote(json.note);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't generate notes.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="font-semibold truncate">{doc.file_name}</h2>
          <p className="text-xs text-slate-500">
            Uploaded {new Date(doc.created_at).toLocaleString()}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {note && !generating && (
            <button
              onClick={() => setWhiteboardOpen(true)}
              className="px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-indigo-300 text-sm font-medium hover:bg-indigo-500/15 transition-colors whitespace-nowrap"
              title="Full-screen lesson with the AI voice"
            >
              🧑‍🏫 Whiteboard
            </button>
          )}
          {note && !generating && <ReadAloud text={note.content} />}
          <button
            onClick={generateNotes}
            disabled={generating}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium shadow-md shadow-indigo-950/60 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 transition-all whitespace-nowrap"
          >
          {generating ? (
            <span className="inline-flex items-center gap-2">
              <Spinner /> Generating…
            </span>
            ) : note ? (
              "↻ Regenerate Notes"
            ) : (
              "✨ Generate Notes"
            )}
          </button>
        </div>
      </div>

      {error && (
        <p className="text-sm text-rose-300 bg-rose-500/10 rounded-lg px-3 py-2 mb-4">
          {error}
        </p>
      )}

      {generating ? (
        <div className="text-center py-16">
          <div className="text-3xl mb-3 animate-bounce">✨</div>
          <p className="text-sm text-slate-400">
            Reading your material and writing study notes — usually takes 10–30
            seconds…
          </p>
        </div>
      ) : note === undefined ? (
        <div className="space-y-3 animate-pulse py-4">
          <div className="h-4 bg-white/10 rounded w-2/3" />
          <div className="h-4 bg-white/10 rounded w-full" />
          <div className="h-4 bg-white/10 rounded w-5/6" />
        </div>
      ) : note === null ? (
        <div className="text-center py-16 border-2 border-dashed border-white/15 rounded-xl">
          <p className="text-sm text-slate-400 max-w-sm mx-auto">
            No notes yet for this document. Hit{" "}
            <span className="font-medium text-indigo-300">
              ✨ Generate Notes
            </span>{" "}
            and Vidya will summarize it for you.
          </p>
        </div>
      ) : (
        <article className="prose prose-sm sm:prose-base prose-invert max-w-none prose-headings:text-slate-100 prose-strong:text-indigo-300 prose-a:text-indigo-300">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {note.content}
          </ReactMarkdown>
        </article>
      )}

      {whiteboardOpen && note && (
        <Whiteboard
          title={doc.file_name}
          content={note.content}
          onClose={() => setWhiteboardOpen(false)}
        />
      )}
    </div>
  );
}
