// Journal d'événements côté serveur, lu par le panneau diagnostic (rien n'échoue en silence).
export interface ServerEvent {
  id: number;
  ts: number;
  level: "info" | "warn" | "error";
  source: "config" | "token" | "twiml" | "twilio";
  message: string;
}

const events: ServerEvent[] = [];
let seq = 0;

export function logEvent(level: ServerEvent["level"], source: ServerEvent["source"], message: string) {
  const e = { id: ++seq, ts: Date.now(), level, source, message };
  events.push(e);
  if (events.length > 200) events.shift();
  const tag = level === "error" ? "✗" : level === "warn" ? "!" : "·";
  console.log(`${tag} [${source}] ${message}`);
}

export const eventsSince = (id: number) => events.filter((e) => e.id > id);
