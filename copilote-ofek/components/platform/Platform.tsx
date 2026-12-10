"use client";
// Fausse plateforme (CRM fictif « אופק »). Chaque navigation publie « où est le conseiller » dans le store.
import { useEffect, useMemo, useState } from "react";
import clientsData from "@/data/mock/clients.json";
import policiesData from "@/data/mock/policies.json";
import claimsData from "@/data/mock/claims.json";
import formsData from "@/data/mock/forms.json";
import { useStore } from "@/lib/store";
import type { Claim, Client, ClientTab, FormDef, PlatformLocation, Policy } from "@/lib/types";

const clients = clientsData as Client[];
const policies = policiesData as Policy[];
const claims = claimsData as Claim[];
const forms = formsData as FormDef[];
const ils = (n: number) => `${n.toLocaleString("he-IL")} ₪`;

const TABS: { id: ClientTab; label: string }[] = [
  { id: "details", label: "פרטים ואימות" },
  { id: "policies", label: "פוליסות" },
  { id: "claims", label: "תביעות" },
  { id: "forms", label: "טפסים" },
  { id: "history", label: "היסטוריית שיחות" },
];

function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  return { msg, show: setMsg };
}

export default function Platform() {
  const { state, dispatch } = useStore();
  const loc = state.location;
  const toast = useToast();
  const client = clients.find((c) => c.id === loc.clientId) ?? null;
  const go = (patch: Partial<Omit<PlatformLocation, "actions">>) => dispatch({ type: "NAVIGATE", patch });
  const act = (label: string, toastMsg?: string) => {
    dispatch({ type: "PLATFORM_ACTION", label });
    if (toastMsg) toast.show(toastMsg);
  };

  return (
    <main className="relative flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow">
      {/* Menu supérieur */}
      <nav className="flex items-center gap-1 border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-sm">
        <span className="me-3 font-semibold text-brand-700">CRM אופק</span>
        <NavBtn active={loc.screen === "search"} onClick={() => go({ screen: "search" })}>
          🔍 חיפוש לקוח
        </NavBtn>
        <NavBtn active={loc.screen === "tasks"} onClick={() => go({ screen: "tasks" })}>
          ✅ משימות
          {state.tasks.filter((t) => t.status !== "בוצעה").length > 0 && (
            <span className="ms-1 rounded-full bg-violet-600 px-1.5 text-[10px] text-white">{state.tasks.filter((t) => t.status !== "בוצעה").length}</span>
          )}
        </NavBtn>
        {client && (
          <NavBtn active={["client", "policy", "claim", "form"].includes(loc.screen)} onClick={() => go({ screen: "client" })}>
            👤 {client.name}
          </NavBtn>
        )}
        <Breadcrumb />
      </nav>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4">
        {loc.screen === "search" && <SearchScreen onOpen={(id) => { go({ screen: "client", clientId: id, clientTab: "details", policyId: null, claimId: null, formId: null }); act(`פתח כרטיס לקוח ${id}`); }} />}
        {loc.screen === "tasks" && <TasksScreen />}
        {client && loc.screen === "client" && <ClientCard client={client} act={act} />}
        {client && loc.screen === "policy" && <PolicyScreen act={act} />}
        {client && loc.screen === "claim" && <ClaimScreen act={act} />}
        {client && loc.screen === "form" && <FormScreen act={act} />}
      </div>

      {toast.msg && (
        <div className="card-in absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">{toast.msg}</div>
      )}
    </main>
  );
}

function NavBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`rounded px-3 py-1 ${active ? "bg-white font-semibold text-brand-700 shadow-sm" : "text-slate-600 hover:bg-white"}`}>
      {children}
    </button>
  );
}

