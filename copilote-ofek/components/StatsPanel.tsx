"use client";
import { useState } from "react";
import { useStore } from "@/lib/store";

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

export default function StatsPanel() {
  const { state, dispatch } = useStore();
  const [open, setOpen] = useState(false);
  const cop = state.stats.filter((s) => s.kind === "copilot");
  const cust = state.stats.filter((s) => s.kind === "customer");
  const shownLat = cop.filter((s) => s.shown).map((s) => s.latencyMs);
  const sum = (k: "inputTokens" | "outputTokens" | "cacheReadTokens" | "cacheWriteTokens" | "costUsd", arr = state.stats) => arr.reduce((x, s) => x + s[k], 0);
  const usd = (n: number) => `$${n < 0.01 ? n.toFixed(5) : n.toFixed(4)}`;

  return (
    <div className="border-t border-slate-200 bg-slate-50 text-xs">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-3 py-1.5 text-slate-600 hover:bg-slate-100">
        <span>{open ? "▾" : "▸"} סטטיסטיקות</span>
        <span className="ms-auto tabular-nums">
          {cop.length} קריאות · השהיה ממוצעת {(avg(shownLat) / 1000).toFixed(1)} ש׳ · {usd(sum("costUsd"))}
        </span>
      </button>
      {open && (
        <div className="max-h-52 space-y-2 overflow-y-auto px-3 pb-2">
          <div className="grid grid-cols-4 gap-1 text-center">
            <Stat label="הוצגו" value={state.counters.shown} />
            <Stat label="שקט" value={state.counters.silent} />
            <Stat label="נדחו (✕)" value={state.counters.dismissed} />
            <Stat label="JSON לא תקין" value={state.counters.invalid} />
          </div>
          <table className="w-full text-[11px]">
            <thead className="text-slate-500">
              <tr>
                <th className="text-start font-normal">סוג</th>
                <th className="font-normal">השהיה</th>
                <th className="font-normal">API</th>
                <th className="font-normal">קלט</th>
                <th className="font-normal">פלט</th>
                <th className="font-normal">מטמון קריאה/כתיבה</th>
                <th className="font-normal">עלות</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {state.stats.slice().reverse().slice(0, 30).map((s) => (
                <tr key={s.id} className="border-t border-slate-200 text-center">
                  <td className="text-start">{s.kind === "copilot" ? (s.shown ? "קופיילוט ✓" : "קופיילוט –") : "לקוח מדומה"}</td>
                  <td>{s.latencyMs} ms</td>
                  <td>{s.apiMs} ms</td>
                  <td>{s.inputTokens}</td>
                  <td>{s.outputTokens}</td>
                  <td>
                    {s.cacheReadTokens}/{s.cacheWriteTokens}
                  </td>
                  <td>{usd(s.costUsd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="rounded bg-white p-2 leading-relaxed">
            <div>
              קופיילוט: {cop.length} קריאות · טוקנים: קלט {sum("inputTokens", cop)} · פלט {sum("outputTokens", cop)} · מטמון קריאה {sum("cacheReadTokens", cop)} · כתיבה {sum("cacheWriteTokens", cop)} · {usd(sum("costUsd", cop))}
            </div>
            <div>
              לקוח מדומה: {cust.length} קריאות · {usd(sum("costUsd", cust))}
            </div>
            <div className="text-slate-400">השהיה = מסוף המשפט עד הצגת ההצעה (כולל המתנה של 1.5 ש׳). מחירים: lib/pricing.ts</div>
          </div>
          <button onClick={() => dispatch({ type: "RESET_STATS" })} className="text-slate-500 underline">
            אפס סטטיסטיקות
          </button>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded bg-white p-1">
      <div className="text-base font-semibold tabular-nums">{value}</div>
      <div className="text-slate-500">{label}</div>
    </div>
  );
}
