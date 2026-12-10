"use client";
import { useCallback, useEffect, useRef } from "react";
import { useStore } from "@/lib/store";
import { useSpeechRecognition } from "@/lib/speech";
import { useCallEngine } from "./useCallEngine";
import CallBar from "./CallBar";
import Platform from "./platform/Platform";
import CopilotPanel from "./CopilotPanel";
import Transcript from "./Transcript";

export default function Workspace() {
  const { state, dispatch } = useStore();
  const stateRef = useRef(state);
  stateRef.current = state;
  const micOn = useRef(false); // l'utilisateur a activé le micro

  // Mode client simulé : le micro = conseiller. Mode micro libre : selon le bouton « qui parle ».
  const speakerNow = () => (stateRef.current.mode === "simulated" ? "agent" : stateRef.current.freeSpeaker);

  const speech = useSpeechRecognition({
    onFinal: (text) => dispatch({ type: "ADD_UTTERANCE", speaker: speakerNow(), text }),
    onInterim: (text) => dispatch({ type: "INTERIM", value: text ? { speaker: speakerNow(), text } : null }),
  });
  const speechRef = useRef(speech);
  speechRef.current = speech;

  const pauseMic = useCallback(() => { if (micOn.current) speechRef.current.stop(); }, []);
  const resumeMic = useCallback(() => { if (micOn.current) speechRef.current.start(); }, []);
  const engine = useCallEngine({ pauseMic, resumeMic });

  const toggleMic = useCallback(() => {
    if (micOn.current) { micOn.current = false; speech.stop(); }
    else { micOn.current = true; speech.start(); }
  }, [speech]);

  const start = () => {
    engine.startCall();
    if (speech.supported && !micOn.current) { micOn.current = true; speech.start(); }
  };
  const end = () => {
    micOn.current = false;
    speech.stop();
    engine.endCall();
  };
  const reset = () => {
    micOn.current = false;
    speech.stop();
    engine.resetCall();
  };

  // Fin d'appel déclenchée par le client simulé → couper le micro.
  useEffect(() => {
    if (state.call.status === "ended" && micOn.current) { micOn.current = false; speech.stop(); }
  }, [state.call.status, speech]);

  // Raccourci clavier (micro libre) : F2 = changer qui parle.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        const s = stateRef.current;
        if (s.mode === "free") dispatch({ type: "SET", patch: { freeSpeaker: s.freeSpeaker === "client" ? "agent" : "client" } });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch]);

  return (
    <div className="flex h-screen flex-col">
      <div className="bg-amber-100 py-0.5 text-center text-xs text-amber-900">דמו · כל הנתונים בדויים</div>
      <CallBar
        onStart={start}
        onEnd={end}
        onReset={reset}
        mic={{ supported: speech.supported, listening: speech.listening, error: speech.error, on: micOn.current, toggle: toggleMic }}
      />
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_380px] gap-3 p-3">
        <Platform />
        <CopilotPanel />
      </div>
      <Transcript onSend={engine.addUtterance} />
    </div>
  );
}
