import { useEffect, useState } from "react";
import { diag, useDiag } from "./diag";
import { useTwilioCall, type CallState } from "./useTwilioCall";

const CALL_LABEL: Record<CallState, string> = {
  idle: "מוכן",
  connecting: "מתחבר…",
  ringing: "מצלצל…",
  open: "בשיחה",
  reconnecting: "מתחבר מחדש…",
  ended: "השיחה הסתיימה",
};

const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

interface Config {
  problems: string[];
  publicUrl: string;
  callerId: string;
  allowedPrefixes: string[];
  signatureCheck: boolean;
}

export default function App() {
  const t = useTwilioCall();
  const [number, setNumber] = useState(() => localStorage.getItem("lastNumber") ?? "");
  const [now, setNow] = useState(Date.now());
  const [config, setConfig] = useState<Config | null>(null);
  const [serverUp, setServerUp] = useState<boolean | null>(null);
  const inCall = ["connecting", "ringing", "open", "reconnecting"].includes(t.callState);

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(i);
  }, []);

  // Configuration + journal du serveur (rien n'échoue en silence).
  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((c: Config) => {
        setConfig(c);
        c.problems.forEach((p) => diag("error", "config", p));
      })
      .catch(() => diag("error", "serveur", "Serveur injoignable sur localhost:3001 – lance « npm run dev »"));
    let since = 0;
    const poll = async () => {
      try {
        const r = await fetch(`/api/events?since=${since}`);
        const j = (await r.json()) as { events: { id: number; ts: number; level: "info" | "warn" | "error"; source: string; message: string }[] };
        j.events.forEach((e) => { diag(e.level, `serveur/${e.source}`, e.message, e.ts, `s${e.id}`); since = Math.max(since, e.id); });
        setServerUp(true);
      } catch {
        setServerUp(false);
      }
    };
    poll();
    const i = setInterval(poll, 2000);
    return () => clearInterval(i);
  }, []);

  const onCall = () => {
    if (!number.trim()) return;
    localStorage.setItem("lastNumber", number.trim());
    t.call(number.trim());
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col bg-white shadow-xl">
      <div className="bg-amber-100 py-0.5 text-center text-[11px] text-amber-900">דמו · השיחה מתומללת ע״י AI · כל הנתונים בדויים</div>

      {/* 1. Barre d'appel */}
      <header className="space-y-2 border-b border-slate-200 bg-slate-900 p-3 text-white">
        <div className="flex items-center gap-2">
          <span className="font-bold">קופיילוט</span>
          <span className="text-xs text-slate-400">ביטוח אופק</span>
          <span className="ms-auto flex items-center gap-1.5 text-xs">
            <Dot ok={t.callState === "open"} warn={["connecting", "ringing", "reconnecting"].includes(t.callState)} />
            {CALL_LABEL[t.callState]}
          </span>
        </div>
        <div className="flex gap-2">
          <input
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !inCall && onCall()}
            disabled={inCall}
            dir="ltr"
            inputMode="tel"
            placeholder="050-000-0000"
            className="min-w-0 flex-1 rounded-lg bg-slate-800 px-3 py-2 text-center font-mono text-lg outline-none ring-slate-600 focus:ring-2 disabled:opacity-60"
          />
          {!inCall ? (
            <button onClick={onCall} disabled={t.deviceState !== "ready" || !number.trim()} className="rounded-lg bg-emerald-600 px-4 font-semibold hover:bg-emerald-500 disabled:opacity-40">
              התקשר
            </button>
          ) : (
            <button onClick={t.hangup} className="rounded-lg bg-rose-600 px-4 font-semibold hover:bg-rose-500">
              נתק
            </button>
          )}
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="font-mono tabular-nums">⏱ {t.startedAt && t.callState === "open" ? fmt(now - t.startedAt) : "00:00"}</span>
          {t.callState === "open" && (
            <button onClick={t.toggleMute} className={`rounded px-2 py-0.5 text-xs ${t.muted ? "bg-amber-500 text-black" : "bg-slate-700"}`}>
              {t.muted ? "🔇 מושתק" : "🎙 השתק"}
            </button>
          )}
          <span className="ms-auto text-xs text-slate-400">
            {t.deviceState === "ready" ? "Twilio מחובר" : t.deviceState === "init" ? "טוען Twilio…" : "Twilio לא מוגדר"}
          </span>
        </div>
      </header>

      <main className="flex-1 space-y-3 p-3">
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
          שלב 1: שיחה בלבד. הקופיילוט (התראות, נוהל, הצעות, משימות, תמלול) יתווסף בשלבים הבאים.
        </p>
      </main>

      <Diagnostics config={config} serverUp={serverUp} deviceState={t.deviceState} callState={t.callState} />
    </div>
  );
}

