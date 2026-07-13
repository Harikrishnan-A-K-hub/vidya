"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { createClient } from "@/lib/supabase/client";
import { apiRequest } from "@/lib/api";
import type { ChatMessage } from "@/lib/types";
import Spinner from "@/components/Spinner";
import ReadAloud from "@/components/ReadAloud";

export default function ChatPanel({
  subjectId,
  subjectName,
}: {
  subjectId: string;
  subjectName: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [micSupported, setMicSupported] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  // SpeechRecognition has no cross-browser TS types yet.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    setMicSupported(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => recognitionRef.current?.abort?.();
  }, []);

  function toggleMic() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return;
    const recognition = new SR();
    recognition.lang = navigator.language?.startsWith("en")
      ? navigator.language
      : "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (e: any) => {
      const transcript = Array.from(e.results)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((r: any) => r[0].transcript)
        .join("");
      setInput(transcript);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;
    setError(null);
    recognition.start();
    setListening(true);
  }

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("chat_messages")
      .select("*")
      .eq("subject_id", subjectId)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        setMessages(data ?? []);
        setLoaded(true);
      });
  }, [subjectId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    setError(null);
    setSending(true);

    // Show the user's message immediately.
    const optimistic: ChatMessage = {
      id: `local-${Date.now()}`,
      subject_id: subjectId,
      role: "user",
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const json = await apiRequest<{ message: ChatMessage | null }>(
        "/api/chat",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subjectId, message: text }),
        }
      );
      const reply = json.message;
      if (reply) {
        setMessages((prev) => [...prev, reply]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't get an answer.");
      setInput(text); // give the message back so it isn't lost
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
    } finally {
      setSending(false);
    }
  }

  async function clearChat() {
    if (!window.confirm("Clear this conversation? This can't be undone."))
      return;
    const supabase = createClient();
    const { error } = await supabase
      .from("chat_messages")
      .delete()
      .eq("subject_id", subjectId);
    if (!error) setMessages([]);
  }

  return (
    <div className="flex flex-col h-[65vh] min-h-[420px]">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="font-semibold">Chat tutor</h2>
          <p className="text-xs text-slate-500">
            Answers grounded in what you&apos;ve uploaded to {subjectName}
          </p>
        </div>
        {messages.length > 0 && (
          <button
            onClick={clearChat}
            className="text-xs text-slate-500 hover:text-rose-400 font-medium transition-colors"
          >
            Clear chat
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto rounded-xl bg-black/20 border border-white/[0.06] p-4 space-y-4">
        {!loaded ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-10 bg-white/10 rounded-xl w-2/3" />
            <div className="h-10 bg-white/10 rounded-xl w-1/2 ml-auto" />
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center">
            <div className="text-4xl mb-3">💬</div>
            <p className="font-medium text-slate-200">Ask me anything</p>
            <p className="text-sm text-slate-400 mt-1 max-w-xs">
              &ldquo;Explain photosynthesis like I&apos;m 12&rdquo;,
              &ldquo;What&apos;s most likely to be on the exam?&rdquo;,
              &ldquo;Quiz me on chapter 3&rdquo;…
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-br-md"
                    : "bg-white/[0.07] border border-white/15 text-slate-200 rounded-bl-md shadow-sm"
                }`}
              >
                {m.role === "assistant" ? (
                  <>
                    <div className="prose prose-sm prose-invert max-w-none prose-p:my-1.5 prose-ul:my-1.5 prose-li:my-0.5 prose-strong:text-indigo-300">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {m.content}
                      </ReactMarkdown>
                    </div>
                    <div className="mt-2">
                      <ReadAloud text={m.content} small />
                    </div>
                  </>
                ) : (
                  m.content
                )}
              </div>
            </div>
          ))
        )}
        {sending && (
          <div className="flex justify-start">
            <div className="bg-white/[0.07] border border-white/15 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
              <span className="inline-flex gap-1">
                <Dot delay="0ms" />
                <Dot delay="150ms" />
                <Dot delay="300ms" />
              </span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <p className="text-sm text-rose-300 bg-rose-500/10 rounded-lg px-3 py-2 mt-3">
          {error}
        </p>
      )}

      <form onSubmit={send} className="flex gap-2 mt-3">
        {micSupported && (
          <button
            type="button"
            onClick={toggleMic}
            title={listening ? "Stop listening" : "Ask by voice"}
            className={`shrink-0 w-11 rounded-xl border text-lg transition-all ${
              listening
                ? "bg-rose-500/100 border-rose-500 text-white animate-pulse"
                : "bg-white/5 border-white/10 hover:border-indigo-300 hover:bg-indigo-500/15"
            }`}
          >
            🎤
          </button>
        )}
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            listening ? "Listening… speak now" : `Ask about ${subjectName}…`
          }
          className={`flex-1 min-w-0 rounded-xl border px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent ${
            listening ? "border-rose-400/50 bg-rose-500/10" : "border-white/10 bg-white/5"
          }`}
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium shadow-md shadow-indigo-950/60 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 transition-all"
        >
          {sending ? <Spinner /> : "Send"}
        </button>
      </form>
    </div>
  );
}

function Dot({ delay }: { delay: string }) {
  return (
    <span
      className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce"
      style={{ animationDelay: delay }}
    />
  );
}
