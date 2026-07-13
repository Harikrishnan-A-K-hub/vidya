"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

// Consecutive days (ending today or yesterday) with any study activity:
// adding material, generating notes, or chatting with the tutor.
export default function StreakChip() {
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
      const [docs, chats, notes] = await Promise.all([
        supabase.from("documents").select("created_at").gte("created_at", since).limit(500),
        supabase.from("chat_messages").select("created_at").gte("created_at", since).limit(500),
        supabase.from("notes").select("created_at").gte("created_at", since).limit(500),
      ]);
      const days = new Set<string>();
      for (const res of [docs, chats, notes]) {
        for (const row of res.data ?? []) {
          days.add(dayKey(new Date(row.created_at)));
        }
      }
      let count = 0;
      const cursor = new Date();
      // If today has no activity yet, the streak can still be alive from yesterday.
      if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
      while (days.has(dayKey(cursor))) {
        count++;
        cursor.setDate(cursor.getDate() - 1);
      }
      setStreak(count);
    })();
  }, []);

  if (streak < 1) return null;

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-orange-500/15 border border-orange-400/30 text-orange-300 text-sm font-semibold px-3 py-1"
      title={`${streak} day${streak > 1 ? "s" : ""} of studying in a row — keep the flame alive!`}
    >
      🔥 {streak}-day streak
    </span>
  );
}
