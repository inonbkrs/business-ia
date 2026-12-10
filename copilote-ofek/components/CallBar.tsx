"use client";
import { useEffect, useState } from "react";
import scenarios from "@/lib/scenarios";
import { useStore } from "@/lib/store";
import type { CallMode } from "@/lib/types";

interface Props {
  onStart: () => void;
  onEnd: () => void;
  onReset: () => void;
  mic: { supported: boolean; listening: boolean; error: string | null; on: boolean; toggle: () => void };
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export default function CallBar({ onStart, onEnd, onReset, mic }: Props) {
  const { state, dispatch } = useStore();
  const [now, setNow] = useState(Date.now());
  const active = state.call.status === "active";

  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [active]);

  const elapsed = state.call.startedAt ? (active ? now : state.call.endedAt ?? now) - state.call.startedAt : 0;

  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-2 shadow-sm">
      <div className="flex items-center gap-2">
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
          <circle cx="14" cy="14" r="13" fill="#2f7f8c" />
          <path d="M5 17 Q14 7 23 17" stroke="#fff" strokeWidth="2" fill="none" />
          <line x1="4" y1="18" x2="24" y2="18" stroke="#fff" strokeWidth="1.5" />
        </svg>
        <div className="leading-tight">
          <div className="font-bold text-brand-700">ביטוח אופק</div>
          <div className="text-[11px] text-slate-500">עמדת נציג · קופיילוט</div>
        </div>
      </div>

      <div className="mx-2 h-8 w-px bg-slate-200" />

      {!active ? (
        <button onClick={onStart} className="rounded-lg bg-emerald-600 px-4 py-1.5 font-semibold text-white shadow hover:bg-emerald-700">
          ▶ התחל שיחה
        </button>
      ) : (
        <button onClick={onEnd} className="rounded-lg bg-rose-600 px-4 py-1.5 font-semibold text-white shadow hover:bg-rose-700">
          ■ סיום
        </button>
      )}
      <span className={`font-mono text-lg tabular-nums ${active ? "text-slate-900" : "text-slate-400"}`}>⏱ {fmt(elapsed)}</span>
      <button onClick={onReset} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50" title="איפוס השיחה">
        ↺ איפוס שיחה
      </button>

      <div className="mx-2 h-8 w-px bg-slate-200" />

      <label className="flex items-center gap-1 text-sm">
        תרחיש:
        <select
          value={state.scenarioId}
          disabled={active}
          onChange={(e) => dispatch({ type: "SET", patch: { scenarioId: e.target.value } })}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-sm disabled:opacity-60"
        >
          {scenarios.map((s, i) => (
            <option key={s.id} value={s.id}>
              {i + 1}. {s.title}
            </option>
          ))}
        </select>
      </label>

      <div className="flex overflow-hidden rounded-lg border border-slate-300 text-sm">
        {(["simulated", "free"] as CallMode[]).map((m) => (
          <button
            key={m}
            disabled={active}
            onClick={() => dispatch({ type: "SET", patch: { mode: m } })}
            className={`px-3 py-1 ${state.mode === m ? "bg-brand-600 text-white" : "bg-white hover:bg-slate-50"} disabled:cursor-not-allowed`}
          >
            {m === "simulated" ? "לקוח מדומה" : "מיקרופון חופשי"}
          </button>
        ))}
      </div>

      {state.mode === "free" && (
        <button
          onClick={() => dispatch({ type: "SET", patch: { freeSpeaker: state.freeSpeaker === "client" ? "agent" : "client" } })}
          className={`rounded-lg px-3 py-1 text-sm font-semibold ${state.freeSpeaker === "client" ? "bg-violet-100 text-violet-800" : "bg-sky-100 text-sky-800"}`}
          title="קיצור מקלדת: F2"
        >
          מי מדבר: {state.freeSpeaker === "client" ? "לקוח" : "נציג"} <span className="font-normal opacity-60">(F2)</span>
        </button>
      )}

      <div className="ms-auto flex items-center gap-3 text-sm">
        <label className="flex items-center gap-1" title="מודל חכם יותר למקרים מורכבים (איטי ויקר יותר)">
          <input type="checkbox" checked={state.smart} onChange={(e) => dispatch({ type: "SET", patch: { smart: e.target.checked } })} />
          מודל חכם
        </label>
        {mic.supported ? (
          <button
            onClick={mic.toggle}
            className={`flex items-center gap-1 rounded-full px-3 py-1 ${mic.listening ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}
          >
            <span className={`inline-block h-2.5 w-2.5 rounded-full ${mic.listening ? "pulse-soft bg-rose-600" : "bg-slate-400"}`} />
            {mic.listening ? "מקשיב…" : state.customer.speaking ? "המיקרופון מושהה" : "מיקרופון כבוי"}
          </button>
        ) : (
          <span className="text-xs text-amber-700">זיהוי דיבור לא נתמך – השתמש ב-Chrome או הקלד</span>
        )}
        {mic.error && <span className="text-xs text-rose-700">{mic.error}</span>}
      </div>
    </header>
  );
}
