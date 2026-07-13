import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchUrlText } from "@/lib/extract-url";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  let subjectId: string | undefined;
  let url: string | undefined;
  try {
    ({ subjectId, url } = await request.json());
  } catch {
    // handled below
  }
  if (!subjectId || !url?.trim()) {
    return NextResponse.json(
      { error: "subjectId and url are required." },
      { status: 400 }
    );
  }

  const { data: subject } = await supabase
    .from("subjects")
    .select("id")
    .eq("id", subjectId)
    .single();
  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  let extracted: { title: string; text: string; url: string };
  try {
    extracted = await fetchUrlText(url.trim());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Couldn't read that link." },
      { status: 422 }
    );
  }

  // Links live only in the database — storage_path carries the source URL
  // with a "url:" prefix so the UI can tell links and PDFs apart.
  const { data: document, error: dbError } = await supabase
    .from("documents")
    .insert({
      user_id: user.id,
      subject_id: subjectId,
      file_name: extracted.title,
      storage_path: `url:${extracted.url}`,
      extracted_text: extracted.text,
    })
    .select("id, subject_id, file_name, storage_path, created_at")
    .single();

  if (dbError) {
    return NextResponse.json(
      { error: `Couldn't save the link: ${dbError.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ document });
}