function Breadcrumb() {
  const { state } = useStore();
  const l = state.location;
  const parts: string[] = [];
  if (l.screen === "search") parts.push("חיפוש לקוח");
  if (l.screen === "tasks") parts.push("משימות");
  if (["client", "policy", "claim", "form"].includes(l.screen)) parts.push("כרטיס לקוח");
  if (l.screen === "client") parts.push(TABS.find((t) => t.id === l.clientTab)?.label ?? "");
  if (l.screen === "policy") parts.push("פוליסות", `פרטי פוליסה ${l.policyId}`);
  if (l.screen === "claim") parts.push("תביעות", `פרטי תביעה ${l.claimId}`);
  if (l.screen === "form") parts.push("טפסים", forms.find((f) => f.id === l.formId)?.name ?? "");
  return <span className="ms-auto text-xs text-slate-400">{parts.join(" ← ")}</span>;
}

// ---------------- Écrans ----------------

function SearchScreen({ onOpen }: { onOpen: (id: string) => void }) {
  const [q, setQ] = useState("");
  const res = useMemo(() => {
    const s = q.trim().replace(/-/g, "");
    if (!s) return clients;
    return clients.filter((c) => c.name.includes(q.trim()) || c.tz.includes(s) || c.phone.replace(/-/g, "").includes(s));
  }, [q]);
  return (
    <div>
      <h2 className="mb-3 text-lg font-bold">חיפוש לקוח</h2>
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="ת״ז, שם או טלפון"
        className="mb-3 w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
      />
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-slate-500">
          <tr>
            <Th>שם</Th>
            <Th>ת״ז</Th>
            <Th>טלפון</Th>
            <Th>עיר</Th>
            <Th>פוליסות</Th>
          </tr>
        </thead>
        <tbody>
          {res.map((c) => (
            <tr key={c.id} onClick={() => onOpen(c.id)} className="cursor-pointer border-t border-slate-100 hover:bg-brand-50">
              <Td className="font-medium text-brand-700">{c.name}</Td>
              <Td className="font-mono">{c.tz}</Td>
              <Td className="font-mono" dir="ltr">{c.phone}</Td>
              <Td>{c.address.split(",")[0]}</Td>
              <Td>{policies.filter((p) => p.client_id === c.id).length}</Td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClientCard({ client, act }: { client: Client; act: (l: string, t?: string) => void }) {
  const { state, dispatch } = useStore();
  const tab = state.location.clientTab;
  const verified = state.verified.includes(client.id);
  const setTab = (t: ClientTab) => dispatch({ type: "NAVIGATE", patch: { clientTab: t } });

  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-100 text-lg font-bold text-brand-700">{client.name[0]}</div>
        <div>
          <h2 className="text-lg font-bold">{client.name}</h2>
          <div className="text-xs text-slate-500">
            ת״ז <span className="font-mono">{client.tz}</span> · <span dir="ltr">{client.phone}</span> · {client.id}
          </div>
        </div>
        <span className={`ms-2 rounded-full px-2 py-0.5 text-xs font-semibold ${verified ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
          {verified ? "✓ מאומת" : "לא מאומת"}
        </span>
      </div>
      <div className="mb-4 flex gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px border-b-2 px-3 py-1.5 text-sm ${tab === t.id ? "border-brand-600 font-semibold text-brand-700" : "border-transparent text-slate-600 hover:text-slate-900"}`}
          >
            {t.label}
            {t.id === "forms" && !verified && " 🔒"}
          </button>
        ))}
      </div>
      {tab === "details" && <DetailsTab client={client} verified={verified} act={act} />}
      {tab === "policies" && <PoliciesTab client={client} />}
      {tab === "claims" && <ClaimsTab client={client} />}
      {tab === "forms" && <FormsTab verified={verified} />}
      {tab === "history" && (
        <ul className="space-y-2">
          {client.call_history.map((h, i) => (
            <li key={i} className="rounded-lg border border-slate-200 p-3 text-sm">
              <div className="flex gap-2 text-xs text-slate-500">
                <span className="font-mono">{h.date}</span> · {h.agent}
              </div>
              <div className="font-semibold">{h.topic}</div>
              <div className="text-slate-700">{h.summary}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DetailsTab({ client, verified, act }: { client: Client; verified: boolean; act: (l: string, t?: string) => void }) {
  const { dispatch } = useStore();
  const [checks, setChecks] = useState([verified, verified, verified]);
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState(client.email);
  const labels = ["ת״ז ושם מלא", "תאריך לידה", "שאלה נוספת (כתובת או מספר פוליסה)"];
  return (
    <div className="grid grid-cols-2 gap-4">
      <Box title="פרטי קשר">
        <Row k="טלפון" v={<span dir="ltr">{client.phone}</span>} />
        <Row
          k="מייל"
          v={editing ? <input value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" className="w-full rounded border px-1" /> : <span dir="ltr">{email}</span>}
        />
        <Row k="כתובת" v={client.address} />
        <Row k="תאריך לידה" v={client.birth_date.split("-").reverse().join(".")} />
        <button
          onClick={() => {
            if (editing) act("עדכן פרטי קשר (מייל)", "פרטי הקשר עודכנו");
            else act("פתח עריכת פרטי קשר");
            setEditing(!editing);
          }}
          className="mt-2 rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-50"
        >
          {editing ? "שמור" : "עריכת פרטי קשר"}
        </button>
      </Box>
      <Box title="אימות זהות">
        {labels.map((l, i) => (
          <label key={i} className="flex items-center gap-2 py-1 text-sm">
            <input
              type="checkbox"
              disabled={verified}
              checked={checks[i]}
              onChange={(e) => {
                const n = [...checks];
                n[i] = e.target.checked;
                setChecks(n);
                if (e.target.checked) act(`סימן באימות זהות: ${l}`);
              }}
            />
            {l}
          </label>
        ))}
        <button
          disabled={verified || !checks.every(Boolean)}
          onClick={() => { dispatch({ type: "VERIFY", clientId: client.id }); act("לחץ על אשר אימות זהות", "הזהות אומתה"); }}
          className="mt-2 rounded bg-brand-600 px-3 py-1 text-sm text-white disabled:opacity-40"
        >
          {verified ? "✓ הזהות אומתה" : "אשר אימות זהות"}
        </button>
      </Box>
    </div>
  );
}

function PoliciesTab({ client }: { client: Client }) {
  const { dispatch } = useStore();
  const list = policies.filter((p) => p.client_id === client.id);
  return (
    <table className="w-full text-sm">
      <thead className="bg-slate-50 text-slate-500">
        <tr>
          <Th>מספר</Th>
          <Th>סוג</Th>
          <Th>שם המוצר</Th>
          <Th>פרמיה חודשית</Th>
          <Th>סטטוס</Th>
        </tr>
      </thead>
      <tbody>
        {list.map((p) => (
          <tr
            key={p.id}
            onClick={() => { dispatch({ type: "NAVIGATE", patch: { screen: "policy", policyId: p.id } }); dispatch({ type: "PLATFORM_ACTION", label: `פתח פרטי פוליסה ${p.id}` }); }}
            className="cursor-pointer border-t border-slate-100 hover:bg-brand-50"
          >
            <Td className="font-mono text-brand-700">{p.id}</Td>
            <Td>{p.type}</Td>
            <Td>{p.name}</Td>
            <Td>{ils(p.monthly_premium)}</Td>
            <Td><Status s={p.status} /></Td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ClaimsTab({ client }: { client: Client }) {
  const { dispatch } = useStore();
  const list = claims.filter((c) => c.client_id === client.id);
  if (!list.length) return <p className="text-sm text-slate-500">אין תביעות ללקוח זה.</p>;
  return (
    <table className="w-full text-sm">
      <thead className="bg-slate-50 text-slate-500">
        <tr>
          <Th>מספר</Th>
          <Th>סוג</Th>
          <Th>הוגשה</Th>
          <Th>סכום</Th>
          <Th>סטטוס</Th>
        </tr>
      </thead>
      <tbody>
        {list.map((c) => (
          <tr
            key={c.id}
            onClick={() => { dispatch({ type: "NAVIGATE", patch: { screen: "claim", claimId: c.id } }); dispatch({ type: "PLATFORM_ACTION", label: `פתח פרטי תביעה ${c.id}` }); }}
            className="cursor-pointer border-t border-slate-100 hover:bg-brand-50"
          >
            <Td className="font-mono text-brand-700">{c.id}</Td>
            <Td>{c.type}</Td>
            <Td className="font-mono">{c.submitted}</Td>
            <Td>{ils(c.amount)}</Td>
            <Td><Status s={c.status} /></Td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function FormsTab({ verified }: { verified: boolean }) {
  const { dispatch } = useStore();
  if (!verified)
    return <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">🔒 הטפסים נעולים עד אימות זהות (לשונית &quot;פרטים ואימות&quot; ← &quot;אשר אימות זהות&quot;).</p>;
  return (
    <ul className="grid grid-cols-2 gap-2">
      {forms.map((f) => (
        <li key={f.id}>
          <button
            onClick={() => { dispatch({ type: "NAVIGATE", patch: { screen: "form", formId: f.id } }); dispatch({ type: "PLATFORM_ACTION", label: `פתח טופס ${f.name}` }); }}
            className="w-full rounded-lg border border-slate-200 p-3 text-start hover:border-brand-500 hover:bg-brand-50"
          >
            <div className="font-semibold">📄 {f.name}</div>
            <div className="text-xs text-slate-500">רלוונטי ל: {f.applies_to.join(", ")}</div>
          </button>
        </li>
      ))}
    </ul>
  );
}

const RETENTION = [
  "הנחת נאמנות עד 15% ל-12 חודשים (ותק 5 שנים ומעלה). מעל 15% – באישור ראש צוות.",
  "הקטנת סכום הביטוח (ראה סימולציית שינוי).",
  "הקפאת פוליסה עד 3 חודשים – ללא כיסוי בתקופת ההקפאה.",
];

function PolicyScreen({ act }: { act: (l: string, t?: string) => void }) {
  const { state, dispatch } = useStore();
  const p = policies.find((x) => x.id === state.location.policyId);
  const [showRet, setShowRet] = useState(false);
  const [sim, setSim] = useState<number | null>(null);
  if (!p) return null;
  const simPremium = sim ? Math.round(p.monthly_premium * (0.15 + 0.85 * (sim / p.insured_amount))) : null;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={() => dispatch({ type: "NAVIGATE", patch: { screen: "client", clientTab: "policies" } })} className="text-sm text-brand-700">
          → חזרה לפוליסות
        </button>
        <h2 className="text-lg font-bold">
          פרטי פוליסה <span className="font-mono">{p.id}</span>
        </h2>
        <Status s={p.status} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Box title="נתונים כלליים">
          <Row k="מוצר" v={p.name} />
          <Row k="סוג" v={p.type} />
          <Row k="פרמיה חודשית" v={ils(p.monthly_premium)} />
          {p.insured_amount > 0 && <Row k="סכום ביטוח" v={ils(p.insured_amount)} />}
          <Row k="תאריך תחילה" v={p.start_date} />
          {p.coverage && <Row k="כיסוי" v={p.coverage} />}
          {p.accumulated_balance !== undefined && <Row k="יתרה צבורה" v={ils(p.accumulated_balance)} />}
          {p.track && <Row k="מסלול השקעה" v={p.track} />}
          {p.note && <p className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-900">הערות: {p.note}</p>}
        </Box>
        <div className="space-y-4">
          <Box title="היסטוריית פרמיה">
            {p.premium_history.length ? (
              p.premium_history.map((h) => <Row key={h.date} k={h.date} v={ils(h.amount)} />)
            ) : (
              <p className="text-sm text-slate-400">ללא שינויים</p>
            )}
          </Box>
          <Box title="מוטבים">
            {p.beneficiaries.length ? (
              p.beneficiaries.map((b) => <Row key={b.name} k={`${b.name} (${b.relation})`} v={`${b.percent}%`} />)
            ) : (
              <p className="text-sm text-slate-400">לא רלוונטי</p>
            )}
          </Box>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => { setShowRet(!showRet); if (!showRet) act("פתח הצעות שימור"); }} className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm text-white">
          הצעות שימור
        </button>
        {p.insured_amount > 0 && (
          <button onClick={() => { setSim(sim ? null : Math.round(p.insured_amount * 0.66 / 100000) * 100000); if (!sim) act("פתח סימולציית שינוי"); }} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">
            סימולציית שינוי
          </button>
        )}
        <button onClick={() => { dispatch({ type: "NAVIGATE", patch: { screen: "client", clientTab: "forms" } }); act("עבר לטפסים לפוליסה זו"); }} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">
          טפסים לפוליסה זו
        </button>
      </div>
      {showRet && (
        <Box title="הצעות שימור מותרות">
          <ol className="list-decimal space-y-1 ps-5 text-sm">
            {RETENTION.map((r) => <li key={r}>{r}</li>)}
          </ol>
        </Box>
      )}
      {sim && simPremium && (
        <Box title="סימולציית שינוי">
          <label className="flex items-center gap-2 text-sm">
            סכום ביטוח חדש:
            <input type="range" min={200000} max={p.insured_amount} step={100000} value={sim} onChange={(e) => setSim(Number(e.target.value))} />
            <b>{ils(sim)}</b>
          </label>
          <p className="mt-1 text-sm">
            פרמיה חדשה משוערת: <b>{ils(simPremium)}</b> לחודש (במקום {ils(p.monthly_premium)})
          </p>
        </Box>
      )}
    </div>
  );
}

function ClaimScreen({ act }: { act: (l: string, t?: string) => void }) {
  const { state, dispatch } = useStore();
  const c = claims.find((x) => x.id === state.location.claimId);
  const [channel, setChannel] = useState("SMS");
  if (!c) return null;
  const days = Math.round((new Date("2026-12-10").getTime() - new Date(c.submitted).getTime()) / 86400000);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={() => dispatch({ type: "NAVIGATE", patch: { screen: "client", clientTab: "claims" } })} className="text-sm text-brand-700">
          → חזרה לתביעות
        </button>
        <h2 className="text-lg font-bold">
          פרטי תביעה <span className="font-mono">{c.id}</span>
        </h2>
        <Status s={c.status} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Box title="נתוני התביעה">
          <Row k="סוג" v={c.type} />
          <Row k="פוליסה" v={c.policy_id} />
          <Row k="הוגשה" v={`${c.submitted} (לפני ${days} ימים)`} />
          <Row k="סכום" v={ils(c.amount)} />
          <Row k="זמן טיפול מחייב" v={`${c.sla_days} ימי עסקים`} />
        </Box>
        <div className="space-y-4">
          <Box title="מסמכים שהתקבלו">
            <ul className="text-sm">{c.received_documents.map((d) => <li key={d}>✓ {d}</li>)}</ul>
          </Box>
          <Box title="מסמכים חסרים">
            {c.missing_documents.length ? (
              <ul className="text-sm font-semibold text-rose-700">{c.missing_documents.map((d) => <li key={d}>✗ {d}</li>)}</ul>
            ) : (
              <p className="text-sm text-slate-400">אין</p>
            )}
          </Box>
        </div>
      </div>
      {c.notes && <Box title="הערות מטפל"><p className="text-sm">{c.notes}</p></Box>}
      <div className="flex flex-wrap items-center gap-2">
        <select value={channel} onChange={(e) => setChannel(e.target.value)} className="rounded border border-slate-300 px-2 py-1 text-sm">
          <option>SMS</option>
          <option>מייל</option>
        </select>
        <button onClick={() => act(`שלח בקשת מסמכים ב-${channel}`, `בקשת המסמכים נשלחה ב-${channel} (דמו)`)} className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm text-white">
          בקשת מסמכים
        </button>
        <button onClick={() => act("העביר לבדיקה דחופה", "התביעה הועברה לבדיקה דחופה (דמו)")} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">
          העברה לבדיקה דחופה
        </button>
      </div>
    </div>
  );
}

function FormScreen({ act }: { act: (l: string, t?: string) => void }) {
  const { state, dispatch } = useStore();
  const f = forms.find((x) => x.id === state.location.formId);
  const [sent, setSent] = useState(false);
  if (!f) return null;
  return (
    <div className="max-w-xl space-y-3">
      <div className="flex items-center gap-2">
        <button onClick={() => dispatch({ type: "NAVIGATE", patch: { screen: "client", clientTab: "forms" } })} className="text-sm text-brand-700">
          → חזרה לטפסים
        </button>
        <h2 className="text-lg font-bold">טופס: {f.name}</h2>
      </div>
      <p className="rounded bg-slate-50 p-2 text-xs text-slate-600">{f.notes}</p>
      {f.fields.map((field) => (
        <label key={field} className="block text-sm">
          {field}
          <input disabled={sent || field.includes("חתימת")} placeholder={field.includes("חתימת") ? "ימולא ע״י הלקוח בחתימה דיגיטלית" : ""} className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 disabled:bg-slate-100" />
        </label>
      ))}
      <button
        disabled={sent}
        onClick={() => { setSent(true); act(`שלח לחתימה דיגיטלית: ${f.name}`, "הטופס נשלח ללקוח לחתימה דיגיטלית (דמו)"); }}
        className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm text-white disabled:opacity-50"
      >
        {sent ? "✓ נשלח לחתימה" : "שלח ללקוח לחתימה דיגיטלית"}
      </button>
    </div>
  );
}

function TasksScreen() {
  const { state, dispatch } = useStore();
  const [text, setText] = useState("");
  return (
    <div>
      <h2 className="mb-3 text-lg font-bold">משימות</h2>
      <div className="mb-3 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="משימה חדשה" className="flex-1 rounded border border-slate-300 px-2 py-1 text-sm" />
        <button
          onClick={() => {
            if (!text.trim()) return;
            dispatch({ type: "ADD_TASKS", tasks: [{ id: `T-${Date.now()}`, text, client_id: state.location.clientId, due: null, status: "פתוחה", source: "ידני" }] });
            setText("");
          }}
          className="rounded bg-brand-600 px-3 py-1 text-sm text-white"
        >
          משימה חדשה
        </button>
      </div>
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-slate-500">
          <tr>
            <Th>תיאור</Th>
            <Th>לקוח</Th>
            <Th>מועד</Th>
            <Th>סטטוס</Th>
            <Th>מקור</Th>
          </tr>
        </thead>
        <tbody>
          {state.tasks.map((t) => (
            <tr key={t.id} className={`border-t border-slate-100 ${t.source === "קופיילוט" ? "bg-violet-50/60" : ""}`}>
              <Td>{t.text}</Td>
              <Td>{clients.find((c) => c.id === t.client_id)?.name ?? "—"}</Td>
              <Td>{t.due ?? "—"}</Td>
              <Td>
                <button onClick={() => dispatch({ type: "TOGGLE_TASK", id: t.id })} className="underline decoration-dotted">
                  {t.status}
                </button>
              </Td>
              <Td>{t.source === "קופיילוט" ? "🤖 קופיילוט" : "ידני"}</Td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------- Petits composants ----------------
const Th = ({ children }: { children: React.ReactNode }) => <th className="px-2 py-1.5 text-start font-medium">{children}</th>;
const Td = ({ children, className = "", dir }: { children: React.ReactNode; className?: string; dir?: string }) => (
  <td className={`px-2 py-1.5 ${className}`} dir={dir}>
    {children}
  </td>
);
const Box = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-lg border border-slate-200 p-3">
    <h3 className="mb-2 text-sm font-semibold text-slate-600">{title}</h3>
    {children}
  </section>
);
const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex justify-between gap-3 border-b border-slate-50 py-0.5 text-sm">
    <span className="text-slate-500">{k}</span>
    <span className="text-end">{v}</span>
  </div>
);
function Status({ s }: { s: string }) {
  const cls =
    s === "פעילה" || s === "שולם" || s === "אושר"
      ? "bg-emerald-100 text-emerald-800"
      : s === "ממתין למסמכים" || s === "מוקפאת"
        ? "bg-amber-100 text-amber-800"
        : s === "נדחה" || s === "מבוטלת"
          ? "bg-rose-100 text-rose-800"
          : "bg-sky-100 text-sky-800";
  return <span className={`rounded-full px-2 py-0.5 text-xs ${cls}`}>{s}</span>;
}
