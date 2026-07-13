"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Caveat } from "next/font/google";

const marker = Caveat({ subsets: ["latin"], weight: ["600", "700"] });

type Slide = { heading: string; body: string };

function parseSlides(md: string, fallbackTitle: string): Slide[] {
  const lines = md.split(/\r?\n/);
  const slides: Slide[] = [];
  let title = fallbackTitle;
  let current: Slide | null = null;
  let intro = "";

  for (const line of lines) {
    const h1 = line.match(/^#\s+(.*)/);
    const h2 = line.match(/^##\s+(.*)/);
    if (h1) {
      title = h1[1].trim();
    } else if (h2) {
      if (current) slides.push(current);
      current = { heading: h2[1].trim(), body: "" };
    } else if (current) {
      current.body += line + "\n";
    } else {
      intro += line + "\n";
    }
  }
  if (current) slides.push(current);
  if (intro.trim()) {
    slides.unshift({ heading: title, body: intro });
  }
  if (slides.length === 0) {
    slides.push({ heading: title, body: md });
  }
  return slides;
}

function toSpeech(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " code block omitted. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>|#]/g, "")
    .replace(/^\s*[-+]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function Whiteboard({
  title,
  content,
  onClose,
}: {
  title: string;
  content: string;
  onClose: () => void;
}) {
  const [slides] = useState<Slide[]>(() => parseSlides(content, title));
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<"idle" | "loading" | "playing" | "paused">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<number, string>>(new Map());
  const autoAdvanceRef = useRef(true);
  const indexRef = useRef(0);
  indexRef.current = index;

  const stopNarration = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setStatus("idle");
  }, []);

  const narrate = useCallback(
    async (i: number) => {
      stopNarration();
      const slide = slides[i];
      if (!slide) return;
      const speech = toSpeech(`${slide.heading}. ${slide.body}`);
      setStatus("loading");

      const advance = () => {
        if (autoAdvanceRef.current && indexRef.current === i && i + 1 < slides.length) {
          setIndex(i + 1);
          narrate(i + 1);
        } else {
          setStatus("idle");
        }
      };

      try {
        let url = cacheRef.current.get(i) ?? null;
        if (!url) {
          const res = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: speech }),
          });
          if (!res.ok) throw new Error("TTS unavailable");
          url = URL.createObjectURL(await res.blob());
          cacheRef.current.set(i, url);
        }
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = advance;
        audio.onerror = () => setStatus("idle");
        await audio.play();
        setStatus("playing");
      } catch {
        // Fall back to the browser voice.
        if (!("speechSynthesis" in window)) {
          setStatus("idle");
          return;
        }
        const synth = window.speechSynthesis;
        synth.cancel();
        const u = new SpeechSynthesisUtterance(speech);
        const voices = synth.getVoices().filter((v) => v.lang.startsWith("en"));
        const voice =
          voices.find((v) => /natural|neural/i.test(v.name)) ??
          voices.find((v) => /google/i.test(v.name)) ??
          voices[0];
        if (voice) u.voice = voice;
        u.onend = advance;
        u.onerror = () => setStatus("idle");
        synth.speak(u);
        setStatus("playing");
      }
    },
    [slides, stopNarration]
  );

  function go(delta: number) {
    const next = Math.min(Math.max(index + delta, 0), slides.length - 1);
    if (next === index) return;
    setIndex(next);
    if (status !== "idle") narrate(next);
  }

  function togglePlay() {
    if (status === "playing") {
      if (audioRef.current) audioRef.current.pause();
      else if ("speechSynthesis" in window) window.speechSynthesis.pause();
      setStatus("paused");
    } else if (status === "paused") {
      if (audioRef.current) audioRef.current.play();
      else if ("speechSynthesis" in window) window.speechSynthesis.resume();
      setStatus("playing");
    } else if (status === "idle") {
      narrate(index);
    }
  }

  // Start explaining as soon as the whiteboard opens.
  useEffect(() => {
    narrate(0);
    const cache = cacheRef.current;
    return () => {
      stopNarration();
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard controls.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const slide = slides[index];

  // Portal to <body>: ancestors with backdrop-filter would otherwise trap
  // this fixed overlay inside the notes panel.
  return createPortal(
    <div className="fixed inset-0 z-50 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-8">
      {/* the board */}
      <div className="relative w-full max-w-4xl h-full max-h-[85vh] bg-white rounded-2xl border-8 border-gray-200 shadow-2xl flex flex-col overflow-hidden">
        {/* faint dot grid, like a real board */}
        <div
          aria-hidden
          className="absolute inset-0 opacity-30 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(99,102,241,0.15) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        {/* top bar */}
        <div className="relative flex items-center justify-between px-5 py-3 border-b border-gray-100">
          <span className="text-sm text-gray-400 truncate pr-4">
            🧑‍🏫 Vidya explains: <span className="text-gray-600 font-medium">{title}</span>
          </span>
          <button
            onClick={onClose}
            className="shrink-0 w-8 h-8 rounded-lg bg-gray-50 hover:bg-rose-50 text-gray-400 hover:text-rose-600 font-bold transition-colors"
            title="Close (Esc)"
          >
            ✕
          </button>
        </div>

        {/* slide */}
        <div className="relative flex-1 overflow-y-auto px-6 sm:px-12 py-8">
          <h2
            className={`${marker.className} text-4xl sm:text-5xl text-indigo-700 leading-tight`}
          >
            {slide.heading}
          </h2>
          <div className="mt-2 mb-6 h-1.5 w-32 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" />
          <div className="prose prose-lg max-w-none prose-headings:text-gray-800 prose-strong:text-indigo-800 prose-li:my-1.5">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {slide.body.trim() || "*— see the next section —*"}
            </ReactMarkdown>
          </div>
        </div>

        {/* controls */}
        <div className="relative flex items-center justify-between gap-3 px-5 py-3 border-t border-gray-100 bg-white/90">
          <button
            onClick={() => go(-1)}
            disabled={index === 0}
            className="w-10 h-10 rounded-xl bg-white border border-indigo-100 text-indigo-600 font-bold hover:bg-indigo-50 disabled:opacity-40 transition-colors"
            title="Previous (←)"
          >
            ‹
          </button>

          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={togglePlay}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium shadow-md shadow-indigo-200 hover:from-indigo-500 hover:to-violet-500 transition-all whitespace-nowrap"
            >
              {status === "loading" ? (
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Preparing…
                </span>
              ) : status === "playing" ? (
                "⏸ Pause"
              ) : status === "paused" ? (
                "▶ Resume"
              ) : (
                "🔊 Explain this"
              )}
            </button>
            <span className="text-xs text-gray-400 tabular-nums whitespace-nowrap">
              {index + 1} / {slides.length}
            </span>
            <div className="hidden sm:flex gap-1">
              {slides.map((_, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setIndex(i);
                    if (status !== "idle") narrate(i);
                  }}
                  className={`w-2 h-2 rounded-full transition-colors ${
                    i === index ? "bg-indigo-600" : "bg-gray-200 hover:bg-indigo-300"
                  }`}
                  title={slides[i].heading}
                />
              ))}
            </div>
          </div>

          <button
            onClick={() => go(1)}
            disabled={index === slides.length - 1}
            className="w-10 h-10 rounded-xl bg-white border border-indigo-100 text-indigo-600 font-bold hover:bg-indigo-50 disabled:opacity-40 transition-colors"
            title="Next (→)"
          >
            ›
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
