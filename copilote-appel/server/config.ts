import "dotenv/config";

const REQUIRED_PHASE1 = [
  "TWILIO_ACCOUNT_SID",
  "TWILIO_API_KEY",
  "TWILIO_API_SECRET",
  "TWILIO_TWIML_APP_SID",
  "TWILIO_CALLER_ID",
  "PUBLIC_URL",
] as const;

export const env = {
  port: Number(process.env.PORT || 3001),
  accountSid: process.env.TWILIO_ACCOUNT_SID?.trim() ?? "",
  apiKey: process.env.TWILIO_API_KEY?.trim() ?? "",
  apiSecret: process.env.TWILIO_API_SECRET?.trim() ?? "",
  twimlAppSid: process.env.TWILIO_TWIML_APP_SID?.trim() ?? "",
  callerId: process.env.TWILIO_CALLER_ID?.trim() ?? "",
  authToken: process.env.TWILIO_AUTH_TOKEN?.trim() ?? "",
  publicUrl: (process.env.PUBLIC_URL?.trim() ?? "").replace(/\/+$/, ""),
  allowedPrefixes: (process.env.ALLOWED_PREFIXES || "+972")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
};

/** Problèmes de configuration, en clair, pour le panneau diagnostic. */
export function configProblems(): string[] {
  const p: string[] = [];
  for (const k of REQUIRED_PHASE1) if (!process.env[k]?.trim()) p.push(`${k} manquant dans .env`);
  if (env.accountSid && !env.accountSid.startsWith("AC")) p.push("TWILIO_ACCOUNT_SID doit commencer par AC");
  if (env.apiKey && !env.apiKey.startsWith("SK")) p.push("TWILIO_API_KEY doit commencer par SK (clé API, pas l'Account SID)");
  if (env.twimlAppSid && !env.twimlAppSid.startsWith("AP")) p.push("TWILIO_TWIML_APP_SID doit commencer par AP");
  if (env.callerId && !/^\+\d{8,15}$/.test(env.callerId)) p.push("TWILIO_CALLER_ID doit être au format +XXXXXXXXXX");
  if (env.publicUrl && !/^https:\/\//.test(env.publicUrl)) p.push("PUBLIC_URL doit commencer par https://");
  return p;
}

/** 050-123-4567 → +972501234567. Renvoie null si invalide. */
export function normalizeNumber(raw: string): string | null {
  // Un « + » mal encodé arrive parfois comme un espace.
  const s = raw.replace(/^ (?=\d)/, "+").trim();
  const digits = s.replace(/\D/g, "");
  if (!digits) return null;
  let e164: string;
  if (s.startsWith("+")) e164 = `+${digits}`;
  else if (digits.startsWith("00")) e164 = `+${digits.slice(2)}`;
  else if (digits.startsWith("972")) e164 = `+${digits}`;
  else if (digits.startsWith("0")) e164 = `+972${digits.slice(1)}`;
  else return null;
  return /^\+\d{8,15}$/.test(e164) ? e164 : null;
}
