"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { apiRequest } from "@/lib/api";
import type { Quiz, QuizQuestion, StudyDocument } from "@/lib/types";

type QuizState = { quiz: Quiz; questions: QuizQuestion[] } | null | undefined;

export default function QuizPanel({ doc }: { doc: StudyDocument }) {
  const [quizState, setQuizState] = useState<QuizState>(undefined);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("quizzes")
      .select("*, quiz_questions(*)")
      .eq("document_id", doc.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const { quiz_questions, ...quiz } = data as Quiz & {
            quiz_questions: QuizQuestion[];
          };
          setQuizState({
            quiz,
            questions: [...quiz_questions].sort(
              (a, b) => a.position - b.position
            ),
          });
        } else {
          setQuizState(null);
        }
      });
  }, [doc.id]);

  function reset() {
    setIndex(0);
    setPicked(null);
    setScore(0);
    setFinished(false);
  }

  async function generate() {
    setGenerating(true);
    setError(null);
    try {
      const json = await apiRequest<{ quiz: Quiz; questions: QuizQuestion[] }>(
        "/api/quiz",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ documentId: doc.id }),
        }
      );
      setQuizState({ quiz: json.quiz, questions: json.questions });
      reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't make a quiz.");
    } finally {
      setGenerating(false);
    }
  }

  function pick(i: number) {
    if (picked !== null || !quizState) return;
    setPicked(i);
    if (i === quizState.questions[index].correct_index) {
      setScore((s) => s + 1);
    }
  }

  function next() {
    if (!quizState) return;
    if (index + 1 >= quizState.questions.length) {
      setFinished(true);
    } else {
      setIndex((i) => i + 1);
      setPicked(null);
    }
  }

  if (quizState === undefined) {
    return (
      <div className="space-y-3 animate-pulse py-4">
        <div className="h-40 bg-white/10 rounded-2xl" />
      </div>
    );
  }

  if (generating) {
    return (
      <div className="text-center py-16">
        <div className="text-3xl mb-3 animate-bounce">🎯</div>
        <p className="text-sm text-slate-400">
          Writing quiz questions from your material — usually takes 10–30
          seconds…
        </p>
      </div>
    );
  }

  if (!quizState) {
    return (
      <div className="text-center py-16">
        <div className="text-4xl mb-3">🎯</div>
        <p className="font-medium text-slate-200 mb-1">No quiz yet</p>
        <p className="text-sm text-slate-400 max-w-sm mx-auto mb-5">
          Vidya will write a multiple-choice quiz from &ldquo;
          {doc.file_name}&rdquo; — with explanations for every answer.
        </p>
        {error && (
          <p className="text-sm text-rose-300 bg-rose-500/10 rounded-lg px-3 py-2 mb-4 inline-block">
            {error}
          </p>
        )}
        <div>
          <button
            onClick={generate}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium shadow-md shadow-indigo-950/60 hover:from-indigo-500 hover:to-violet-500 transition-all"
          >
            🎯 Make Quiz
          </button>
        </div>
      </div>
    );
  }

  const questions = quizState.questions;

  if (finished) {
    const pct = Math.round((score / questions.length) * 100);
    const verdict =
      pct >= 90
        ? "Outstanding! 🏆"
        : pct >= 70
          ? "Great job! 🎉"
          : pct >= 50
            ? "Good effort — review and retry! 💪"
            : "Keep at it — the notes tab is your friend! 📖";
    return (
      <div className="text-center py-12">
        {pct >= 70 && <Confetti />}
        <div className="text-5xl mb-4">{pct >= 70 ? "🎉" : "📚"}</div>
        <h2 className="text-2xl font-bold mb-1">
          {score} / {questions.length}
        </h2>
        <p className="text-slate-400 mb-6">{verdict}</p>
        <div className="flex justify-center gap-3">
          <button
            onClick={reset}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium shadow-md shadow-indigo-950/60 hover:from-indigo-500 hover:to-violet-500 transition-all"
          >
            ↻ Retake quiz
          </button>
          <button
            onClick={generate}
            className="px-5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-indigo-300 text-sm font-medium hover:bg-indigo-500/15 transition-colors"
          >
            ✨ New questions
          </button>
        </div>
      </div>
    );
  }

  const q = questions[index];
  const answered = picked !== null;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-indigo-300">
          Question {index + 1} of {questions.length}
        </span>
        <span className="text-xs text-slate-500 tabular-nums">
          Score: {score}
        </span>
      </div>

      {/* progress bar */}
      <div className="h-1.5 rounded-full bg-white/10 mb-6 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-300"
          style={{ width: `${((index + (answered ? 1 : 0)) / questions.length) * 100}%` }}
        />
      </div>

      <h2 className="font-semibold text-lg mb-5 leading-snug">{q.question}</h2>

      <div className="space-y-2.5">
        {q.options.map((option, i) => {
          let style =
            "border-white/10 bg-white/5 hover:border-indigo-300 hover:bg-indigo-500/10";
          if (answered) {
            if (i === q.correct_index) {
              style = "border-emerald-400/70 bg-emerald-500/15 text-emerald-200";
            } else if (i === picked) {
              style = "border-rose-400/50 bg-rose-500/10 text-rose-200";
            } else {
              style = "border-white/[0.06] bg-white/5 text-slate-500";
            }
          }
          return (
            <button
              key={i}
              onClick={() => pick(i)}
              disabled={answered}
              className={`w-full text-left px-4 py-3 rounded-xl border-2 text-sm font-medium transition-colors ${style}`}
            >
              <span className="inline-block w-6 font-bold text-xs opacity-60">
                {String.fromCharCode(65 + i)}
              </span>
              {option}
              {answered && i === q.correct_index && " ✓"}
              {answered && i === picked && i !== q.correct_index && " ✗"}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className="mt-5">
          {q.explanation && (
            <div className="text-sm bg-indigo-500/20 border border-white/15 text-indigo-200 rounded-xl px-4 py-3 mb-4">
              <span className="font-semibold">
                {picked === q.correct_index ? "✅ Correct! " : "💡 "}
              </span>
              {q.explanation}
            </div>
          )}
          <button
            onClick={next}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium shadow-md shadow-indigo-950/60 hover:from-indigo-500 hover:to-violet-500 transition-all"
          >
            {index + 1 >= questions.length ? "See my score →" : "Next question →"}
          </button>
        </div>
      )}
    </div>
  );
}

// Celebration rain for scores of 70% and up.
function Confetti() {
  const colors = ["#818cf8", "#c084fc", "#f472b6", "#fbbf24", "#34d399", "#38bdf8"];
  return (
    <>
      {Array.from({ length: 30 }, (_, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${(i * 37) % 100}%`,
            background: colors[i % colors.length],
            animationDuration: `${2.2 + ((i * 13) % 20) / 10}s`,
            animationDelay: `${((i * 7) % 10) / 12}s`,
          }}
        />
      ))}
    </>
  );
}
