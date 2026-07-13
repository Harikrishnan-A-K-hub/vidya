"use client";

import { useEffect, useRef, useState } from "react";

// Turn Markdown into something pleasant to hear.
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

type Mode = "idle" | "loading" | "playing" | "paused";

export default function ReadAloud({
  text,
  small = false,
}: {
  text: string;
  small?: boolean;
}) {
  const [mode, setMode] = useState<Mode>("idle");
  const [usingFallback, setUsingFallback] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<{ key: string; url: string } | null>(null);
  const keepAlive = useRef<ReturnType<typeof setInterval> | null>(null);

  // Warm the browser voice list early (it loads asynchronously).
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
    return () => {
      audioRef.current?.pause();
      if (cacheRef.current) URL.revokeObjectURL(cacheRef.current.url);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (keepAlive.current) clearInterval(keepAlive.current);
    };
  }, []);

  // Stop if the text changes (e.g. notes regenerated).
  useEffect(() => {
    stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  function stop() {
    audioRef.current?.pause();
    audioRef.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    if (keepAlive.current) clearInterval(keepAlive.current);
    setMode("idle");
  }

  function speakWithBrowser() {
    if (!("speechSynthesis" in window)) {
      setMode("idle");
      return;
    }
    setUsingFallback(true);
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(toSpeech(text));
    const voices = synth.getVoices().filter((v) => v.lang.startsWith("en"));
    const voice =
      voices.find((v) => /natural|neural/i.test(v.name)) ??
      voices.find((v) => /google/i.test(v.name)) ??
      voices[0];
    if (voice) utterance.voice = voice;
    utterance.rate = 1.03;
    utterance.onend = () => {
      setMode("idle");
      if (keepAlive.current) clearInterval(keepAlive.current);
    };
    utterance.onerror = utterance.onend;
    synth.speak(utterance);
    setMode("playing");
    // Chrome stops long speech after ~15s unless nudged.
    if (keepAlive.current) clearInterval(keepAlive.current);
    keepAlive.current = setInterval(() => {
      if (synth.speaking && !synth.paused) {
        synth.pause();
        synth.resume();
      }
    }, 10_000);
  }

  async function start() {
    setMode("loading");
    setUsingFallback(false);
    try {
      let url =
        cacheRef.current?.key === text ? cacheRef.current.url : null;
      if (!url) {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: toSpeech(text) }),
        });
        if (!res.ok) throw new Error("TTS unavailable");
        const blob = await res.blob();
        url = URL.createObjectURL(blob);
        if (cacheRef.current) URL.revokeObjectURL(cacheRef.current.url);
        cacheRef.current = { key: text, url };
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => setMode("idle");
      audio.onerror = () => setMode("idle");
      await audio.play();
      setMode("playing");
    } catch {
      // AI voice failed (quota, offline, …) — browser voice still works.
      speakWithBrowser();
    }
  }

  function togglePause() {
    if (audioRef.current) {
      if (mode === "playing") {
        audioRef.current.pause();
        setMode("paused");
      } else {
        audioRef.current.play();
        setMode("playing");
      }
      return;
    }
    if ("speechSynthesis" in window) {
      if (mode === "playing") {
        window.speechSynthesis.pause();
        setMode("paused");
      } else {
        window.speechSynthesis.resume();
        setMode("playing");
      }
    }
  }

  const base = small
    ? "text-xs px-2 py-1 rounded-lg"
    : "text-sm px-3 py-2 rounded-xl";

  return (
    <span className="inline-flex items-center gap-1.5">
      {mode === "idle" ? (
        <button
          type="button"
          onClick={start}
          title="Read aloud with the AI voice"
          className={`${base} bg-white/5 border border-white/15 text-indigo-300 font-medium hover:bg-indigo-500/15 transition-colors`}
        >
          🔊 Listen
        </button>
      ) : mode === "loading" ? (
        <button
          type="button"
          onClick={stop}
          className={`${base} bg-indigo-600 text-white font-medium`}
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            Preparing voice…
          </span>
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={togglePause}
            className={`${base} bg-indigo-600 text-white font-medium hover:bg-indigo-500 transition-colors`}
          >
            {mode === "playing" ? "⏸ Pause" : "▶ Resume"}
          </button>
          <button
            type="button"
            onClick={stop}
            className={`${base} bg-white/5 border border-white/15 text-indigo-300 font-medium hover:bg-indigo-500/15 transition-colors`}
          >
            ⏹ Stop
          </button>
          {usingFallback && (
            <span className="text-[10px] text-slate-500" title="AI voice unavailable right now — using the browser voice">
              basic voice
            </span>
          )}
        </>
      )}
    </span>
  );
}
