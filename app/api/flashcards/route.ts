import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { askGeminiJSON, MAX_SOURCE_CHARS } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM_PROMPT = `You are Vidya, an expert tutor who creates outstanding flashcards for active recall and spaced repetition.
Given study material, produce flashcards following these rules:
- Create between 10 and 16 cards covering the MOST important, testable concepts.
- "front": one clear question, term, or fill-in prompt. Never yes/no questions.
- "back": a concise, complete answer — 1 to 3 sentences, or a crisp definition.
- Each card tests exactly ONE idea (atomic). No duplicates or near-duplicates.
- Prefer "why" and "how" cards over pure trivia when the material supports it.
- Use only facts that actually appear in the material — never invent content.
Respond with ONLY a JSON array of objects shaped like {"front": string, "back": string}.`;

type RawCard = { front?: unknown; back?: unknown };

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  let documentId: string | undefined;
  try {
    ({ documentId } = await request.json());
  } catch {
    // handled below
  }
  if (!documentId) {
    return NextResponse.json(
      { error: "documentId is required." },
      { status: 400 }
    );
  }

  const { data: doc } = await supabase
    .from("documents")
    .select("id, subject_id, file_name, extracted_text")
    .eq("id", documentId)
    .single();
  if (!doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  // Prefer the generated notes (denser signal), fall back to raw text.
  const { data: note } = await supabase
    .from("notes")
    .select("content")
    .eq("document_id", documentId)
    .maybeSingle();
  const source = (note?.content ?? doc.extracted_text ?? "").slice(
    0,
    MAX_SOURCE_CHARS
  );
  if (!source.trim()) {
    return NextResponse.json(
      { error: "This document has no text to work from." },
      { status: 422 }
    );
  }

  let cards: Array<{ front: string; back: string }>;
  try {
    const raw = await askGeminiJSON<RawCard[]>(
      `Study material from "${doc.file_name}":\n\n${source}`,
      SYSTEM_PROMPT
    );
    cards = (Array.isArray(raw) ? raw : [])
      .filter(
        (c): c is { front: string; back: string } =>
          typeof c?.front === "string" &&
          typeof c?.back === "string" &&
          c.front.trim() !== "" &&
          c.back.trim() !== ""
      )
      .slice(0, 20);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI request failed." },
      { status: 502 }
    );
  }
  if (cards.length < 3) {
    return NextResponse.json(
      { error: "Couldn't build a good deck from this material — try again." },
      { status: 502 }
    );
  }

  // One deck per document: replace any existing one.
  await supabase.from("decks").delete().eq("document_id", documentId);

  const { data: deck, error: deckError } = await supabase
    .from("decks")
    .insert({
      user_id: user.id,
      subject_id: doc.subject_id,
      document_id: doc.id,
      title: doc.file_name,
    })
    .select("id, subject_id, document_id, title, created_at")
    .single();
  if (deckError || !deck) {
    return NextResponse.json(
      { error: `Couldn't save the deck: ${deckError?.message}` },
      { status: 500 }
    );
  }

  const { data: savedCards, error: cardsError } = await supabase
    .from("cards")
    .insert(
      cards.map((c, i) => ({
        user_id: user.id,
        deck_id: deck.id,
        front: c.front.trim(),
        back: c.back.trim(),
        position: i,
      }))
    )
    .select("id, deck_id, front, back, position");
  if (cardsError) {
    return NextResponse.json(
      { error: `Couldn't save the cards: ${cardsError.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ deck, cards: savedCards });
}
