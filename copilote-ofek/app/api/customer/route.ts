import { NextResponse } from "next/server";
import { callJson, MODEL_FAST } from "@/lib/server/claude";
import { clients, loadScenarios, policies } from "@/lib/server/data";
import { CUSTOMER_SCHEMA, customerSystem } from "@/lib/prompts/customer";
import type { Speaker } from "@/lib/types";

export const runtime = "nodejs";

interface Body {
  scenarioId: string;
  transcript: { speaker: Speaker; text: string }[];
  event?: string; // ex. « הנציג שותק כבר 20 שניות »
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY manquante dans .env.local" }, { status: 500 });
  }
  const body = (await req.json()) as Body;
  const scenario = loadScenarios().find((s) => s.id === body.scenarioId);
  if (!scenario) return NextResponse.json({ error: "scénario inconnu" }, { status: 400 });

  const client = clients.find((c) => c.id === scenario.client_id);
  const convo = body.transcript
    .slice(-20)
    .map((u) => `${u.speaker === "client" ? "אתה (הלקוח)" : "נציג"}: ${u.text}`)
    .join("\n");

  try {
    const { data, usage, apiMs } = await callJson<{ say: string; mood: string; end_call: boolean }>({
      model: MODEL_FAST,
      system: [
        {
          type: "text",
          text: customerSystem(scenario, client, policies.filter((p) => p.client_id === scenario.client_id)),
          cache_control: { type: "ephemeral" },
        },
      ],
      userText: `השיחה עד עכשיו:\n${convo}${body.event ? `\n[אירוע] ${body.event}` : ""}\n\nמה אתה (הלקוח) אומר עכשיו?`,
      schema: CUSTOMER_SCHEMA as unknown as Record<string, unknown>,
      maxTokens: 300,
    });
    return NextResponse.json({ reply: data && data.say?.trim() ? data : null, usage, apiMs });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
