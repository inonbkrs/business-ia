"use client";
// Orchestration de l'appel : voie rapide (tension), voie normale (copilote Claude), client simulé.
import { useCallback, useEffect, useRef } from "react";
import scenarios from "@/lib/scenarios";
import { uid, useStore, type State } from "@/lib/store";
import { analyzeUtterance } from "@/lib/tension";
import { speakHebrew } from "@/lib/speech";
import type { CopilotOutput, Speaker, StatEntry, UsageStat } from "@/lib/types";

const COPILOT_DEBOUNCE_MS = 1500;
const CUSTOMER_DEBOUNCE_MS = 1100;
const AGENT_SILENCE_MS = 25000;

export function useCallEngine(hooks: { pauseMic: () => void; resumeMic: () => void }) {
  const { state, dispatch } = useStore();
  const stateRef = useRef<State>(state);
  stateRef.current = state;
  const hooksRef = useRef(hooks);
  hooksRef.current = hooks;

  const lastSeenId = useRef<string | null>(null);
  const copilotTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copilotInFlight = useRef(false);
  const copilotPending = useRef(false);
  const lastFinalTs = useRef(0);
  const customerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const customerSeq = useRef(0);
  const silenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---------- Voie normale : copilote ----------
  const runCopilot = useCallback(async () => {
    if (copilotInFlight.current) { copilotPending.current = true; return; }
    copilotInFlight.current = true;
    copilotPending.current = false;
    dispatch({ type: "SET", patch: { copilotBusy: true } });
    const s = stateRef.current;
    const sentenceEnd = lastFinalTs.current;
    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: s.transcript.slice(-12).map((u) => ({ speaker: u.speaker, text: u.text })),
          location: s.location,
          verifiedClientIds: s.verified,
          procedure: s.procedure,
          shown: s.suggestions.filter((x) => x.type !== "tension").slice(-10).map((x) => ({ title: x.title, message: x.message })),
          createdTasks: s.tasks.filter((t) => t.source === "קופיילוט").map((t) => t.text),
          smart: s.smart,
          now: new Date().toLocaleString("he-IL", { weekday: "long", hour: "2-digit", minute: "2-digit" }),
        }),
      });
      const json = (await res.json()) as { output?: CopilotOutput | null; usage?: UsageStat; apiMs?: number; error?: string };
      if (!res.ok || json.error) throw new Error(json.error || `HTTP ${res.status}`);
      const out = json.output ?? null;
      const latency = Date.now() - sentenceEnd;
      const cur = stateRef.current;
      let outcome: "shown" | "silent" | "invalid" = "invalid";
      if (out) {
        if (out.procedure_id) dispatch({ type: "PROCEDURE", id: out.procedure_id, completed: out.completed_steps });
        if (out.tasks.length) {
          dispatch({
            type: "ADD_TASKS",
            tasks: out.tasks.map((t) => ({
              id: uid("T"),
              text: t.text,
              client_id: t.client_id ?? cur.location.clientId,
              due: t.due,
              status: "פתוחה",
              source: "קופיילוט",
            })),
          });
        }
        const dup = cur.suggestions.some((x) => x.title === out.title || x.message === out.message);
        if (out.show && out.type !== "none" && !dup) {
          outcome = "shown";
          dispatch({
            type: "ADD_SUGGESTION",
            suggestion: { id: uid("s"), type: out.type, title: out.title, message: out.message, go_to: out.go_to, ts: Date.now(), latencyMs: latency },
          });
        } else outcome = "silent";
      }
      if (json.usage) {
        const entry: StatEntry = { ...json.usage, id: uid("st"), ts: Date.now(), kind: "copilot", latencyMs: latency, apiMs: json.apiMs ?? 0, shown: outcome === "shown" };
        dispatch({ type: "STAT", entry, outcome });
      }
      dispatch({ type: "SET", patch: { lastError: null } });
    } catch (e) {
      dispatch({ type: "SET", patch: { lastError: `קופיילוט: ${e instanceof Error ? e.message : e}` } });
    } finally {
      copilotInFlight.current = false;
      dispatch({ type: "SET", patch: { copilotBusy: false } });
      if (copilotPending.current) setTimeout(runCopilot, 200); // une seule requête à la fois
    }
  }, [dispatch]);

  const scheduleCopilot = useCallback(() => {
    if (copilotTimer.current) clearTimeout(copilotTimer.current);
    copilotTimer.current = setTimeout(runCopilot, COPILOT_DEBOUNCE_MS);
  }, [runCopilot]);

  // ---------- Client simulé ----------
  const customerSpeak = useCallback(
    async (text: string) => {
      dispatch({ type: "ADD_UTTERANCE", speaker: "client", text });
      dispatch({ type: "CUSTOMER", patch: { speaking: true } });
      hooksRef.current.pauseMic(); // éviter que le micro capte la voix de synthèse
      await speakHebrew(text);
      dispatch({ type: "CUSTOMER", patch: { speaking: false } });
      if (stateRef.current.call.status === "active") hooksRef.current.resumeMic();
    },
    [dispatch],
  );

  const runCustomer = useCallback(
    async (event?: string) => {
      const s = stateRef.current;
      if (s.call.status !== "active" || s.mode !== "simulated") return;
      const my = ++customerSeq.current;
      const t0 = lastFinalTs.current || Date.now();
      dispatch({ type: "CUSTOMER", patch: { thinking: true } });
      try {
        const res = await fetch("/api/customer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenarioId: s.scenarioId, transcript: s.transcript.map((u) => ({ speaker: u.speaker, text: u.text })), event }),
        });
        const json = (await res.json()) as { reply?: { say: string; mood: string; end_call: boolean } | null; usage?: UsageStat; apiMs?: number; error?: string };
        if (!res.ok || json.error) throw new Error(json.error || `HTTP ${res.status}`);
        if (json.usage) {
          dispatch({ type: "STAT", outcome: null, entry: { ...json.usage, id: uid("st"), ts: Date.now(), kind: "customer", latencyMs: Date.now() - t0, apiMs: json.apiMs ?? 0, shown: true } });
        }
        if (my !== customerSeq.current || stateRef.current.call.status !== "active") return; // réponse périmée
        dispatch({ type: "CUSTOMER", patch: { thinking: false, mood: json.reply?.mood ?? null } });
        if (json.reply) {
          await customerSpeak(json.reply.say);
          if (json.reply.end_call) setTimeout(() => dispatch({ type: "END_CALL" }), 1500);
        }
      } catch (e) {
        dispatch({ type: "SET", patch: { lastError: `לקוח מדומה: ${e instanceof Error ? e.message : e}` } });
      } finally {
        if (my === customerSeq.current) dispatch({ type: "CUSTOMER", patch: { thinking: false } });
      }
    },
    [dispatch, customerSpeak],
  );

  const armSilenceTimer = useCallback(() => {
    if (silenceTimer.current) clearTimeout(silenceTimer.current);
    const s = stateRef.current;
    if (s.call.status !== "active" || s.mode !== "simulated") return;
    silenceTimer.current = setTimeout(() => {
      const cur = stateRef.current;
      if (cur.call.status === "active" && !cur.customer.speaking && !cur.customer.thinking) {
        runCustomer(`הנציג שותק כבר ${Math.round(AGENT_SILENCE_MS / 1000)} שניות ולא אמר כלום.`);
      }
    }, AGENT_SILENCE_MS);
  }, [runCustomer]);

  // ---------- Réaction à chaque nouvelle phrase finale ----------
  useEffect(() => {
    const last = state.transcript[state.transcript.length - 1];
    if (!last || last.id === lastSeenId.current) return;
    lastSeenId.current = last.id;
    lastFinalTs.current = last.ts;

    if (last.speaker === "client") {
      // Voie rapide : immédiate, côté navigateur.
      const previous = state.transcript.slice(0, -1).filter((u) => u.speaker === "client").map((u) => u.text);
      const hit = analyzeUtterance(last.text, previous);
      if (hit.points > 0) dispatch({ type: "TENSION_HIT", points: hit.points, labels: hit.labels });
      armSilenceTimer();
    } else if (state.mode === "simulated" && state.call.status === "active") {
      if (silenceTimer.current) clearTimeout(silenceTimer.current);
      if (customerTimer.current) clearTimeout(customerTimer.current);
      customerTimer.current = setTimeout(() => runCustomer(), CUSTOMER_DEBOUNCE_MS);
    }
    scheduleCopilot();
  }, [state.transcript, state.mode, state.call.status, dispatch, scheduleCopilot, runCustomer, armSilenceTimer]);

  // La plateforme a bougé (nouvel écran, vérification) → le copilote peut cocher des étapes.
  const locKey = `${state.location.screen}|${state.location.clientTab}|${state.location.actions.length}|${state.verified.length}`;
  const prevLocKey = useRef(locKey);
  useEffect(() => {
    if (prevLocKey.current === locKey) return;
    prevLocKey.current = locKey;
    if (stateRef.current.call.status === "active" && stateRef.current.transcript.length > 0) {
      if (copilotTimer.current) clearTimeout(copilotTimer.current);
      copilotTimer.current = setTimeout(runCopilot, 2500);
    }
  }, [locKey, runCopilot]);

  // Décroissance lente du score de tension.
  useEffect(() => {
    const t = setInterval(() => dispatch({ type: "TENSION_DECAY", seconds: 1 }), 1000);
    return () => clearInterval(t);
  }, [dispatch]);

  // ---------- Commandes ----------
  const startCall = useCallback(() => {
    dispatch({ type: "START_CALL" });
    lastSeenId.current = null;
    const s = stateRef.current;
    if (s.mode === "simulated") {
      const sc = scenarios.find((x) => x.id === s.scenarioId);
      if (sc) setTimeout(() => customerSpeak(sc.opening), 600);
    }
  }, [dispatch, customerSpeak]);

  const endCall = useCallback(() => {
    [copilotTimer, customerTimer, silenceTimer].forEach((r) => r.current && clearTimeout(r.current));
    customerSeq.current++;
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    dispatch({ type: "END_CALL" });
  }, [dispatch]);

  const resetCall = useCallback(() => {
    endCall();
    dispatch({ type: "RESET_CALL" });
  }, [endCall, dispatch]);

  const addUtterance = useCallback((speaker: Speaker, text: string) => dispatch({ type: "ADD_UTTERANCE", speaker, text }), [dispatch]);

  return { startCall, endCall, resetCall, addUtterance };
}
