"use client";

import { useEffect, useRef, useState } from "react";

const PRESETS = [
  { label: "3分", ms: 3 * 60 * 1000 },
  { label: "10分", ms: 10 * 60 * 1000 },
] as const;

const RADIUS = 120;
const STROKE = 6;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function formatTime(ms: number) {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

// "5" (分) や "5:30" (分:秒) を ms に変換。無効な入力は null
function parseTimeInput(value: string): number | null {
  const text = value.trim();
  if (!text) return null;
  const colonMatch = text.match(/^(\d{1,3}):([0-5]?\d)$/);
  if (colonMatch) {
    const ms = (Number(colonMatch[1]) * 60 + Number(colonMatch[2])) * 1000;
    return ms > 0 ? ms : null;
  }
  const minutes = Number(text);
  if (Number.isFinite(minutes) && minutes > 0) {
    return Math.round(minutes * 60 * 1000);
  }
  return null;
}

// 880Hz のサイン波を3回鳴らすシンプルなチャイム
function playChime(ctx: AudioContext | null) {
  if (!ctx) return;
  const start = ctx.currentTime;
  [0, 0.4, 0.8].forEach((offset) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0, start + offset);
    gain.gain.linearRampToValueAtTime(0.4, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + offset + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start + offset);
    osc.stop(start + offset + 0.4);
  });
}

export default function Timer() {
  const [durationMs, setDurationMs] = useState<number>(PRESETS[0].ms);
  const [remainingMs, setRemainingMs] = useState<number>(PRESETS[0].ms);
  const [isRunning, setIsRunning] = useState(false);
  const [customInput, setCustomInput] = useState("");
  const endTimeRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!isRunning) return;
    const tick = () => {
      const left = Math.max(0, endTimeRef.current - Date.now());
      setRemainingMs(left);
      if (left === 0) {
        setIsRunning(false);
        playChime(audioCtxRef.current);
      }
    };
    tick();
    // requestAnimationFrame はタブが非表示だと停止するため setInterval を使う
    const intervalId = setInterval(tick, 100);
    return () => clearInterval(intervalId);
  }, [isRunning]);

  const isFinished = remainingMs === 0;

  // 入力欄の値がまだタイマーに反映されていない場合、その値を返す。
  // blur(applyCustomInput) とボタンクリックが同時に走ったとき、
  // クリック側が古い remainingMs / durationMs を使わないための仕組み。
  const pendingCustomMs = (() => {
    const ms = parseTimeInput(customInput);
    return ms !== null && ms !== durationMs ? ms : null;
  })();

  const handleStart = () => {
    const startMs = pendingCustomMs ?? remainingMs;
    if (startMs === 0) return;
    if (pendingCustomMs !== null) {
      setDurationMs(pendingCustomMs);
      setRemainingMs(pendingCustomMs);
    }
    // 自動再生制限を回避するため、クリック時に AudioContext を用意しておく
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext();
    }
    audioCtxRef.current.resume();
    endTimeRef.current = Date.now() + startMs;
    setIsRunning(true);
  };

  const handleStop = () => setIsRunning(false);

  const handleReset = () => {
    setIsRunning(false);
    const ms = pendingCustomMs ?? durationMs;
    setDurationMs(ms);
    setRemainingMs(ms);
  };

  const handlePreset = (ms: number) => {
    setIsRunning(false);
    setCustomInput("");
    setDurationMs(ms);
    setRemainingMs(ms);
  };

  // Enter またはフォーカスが外れたタイミングで入力値を反映する
  const applyCustomInput = () => {
    const ms = parseTimeInput(customInput);
    if (ms === null || ms === durationMs) return;
    setIsRunning(false);
    setDurationMs(ms);
    setRemainingMs(ms);
  };

  const progress = durationMs > 0 ? remainingMs / durationMs : 0;
  const dashOffset = CIRCUMFERENCE * (1 - progress);

  return (
    <div className="flex w-full flex-col items-center gap-10 sm:gap-12">
      {/* プリセット */}
      <div className="flex gap-3">
        {PRESETS.map(({ label, ms }) => (
          <button
            key={ms}
            onClick={() => handlePreset(ms)}
            className={`rounded-full px-6 py-2 text-sm font-medium tracking-wide transition-colors duration-300 ${
              durationMs === ms
                ? "bg-white text-black"
                : "bg-white/[0.06] text-zinc-400 hover:bg-white/[0.12] hover:text-zinc-200"
            }`}
          >
            {label}
          </button>
        ))}
        <input
          type="text"
          inputMode="numeric"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          onBlur={applyCustomInput}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              applyCustomInput();
              e.currentTarget.blur();
            }
          }}
          placeholder="分を入力"
          aria-label="カスタム時間（分、または 分:秒）"
          className={`w-24 rounded-full px-4 py-2 text-center text-sm font-medium tracking-wide outline-none transition-colors duration-300 placeholder:text-zinc-600 ${
            customInput && parseTimeInput(customInput) === durationMs
              ? "bg-white text-black placeholder:text-zinc-400"
              : "bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12] focus:bg-white/[0.12]"
          }`}
        />
      </div>

      {/* 円形タイマー */}
      <div
        className={`relative w-64 sm:w-80 ${isFinished ? "animate-pulse" : ""}`}
      >
        <svg
          viewBox={`0 0 ${(RADIUS + STROKE) * 2} ${(RADIUS + STROKE) * 2}`}
          className="w-full -rotate-90"
        >
          <circle
            cx={RADIUS + STROKE}
            cy={RADIUS + STROKE}
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth={STROKE}
            className="text-white/[0.08]"
          />
          <circle
            cx={RADIUS + STROKE}
            cy={RADIUS + STROKE}
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            className={`transition-colors duration-500 ${
              isFinished ? "text-emerald-400" : "text-white"
            }`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
          <span className="text-5xl font-light tabular-nums tracking-tight text-white sm:text-6xl">
            {formatTime(remainingMs)}
          </span>
          <span className="text-xs font-medium uppercase tracking-[0.3em] text-zinc-500">
            {isFinished ? "Done" : isRunning ? "Running" : "Paused"}
          </span>
        </div>
      </div>

      {/* コントロール */}
      <div className="flex items-center gap-4">
        <button
          onClick={handleReset}
          className="rounded-full border border-white/15 px-8 py-3 text-sm font-medium text-zinc-300 transition-colors duration-300 hover:border-white/30 hover:bg-white/[0.06] hover:text-white"
        >
          リセット
        </button>
        <button
          onClick={isRunning ? handleStop : handleStart}
          disabled={isFinished && pendingCustomMs === null}
          className="rounded-full bg-white px-10 py-3 text-sm font-semibold text-black transition-colors duration-300 hover:bg-zinc-300 disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-zinc-500"
        >
          {isRunning ? "ストップ" : "スタート"}
        </button>
      </div>
    </div>
  );
}
