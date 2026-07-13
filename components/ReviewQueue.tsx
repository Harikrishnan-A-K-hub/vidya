"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  nextReviewDate,
  nextStage,
  overdueLabel,
  type Review,
} from "@/lib/reviews";
import {
  ensureNotifyPermission,
  notificationsSupported,
  notify,
} from "@/lib/notify";

export default function ReviewQueue() {
  const [due, setDue] = useState<Review[] | null>(null);
  const [tableMissing, setTableMissing] = useState(false);
  const [bellState, setBellState] = useState<"hidden" | "ask" | "on">("hidden");

  const loadDue = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("reviews")
      .select("*, subjects(name, color), documents(file_name)")
      .lte("next_review_at", new Date().toISOString())
      .order("next_review_at")
      .limit(8);
    if (error) {
      if (/reviews/.test(error.message) && /find|exist/i.test(error.message)) {
        setTableMissing(true);
      }
      setDue([]);
      return [];
    }
    setDue(data ?? []);
    return data ?? [];
  }, []);

  useEffect(() => {
    loadDue().then((items) => {
      // One gentle browser notification per app visit, if allowed.
      if (
        items.length > 0 &&
        notificationsSupported() &&
        Notification.permission === "granted" &&
        !sessionStorage.getItem("studybot-review-notified")
      ) {
        sessionStorage.setItem("studybot-review-notified", "1");
        notify(
          "📅 Time to review!",
          `${items.length} topic${items.length > 1 ? "s are" : " is"} due for a spaced-repetition review.`
        );
      }
    });
    if (notificationsSupported()) {
      setBellState(Notification.permission === "granted" ? "on" : "ask");
    }
  }, [loadDue]);

  async function markReviewed(review: Review) {
    const supabase = createClient();
    const stage = nextStage(review.stage);
    await supabase
      .from("reviews")
      .update({
        stage,
        last_reviewed_at: new Date().toISOString(),
        next_review_at: nextReviewDate(review.stage).toISOString(),
      })
      .eq("id", review.id);
    setDue((prev) => (prev ?? []).filter((r) => r.id !== review.id));
  }

  if (tableMissing) {
    return (
      <div className="mb-8 bg-amber-500/10 border border-amber-400/30 rounded-2xl px-4 py-3 text-sm text-amber-200">
        📅 <span className="font-medium">Spaced repetition is almost ready</span>{" "}
        — run{" "}
        <code className="bg-amber-500/20 px-1.5 py-0.5 rounded">
          supabase/migration-2-reviews.sql
        </code>{" "}
        in your Supabase SQL Editor to turn it on.
      </div>
    );
  }

  if (!due || due.length === 0) return null;

  return (
    <div className="mb-8 bg-white/[0.04] backdrop-blur-md rounded-2xl border border-white/15 shadow-sm p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold">
          📅 Time to review{" "}
          <span className="ml-1 text-xs font-bold bg-indigo-500/25 text-indigo-200 px-2 py-0.5 rounded-full">
            {due.length}
          </span>
        </h2>
        {bellState === "ask" && (
          <button
            onClick={async () => {
              const ok = await ensureNotifyPermission();
              setBellState(ok ? "on" : "ask");
            }}
            className="text-xs text-slate-500 hover:text-indigo-300 font-medium transition-colors"
            title="Get a browser notification when reviews are due"
          >
            🔔 Enable reminders
          </button>
        )}
      </div>
      <p className="text-xs text-slate-500 mb-3">
        Reviewing a topic right when you&apos;re about to forget it locks it
        into long-term memory. Re-do the flashcards or quiz, then mark it done.
      </p>
      <ul className="space-y-2">
        {due.map((review) => (
          <li
            key={review.id}
            className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/5 px-3 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">
                {review.documents?.file_name ?? "Document"}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {review.subjects?.name ?? "Subject"} ·{" "}
                <span className="text-rose-300">
                  {overdueLabel(review.next_review_at)}
                </span>
              </p>
            </div>
            <Link
              href={`/subjects/${review.subject_id}`}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-500 transition-colors"
            >
              Review →
            </Link>
            <button
              onClick={() => markReviewed(review)}
              title="Mark as reviewed — next review comes later"
              className="shrink-0 px-2.5 py-1.5 rounded-lg bg-white/5 border border-emerald-400/40 text-emerald-300 text-xs font-medium hover:bg-emerald-500/15 transition-colors"
            >
              ✓ Done
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
