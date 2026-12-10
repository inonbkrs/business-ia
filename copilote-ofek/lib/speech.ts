"use client";
// Web Speech API de Chrome : reconnaissance (he-IL) + synthèse vocale.
import { useCallback, useEffect, useRef, useState } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Rec = any;

export function useSpeechRecognition(opts: { onFinal: (text: string) => void; onInterim: (text: string) => void }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<Rec | null>(null);
  const wantRef = useRef(false); // l'utilisateur veut écouter → relance automatique
  const cbRef = useRef(opts);
  cbRef.current = opts;

  useEffect(() => {
    const W = window as any;
    const SR = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!SR) return;
    setSupported(true);
    const rec: Rec = new SR();
    rec.lang = "he-IL";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e: any) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) cbRef.current.onFinal(r[0].transcript);
        else interim += r[0].transcript;
      }
      cbRef.current.onInterim(interim);
    };
    rec.onerror = (e: any) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      setError(e.error === "not-allowed" ? "המיקרופון חסום – אשר גישה בדפדפן" : `שגיאת זיהוי דיבור: ${e.error}`);
      if (e.error === "not-allowed" || e.error === "service-not-allowed") wantRef.current = false;
    };
    rec.onstart = () => setListening(true);
    rec.onend = () => {
      setListening(false);
      // Chrome s'arrête tout seul après un silence → on relance.
      if (wantRef.current) setTimeout(() => { try { rec.start(); } catch {} }, 150);
    };
    recRef.current = rec;
    return () => { wantRef.current = false; try { rec.abort(); } catch {} };
  }, []);

  const start = useCallback(() => {
    wantRef.current = true;
    setError(null);
    try { recRef.current?.start(); } catch {}
  }, []);
  const stop = useCallback(() => {
    wantRef.current = false;
    try { recRef.current?.stop(); } catch {}
    cbRef.current.onInterim("");
  }, []);

  return { supported, listening, error, start, stop };
}

export function hebrewVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang?.toLowerCase().startsWith("he")) ?? voices.find((v) => v.lang?.toLowerCase().startsWith("iw")) ?? null;
}

/** Lit le texte avec une voix he-IL si disponible. Résout quand la lecture est finie (ou immédiatement sans voix). */
export function speakHebrew(text: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return resolve(false);
    const voice = hebrewVoice();
    if (!voice) return resolve(false);
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 1.05;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  });
}
