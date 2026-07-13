"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { apiRequest } from "@/lib/api";
import type { Deck, Flashcard, StudyDocument } from "@/lib/types";

type DeckState = { deck: Deck; cards: Flashcard[] } | null | undefined;

export default function FlashcardsPanel({ doc }: { doc: StudyDocument }) {
  const [deckState, setDeckState] = useState<DeckState>(undefined);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("decks")
      .select("*, cards(*)")
      .eq("document_id", doc.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const { cards, ...deck } = data as Deck & { cards: Flashcard[] };
          setDeckState({
            deck,
            cards: [...cards].sort((a, b) => a.position - b.position),
          });
        } else {
          setDeckState(null);
        }
      });
  }, [doc.id]);

  async function generate() {
    setGenerating(true);
    setError(null);
    try {
      const json = await apiRequest<{ deck: Deck; cards: Flashcard[] }>(
        "/api/flashcards",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ documentId: doc.id }),
        }
      );
      setDeckState({ deck: json.deck, cards: json.cards });
      setIndex(0);
      setFlipped(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Couldn't make flashcards."
      );
    } finally {
      setGenerating(false);
    }
  }

  function go(delta: number) {
    if (!deckState) return;
    setFlipped(false);
    // Let the card flip back before the text changes.
    setTimeout(
      () =>
        setIndex((i) =>
          Math.min(Math.max(i + delta, 0), deckState.cards.length - 1)
        ),
      flipped ? 200 : 0
    );
  }

  function shuffle() {
    if (!deckState) return;
    setFlipped(false);
    setIndex(0);
    setDeckState({
      ...deckState,
      cards: [...deckState.cards].sort(() => Math.random() - 0.5),
    });
  }

  // Keyboard: ← → to move between cards, Space/Enter to flip.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!deckState) return;
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (deckState === undefined) {
    return (
      <div className="space-y-3 animate-pulse py-4">
        <div className="h-40 bg-white/10 rounded-2xl" />
      </div>
    );
  }

  if (generating) {
    return (
      <div className="text-center py-16">
        <div className="text-3xl mb-3 animate-bounce">🃏</div>
        <p className="text-sm text-slate-400">
          Turning your material into flashcards — usually takes 10–30 seconds…
        </p>
      </div>
    );
  }

  if (!deckState) {
    return (
      <div className="text-center py-16">
        <div className="text-4xl mb-3">🃏</div>
        <p className="font-medium text-slate-200 mb-1">No flashcards yet</p>
        <p className="text-sm text-slate-400 max-w-sm mx-auto mb-5">
          Vidya will turn &ldquo;{doc.file_name}&rdquo; into a deck of
          flip-cards for active recall.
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
            🃏 Make Flashcards
          </button>
        </div>
      </div>
    );
  }

  const card = deckState.cards[index];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="font-semibold">Flashcards</h2>
          <p className="text-xs text-slate-500">
            {deckState.cards.length} cards · Space flips · ← → move
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={shuffle}
            className="px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-indigo-300 text-sm font-medium hover:bg-indigo-500/15 transition-colors"
          >
            🔀 Shuffle
          </button>
          <button
            onClick={generate}
            className="px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-indigo-300 text-sm font-medium hover:bg-indigo-500/15 transition-colors"
          >
            ↻ New deck
          </button>
        </div>
      </div>

      {error && (
        <p className="text-sm text-rose-300 bg-rose-500/10 rounded-lg px-3 py-2 mb-4">
          {error}
        </p>
      )}

      <div className="flip-scene max-w-xl mx-auto">
        <div
          className={`flip-inner cursor-pointer select-none min-h-56 ${flipped ? "flipped" : ""}`}
          onClick={() => setFlipped((f) => !f)}
        >
          <div className="flip-face absolute inset-0 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white p-6 flex flex-col shadow-lg shadow-indigo-950/60">
            <span className="text-[10px] uppercase tracking-widest text-indigo-200 font-semibold">
              Question
            </span>
            <span className="flex-1 flex items-center justify-center text-center text-lg font-medium leading-snug">
              {card.front}
            </span>
            <span className="text-xs text-indigo-200 text-center">
              tap to reveal
            </span>
          </div>
          <div className="flip-back flip-face relative rounded-2xl bg-[#181834] border-2 border-indigo-400/40 p-6 flex flex-col min-h-56 shadow-lg shadow-indigo-950/40">
            <span className="text-[10px] uppercase tracking-widest text-indigo-300 font-semibold">
              Answer
            </span>
            <span className="flex-1 flex items-center justify-center text-center text-base text-slate-200 leading-relaxed">
              {card.back}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center gap-4 mt-6">
        <button
          onClick={() => go(-1)}
          disabled={index === 0}
          className="w-10 h-10 rounded-xl bg-white/5 border border-white/15 text-indigo-300 font-bold hover:bg-indigo-500/15 disabled:opacity-40 transition-colors"
        >
          ‹
        </button>
        <span className="text-sm text-slate-400 font-medium tabular-nums">
          {index + 1} / {deckState.cards.length}
        </span>
        <button
          onClick={() => go(1)}
          disabled={index === deckState.cards.length - 1}
          className="w-10 h-10 rounded-xl bg-white/5 border border-white/15 text-indigo-300 font-bold hover:bg-indigo-500/15 disabled:opacity-40 transition-colors"
        >
          ›
        </button>
      </div>
    </div>
  );
}
