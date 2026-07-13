import Link from "next/link";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/env";

const FEATURES = [
  {
    icon: "📄",
    title: "Upload anything",
    text: "PDFs, article links — even YouTube videos. Vidya reads it all.",
  },
  {
    icon: "📝",
    title: "Instant notes",
    text: "Clean, structured study notes with key terms bolded, in seconds.",
  },
  {
    icon: "🃏",
    title: "Flashcards",
    text: "One click turns your material into flip-cards for active recall.",
  },
  {
    icon: "🎯",
    title: "Quizzes",
    text: "Test yourself with instant feedback and an explanation for every answer.",
  },
  {
    icon: "💬",
    title: "AI tutor 24/7",
    text: "Ask anything, understand everything — answers come from your own material.",
  },
  {
    icon: "🔊",
    title: "A voice that teaches",
    text: "Listen to your notes and explanations read aloud by a natural AI voice.",
  },
];

export default async function Home() {
  if (!supabaseConfigured()) {
    return (
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[#12122b]/90 backdrop-blur-md rounded-2xl shadow-lg shadow-indigo-950/40 p-8 border border-white/10">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center text-white text-2xl mb-4">
            🤖
          </div>
          <h1 className="text-2xl font-bold mb-2">Vidya — one step left</h1>
          <p className="text-slate-300 mb-4">
            Supabase isn&apos;t connected yet. Open{" "}
            <code className="bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded text-sm">
              .env.local
            </code>{" "}
            and fill in your project values:
          </p>
          <ol className="list-decimal list-inside text-slate-300 space-y-2 text-sm">
            <li>
              Create a free project at{" "}
              <span className="font-medium">supabase.com</span>
            </li>
            <li>
              Run <code className="text-indigo-300">supabase/schema.sql</code>{" "}
              in the Supabase SQL Editor
            </li>
            <li>
              Copy the Project URL and anon key into{" "}
              <code className="text-indigo-300">.env.local</code>
            </li>
            <li>Restart the dev server</li>
          </ol>
          <p className="text-slate-500 text-xs mt-4">
            Full instructions are in the README.
          </p>
        </div>
      </main>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  return (
    <main className="flex-1">
      {/* Hero */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-12 text-center">
        <div className="mx-auto w-fit drop-shadow-2xl">
          <Logo size={72} />
        </div>
        <h1 className="mt-6 text-4xl sm:text-6xl font-bold tracking-tight">
          Study smarter with{" "}
          <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
            Vidya
          </span>
        </h1>
        <p className="mt-4 text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto">
          Your AI tutor, 24/7 — ask anything, understand everything. Turn any
          PDF, link, or video into notes, flashcards, and quizzes.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/login"
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-medium shadow-lg shadow-indigo-950/60 hover:from-indigo-500 hover:to-violet-500 transition-all"
          >
            Get started — it&apos;s free
          </Link>
          <Link
            href="/login"
            className="px-6 py-3 rounded-xl bg-[#12122b]/80 backdrop-blur border border-white/15 text-indigo-300 font-medium hover:bg-indigo-500/15 transition-colors"
          >
            Sign in
          </Link>
        </div>
        <p className="mt-4 text-xs text-slate-500">
          Your notes stay yours — every account only sees its own content.
        </p>
      </section>

      {/* Features */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-20">
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="bg-white/[0.04] backdrop-blur-md rounded-2xl border border-white/10 shadow-sm p-6 hover:shadow-lg hover:shadow-indigo-950/40 hover:-translate-y-1 transition-all"
            >
              <div className="text-3xl mb-3">{f.icon}</div>
              <h2 className="font-semibold mb-1">{f.title}</h2>
              <p className="text-sm text-slate-400 leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold">
            From &ldquo;huh?&rdquo; to &ldquo;aha!&rdquo; in three steps
          </h2>
          <div className="mt-8 grid gap-4 grid-cols-1 sm:grid-cols-3 text-left">
            {[
              ["1", "Create a subject", "Biology, History, Calculus — one folder per class."],
              ["2", "Add your material", "Upload a PDF or paste a link or YouTube video."],
              ["3", "Learn your way", "Notes, flashcards, quizzes, chat — or just listen."],
            ].map(([n, title, text]) => (
              <div
                key={n}
                className="bg-white/[0.03] backdrop-blur-sm rounded-2xl border border-white/10 p-5"
              >
                <span className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 text-white text-sm font-bold">
                  {n}
                </span>
                <h3 className="font-semibold mt-3">{title}</h3>
                <p className="text-sm text-slate-400 mt-1">{text}</p>
              </div>
            ))}
          </div>
          <Link
            href="/login"
            className="inline-block mt-10 px-8 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-medium shadow-lg shadow-indigo-950/60 hover:from-indigo-500 hover:to-violet-500 transition-all"
          >
            Start studying smarter →
          </Link>
        </div>
      </section>

      <footer className="border-t border-white/10 bg-white/[0.03] backdrop-blur py-6 text-center text-xs text-slate-500">
        Vidya ✨ — your AI study companion
      </footer>
    </main>
  );
}
