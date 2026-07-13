"use client";

import { useEffect, useRef, useState } from "react";
import { ensureNotifyPermission, notify } from "@/lib/notify";

const STORAGE_KEY = "studybot-timer";
const FOCUS_OPTIONS = [15, 25, 50];
const BREAK_MIN = 5;

type Phase = "focus" | "break";
type Saved = {
  mode: "pomodoro" | "stopwatch";
  phase: Phase;
  running: boolean;
  targetTs: number | null; // pomodoro countdown end (when running)
  remaining: number; // pomodoro seconds left (when paused)
  stopwatchBase: number; // accumulated stopwatch seconds
  stopwatchStartTs: number | null;
  pomos: number;
  focusMin: number;
};

const DEFAULTS: Saved = {
  mode: "pomodoro",
  phase: "focus",
  running: false,
  targetTs: null,
  remaining: 25 * 60,
  stopwatchBase: 0,
  stopwatchStartTs: null,
  pomos: 0,
  focusMin: 25,
};

function load(): Saved {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    // corrupted state — start fresh
  }
  return DEFAULTS;
}

function beep(times = 3) {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new Ctx();
    for (let i = 0; i < times; i++) {
      const t = ctx.currentTime + i * 0.45;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      osc.start(t);
      osc.stop(t + 0.4);
    }
  } catch {
    // no audio available — the notification still fires
  }
}

function fmt(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function StudyTimer() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<Saved | null>(null); // null until mounted
  const [, forceTick] = useState(0);
  const stateRef = useRef<Saved | null>(null);
  stateRef.current = state;

  // Restore + tick every 500ms.
  useEffect(() => {
    setState(load());
    const interval = setInterval(() => {
      const s = stateRef.current;
      if (!s) return;
      if (s.mode === "pomodoro" && s.running && s.targetTs !== null) {
        if (Date.now() >= s.targetTs) {
          // Phase finished.
          beep();
          if (s.phase === "focus") {
            notify("🍅 Focus done!", `Nice work — take a ${BREAK_MIN} minute break.`);
            update({
              phase: "break",
              pomos: s.pomos + 1,
              running: true,
              targetTs: Date.now() + BREAK_MIN * 60_000,
              remaining: BREAK_MIN * 60,
            });
          } else {
            notify("⏰ Break over", "Ready for the next focus round?");
            update({
              phase: "focus",
              running: false,
              targetTs: null,
              remaining: s.focusMin * 60,
            });
          }
          return;
        }
      }
      forceTick((n) => n + 1);
    }, 500);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function update(patch: Partial<Saved>) {
    setState((prev) => {
      const next = { ...(prev ?? DEFAULTS), ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // storage full/blocked — timer still works for this page
      }
      return next;
    });
  }

  if (!state) return null;

  const isPomodoro = state.mode === "pomodoro";
  const pomodoroLeft =
    state.running && state.targetTs !== null
      ? Math.max(0, Math.round((state.targetTs - Date.now()) / 1000))
      : state.remaining;
  const stopwatchElapsed =
    state.stopwatchBase +
    (state.running && state.stopwatchStartTs !== null
      ? (Date.now() - state.stopwatchStartTs) / 1000
      : 0);
  const display = isPomodoro ? fmt(pomodoroLeft) : fmt(stopwatchElapsed);

  function startPause() {
    if (!state) return;
    if (isPomodoro) {
      if (state.running) {
        update({
          running: false,
          remaining:
            state.targetTs !== null
              ? Math.max(0, Math.round((state.targetTs - Date.now()) / 1000))
              : state.remaining,
          targetTs: null,
        });
      } else {
        ensureNotifyPermission();
        update({
          running: true,
          targetTs: Date.now() + state.remaining * 1000,
        });
      }
    } else {
      if (state.running) {
        update({
          running: false,
          stopwatchBase: stopwatchElapsed,
          stopwatchStartTs: null,
        });
      } else {
        update({ running: true, stopwatchStartTs: Date.now() });
      }
    }
  }

  function reset() {
    if (!state) return;
    if (isPomodoro) {
      update({
        running: false,
        targetTs: null,
        phase: "focus",
        remaining: state.focusMin * 60,
      });
    } else {
      update({ running: false, stopwatchBase: 0, stopwatchStartTs: null });
    }
  }

  function switchMode(mode: Saved["mode"]) {
    update({ mode, running: false, targetTs: null, stopwatchStartTs: null });
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {open && (
        <div className="w-64 bg-[#12122b]/95 backdrop-blur-md rounded-2xl border border-white/15 shadow-xl shadow-indigo-950/40 p-4">
          <div className="flex rounded-xl bg-white/10 p-1 mb-3">
            {(["pomodoro", "stopwatch"] as const).map((m) => (
              <button
                key={m}
                onClick={() => switchMode(m)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  state.mode === m
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {m === "pomodoro" ? "🍅 Pomodoro" : "⏱ Stopwatch"}
              </button>
            ))}
          </div>

          {isPomodoro && (
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-[10px] uppercase tracking-widest font-semibold ${
                  state.phase === "focus" ? "text-indigo-300" : "text-emerald-300"
                }`}
              >
                {state.phase === "focus" ? "Focus time" : "Break time"}
              </span>
              <select
                value={state.focusMin}
                onChange={(e) => {
                  const focusMin = Number(e.target.value);
                  update({
                    focusMin,
                    running: false,
                    targetTs: null,
                    phase: "focus",
                    remaining: focusMin * 60,
                  });
                }}
                className="text-xs border border-white/10 rounded-lg px-1.5 py-0.5 text-slate-300 bg-[#181834]"
                title="Focus length"
              >
                {FOCUS_OPTIONS.map((min) => (
                  <option key={min} value={min}>
                    {min} min
                  </option>
                ))}
              </select>
            </div>
          )}

          <div
            className={`text-center font-mono text-4xl font-bold tabular-nums ${
              isPomodoro && state.phase === "break"
                ? "text-emerald-300"
                : "text-slate-100"
            }`}
          >
            {display}
          </div>

          {isPomodoro && state.pomos > 0 && (
            <p className="text-center text-xs text-slate-500 mt-1">
              {"🍅".repeat(Math.min(state.pomos, 8))} {state.pomos} completed
            </p>
          )}

          <div className="flex gap-2 mt-3">
            <button
              onClick={startPause}
              className="flex-1 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium shadow-md shadow-indigo-950/60 hover:from-indigo-500 hover:to-violet-500 transition-all"
            >
              {state.running ? "⏸ Pause" : "▶ Start"}
            </button>
            <button
              onClick={reset}
              className="px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-indigo-300 text-sm font-medium hover:bg-indigo-500/15 transition-colors"
            >
              ↺
            </button>
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        title="Study timer"
        className={`w-12 h-12 rounded-2xl shadow-lg flex items-center justify-center text-xl transition-all ${
          state.running
            ? "bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-indigo-950/70"
            : "bg-[#12122b]/90 backdrop-blur border border-white/15 hover:bg-indigo-500/15 shadow-indigo-950/40"
        }`}
      >
        {state.running ? (
          <span className="font-mono text-[11px] font-bold tabular-nums">
            {display}
          </span>
        ) : (
          "🍅"
        )}
      </button>
    </div>
  );
}
