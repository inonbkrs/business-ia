export type Speaker = "client" | "agent";
export type CallMode = "simulated" | "free";

export interface Utterance {
  id: string;
  speaker: Speaker;
  text: string;
  ts: number; // moment où la phrase est devenue finale
}

export interface Client {
  id: string;
  name: string;
  tz: string;
  birth_date: string;
  phone: string;
  email: string;
  address: string;
  call_history: { date: string; topic: string; agent: string; summary: string }[];
}

export interface Policy {
  id: string;
  client_id: string;
  type: string;
  name: string;
  monthly_premium: number;
  insured_amount: number;
  start_date: string;
  status: string;
  beneficiaries: { name: string; relation: string; percent: number }[];
  premium_history: { date: string; amount: number }[];
  note?: string;
  coverage?: string;
  accumulated_balance?: number;
  track?: string;
}

export interface Claim {
  id: string;
  client_id: string;
  policy_id: string;
  type: string;
  submitted: string;
  amount: number;
  status: string;
  missing_documents: string[];
  received_documents: string[];
  sla_days: number;
  notes: string;
}

export interface FormDef {
  id: string;
  name: string;
  applies_to: string[];
  fields: string[];
  notes: string;
}

export interface Task {
  id: string;
  text: string;
  client_id: string | null;
  due: string | null;
  status: string;
  source: "ידני" | "קופיילוט";
  created_by?: string;
}

export interface Scenario {
  id: string;
  title: string;
  client_id: string;
  persona: string;
  problem: string;
  starting_mood: "calm" | "annoyed" | "angry";
  opening: string;
  calms_down_if: string[];
  gets_angry_if: string[];
  known_details: Record<string, unknown>;
}

export type Screen = "search" | "client" | "policy" | "claim" | "form" | "tasks";
export type ClientTab = "details" | "policies" | "claims" | "forms" | "history";

/** « Où est le conseiller » – publié en continu par la fausse plateforme. */
export interface PlatformLocation {
  screen: Screen;
  clientTab: ClientTab;
  clientId: string | null;
  policyId: string | null;
  claimId: string | null;
  formId: string | null;
  /** Dernières actions faites par le conseiller dans la plateforme (ex. « הצעות שימור נפתחו »). */
  actions: string[];
}

export type SuggestionType = "step" | "where" | "tip" | "warning";

export interface CopilotOutput {
  show: boolean;
  type: SuggestionType | "none";
  title: string;
  message: string;
  go_to: string | null;
  procedure_id: string | null;
  completed_steps: number[];
  tasks: { text: string; client_id: string | null; due: string | null }[];
}

export interface Suggestion {
  id: string;
  type: SuggestionType | "tension";
  title: string;
  message: string;
  go_to: string | null;
  ts: number;
  latencyMs?: number;
  dismissed?: boolean;
}

export interface UsageStat {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costUsd: number;
  model: string;
}

export interface StatEntry extends UsageStat {
  id: string;
  ts: number;
  kind: "copilot" | "customer";
  latencyMs: number; // fin de phrase → affichage (copilot) / fin de phrase → réponse (client)
  apiMs: number;
  shown: boolean;
}
