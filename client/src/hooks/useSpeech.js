import { useCallback, useRef, useState } from 'react';
import api from '../lib/api.js';
import { getLanguage } from '../i18n/index.js';

/**
 * Spoken responses.
 *
 * Primary path: server-side TTS (Sarvam Bulbul / Google Cloud TTS).
 * Fallback path: the browser Speech Synthesis API when the server has no TTS
 * provider configured or synthesis fails - so the assistant is always audible.
 */
export function useSpeech() {
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef(null);
  const lastRef = useRef(null);
  const urlRef = useRef(null);
  // Monotonic token: each speak() takes a token; stop()/a new speak() bump it,
  // so an in-flight speak() can detect it was superseded and stop playing.
  const tokenRef = useRef(0);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setSpeaking(false);
  }, []);

  const stop = useCallback(() => {
    // Invalidate any speak() that is still awaiting its API call or playback
    // promise, so it cannot start/resume TTS after the user interrupted.
    tokenRef.current += 1;
    stopAudio();
  }, [stopAudio]);

  const browserSpeak = useCallback((text, langCode) => {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !window.speechSynthesis) return resolve(false);
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const bcp = getLanguage(langCode).bcp;
      utter.lang = bcp;
      const voices = synth.getVoices();
      const match = voices.find((v) => v.lang === bcp) || voices.find((v) => v.lang?.startsWith(bcp.slice(0, 2)));
      if (match) utter.voice = match;
      utter.rate = 0.95;
      utter.onend = () => { setSpeaking(false); resolve(true); };
      utter.onerror = () => { setSpeaking(false); resolve(false); };
      setSpeaking(true);
      synth.speak(utter);
      return undefined;
    });
  }, []);

  const playFromBase64 = useCallback((base64, mimeType) => {
    return new Promise((resolve) => {
      try {
        const bytes = atob(base64);
        const buf = new Uint8Array(bytes.length);
        for (let i = 0; i < bytes.length; i += 1) buf[i] = bytes.charCodeAt(i);
        const blob = new Blob([buf], { type: mimeType || 'audio/wav' });
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => { setSpeaking(false); resolve(true); };
        audio.onerror = () => { setSpeaking(false); resolve(false); };
        setSpeaking(true);
        audio.play().catch(() => { setSpeaking(false); resolve(false); });
      } catch {
        setSpeaking(false);
        resolve(false);
      }
      return undefined;
    });
  }, []);

  const speak = useCallback(async (text, langCode = 'hi') => {
    if (!text || muted) return;
    const token = ++tokenRef.current; // take ownership of the current token
    lastRef.current = { text, langCode };
    stopAudio();
    try {
      const res = await api.speak(text, langCode);
      if (token !== tokenRef.current) return; // superseded by stop() or a newer speak()
      if (res?.provider === 'browser' || res?.fallbackReason || !res?.audioBase64) {
        await browserSpeak(text, langCode);
        return;
      }
      const ok = await playFromBase64(res.audioBase64, res.mimeType);
      if (token !== tokenRef.current) return;
      if (!ok) await browserSpeak(text, langCode);
    } catch {
      if (token !== tokenRef.current) return;
      await browserSpeak(text, langCode);
    }
  }, [muted, stopAudio, browserSpeak, playFromBase64]);

  const replay = useCallback(() => {
    if (!lastRef.current) return;
    speak(lastRef.current.text, lastRef.current.langCode);
  }, [speak]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      if (!m) stop();
      return !m;
    });
  }, [stop]);

  return { speak, replay, stop, speaking, muted, toggleMute };
}

export default useSpeech;
