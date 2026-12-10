// Appel depuis le navigateur avec le Twilio Voice JavaScript SDK.
import { useCallback, useEffect, useRef, useState } from "react";
import { Call, Device } from "@twilio/voice-sdk";
import { diag } from "./diag";

export type DeviceState = "init" | "no-config" | "ready" | "error";
export type CallState = "idle" | "connecting" | "ringing" | "open" | "reconnecting" | "ended";

export function useTwilioCall() {
  const [deviceState, setDeviceState] = useState<DeviceState>("init");
  const [callState, setCallState] = useState<CallState>("idle");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const deviceRef = useRef<Device | null>(null);
  const callRef = useRef<Call | null>(null);

  const fetchToken = useCallback(async () => {
    const r = await fetch("/api/token");
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `jeton refusé (HTTP ${r.status})`);
    return j.token as string;
  }, []);

  // Création de l'appareil Twilio au chargement.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await fetchToken();
        if (cancelled) return;
        const device = new Device(token, {
          logLevel: 1,
          codecPreferences: [Call.Codec.Opus, Call.Codec.PCMU],
          closeProtection: "Un appel est en cours. Quitter la page va raccrocher.",
        });
        device.on("error", (e: { code?: number; message?: string }) => {
          diag("error", "twilio", `Erreur appareil ${e.code ?? ""} : ${e.message ?? e}`);
        });
        device.on("tokenWillExpire", async () => {
          try {
            device.updateToken(await fetchToken());
            diag("info", "twilio", "Jeton renouvelé");
          } catch (e) {
            diag("error", "twilio", `Renouvellement du jeton impossible : ${(e as Error).message}`);
          }
        });
        deviceRef.current = device;
        setDeviceState("ready");
        diag("info", "twilio", "Appareil Twilio prêt (jeton reçu)");
      } catch (e) {
        if (cancelled) return;
        setDeviceState("no-config");
        diag("error", "twilio", `Impossible de préparer l'appel : ${(e as Error).message}`);
      }
    })();
    return () => {
      cancelled = true;
      deviceRef.current?.destroy();
      deviceRef.current = null;
    };
  }, [fetchToken]);

  const call = useCallback(async (to: string) => {
    const device = deviceRef.current;
    if (!device) return diag("error", "twilio", "Appareil Twilio pas prêt – voir les erreurs ci-dessus");
    try {
      setCallState("connecting");
      setMuted(false);
      diag("info", "twilio", `Appel vers ${to}…`);
      const c = await device.connect({ params: { To: to } });
      callRef.current = c;
      c.on("ringing", () => { setCallState("ringing"); diag("info", "twilio", "Ça sonne chez le client"); });
      c.on("accept", () => { setCallState("open"); setStartedAt(Date.now()); diag("info", "twilio", "Le client a décroché – audio connecté"); });
      c.on("reconnecting", (e: { message?: string }) => { setCallState("reconnecting"); diag("warn", "twilio", `Connexion instable, reconnexion… ${e?.message ?? ""}`); });
      c.on("reconnected", () => { setCallState("open"); diag("info", "twilio", "Reconnecté"); });
      c.on("mute", (m: boolean) => setMuted(m));
      c.on("warning", (name: string) => diag("warn", "twilio", `Qualité audio : ${name}`));
      const end = (why: string) => () => { setCallState("ended"); callRef.current = null; diag("info", "twilio", why); };
      c.on("disconnect", end("Appel terminé"));
      c.on("cancel", end("Appel annulé"));
      c.on("reject", end("Appel refusé"));
      c.on("error", (e: { code?: number; message?: string }) => {
        diag("error", "twilio", `Erreur d'appel ${e.code ?? ""} : ${e.message ?? e}`);
      });
    } catch (e) {
      setCallState("ended");
      const msg = (e as Error).message ?? String(e);
      diag("error", "twilio", /permission|NotAllowed/i.test(msg) ? "Micro refusé : autorise le micro dans Chrome (icône à gauche de l'adresse)" : `Appel impossible : ${msg}`);
    }
  }, []);

  const hangup = useCallback(() => {
    callRef.current?.disconnect();
    deviceRef.current?.disconnectAll();
  }, []);

  const toggleMute = useCallback(() => {
    const c = callRef.current;
    if (c) c.mute(!c.isMuted());
  }, []);

  return { deviceState, callState, startedAt, muted, call, hangup, toggleMute };
}
