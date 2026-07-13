// Server-only helper for the Google Gemini API.
// The API key must NEVER reach the browser — only import this from
// route handlers or other server code.

// Models to try in order — if one is overloaded (503), unavailable (404),
// or out of quota (429), the next one is tried automatically.
const MODEL_CANDIDATES = [
  process.env.GEMINI_MODEL || "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
  "gemini-flash-latest",
].filter((m, i, arr) => arr.indexOf(m) === i);

// Keep prompts within free-tier token limits.
export const MAX_SOURCE_CHARS = 100_000;

export type GeminiTurn = { role: "user" | "model"; text: string };

type GeminiContent = {
  role: "user" | "model";
  parts: Array<{ text: string }>;
};

async function callGemini(options: {
  contents: GeminiContent[];
  systemInstruction?: string;
  json?: boolean;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it to studybot/.env.local and restart the dev server."
    );
  }

  const body: Record<string, unknown> = { contents: options.contents };
  if (options.systemInstruction) {
    body.systemInstruction = { parts: [{ text: options.systemInstruction }] };
  }
  if (options.json) {
    body.generationConfig = { responseMimeType: "application/json" };
  }

  let res: Response | null = null;
  let lastError = "";
  for (const model of MODEL_CANDIDATES) {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
      }
    );
    if (res.ok) break;

    let detail = `${res.status} ${res.statusText}`;
    try {
      const err = (await res.json()) as { error?: { message?: string } };
      if (err.error?.message) detail = err.error.message;
    } catch {
      // keep the status text
    }
    lastError = `Gemini API error (${model}): ${detail}`;

    // Overloaded, missing, or out-of-quota models are worth retrying on the
    // next candidate; anything else (bad key, bad request) is not.
    if (![503, 404, 429].includes(res.status)) {
      throw new Error(lastError);
    }
  }
  if (!res || !res.ok) {
    throw new Error(lastError || "Gemini API error: no model available.");
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("")
    .trim();

  if (!text) {
    throw new Error("Gemini returned an empty response. Please try again.");
  }
  return text;
}

export async function askGemini(
  prompt: string,
  systemInstruction?: string
): Promise<string> {
  return callGemini({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    systemInstruction,
  });
}

export async function askGeminiChat(
  turns: GeminiTurn[],
  systemInstruction?: string
): Promise<string> {
  return callGemini({
    contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    systemInstruction,
  });
}

const TTS_MODEL = process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts";

// Returns raw PCM audio (16-bit little-endian) plus its sample rate.
export async function askGeminiTTS(
  text: string,
  voiceName = "Kore"
): Promise<{ pcm: Buffer; sampleRate: number }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set.");
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Read this aloud in a warm, clear, friendly tutor voice at a natural pace: ${text}`,
              },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
        },
      }),
    }
  );

  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const err = (await res.json()) as { error?: { message?: string } };
      if (err.error?.message) detail = err.error.message;
    } catch {
      // keep the status text
    }
    throw new Error(`Gemini TTS error: ${detail}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>;
      };
    }>;
  };
  const inline = data.candidates?.[0]?.content?.parts?.find(
    (p) => p.inlineData?.data
  )?.inlineData;
  if (!inline?.data) {
    throw new Error("Gemini TTS returned no audio.");
  }
  const rateMatch = inline.mimeType?.match(/rate=(\d+)/);
  return {
    pcm: Buffer.from(inline.data, "base64"),
    sampleRate: rateMatch ? Number(rateMatch[1]) : 24000,
  };
}

export async function askGeminiJSON<T>(
  prompt: string,
  systemInstruction?: string
): Promise<T> {
  const raw = await callGemini({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    systemInstruction,
    json: true,
  });
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new Error(
      "The AI returned an unexpected format — please try again."
    );
  }
}
