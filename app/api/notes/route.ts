import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { askGemini, MAX_SOURCE_CHARS } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM_PROMPT = `You are Vidya, an expert tutor who writes outstanding study notes for students.
Given raw text extracted from a student's study material (lecture slides, a textbook chapter, or notes), produce clean, well-structured study notes in Markdown:
- Start with a single "# " title summarizing the material.
- Organize content under "## " section headings that follow the material's structure.
- Use concise bullet points, not long paragraphs.
- Bold **key terms** and give each a crisp one-line definition where the material defines it.
- Use tables to compare/contrast concepts and numbered lists for processes or sequences.
- Where the material supports it, add a "💡" bullet with an intuition, memory hook, or common-mistake warning.
- End with a "## Key Takeaways" section of the 3-6 most important points a student must remember for an exam.
Only cover what is actually in the material — do not invent facts, examples, or numbers. Respond with the Markdown notes only, no preamble.`;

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

  // RLS guarantees the user can only read their own documents.
  const { data: doc, error: docError } = await supabase
    .from("documents")
    .select("id, subject_id, file_name, extracted_text")
    .eq("id", documentId)
    .single();
  if (docError || !doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }
  if (!doc.extracted_text?.trim()) {
    return NextResponse.json(
      { error: "This document has no extracted text to summarize." },
      { status: 422 }
    );
  }

  const source = doc.extracted_text.slice(0, MAX_SOURCE_CHARS);

  let content: string;
  try {
    content = await askGemini(
      `Study material from the file "${doc.file_name}":\n\n${source}`,
      SYSTEM_PROMPT
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI request failed." },
      { status: 502 }
    );
  }

  const { data: note, error: saveError } = await supabase
    .from("notes")
    .upsert(
      {
        user_id: user.id,
        subject_id: doc.subject_id,
        document_id: doc.id,
        content,
      },
      { onConflict: "document_id" }
    )
    .select("id, document_id, subject_id, content, created_at")
    .single();

  if (saveError) {
    return NextResponse.json(
      { error: `Notes were generated but couldn't be saved: ${saveError.message}` },
      { status: 500 }
    );
  }

  // Schedule the first spaced-repetition review (tomorrow). Regenerating
  // notes doesn't reset an existing schedule, and a missing reviews table
  // (migration not run yet) must not break note generation.
  await supabase.from("reviews").upsert(
    { user_id: user.id, subject_id: doc.subject_id, document_id: doc.id },
    { onConflict: "document_id", ignoreDuplicates: true }
  );

  return NextResponse.json({ note });
}
