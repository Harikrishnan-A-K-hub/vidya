import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { askGeminiJSON, MAX_SOURCE_CHARS } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM_PROMPT = `You are Vidya, an expert exam writer creating a multiple-choice quiz from study material.
Rules:
- Write 6 to 10 questions covering the most important, testable concepts across the WHOLE material.
- Each question has exactly 4 answer options.
- Exactly one option is correct; "correct_index" is its 0-based position. Vary which position is correct.
- Wrong options must be plausible (common misconceptions, related terms) — never silly or obviously wrong.
- "explanation": 1-2 sentences explaining why the correct answer is right (and, when useful, why the tempting wrong one isn't).
- Mix difficulty: some recall questions, some understanding/application questions.
- Use only facts that actually appear in the material — never invent content.
Respond with ONLY a JSON array of objects shaped like {"question": string, "options": [string, string, string, string], "correct_index": number, "explanation": string}.`;

type RawQuestion = {
  question?: unknown;
  options?: unknown;
  correct_index?: unknown;
  explanation?: unknown;
};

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

  let questions: Array<{
    question: string;
    options: string[];
    correct_index: number;
    explanation: string;
  }>;
  try {
    const raw = await askGeminiJSON<RawQuestion[]>(
      `Study material from "${doc.file_name}":\n\n${source}`,
      SYSTEM_PROMPT
    );
    questions = (Array.isArray(raw) ? raw : [])
      .filter(
        (
          q
        ): q is {
          question: string;
          options: string[];
          correct_index: number;
          explanation: string;
        } =>
          typeof q?.question === "string" &&
          Array.isArray(q?.options) &&
          q.options.length >= 2 &&
          q.options.every((o: unknown) => typeof o === "string") &&
          typeof q?.correct_index === "number" &&
          q.correct_index >= 0 &&
          q.correct_index < q.options.length
      )
      .map((q) => ({
        ...q,
        explanation:
          typeof q.explanation === "string" ? q.explanation : "",
      }))
      .slice(0, 10);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI request failed." },
      { status: 502 }
    );
  }
  if (questions.length < 3) {
    return NextResponse.json(
      { error: "Couldn't build a good quiz from this material — try again." },
      { status: 502 }
    );
  }

  // One quiz per document: replace any existing one.
  await supabase.from("quizzes").delete().eq("document_id", documentId);

  const { data: quiz, error: quizError } = await supabase
    .from("quizzes")
    .insert({
      user_id: user.id,
      subject_id: doc.subject_id,
      document_id: doc.id,
      title: doc.file_name,
    })
    .select("id, subject_id, document_id, title, created_at")
    .single();
  if (quizError || !quiz) {
    return NextResponse.json(
      { error: `Couldn't save the quiz: ${quizError?.message}` },
      { status: 500 }
    );
  }

  const { data: savedQuestions, error: qError } = await supabase
    .from("quiz_questions")
    .insert(
      questions.map((q, i) => ({
        user_id: user.id,
        quiz_id: quiz.id,
        question: q.question.trim(),
        options: q.options,
        correct_index: q.correct_index,
        explanation: q.explanation.trim() || null,
        position: i,
      }))
    )
    .select("id, quiz_id, question, options, correct_index, explanation, position");
  if (qError) {
    return NextResponse.json(
      { error: `Couldn't save the questions: ${qError.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ quiz, questions: savedQuestions });
}
