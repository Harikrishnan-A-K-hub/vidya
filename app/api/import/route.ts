import { NextResponse } from "next/server";
import { extractText } from "unpdf";
import { createClient } from "@/lib/supabase/server";
import { assertSafeUrl } from "@/lib/extract-url";

export const runtime = "nodejs";
export const maxDuration = 60;

// Whole-book PDFs (Kerala) can be large; Supabase storage caps files at 50MB.
const MAX_PDF_BYTES = 45 * 1024 * 1024;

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
  let title: string | undefined;
  try {
    ({ subjectId, url, title } = await request.json());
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

  let parsed: URL;
  try {
    parsed = assertSafeUrl(url.trim());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid link." },
      { status: 400 }
    );
  }

  // Textbook servers (NCERT especially) are flaky: they sometimes refuse a
  // connection or drop it mid-download. Retry the whole download a few times.
  async function downloadPdf(url: URL): Promise<Uint8Array> {
    let lastError = "Couldn't reach that link — try again in a moment.";
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, {
          redirect: "follow",
          signal: AbortSignal.timeout(45_000),
          headers: {
            "User-Agent": "Mozilla/5.0 (Vidya importer)",
            // NCERT's server rejects plain requests but serves full files for
            // open-ended range requests; other servers just ignore this.
            Range: "bytes=0-",
          },
        });
        if (!res.ok) {
          lastError = `The site returned an error (${res.status}).`;
          continue;
        }
        return new Uint8Array(await res.arrayBuffer());
      } catch {
        lastError =
          "The download kept getting interrupted — the textbook server is busy. Try again in a minute.";
      }
    }
    throw new Error(lastError);
  }

  let bytes: Uint8Array;
  try {
    bytes = await downloadPdf(parsed);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Download failed." },
      { status: 502 }
    );
  }
  if (bytes.byteLength > MAX_PDF_BYTES) {
    return NextResponse.json(
      { error: "That PDF is over 45 MB — too large to import." },
      { status: 413 }
    );
  }
  // Check the PDF magic header rather than trusting content-type.
  const isPdf =
    bytes.length > 4 &&
    bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
  if (!isPdf) {
    return NextResponse.json(
      { error: "That link isn't a PDF. For webpages, use the link box instead." },
      { status: 422 }
    );
  }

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
      { error: "No text found in that PDF (it may be scanned images only)." },
      { status: 422 }
    );
  }

  const fileName =
    title?.trim() ||
    decodeURIComponent(parsed.pathname.split("/").pop() ?? "imported.pdf");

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
      file_name: fileName,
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
