"use client";
import clientsData from "@/data/mock/clients.json";
import { getProcedure } from "@/lib/procedures";
import { useStore } from "@/lib/store";
import type { Suggestion } from "@/lib/types";
import StatsPanel from "./StatsPanel";

const TYPE_STYLE: Record<string, { label: string; cls: string; icon: string }> = {
  step: { label: "שלב הבא", cls: "border-brand-500 bg-brand-50", icon: "➜" },
  where: { label: "לאן ללכת", cls: "border-sky-500 bg-sky-50", icon: "🧭" },
  tip: { label: "טיפ", cls: "border-emerald-500 bg-emerald-50", icon: "💡" },
  warning: { label: "שים לב", cls: "border-amber-500 bg-amber-50", icon: "⚠️" },
  tension: { label: "טון", cls: "border-rose-600 bg-rose-50", icon: "🔥" },
};

function Card({ s, onDismiss }: { s: Suggestion; onDismiss: () => void }) {
  const st = TYPE_STYLE[s.type] ?? TYPE_STYLE.tip;
  return (
    <div className={`card-in rounded-lg border-s-4 p-3 shadow-sm ${st.cls}`}>
      <div className="flex items-start gap-2">
        <span aria-hidden>{st.icon}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase text-slate-500">{st.label}</span>
            <span className="font-semibold">{s.title}</span>
          </div>
          <p className="mt-0.5 text-sm leading-snug text-slate-800">{s.message}</p>
          {s.go_to && <p className="mt-1 rounded bg-white/70 px-2 py-1 text-xs text-sky-800">🧭 {s.go_to}</p>}
        </div>
        <button onClick={onDismiss} className="text-slate-400 hover:text-slate-700" title="לא רלוונטי">
          ✕
        </button>
      </div>
      {s.latencyMs !== undefined && <div className="mt-1 text-left text-[10px] text-slate-400">{(s.latencyMs / 1000).toFixed(1)} ש׳</div>}
    </div>
  );
}

