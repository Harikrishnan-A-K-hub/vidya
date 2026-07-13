import { NextResponse } from "next/server";
import { extractText } from "unpdf";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_BYTES = 20 * 1024 * 1024;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }

  const file = form.get("file");
  const subjectId = form.get("subjectId");

  if (!(file instanceof File) || typeof subjectId !== "string") {
    return NextResponse.json(
      { error: "A PDF file and subject are required." },
      { status: 400 }
    );
  }
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return NextResponse.json(
      { error: "Only PDF files are supported." },
      { status: 400 }
    );
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "That PDF is over 20 MB — try a smaller file." },
      { status: 400 }
    );
  }

  // Confirm the subject belongs to this user (RLS also enforces this).
  const { data: subject } = await supabase
    .from("subjects")
    .select("id")
    .eq("id", subjectId)
    .single();
  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  let extractedText = "";
  try {
    const { text } = await extractText(bytes, { mergePages: true });
    extractedText = text.trim();
  } catch {
    return NextResponse.json(
      { error: "Couldn't read that PDF — it may be corrupted or encrypted." },
      { status: 422 }
    );
  }
  if (!extractedText) {
    return NextResponse.json(
      {
        error:
          "No text found in that PDF. Scanned/image-only PDFs aren't supported yet — try an exported or text-based PDF.",
      },
      { status: 422 }
    );
  }

  const storagePath = `${user.id}/${crypto.randomUUID()}.pdf`;
  const { error: storageError } = await supabase.storage
    .from("pdfs")
    .upload(storagePath, bytes, { contentType: "application/pdf" });
  if (storageError) {
    return NextResponse.json(
      { error: `Couldn't store the file: ${storageError.message}` },
      { status: 500 }
    );
  }

  const { data: document, error: dbError } = await supabase
    .from("documents")
    .insert({
      user_id: user.id,
      subject_id: subjectId,
      file_name: file.name,
      storage_path: storagePath,
      extracted_text: extractedText,
    })
    .select("id, subject_id, file_name, storage_path, created_at")
    .single();

  if (dbError) {
    await supabase.storage.from("pdfs").remove([storagePath]);
    return NextResponse.json(
      { error: `Couldn't save the document: ${dbError.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ document });
}
