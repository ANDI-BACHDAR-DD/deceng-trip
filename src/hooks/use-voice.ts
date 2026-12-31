import { useEffect, useState } from "react";

/** A voice of this device for a language, one that needs no connection if there is one. Null where none exists. */
export function useVoice(tag: string): SpeechSynthesisVoice | null {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  useEffect(() => {
    const speech = window.speechSynthesis;
    if (!speech) return;
    const find = () => {
      const own = speech.getVoices().filter((one) => one.lang.replace("_", "-").toLowerCase().startsWith(tag.slice(0, 2)));
      setVoice(own.sort((a, b) => Number(b.localService) - Number(a.localService) || Number(b.lang === tag) - Number(a.lang === tag))[0] ?? null);
    };
    find();
    speech.addEventListener?.("voiceschanged", find);
    return () => {
      speech.removeEventListener?.("voiceschanged", find);
      speech.cancel();
    };
  }, [tag]);
  return voice;
}
export function speak(text: string, voice: SpeechSynthesisVoice): void {
  const speech = window.speechSynthesis;
  speech.cancel();
  const said = new SpeechSynthesisUtterance(text);
  said.voice = voice;
  said.lang = voice.lang;
  said.rate = 0.85;
  speech.speak(said);
}