function Checklist({ id, completed, compact }: { id: string; completed: number[]; compact?: boolean }) {
  const p = getProcedure(id);
  if (!p) return null;
  const done = completed.length;
  return (
    <div className={compact ? "" : "card-in"}>
      <div className="flex items-center justify-between text-sm font-semibold">
        <span>{p.title}</span>
        <span className="text-xs font-normal text-slate-500">
          {done}/{p.steps.length}
        </span>
      </div>
      <ol className={`mt-1 space-y-0.5 ${compact ? "flex flex-wrap gap-x-3 space-y-0" : ""}`}>
        {p.steps.map((step, i) => {
          const ok = completed.includes(i + 1);
          return (
            <li key={i} className={`flex items-center gap-1.5 text-sm transition-colors ${ok ? "text-emerald-700" : "text-slate-600"}`}>
              <span className={`inline-flex h-4 w-4 items-center justify-center rounded border text-[10px] ${ok ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white"}`}>
                {ok ? "✓" : ""}
              </span>
              <span className={ok ? "line-through decoration-emerald-400" : ""}>{compact ? step : `${i + 1}. ${step}`}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function CopilotPanel() {
  const { state, dispatch } = useStore();
  const alert = state.tension.alert;
  const cards = state.suggestions.filter((s) => !s.dismissed).slice().reverse();
  const copilotTasks = state.tasks.filter((t) => t.source === "קופיילוט");
  const clientId = state.location.clientId;
  const verified = clientId ? state.verified.includes(clientId) : false;
  const nameOf = (id: string | null) => clientsData.find((c) => c.id === id)?.name ?? "";

  return (
    <aside
      className={`flex min-h-0 flex-col overflow-hidden rounded-xl border-2 bg-white shadow transition-colors duration-300 ${
        alert ? "border-rose-600 bg-rose-50/60 shadow-rose-200" : "border-brand-100"
      }`}
    >
      <div className={`flex items-center gap-2 px-4 py-2 transition-colors duration-300 ${alert ? "bg-rose-600 text-white" : "bg-brand-700 text-white"}`}>
        <span className="font-bold">קופיילוט</span>
        {state.copilotBusy && <span className="pulse-soft text-xs opacity-80">מנתח…</span>}
        <div className="ms-auto flex items-center gap-1 text-xs" title="מדד מתח (זיהוי מהיר, ללא AI)">
          מתח
          <div className="h-2 w-20 overflow-hidden rounded bg-white/30">
            <div className={`h-full transition-all duration-500 ${alert ? "bg-white" : state.tension.score > 25 ? "bg-amber-300" : "bg-emerald-300"}`} style={{ width: `${state.tension.score}%` }} />
          </div>
          <span className="w-6 tabular-nums">{Math.round(state.tension.score)}</span>
        </div>
      </div>

      <div className="scroll-thin min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {/* Voie rapide : carte de ton prête à l'emploi */}
        {alert && (
          <div className="card-in rounded-lg border-2 border-rose-600 bg-white p-3 shadow">
            <div className="font-bold text-rose-700">🔥 הלקוח מתוסכל · הכר בבעיה שלו לפני שאתה מסביר</div>
            <p className="mt-1 text-sm text-slate-700">דבר לאט, השתמש בשמו, אל תתווכח. למשל: &quot;אני מבין לגמרי למה אתה כועס, ואני כאן כדי לסדר את זה עכשיו.&quot;</p>
            {state.tension.labels.length > 0 && <p className="mt-1 text-xs text-rose-600">זוהה: {state.tension.labels.join(" · ")}</p>}
          </div>
        )}

        {/* Procédure en cours */}
        <section className="rounded-lg border border-slate-200 p-3">
          <div className="mb-1 text-xs font-semibold text-slate-500">נוהל נוכחי</div>
          <div className="mb-2 rounded bg-slate-50 p-2">
            <Checklist id="identity_verification" completed={verified ? [1, 2, 3, 4] : []} compact />
          </div>
          {state.procedure ? (
            <Checklist id={state.procedure.id} completed={state.procedure.completed} />
          ) : (
            <p className="text-sm text-slate-400">טרם זוהה נוהל – הקופיילוט יזהה לפי השיחה.</p>
          )}
        </section>

        {/* Suggestions */}
        <section className="space-y-2">
          <div className="text-xs font-semibold text-slate-500">הצעות</div>
          {cards.length === 0 && <p className="text-sm text-slate-400">שקט כברירת מחדל – הצעה תופיע רק כשהיא שימושית.</p>}
          {cards.map((s) => (
            <Card key={s.id} s={s} onDismiss={() => dispatch({ type: "DISMISS", id: s.id })} />
          ))}
        </section>

        {/* Tâches créées */}
        <section>
          <div className="mb-1 text-xs font-semibold text-slate-500">משימות שנוצרו בשיחה</div>
          {copilotTasks.length === 0 ? (
            <p className="text-sm text-slate-400">אין עדיין. התחייבות של הנציג (&quot;אחזור אליך…&quot;) תיצור משימה.</p>
          ) : (
            <ul className="space-y-1">
              {copilotTasks.map((t) => (
                <li key={t.id} className="card-in flex items-start gap-2 rounded border border-violet-200 bg-violet-50 p-2 text-sm">
                  <input type="checkbox" checked={t.status === "בוצעה"} onChange={() => dispatch({ type: "TOGGLE_TASK", id: t.id })} className="mt-1" />
                  <div>
                    <div className={t.status === "בוצעה" ? "line-through text-slate-400" : ""}>{t.text}</div>
                    <div className="text-xs text-slate-500">
                      {nameOf(t.client_id)} {t.due ? `· ${t.due}` : ""}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {state.lastError && <p className="rounded bg-rose-100 p-2 text-xs text-rose-800">{state.lastError}</p>}
      </div>

      <StatsPanel />
    </aside>
  );
}
