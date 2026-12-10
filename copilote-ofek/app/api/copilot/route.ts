import { NextResponse } from "next/server";
import { callJson, MODEL_FAST, MODEL_SMART } from "@/lib/server/claude";
import { claims, clients, forms, loadGuide, policies } from "@/lib/server/data";
import { COPILOT_SCHEMA, COPILOT_SYSTEM } from "@/lib/prompts/copilot";
import { PROCEDURE_IDS } from "@/lib/procedures";
import type { CopilotOutput, PlatformLocation, Speaker } from "@/lib/types";

export const runtime = "nodejs";

interface Body {
  transcript: { speaker: Speaker; text: string }[];
  location: PlatformLocation;
  verifiedClientIds: string[];
  procedure: { id: string; completed: number[] } | null;
  shown: { title: string; message: string }[];
  createdTasks: string[];
  smart?: boolean;
  now: string;
}

const SCREEN: Record<string, string> = {
  search: "חיפוש לקוח",
  client: "כרטיס לקוח",
  policy: "פרטי פוליסה",
  claim: "פרטי תביעה",
  form: "טופס",
  tasks: "משימות",
};
const TAB: Record<string, string> = {
  details: "פרטים ואימות",
  policies: "פוליסות",
  claims: "תביעות",
  forms: "טפסים",
  history: "היסטוריית שיחות",
};

function describeLocation(loc: PlatformLocation, verified: string[]): string {
  const c = clients.find((x) => x.id === loc.clientId);
  const lines: string[] = [];
  let where = SCREEN[loc.screen] ?? loc.screen;
  if (loc.screen === "client") where += ` ← לשונית ${TAB[loc.clientTab]}`;
  if (loc.screen === "policy" && loc.policyId) where += ` (${loc.policyId})`;
  if (loc.screen === "claim" && loc.claimId) where += ` (${loc.claimId})`;
  if (loc.screen === "form" && loc.formId) where += `: ${forms.find((f) => f.id === loc.formId)?.name ?? loc.formId}`;
  lines.push(`מסך נוכחי: ${where}`);
  if (!c) {
    lines.push("לקוח פתוח: אין");
  } else {
    lines.push(`לקוח פתוח: ${c.name} (${c.id}) | זהות אומתה במערכת: ${verified.includes(c.id) ? "כן" : "לא"}`);
    const pols = policies.filter((p) => p.client_id === c.id);
    lines.push(
      "פוליסות הלקוח: " +
        pols.map((p) => `${p.id} ${p.type} ${p.monthly_premium}₪/חודש${p.status !== "פעילה" ? ` [${p.status}]` : ""}`).join(" | "),
    );
    const cl = claims.filter((x) => x.client_id === c.id && !["שולם", "נדחה"].includes(x.status));
    if (cl.length) lines.push("תביעות פתוחות: " + cl.map((x) => `${x.id} ${x.type} [${x.status}]`).join(" | "));
  }
  if (loc.policyId && loc.screen === "policy") {
    const p = policies.find((x) => x.id === loc.policyId);
    if (p) lines.push(`פוליסה פתוחה: ${JSON.stringify(p)}`);
  }
  if (loc.claimId && loc.screen === "claim") {
    const x = claims.find((y) => y.id === loc.claimId);
    if (x) lines.push(`תביעה פתוחה: ${JSON.stringify(x)}`);
  }
  if (loc.actions.length) lines.push(`פעולות אחרונות של הנציג בפלטפורמה: ${loc.actions.slice(-8).join("; ")}`);
  return lines.join("\n");
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY manquante dans .env.local" }, { status: 500 });
  }
  const body = (await req.json()) as Body;
  const model = body.smart ? MODEL_SMART : MODEL_FAST;

  const transcript = body.transcript
    .slice(-12)
    .map((u) => `${u.speaker === "client" ? "לקוח" : "נציג"}: ${u.text}`)
    .join("\n");

  const userText = `<מצב_הפלטפורמה>
${describeLocation(body.location, body.verifiedClientIds)}
</מצב_הפלטפורמה>

<נוהל_נוכחי>
${body.procedure ? `${body.procedure.id} – שלבים שבוצעו: ${body.procedure.completed.join(", ") || "אין"}` : "טרם זוהה"}
</נוהל_נוכחי>

<הצעות_שכבר_הוצגו>
${body.shown.length ? body.shown.map((s) => `- ${s.title}: ${s.message}`).join("\n") : "אין"}
</הצעות_שכבר_הוצגו>

<משימות_שכבר_נוצרו>
${body.createdTasks.length ? body.createdTasks.map((t) => `- ${t}`).join("\n") : "אין"}
</משימות_שכבר_נוצרו>

שעה נוכחית: ${body.now}

<שיחה – 12 המשפטים האחרונים>
${transcript}
</שיחה>

החזר JSON לפי הכללים.`;

  try {
    const { data, usage, apiMs } = await callJson<CopilotOutput>({
      model,
      system: [
        { type: "text", text: COPILOT_SYSTEM },
        // Guide + platform-map : bloc stable, mis en cache (prompt caching).
        { type: "text", text: `<מדריך_פנימי>\n${loadGuide()}\n</מדריך_פנימי>`, cache_control: { type: "ephemeral" } },
      ],
      userText,
      schema: COPILOT_SCHEMA as unknown as Record<string, unknown>,
      maxTokens: 700,
    });
    return NextResponse.json({ output: validate(data), usage, apiMs });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

/** Validation défensive : si invalide → null (le client ignore silencieusement). */
function validate(d: CopilotOutput | null): CopilotOutput | null {
  if (!d || typeof d.show !== "boolean") return null;
  const types = ["step", "where", "tip", "warning", "none"];
  if (!types.includes(d.type)) return null;
  return {
    show: d.show && d.type !== "none" && !!d.message?.trim(),
    type: d.type,
    title: String(d.title ?? "").slice(0, 80),
    message: String(d.message ?? "").slice(0, 300),
    go_to: d.go_to ? String(d.go_to) : null,
    procedure_id: d.procedure_id && PROCEDURE_IDS.includes(d.procedure_id) ? d.procedure_id : null,
    completed_steps: Array.isArray(d.completed_steps) ? d.completed_steps.filter((n) => Number.isInteger(n) && n > 0 && n < 20) : [],
    tasks: Array.isArray(d.tasks) ? d.tasks.filter((t) => t && typeof t.text === "string" && t.text.trim()) : [],
  };
}
