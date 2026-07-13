"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LIBRARY, type LibraryBook } from "@/lib/library";
import { apiRequest } from "@/lib/api";
import type { StudyDocument } from "@/lib/types";

type ItemState = "idle" | "importing" | "done" | "error";

export default function LibraryModal({
  subjectId,
  onAdded,
  onClose,
}: {
  subjectId: string;
  onAdded: (doc: StudyDocument) => void;
  onClose: () => void;
}) {
  const [boardIdx, setBoardIdx] = useState(0);
  const [clsIdx, setClsIdx] = useState(0);
  const [subjectIdx, setSubjectIdx] = useState(0);
  const [itemStates, setItemStates] = useState<Record<string, ItemState>>({});
  const [error, setError] = useState<string | null>(null);

  const board = LIBRARY[boardIdx];
  const cls = board.classes[Math.min(clsIdx, board.classes.length - 1)];
  const subject = cls.subjects[Math.min(subjectIdx, cls.subjects.length - 1)];

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function importItem(url: string, title: string) {
    setItemStates((s) => ({ ...s, [url]: "importing" }));
    setError(null);
    try {
      const json = await apiRequest<{ document: StudyDocument }>(
        "/api/import",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subjectId, url, title }),
        }
      );
      setItemStates((s) => ({ ...s, [url]: "done" }));
      onAdded(json.document);
    } catch (err) {
      setItemStates((s) => ({ ...s, [url]: "error" }));
      setError(err instanceof Error ? err.message : "Import failed.");
    }
  }

  function BookSection({ book }: { book: LibraryBook }) {
    return (
      <div className="mb-4">
        <h4 className="text-sm font-semibold text-slate-200 mb-2">{book.name}</h4>
        <div className="flex flex-wrap gap-1.5">
          {book.items.map((item, i) => {
            const state = itemStates[item.url] ?? "idle";
            return (
              <button
                key={item.url}
                onClick={() => importItem(item.url, item.title)}
                disabled={state === "importing" || state === "done"}
                title={item.title}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  state === "done"
                    ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-300"
                    : state === "importing"
                      ? "bg-indigo-500/20 border-indigo-400/40 text-indigo-300"
                      : state === "error"
                        ? "bg-rose-500/10 border-rose-400/30 text-rose-300 hover:bg-rose-100"
                        : "bg-white/5 border-white/10 text-slate-300 hover:border-indigo-300 hover:bg-indigo-500/15 hover:text-indigo-300"
                }`}
              >
                {(() => {
                  const short =
                    item.short ??
                    (book.items.length > 1 ? `Ch ${i + 1}` : "Add book");
                  if (state === "importing") {
                    return (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="inline-block w-2.5 h-2.5 border-2 border-indigo-400/40 border-t-indigo-600 rounded-full animate-spin" />
                        {short}
                      </span>
                    );
                  }
                  if (state === "done") return `✓ ${short}`;
                  return `+ ${short}`;
                })()}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-50 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-8">
      <div className="w-full max-w-3xl max-h-[85vh] bg-[#12122b] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.06]">
          <h2 className="font-semibold">📚 Textbook Library</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-rose-500/15 text-slate-500 hover:text-rose-400 font-bold transition-colors"
            title="Close (Esc)"
          >
            ✕
          </button>
        </div>

        {/* board tabs */}
        <div className="flex gap-2 px-5 pt-4">
          {LIBRARY.map((b, i) => (
            <button
              key={b.name}
              onClick={() => {
                setBoardIdx(i);
                setClsIdx(0);
                setSubjectIdx(0);
              }}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                i === boardIdx
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-950/60"
                  : "bg-white/5 text-slate-400 hover:text-indigo-300"
              }`}
            >
              {b.name}
            </button>
          ))}
        </div>

        {/* class chips */}
        <div className="flex gap-2 px-5 pt-3">
          {board.classes.map((c, i) => (
            <button
              key={c.cls}
              onClick={() => {
                setClsIdx(i);
                setSubjectIdx(0);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                i === Math.min(clsIdx, board.classes.length - 1)
                  ? "bg-indigo-500/25 text-indigo-200"
                  : "bg-white/5 text-slate-400 hover:text-indigo-300"
              }`}
            >
              Class {c.cls}
            </button>
          ))}
        </div>

        {/* subject chips */}
        <div className="flex flex-wrap gap-2 px-5 pt-3 pb-3 border-b border-white/[0.06]">
          {cls.subjects.map((s, i) => (
            <button
              key={s.name}
              onClick={() => setSubjectIdx(i)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                i === Math.min(subjectIdx, cls.subjects.length - 1)
                  ? "bg-violet-500/25 text-violet-200"
                  : "bg-white/5 text-slate-400 hover:text-violet-300"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {cls.note && (
            <p className="text-xs text-slate-500 bg-white/5 rounded-lg px-3 py-2 mb-4">
              ℹ️ {cls.note}
            </p>
          )}
          {error && (
            <p className="text-sm text-rose-300 bg-rose-500/10 rounded-lg px-3 py-2 mb-4">
              {error}
            </p>
          )}
          {subject.books.map((book) => (
            <BookSection key={book.name} book={book} />
          ))}
          <p className="text-[11px] text-slate-600 mt-4">
            Fetched from the official government servers when you add them.
            Large books can take up to a minute.
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
