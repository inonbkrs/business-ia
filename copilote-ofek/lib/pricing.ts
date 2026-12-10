// Prix en $ par million de tokens. Facile à modifier : vérifie sur https://www.anthropic.com/pricing
// cacheWrite = écriture cache 5 min (1,25 × input) ; cacheRead = lecture cache (0,1 × input).
export const PRICES_PER_MTOK: Record<string, { input: number; output: number; cacheWrite: number; cacheRead: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheWrite: 0.125, cacheRead: 0.01 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.1 },
  "claude-opus-5-5": { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 },
};

export function estimateCostUsd(
  model: string,
  u: { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number },
): number {
  const p = PRICES_PER_MTOK[model] ?? Object.entries(PRICES_PER_MTOK).find(([k]) => model.startsWith(k))?.[1];
  if (!p) return 0;
  return (
    (u.inputTokens * p.input + u.outputTokens * p.output + u.cacheReadTokens * p.cacheRead + u.cacheWriteTokens * p.cacheWrite) /
    1_000_000
  );
}