function Dot({ ok, warn }: { ok?: boolean; warn?: boolean }) {
  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${ok ? "bg-emerald-400" : warn ? "animate-pulse bg-amber-400" : "bg-slate-500"}`} />;
}

// 7. Panneau diagnostic (le texte technique est en français, c'est pour toi, pas pour le conseiller).
function Diagnostics(props: { config: Config | null; serverUp: boolean | null; deviceState: string; callState: string }) {
  const events = useDiag();
  const errors = events.filter((e) => e.level === "error").length;
  const [open, setOpen] = useState(true);
  return (
    <section className="border-t border-slate-200 bg-slate-50 text-xs" dir="ltr">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-3 py-2 text-slate-600 hover:bg-slate-100">
        <span>{open ? "▾" : "▸"} Diagnostic</span>
        {errors > 0 && <span className="rounded-full bg-rose-600 px-1.5 text-white">{errors} erreur(s)</span>}
      </button>
      {open && (
        <div className="space-y-2 px-3 pb-3">
          <div className="grid grid-cols-2 gap-1">
            <Status label="Serveur local" ok={props.serverUp === true} text={props.serverUp === null ? "…" : props.serverUp ? "OK" : "injoignable"} />
            <Status label="Configuration .env" ok={!!props.config && props.config.problems.length === 0} text={!props.config ? "…" : props.config.problems.length ? `${props.config.problems.length} problème(s)` : "OK"} />
            <Status label="Jeton Twilio" ok={props.deviceState === "ready"} text={props.deviceState === "ready" ? "reçu (validé au 1er appel)" : props.deviceState} />
            <Status label="Appel" ok={props.callState === "open"} text={props.callState} neutral={props.callState === "idle"} />
          </div>
          {props.config && (
            <div className="rounded bg-white p-2 text-slate-600">
              <div>Webhook TwiML App : <code>{props.config.publicUrl || "?"}/twiml/voice</code></div>
              <div>Numéro appelant : <code>{props.config.callerId || "?"}</code> · préfixes autorisés : <code>{props.config.allowedPrefixes.join(", ")}</code></div>
              <div>Vérification signature Twilio : {props.config.signatureCheck ? "activée" : "désactivée (TWILIO_AUTH_TOKEN vide)"}</div>
            </div>
          )}
          <ul className="max-h-56 space-y-0.5 overflow-y-auto rounded bg-white p-2 font-mono text-[11px]">
            {events.length === 0 && <li className="text-slate-400">Aucun événement</li>}
            {events.slice().reverse().map((e) => (
              <li key={e.key} className={e.level === "error" ? "text-rose-700" : e.level === "warn" ? "text-amber-700" : "text-slate-600"}>
                {new Date(e.ts).toLocaleTimeString("fr-FR")} [{e.source}] {e.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Status({ label, ok, text, neutral }: { label: string; ok: boolean; text: string; neutral?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 rounded bg-white px-2 py-1">
      <span className={`h-2 w-2 rounded-full ${neutral ? "bg-slate-300" : ok ? "bg-emerald-500" : "bg-rose-500"}`} />
      <span className="text-slate-500">{label}</span>
      <span className="ms-auto font-semibold">{text}</span>
    </div>
  );
}
