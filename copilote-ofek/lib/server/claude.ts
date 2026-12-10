import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { estimateCostUsd } from "@/lib/pricing";
import type { UsageStat } from "@/lib/types";

// La clé est lue ici, côté serveur uniquement (ANTHROPIC_API_KEY dans .env.local).
let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

export const MODEL_FAST = process.env.COPILOT_MODEL_FAST || "claude-haiku-5-5";
export const MODEL_SMART = process.env.COPILOT_MODEL_SMART || "claude-sonnet-5-5";
type Effort = "low" | "medium" | "high";
const EFFORT = (["low", "medium", "high"].includes(process.env.COPILOT_EFFORT ?? "") ? process.env.COPILOT_EFFORT : "low") as Effort;

export interface JsonCallResult<T> {
  data: T | null; // null si JSON invalide / refus → on ignore silencieusement
  usage: UsageStat;
  apiMs: number;
}

/**
 * Appel Claude avec sortie JSON stricte (structured outputs).
 * `system` : blocs stables (le dernier porte cache_control) ; `userText` : partie variable.
 */
export async function callJson<T>(opts: {
  model: string;
  system: Anthropic.TextBlockParam[];
  userText: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
}): Promise<JsonCallResult<T>> {
  const t0 = Date.now();
  const base = {
    model: opts.model,
    max_tokens: opts.maxTokens ?? 800,
    system: opts.system,
    messages: [{ role: "user" as const, content: opts.userText }],
  };

  let msg: { content: Array<{ type: string; text?: string }>; stop_reason: string | null; usage: Anthropic.Usage; model: string };

  if (opts.model.startsWith("claude-haiku")) {
    // Voie rapide : pas de réflexion (latence), effort bas.
    msg = await getClient().messages.create({
      ...base,
      thinking: { type: "disabled" },
      output_config: { effort: EFFORT, format: { type: "json_schema", schema: opts.schema } },
    });
  } else {
    // Modèle « smart » (Sonnet 5.5 / Opus 5.5) : repli serveur automatique en cas de refus.
    const isSonnet = opts.model.startsWith("claude-sonnet");
    msg = (await getClient().beta.messages.create({
      ...base,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      ...(isSonnet ? { thinking: { type: "between_tools" as const } } : {}),
      output_config: { effort: "low", format: { type: "json_schema", schema: opts.schema } },
    })) as unknown as typeof msg;
  }

  const apiMs = Date.now() - t0;
  const u = msg.usage;
  const usageBase = {
    inputTokens: u.input_tokens ?? 0,
    outputTokens: u.output_tokens ?? 0,
    cacheReadTokens: u.cache_read_input_tokens ?? 0,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
    model: msg.model || opts.model,
  };
  const usage: UsageStat = { ...usageBase, costUsd: estimateCostUsd(usageBase.model, usageBase) };

  if (msg.stop_reason === "refusal") return { data: null, usage, apiMs };
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
  try {
    return { data: JSON.parse(text) as T, usage, apiMs };
  } catch {
    return { data: null, usage, apiMs };
  }
}
