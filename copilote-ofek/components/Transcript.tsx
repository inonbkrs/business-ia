"use client";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import type { Speaker } from "@/lib/types";

export default function Transcript({ onSend }: { onSend: (speaker: Speaker, text: string) => void }) {
  const { state } = useStore();
  const [text, setText] = useState("");
  const [speaker, setSpeaker] = useState<Speaker>("agent");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [state.transcript.length, state.interim]);

  const send = () => {
    if (!text.trim()) return;
    onSend(speaker, text);
    setText("");
  };

  const label = (s: Speaker) => (s === "client" ? "לקוח" : "נציג");
  const color = (s: Speaker) => (s === "client" ? "text-violet-700" : "text-sky-700");

  return (
    <section className="flex h-56 shrink-0 flex-col border-t border-slate-200 bg-white">
      <div className="flex items-center gap-2 px-4 pt-2 text-sm font-semibold text-slate-600">
        תמלול בזמן אמת
        {state.customer.thinking && <span className="pulse-soft text-xs font-normal text-violet-600">הלקוח חושב…</span>}
        {state.customer.speaking && <span className="text-xs font-normal text-violet-600">🔊 הלקוח מדבר</span>}
        {state.customer.mood && state.mode === "simulated" && (
          <span className="text-xs font-normal text-slate-400">
            (מצב רוח מדומה: {state.customer.mood === "angry" ? "כועס" : state.customer.mood === "annoyed" ? "מעוצבן" : "רגוע"})
          </span>
        )}
      </div>
      <div className="scroll-thin min-h-0 flex-1 space-y-1 overflow-y-auto px-4 py-2 text-[15px]">
        {state.transcript.length === 0 && !state.interim && (
          <p className="text-sm text-slate-400">
            לחץ &quot;התחל שיחה&quot; ודבר בעברית, או הקלד משפטים למטה (בחר לקוח / נציג).
          </p>
        )}
        {state.transcript.map((u) => (
          <div key={u.id} className="flex gap-2">
            <span className={`w-12 shrink-0 font-semibold ${color(u.speaker)}`}>{label(u.speaker)}:</span>
            <span className="text-slate-900">{u.text}</span>
          </div>
        ))}
        {state.interim && (
          <div className="flex gap-2">
            <span className={`w-12 shrink-0 font-semibold opacity-60 ${color(state.interim.speaker)}`}>{label(state.interim.speaker)}:</span>
            <span className="text-slate-400">{state.interim.text}</span>
          </div>
        )}
        <div ref={endRef} />
      </div>
      {/* Zone de saisie de secours (si le micro ne marche pas) */}
      <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-2">
        <div className="flex overflow-hidden rounded-lg border border-slate-300 text-sm">
          {(["client", "agent"] as Speaker[]).map((s) => (
            <button key={s} onClick={() => setSpeaker(s)} className={`px-3 py-1 ${speaker === s ? (s === "client" ? "bg-violet-600 text-white" : "bg-sky-600 text-white") : "bg-white"}`}>
              {label(s)}
            </button>
          ))}
        </div>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="הקלד משפט (גיבוי למיקרופון) ולחץ Enter"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-brand-500"
        />
        <button onClick={send} className="rounded-lg bg-slate-800 px-4 py-1.5 text-sm text-white hover:bg-slate-700">
          שלח
        </button>
      </div>
    </section>
  );
}
