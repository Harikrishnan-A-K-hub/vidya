import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { askGeminiChat, type GeminiTurn } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

// Character budget for the study material embedded in the system prompt.
const CONTEXT_BUDGET = 80_000;
const HISTORY_LIMIT = 20;
const MAX_MESSAGE_CHARS = 4_000;

function buildSystemPrompt(subjectName: string, material: string): string {
  return `You are Vidya, a friendly, patient, and encouraging AI tutor helping a student with their subject "${subjectName}".

THE STUDENT'S OWN STUDY MATERIAL is provided below between <material> tags. It comes from PDFs they uploaded.

How to answer:
- Ground every answer in the material. Quote or paraphrase it, and use its terminology and notation.
- Be concise and clear. Use Markdown: short paragraphs, bullet points, **bold key terms**.
- Explain like a great tutor: build intuition first, then detail. Use a short example or analogy when it helps.
- If the question isn't covered by the material, say so in one sentence, then give a brief, clearly-labeled general answer.
- If the question is ambiguous, answer the most likely interpretation and note the assumption.
- Never invent citations, page numbers, or facts that are not in the material.
- End with a short follow-up question or suggestion when it would genuinely help learning — not every time.

<material>
${material || "(The student hasn't uploaded any documents to this subject yet — let them know that uploading a PDF will make your answers much better, and answer generally in the meantime.)"}
</material>`;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  let subjectId: string | undefined;
  let message: string | undefined;
  try {
    ({ subjectId, message } = await request.json());
  } catch {
    // handled below
  }
  message = message?.trim();
  if (!subjectId || !message) {
    return NextResponse.json(
      { error: "subjectId and message are required." },
      { status: 400 }
    );
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    return NextResponse.json(
      { error: "That message is too long — please shorten it." },
      { status: 400 }
    );
  }

  const { data: subject } = await supabase
    .from("subjects")
    .select("id, name")
    .eq("id", subjectId)
    .single();
  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  // Gather the subject's uploaded material, splitting the budget across docs.
  const { data: docs } = await supabase
    .from("documents")
    .select("file_name, extracted_text")
    .eq("subject_id", subjectId)
    .order("created_at", { ascending: true });

  const docsWithText = (docs ?? []).filter((d) => d.extracted_text?.trim());
  const perDocBudget =
    docsWithText.length > 0
      ? Math.floor(CONTEXT_BUDGET / docsWithText.length)
      : 0;
  const material = docsWithText
    .map(
      (d) =>
        `--- Document: ${d.file_name} ---\n${d.extracted_text!.slice(0, perDocBudget)}`
    )
    .join("\n\n");

  // Recent conversation history, oldest first.
  const { data: history } = await supabase
    .from("chat_messages")
    .select("role, content")
    .eq("subject_id", subjectId)
    .order("created_at", { ascending: false })
    .limit(HISTORY_LIMIT);

  const turns: GeminiTurn[] = (history ?? [])
    .reverse()
    .map((m) => ({
      role: m.role === "assistant" ? ("model" as const) : ("user" as const),
      text: m.content,
    }));
  turns.push({ role: "user", text: message });

  let reply: string;
  try {
    reply = await askGeminiChat(
      turns,
      buildSystemPrompt(subject.name, material)
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI request failed." },
      { status: 502 }
    );
  }

  // Persist both sides of the exchange.
  const { data: saved, error: saveError } = await supabase
    .from("chat_messages")
    .insert([
      { user_id: user.id, subject_id: subjectId, role: "user", content: message },
      { user_id: user.id, subject_id: subjectId, role: "assistant", content: reply },
    ])
    .select("id, subject_id, role, content, created_at");

  if (saveError) {
    return NextResponse.json(
      { error: `Reply generated but couldn't be saved: ${saveError.message}` },
      { status: 500 }
    );
  }

  const assistantMessage =
    saved?.find((m) => m.role === "assistant") ?? null;
  return NextResponse.json({ message: assistantMessage });
}
