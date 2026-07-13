"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import StudyTimer from "@/components/StudyTimer";
import NotesPanel from "@/components/NotesPanel";
import FlashcardsPanel from "@/components/FlashcardsPanel";
import QuizPanel from "@/components/QuizPanel";
import ChatPanel from "@/components/ChatPanel";
import LibraryModal from "@/components/LibraryModal";
import { createClient } from "@/lib/supabase/client";
import { apiRequest } from "@/lib/api";
import {
  SUBJECT_COLORS,
  type StudyDocument,
  type Subject,
} from "@/lib/types";

const TABS = [
  { key: "notes", label: "📝 Notes" },
  { key: "flashcards", label: "🃏 Flashcards" },
  { key: "quiz", label: "🎯 Quiz" },
  { key: "chat", label: "💬 Chat" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function SubjectPage() {
  const params = useParams<{ id: string }>();
  const subjectId = params.id;

  const [subject, setSubject] = useState<Subject | null>(null);
  const [docs, setDocs] = useState<StudyDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("notes");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [addingLink, setAddingLink] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const [subjectRes, docsRes] = await Promise.all([
      supabase.from("subjects").select("*").eq("id", subjectId).single(),
      supabase
        .from("documents")
        .select("id, subject_id, file_name, storage_path, created_at")
        .eq("subject_id", subjectId)
        .order("created_at", { ascending: false }),
    ]);
    if (subjectRes.error) setError(subjectRes.error.message);
    else setSubject(subjectRes.data);
    if (docsRes.data) {
      setDocs(docsRes.data);
      if (docsRes.data.length > 0) {
        setSelectedDocId((prev) => prev ?? docsRes.data[0].id);
      }
    }
    setLoading(false);
  }, [subjectId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleUpload(file: File) {
    setError(null);
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please choose a PDF file.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError("That PDF is over 20 MB — try a smaller file.");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("subjectId", subjectId);
      const json = await apiRequest<{ document: StudyDocument }>(
        "/api/upload",
        { method: "POST", body: formData }
      );
      setDocs((prev) => [json.document, ...prev]);
      setSelectedDocId(json.document.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function addLink(e: React.FormEvent) {
    e.preventDefault();
    const url = linkUrl.trim();
    if (!url) return;
    setAddingLink(true);
    setError(null);
    try {
      const json = await apiRequest<{ document: StudyDocument }>("/api/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjectId, url }),
      });
      setDocs((prev) => [json.document, ...prev]);
      setSelectedDocId(json.document.id);
      setLinkUrl("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't read that link.");
    } finally {
      setAddingLink(false);
    }
  }

  async function deleteDoc(doc: StudyDocument) {
    if (
      !window.confirm(
        `Delete "${doc.file_name}" and its notes, flashcards, and quizzes? This can't be undone.`
      )
    )
      return;
    const supabase = createClient();
    if (!doc.storage_path.startsWith("url:")) {
      await supabase.storage.from("pdfs").remove([doc.storage_path]);
    }
    const { error } = await supabase
      .from("documents")
      .delete()
      .eq("id", doc.id);
    if (error) {
      setError(error.message);
      return;
    }
    setDocs((prev) => {
      const next = prev.filter((d) => d.id !== doc.id);
      if (selectedDocId === doc.id) {
        setSelectedDocId(next[0]?.id ?? null);
      }
      return next;
    });
  }

  const selectedDoc = docs.find((d) => d.id === selectedDocId) ?? null;
  const colors =
    SUBJECT_COLORS[subject?.color ?? "indigo"] ?? SUBJECT_COLORS.indigo;

  return (
    <>
      <Navbar />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        <Link
          href="/dashboard"
          className="text-sm text-slate-500 hover:text-indigo-300 transition-colors"
        >
          ← All subjects
        </Link>

        {loading ? (
          <div className="mt-4 h-10 w-64 rounded-xl bg-white/5 border border-white/10 animate-pulse" />
        ) : subject ? (
          <div className="flex items-center gap-3 mt-3 mb-6">
            <div
              className={`w-11 h-11 rounded-xl bg-gradient-to-br ${colors.gradient} flex items-center justify-center text-white text-xl shadow-md`}
            >
              {subject.name.charAt(0).toUpperCase()}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold">{subject.name}</h1>
          </div>
        ) : (
          <p className="mt-4 text-slate-400">Subject not found.</p>
        )}

        <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                activeTab === tab.key
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-950/60"
                  : "bg-white/5 text-slate-400 border border-white/10 hover:text-indigo-300 hover:border-indigo-400/40"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error && (
          <p className="text-sm text-rose-300 bg-rose-500/10 rounded-lg px-3 py-2 mb-4">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 items-start">
          {/* Materials panel */}
          <div className="bg-white/[0.04] backdrop-blur-md rounded-2xl border border-white/10 shadow-sm p-4">
            <h2 className="font-semibold text-sm text-slate-200 mb-3">
              Materials
            </h2>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUpload(file);
              }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="w-full rounded-xl border-2 border-dashed border-indigo-400/40 hover:border-indigo-400 hover:bg-indigo-500/10 text-indigo-300 text-sm font-medium py-4 transition-colors disabled:opacity-60"
            >
              {uploading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block w-3.5 h-3.5 border-2 border-indigo-400/40 border-t-indigo-600 rounded-full animate-spin" />
                  Uploading & reading PDF…
                </span>
              ) : (
                "⬆️ Upload a PDF"
              )}
            </button>

            <button
              onClick={() => setLibraryOpen(true)}
              className="mt-2 w-full rounded-xl bg-gradient-to-r from-indigo-50 to-violet-50 border border-white/15 hover:border-indigo-300 text-indigo-300 text-sm font-medium py-2.5 transition-colors"
            >
              📚 Textbook Library
            </button>

            <form onSubmit={addLink} className="mt-2 flex gap-1.5">
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="🔗 or paste a link…"
                disabled={addingLink}
                className="flex-1 min-w-0 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={addingLink || !linkUrl.trim()}
                className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-50 transition-colors shrink-0"
              >
                {addingLink ? (
                  <span className="inline-block w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                ) : (
                  "Add"
                )}
              </button>
            </form>

            <ul className="mt-3 space-y-1">
              {docs.map((doc) => (
                <li key={doc.id}>
                  <div
                    className={`group flex items-center gap-2 rounded-xl px-3 py-2 cursor-pointer transition-colors ${
                      doc.id === selectedDocId
                        ? "bg-indigo-500/20 text-indigo-200"
                        : "hover:bg-white/5 text-slate-300"
                    }`}
                    onClick={() => setSelectedDocId(doc.id)}
                  >
                    <span className="text-base shrink-0">
                      {doc.storage_path.startsWith("url:") ? "🔗" : "📄"}
                    </span>
                    <span
                      className="text-sm truncate flex-1"
                      title={doc.file_name}
                    >
                      {doc.file_name}
                    </span>
                    <button
                      title="Delete"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteDoc(doc);
                      }}
                      className="opacity-0 group-hover:opacity-100 text-slate-600 hover:text-rose-400 text-xs shrink-0 transition-opacity"
                    >
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {docs.length === 0 && !uploading && (
              <p className="text-xs text-slate-500 mt-3 text-center">
                Lecture slides, textbook chapters, your own notes…
              </p>
            )}
          </div>

          {/* Active tab panel */}
          <div className="bg-white/[0.04] backdrop-blur-md rounded-2xl border border-white/10 shadow-sm p-5 sm:p-6 min-h-[320px]">
            {activeTab === "chat" ? (
              <ChatPanel
                subjectId={subjectId}
                subjectName={subject?.name ?? "this subject"}
              />
            ) : !selectedDoc ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-16">
                <div className="text-4xl mb-3">🧠</div>
                <p className="font-medium text-slate-200">
                  Upload a PDF to get started
                </p>
                <p className="text-sm text-slate-400 mt-1 max-w-xs">
                  Vidya will turn it into notes, flashcards, and quizzes —
                  and answer your questions about it.
                </p>
              </div>
            ) : activeTab === "notes" ? (
              <NotesPanel key={selectedDoc.id} doc={selectedDoc} />
            ) : activeTab === "flashcards" ? (
              <FlashcardsPanel key={selectedDoc.id} doc={selectedDoc} />
            ) : (
              <QuizPanel key={selectedDoc.id} doc={selectedDoc} />
            )}
          </div>
        </div>
      </main>
      <StudyTimer />
      {libraryOpen && (
        <LibraryModal
          subjectId={subjectId}
          onAdded={(doc) => {
            setDocs((prev) => [doc, ...prev]);
            setSelectedDocId(doc.id);
          }}
          onClose={() => setLibraryOpen(false)}
        />
      )}
    </>
  );
}
