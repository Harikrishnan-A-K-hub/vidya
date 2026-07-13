"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import ReviewQueue from "@/components/ReviewQueue";
import StreakChip from "@/components/StreakChip";
import StudyTimer from "@/components/StudyTimer";
import { createClient } from "@/lib/supabase/client";
import { COLOR_KEYS, SUBJECT_COLORS, type Subject } from "@/lib/types";

export default function DashboardPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [docCounts, setDocCounts] = useState<Record<string, number>>({});

  const loadSubjects = useCallback(async () => {
    const supabase = createClient();
    const [{ data, error }, { data: docRows }] = await Promise.all([
      supabase.from("subjects").select("*").order("created_at", { ascending: false }),
      supabase.from("documents").select("subject_id"),
    ]);
    if (error) setError(error.message);
    else setSubjects(data ?? []);
    const counts: Record<string, number> = {};
    for (const row of docRows ?? []) {
      counts[row.subject_id] = (counts[row.subject_id] ?? 0) + 1;
    }
    setDocCounts(counts);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  async function createSubject(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    setError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("You're signed out — please sign in again.");
      setCreating(false);
      return;
    }
    const color = COLOR_KEYS[subjects.length % COLOR_KEYS.length];
    const { data, error } = await supabase
      .from("subjects")
      .insert({ name, color, user_id: user.id })
      .select()
      .single();
    if (error) setError(error.message);
    else if (data) {
      setSubjects((prev) => [data, ...prev]);
      setNewName("");
    }
    setCreating(false);
  }

  async function renameSubject(id: string) {
    const name = renameValue.trim();
    setRenamingId(null);
    if (!name) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("subjects")
      .update({ name })
      .eq("id", id);
    if (error) setError(error.message);
    else
      setSubjects((prev) =>
        prev.map((s) => (s.id === id ? { ...s, name } : s))
      );
  }

  async function deleteSubject(id: string, name: string) {
    if (
      !window.confirm(
        `Delete "${name}" and everything in it (uploads, notes)? This can't be undone.`
      )
    )
      return;
    const supabase = createClient();
    const { error } = await supabase.from("subjects").delete().eq("id", id);
    if (error) setError(error.message);
    else setSubjects((prev) => prev.filter((s) => s.id !== id));
  }

  return (
    <>
      <Navbar />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold">Your subjects</h1>
            <StreakChip />
          </div>
          <p className="text-slate-400 mt-1">
            Each subject holds its own uploads, notes, flashcards, and quizzes.
          </p>
        </div>

        <ReviewQueue />

        <form
          onSubmit={createSubject}
          className="flex gap-2 mb-8 max-w-md"
        >
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New subject, e.g. Biology"
            className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] backdrop-blur-md px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
          />
          <button
            type="submit"
            disabled={creating || !newName.trim()}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-medium shadow-md shadow-indigo-950/60 hover:bg-indigo-500 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            + Add
          </button>
        </form>

        {error && (
          <p className="text-sm text-rose-300 bg-rose-500/10 rounded-lg px-3 py-2 mb-6">
            {error}
          </p>
        )}

        {loading ? (
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(3)].map((_, i) => (
              <div
                key={i}
                className="h-32 rounded-2xl bg-white/5 border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : subjects.length === 0 ? (
          <div className="text-center py-16 bg-white/[0.03] backdrop-blur-sm rounded-2xl border border-dashed border-indigo-400/40">
            <div className="text-4xl mb-3">📚</div>
            <p className="font-medium text-slate-200">No subjects yet</p>
            <p className="text-sm text-slate-400 mt-1">
              Create your first subject above to get started.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((subject) => {
              const colors =
                SUBJECT_COLORS[subject.color] ?? SUBJECT_COLORS.indigo;
              return (
                <div
                  key={subject.id}
                  className="group relative bg-white/[0.04] backdrop-blur-md rounded-2xl border border-white/10 shadow-sm hover:shadow-lg hover:shadow-indigo-950/40 hover:-translate-y-1 transition-all"
                >
                  <Link
                    href={`/subjects/${subject.id}`}
                    className="block p-5"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${colors.gradient} flex items-center justify-center text-white text-lg mb-3`}
                    >
                      {subject.name.charAt(0).toUpperCase()}
                    </div>
                    {renamingId === subject.id ? (
                      <input
                        autoFocus
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onClick={(e) => e.preventDefault()}
                        onBlur={() => renameSubject(subject.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            renameSubject(subject.id);
                          }
                          if (e.key === "Escape") setRenamingId(null);
                        }}
                        className="w-full font-semibold rounded-lg border border-indigo-400/40 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                      />
                    ) : (
                      <h2 className="font-semibold truncate">
                        {subject.name}
                      </h2>
                    )}
                    <p className="text-xs text-slate-500 mt-1">
                      {docCounts[subject.id] ?? 0}{" "}
                      {(docCounts[subject.id] ?? 0) === 1
                        ? "material"
                        : "materials"}{" "}
                      · Created{" "}
                      {new Date(subject.created_at).toLocaleDateString()}
                    </p>
                  </Link>
                  <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button
                      title="Rename"
                      onClick={() => {
                        setRenamingId(subject.id);
                        setRenameValue(subject.name);
                      }}
                      className="w-7 h-7 rounded-lg bg-white/5 hover:bg-indigo-500/15 text-slate-500 hover:text-indigo-300 text-xs flex items-center justify-center"
                    >
                      ✏️
                    </button>
                    <button
                      title="Delete"
                      onClick={() => deleteSubject(subject.id, subject.name)}
                      className="w-7 h-7 rounded-lg bg-white/5 hover:bg-rose-500/15 text-slate-500 hover:text-rose-400 text-xs flex items-center justify-center"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
      <StudyTimer />
    </>
  );
}
