import express, { type Request, type Response, type NextFunction } from "express";
import twilio from "twilio";
import { configProblems, env, normalizeNumber } from "./config.js";
import { eventsSince, logEvent } from "./events.js";

const app = express();
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// ---------------------------------------------------------------------------
// Sécurité : le jeton d'appel ne doit être donné qu'au panneau local,
// jamais à quelqu'un qui passerait par l'adresse ngrok publique.
function localOnly(req: Request, res: Response, next: NextFunction) {
  const host = (req.headers.host ?? "").split(":")[0];
  if (["localhost", "127.0.0.1"].includes(host) && !req.headers["x-forwarded-for"]) return next();
  logEvent("warn", "token", `Requête refusée depuis l'extérieur (host=${host})`);
  res.status(403).json({ error: "Accès local uniquement" });
}

// Vérifie que les webhooks viennent vraiment de Twilio (si TWILIO_AUTH_TOKEN est fourni).
function fromTwilio(req: Request, res: Response, next: NextFunction) {
  if (!env.authToken) return next();
  const signature = req.header("X-Twilio-Signature") ?? "";
  const url = `${env.publicUrl}${req.originalUrl}`;
  if (twilio.validateRequest(env.authToken, signature, url, req.body ?? {})) return next();
  logEvent("error", "twiml", `Signature Twilio invalide sur ${req.originalUrl} – vérifie PUBLIC_URL et TWILIO_AUTH_TOKEN`);
  res.status(403).send("Signature invalide");
}

// ---------------------------------------------------------------------------
// Panneau → serveur

app.get("/api/config", localOnly, (_req, res) => {
  res.json({
    problems: configProblems(),
    publicUrl: env.publicUrl,
    callerId: env.callerId,
    allowedPrefixes: env.allowedPrefixes,
    signatureCheck: !!env.authToken,
  });
});

app.get("/api/token", localOnly, (_req, res) => {
  const problems = configProblems();
  if (problems.length) {
    logEvent("error", "token", `Jeton impossible : ${problems.join(" ; ")}`);
    return res.status(500).json({ error: problems.join(" ; ") });
  }
  const { AccessToken } = twilio.jwt;
  const token = new AccessToken(env.accountSid, env.apiKey, env.apiSecret, { identity: "conseiller", ttl: 3600 });
  token.addGrant(new AccessToken.VoiceGrant({ outgoingApplicationSid: env.twimlAppSid, incomingAllow: false }));
  logEvent("info", "token", "Jeton d'accès Twilio créé (valable 1 h)");
  res.json({ token: token.toJwt(), identity: "conseiller" });
});

app.get("/api/events", localOnly, (req, res) => {
  res.json({ events: eventsSince(Number(req.query.since ?? 0)) });
});

// ---------------------------------------------------------------------------
// Twilio → serveur (passe par ngrok)

// Appelé par Twilio quand le navigateur lance un appel (TwiML App → Voice Request URL).
app.post("/twiml/voice", fromTwilio, (req, res) => {
  const vr = new twilio.twiml.VoiceResponse();
  const to = normalizeNumber(String(req.body.To ?? ""));
  logEvent("info", "twiml", `Twilio demande quoi faire de l'appel ${req.body.CallSid ?? ""} → numéro demandé : ${req.body.To ?? "(vide)"}`);

  if (!to) {
    logEvent("error", "twiml", `Numéro invalide : "${req.body.To ?? ""}"`);
    vr.say({ language: "he-IL" }, "המספר אינו תקין");
  } else if (!env.allowedPrefixes.some((p) => to.startsWith(p))) {
    logEvent("error", "twiml", `Numéro ${to} refusé : hors ALLOWED_PREFIXES (${env.allowedPrefixes.join(", ")})`);
    vr.say({ language: "he-IL" }, "אין הרשאה להתקשר למספר זה");
  } else {
    // Phase 2 ajoutera ici <Start><Stream track="both_tracks"> pour recevoir l'audio.
    const dial = vr.dial({
      callerId: env.callerId,
      answerOnBridge: true, // le navigateur ne passe « connecté » que quand le client décroche
      timeout: 30,
      action: "/twiml/dial-done",
      method: "POST",
    });
    dial.number(to);
    logEvent("info", "twiml", `Composition de ${to} depuis ${env.callerId}`);
  }
  res.type("text/xml").send(vr.toString());
});

const DIAL_STATUS: Record<string, string> = {
  completed: "appel terminé normalement",
  answered: "appel terminé normalement",
  busy: "le client est occupé",
  "no-answer": "le client n'a pas répondu",
  failed: "échec – vérifie les « Geo Permissions » (Israël) et, en compte d'essai, que le numéro est vérifié",
  canceled: "appel annulé avant la réponse",
};

// Appelé par Twilio quand la partie <Dial> se termine : explique pourquoi.
app.post("/twiml/dial-done", fromTwilio, (req, res) => {
  const status = String(req.body.DialCallStatus ?? "inconnu");
  const dur = req.body.DialCallDuration ? ` (${req.body.DialCallDuration} s)` : "";
  const level = ["completed", "answered", "canceled"].includes(status) ? "info" : "error";
  logEvent(level, "twilio", `Fin du côté client : ${status} – ${DIAL_STATUS[status] ?? "voir console Twilio > Monitor > Logs"}${dur}`);
  res.type("text/xml").send(new twilio.twiml.VoiceResponse().toString());
});

app.get("/health", (_req, res) => res.json({ ok: true }));

app.listen(env.port, () => {
  console.log(`\nServeur copilote sur http://localhost:${env.port}`);
  const problems = configProblems();
  if (problems.length) problems.forEach((p) => logEvent("warn", "config", p));
  else logEvent("info", "config", `Configuration OK · webhook attendu : ${env.publicUrl}/twiml/voice`);
});
