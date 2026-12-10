"use client";
import React, { createContext, useContext, useReducer } from "react";
import mockTasks from "@/data/mock/tasks.json";
import { decay, TENSION_OFF, TENSION_ON } from "@/lib/tension";
import type { CallMode, PlatformLocation, Speaker, StatEntry, Suggestion, Task, Utterance } from "@/lib/types";

export interface State {
  scenarioId: string;
  mode: CallMode;
  smart: boolean;
  call: { status: "idle" | "active" | "ended"; startedAt: number | null; endedAt: number | null };
  transcript: Utterance[];
  interim: { speaker: Speaker; text: string } | null;
  freeSpeaker: Speaker; // mode micro libre : à qui attribuer la phrase
  location: PlatformLocation;
  verified: string[];
  tasks: Task[];
  suggestions: Suggestion[];
  procedure: { id: string; completed: number[] } | null;
  tension: { score: number; alert: boolean; labels: string[] };
  stats: StatEntry[];
  counters: { shown: number; silent: number; dismissed: number; invalid: number };
  customer: { thinking: boolean; speaking: boolean; mood: string | null };
  copilotBusy: boolean;
  lastError: string | null;
}

const initialLocation: PlatformLocation = {
  screen: "search",
  clientTab: "details",
  clientId: null,
  policyId: null,
  claimId: null,
  formId: null,
  actions: [],
};

export const initialState: State = {
  scenarioId: "cancel_life",
  mode: "simulated",
  smart: false,
  call: { status: "idle", startedAt: null, endedAt: null },
  transcript: [],
  interim: null,
  freeSpeaker: "client",
  location: initialLocation,
  verified: [],
  tasks: mockTasks as Task[],
  suggestions: [],
  procedure: null,
  tension: { score: 0, alert: false, labels: [] },
  stats: [],
  counters: { shown: 0, silent: 0, dismissed: 0, invalid: 0 },
  customer: { thinking: false, speaking: false, mood: null },
  copilotBusy: false,
  lastError: null,
};

export type Action =
  | { type: "SET"; patch: Partial<Pick<State, "scenarioId" | "mode" | "smart" | "freeSpeaker" | "lastError" | "copilotBusy">> }
  | { type: "START_CALL" }
  | { type: "END_CALL" }
  | { type: "RESET_CALL" }
  | { type: "ADD_UTTERANCE"; speaker: Speaker; text: string }
  | { type: "INTERIM"; value: State["interim"] }
  | { type: "NAVIGATE"; patch: Partial<Omit<PlatformLocation, "actions">> }
  | { type: "PLATFORM_ACTION"; label: string }
  | { type: "VERIFY"; clientId: string }
  | { type: "ADD_SUGGESTION"; suggestion: Suggestion }
  | { type: "DISMISS"; id: string }
  | { type: "PROCEDURE"; id: string | null; completed: number[] }
  | { type: "ADD_TASKS"; tasks: Task[] }
  | { type: "TOGGLE_TASK"; id: string }
  | { type: "TENSION_HIT"; points: number; labels: string[] }
  | { type: "TENSION_DECAY"; seconds: number }
  | { type: "STAT"; entry: StatEntry; outcome: "shown" | "silent" | "invalid" | null }
  | { type: "RESET_STATS" }
  | { type: "CUSTOMER"; patch: Partial<State["customer"]> };

let seq = 0;
export const uid = (p: string) => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

function applyTension(t: State["tension"], score: number, labels?: string[]): State["tension"] {
  const s = Math.max(0, Math.min(100, score));
  const alert = t.alert ? s > TENSION_OFF : s >= TENSION_ON;
  return { score: s, alert, labels: alert ? (labels ?? t.labels) : labels ?? (s < TENSION_OFF ? [] : t.labels) };
}

function reducer(state: State, a: Action): State {
  switch (a.type) {
    case "SET":
      return { ...state, ...a.patch };
    case "START_CALL":
      return {
        ...state,
        call: { status: "active", startedAt: Date.now(), endedAt: null },
        transcript: [],
        interim: null,
        suggestions: [],
        procedure: null,
        tension: { score: 0, alert: false, labels: [] },
        lastError: null,
      };
    case "END_CALL":
      return { ...state, call: { ...state.call, status: "ended", endedAt: Date.now() }, interim: null, customer: { thinking: false, speaking: false, mood: state.customer.mood } };
    case "RESET_CALL":
      return {
        ...initialState,
        scenarioId: state.scenarioId,
        mode: state.mode,
        smart: state.smart,
        stats: state.stats,
        counters: state.counters,
      };
    case "ADD_UTTERANCE": {
      const text = a.text.trim();
      if (!text) return state;
      return { ...state, interim: null, transcript: [...state.transcript, { id: uid("u"), speaker: a.speaker, text, ts: Date.now() }] };
    }
    case "INTERIM":
      return { ...state, interim: a.value };
    case "NAVIGATE":
      return { ...state, location: { ...state.location, ...a.patch } };
    case "PLATFORM_ACTION":
      return { ...state, location: { ...state.location, actions: [...state.location.actions, a.label].slice(-15) } };
    case "VERIFY":
      return state.verified.includes(a.clientId)
        ? state
        : {
            ...state,
            verified: [...state.verified, a.clientId],
            location: { ...state.location, actions: [...state.location.actions, "אימות זהות אושר במערכת"].slice(-15) },
          };
    case "ADD_SUGGESTION":
      return { ...state, suggestions: [...state.suggestions, a.suggestion].slice(-30) };
    case "DISMISS":
      return {
        ...state,
        suggestions: state.suggestions.map((s) => (s.id === a.id ? { ...s, dismissed: true } : s)),
        counters: { ...state.counters, dismissed: state.counters.dismissed + 1 },
      };
    case "PROCEDURE": {
      if (!a.id) return state;
      const prev = state.procedure?.id === a.id ? state.procedure.completed : [];
      const completed = Array.from(new Set([...prev, ...a.completed])).sort((x, y) => x - y);
      return { ...state, procedure: { id: a.id, completed } };
    }
    case "ADD_TASKS": {
      const existing = new Set(state.tasks.map((t) => t.text.trim()));
      const fresh = a.tasks.filter((t) => !existing.has(t.text.trim()));
      return fresh.length ? { ...state, tasks: [...fresh, ...state.tasks] } : state;
    }
    case "TOGGLE_TASK":
      return { ...state, tasks: state.tasks.map((t) => (t.id === a.id ? { ...t, status: t.status === "בוצעה" ? "פתוחה" : "בוצעה" } : t)) };
    case "TENSION_HIT":
      return { ...state, tension: applyTension(state.tension, state.tension.score + a.points, a.labels.length ? a.labels : undefined) };
    case "TENSION_DECAY":
      if (state.tension.score === 0) return state;
      return { ...state, tension: applyTension(state.tension, decay(state.tension.score, a.seconds)) };
    case "STAT": {
      const c = { ...state.counters };
      if (a.outcome) c[a.outcome] += 1;
      return { ...state, stats: [...state.stats, a.entry].slice(-200), counters: c };
    }
    case "RESET_STATS":
      return { ...state, stats: [], counters: { shown: 0, silent: 0, dismissed: 0, invalid: 0 } };
    case "CUSTOMER":
      return { ...state, customer: { ...state.customer, ...a.patch } };
    default:
      return state;
  }
}

const Ctx = createContext<{ state: State; dispatch: React.Dispatch<Action> } | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore hors StoreProvider");
  return v;
}
