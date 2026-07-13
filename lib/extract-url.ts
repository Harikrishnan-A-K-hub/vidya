// Server-side webpage text extraction for "Add a link".
import * as cheerio from "cheerio";

const FETCH_TIMEOUT_MS = 15_000;
const MAX_HTML_BYTES = 3_000_000;
const MIN_TEXT_CHARS = 200;

// Basic SSRF guard: only public http(s) URLs.
export function assertSafeUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("That doesn't look like a valid link.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http(s) links are supported.");
  }
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === "0.0.0.0" ||
    host === "[::1]"
  ) {
    throw new Error("That link points to a private address.");
  }
  return url;
}

// ---------- YouTube: pull the video transcript ----------

function getYouTubeId(url: URL): string | null {
  const host = url.hostname.replace(/^(www|m)\./, "");
  if (host === "youtu.be") {
    return url.pathname.slice(1).split("/")[0] || null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") return url.searchParams.get("v");
    const m = url.pathname.match(/^\/(shorts|embed|live)\/([\w-]{6,})/);
    if (m) return m[2];
  }
  return null;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

async function fetchYouTubeTranscript(
  videoId: string,
  href: string
): Promise<{ title: string; text: string; url: string }> {
  // The web player's caption URLs need a proof-of-origin token these days;
  // the Android client's InnerTube API hands out URLs that don't.
  const playerRes = await fetch("https://www.youtube.com/youtubei/v1/player", {
    method: "POST",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      "Content-Type": "application/json",
      "User-Agent":
        "com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip",
    },
    body: JSON.stringify({
      context: {
        client: {
          clientName: "ANDROID",
          clientVersion: "20.10.38",
          androidSdkVersion: 30,
          hl: "en",
        },
      },
      videoId,
    }),
  });
  if (!playerRes.ok) {
    throw new Error(`YouTube returned an error (${playerRes.status}).`);
  }
  const player = (await playerRes.json()) as {
    playabilityStatus?: { status?: string; reason?: string };
    videoDetails?: { title?: string };
    captions?: {
      playerCaptionsTracklistRenderer?: {
        captionTracks?: Array<{
          baseUrl?: string;
          languageCode?: string;
          kind?: string;
        }>;
      };
    };
  };

  if (player.playabilityStatus?.status !== "OK") {
    throw new Error(
      player.playabilityStatus?.reason ??
        "This video can't be read (it may be private or age-restricted)."
    );
  }

  const title = player.videoDetails?.title?.trim() || "YouTube video";
  const tracks =
    player.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
  if (tracks.length === 0) {
    throw new Error(
      "This video has no captions/transcript, so there's nothing to read. Try a video with subtitles."
    );
  }
  // Prefer human-made English captions, then auto-generated, then anything.
  const track =
    tracks.find((t) => t.languageCode?.startsWith("en") && t.kind !== "asr") ??
    tracks.find((t) => t.languageCode?.startsWith("en")) ??
    tracks[0];
  if (!track?.baseUrl) {
    throw new Error("This video has no usable transcript.");
  }

  const capRes = await fetch(track.baseUrl, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  const xml = await capRes.text();
  if (!capRes.ok || !xml) {
    throw new Error("Couldn't download this video's transcript.");
  }

  // <timedtext> XML: one <p> per caption line (with optional nested <s> tags).
  const text = decodeXmlEntities(
    Array.from(xml.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g))
      .map((m) => m[1].replace(/<[^>]+>/g, ""))
      .join(" ")
  )
    .replace(/\[(Music|Applause|Laughter|♪+[^\]]*)\]/gi, " ")
    .replace(/[♪♫]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length < MIN_TEXT_CHARS) {
    throw new Error("This video's transcript is too short to study from.");
  }

  return {
    title: `▶ ${title}`.slice(0, 200),
    text: `Transcript of the video "${title}":\n\n${text}`,
    url: href,
  };
}

export async function fetchUrlText(
  raw: string
): Promise<{ title: string; text: string; url: string }> {
  const url = assertSafeUrl(raw);

  const videoId = getYouTubeId(url);
  if (videoId) {
    return fetchYouTubeTranscript(videoId, url.href);
  }

  let res: Response;
  try {
    res = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 Vidya/1.0",
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
      },
    });
  } catch {
    throw new Error("Couldn't reach that link — check the address.");
  }
  if (!res.ok) {
    throw new Error(`The site returned an error (${res.status}).`);
  }

  const contentType = res.headers.get("content-type") ?? "";
  const body = (await res.text()).slice(0, MAX_HTML_BYTES);

  if (contentType.includes("text/plain")) {
    const text = body.replace(/[ \t]+/g, " ").trim();
    if (text.length < MIN_TEXT_CHARS) {
      throw new Error("That page doesn't have enough text to study from.");
    }
    return { title: url.hostname, text, url: url.href };
  }
  if (contentType && !contentType.includes("html")) {
    throw new Error(
      "That link isn't a webpage. For PDFs, use the Upload button instead."
    );
  }

  const $ = cheerio.load(body);
  $("script, style, noscript, svg, iframe, nav, header, footer, aside, form, button").remove();

  const title =
    $("title").first().text().trim() ||
    $("h1").first().text().trim() ||
    url.hostname;

  // Prefer structured content blocks; fall back to whole-body text.
  const root = $("article").length ? $("article") : $("main").length ? $("main") : $("body");
  const parts: string[] = [];
  root.find("h1, h2, h3, h4, h5, h6, p, li, td, th, blockquote, pre, figcaption").each((_, el) => {
    const t = $(el).text().replace(/\s+/g, " ").trim();
    if (t) parts.push(t);
  });
  let text = parts.join("\n");
  if (text.length < MIN_TEXT_CHARS) {
    text = root.text().replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  }
  if (text.length < MIN_TEXT_CHARS) {
    throw new Error(
      "Couldn't find enough readable text on that page — it may need JavaScript or a login to view."
    );
  }

  return { title: title.slice(0, 200), text, url: url.href };
}
