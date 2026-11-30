import { useCallback, useEffect, useRef, useState } from 'react';

const getCtor = () =>
  typeof window !== 'undefined'
    ? (window.SpeechRecognition || window.webkitSpeechRecognition)
    : undefined;

/**
 * Browser Speech Recognition.
 *
 * Automatic fallback used only when the Wispr Flow Voice Interface API is not
 * available on the server. It produces a final transcript client-side which is
 * then sent to the backend AI agent — exactly like the Wispr Flow path.
 */
export default function useSpeechRecognition() {
  const [supported] = useState(() => Boolean(getCtor()));
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');

  const recRef = useRef(null);
  const finalRef = useRef('');
  const interimRef = useRef('');
  const abortedRef = useRef(false);
  const erroredRef = useRef(false);
  const cbRef = useRef({});
  const silenceRef = useRef(null);
  const endTimerRef = useRef(null);
  const finalizedRef = useRef(false);

  // Best transcript captured so far: confirmed finals plus the current interim.
  // Many browsers (notably Safari) deliver only interim results and can fire
  // "end" without ever marking a result final, so falling back to the interim
  // text prevents the user's speech from being silently discarded.
  const bestText = () => `${finalRef.current}${interimRef.current}`.trim();

  const clearTimer = (ref) => {
    if (ref.current) {
      clearTimeout(ref.current);
      ref.current = null;
    }
  };

  // Commit the captured text exactly once, whether triggered by a final result
  // or by the recognition ending. A short grace period after "end" lets late
  // final results (which Chrome sometimes emits after onend) still be used.
  const finalize = useCallback(() => {
    if (finalizedRef.current) return;
    finalizedRef.current = true;
    clearTimer(endTimerRef);
    clearTimer(silenceRef);
    setListening(false);
    setInterim('');
    if (abortedRef.current || erroredRef.current) return;
    cbRef.current.onFinal?.(bestText());
  }, []);

  const start = useCallback((lang, callbacks = {}) => {
    const Ctor = getCtor();
    if (!Ctor) return false;
    try { recRef.current?.abort(); } catch { /* ignore */ }
    clearTimer(silenceRef);
    clearTimer(endTimerRef);

    cbRef.current = callbacks;
    finalRef.current = '';
    interimRef.current = '';
    abortedRef.current = false;
    erroredRef.current = false;
    finalizedRef.current = false;
    setInterim('');

    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      let interimText = '';
      let gotFinal = false;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const alt = res[0];
        if (!alt) continue;
        if (res.isFinal) { finalRef.current += alt.transcript; gotFinal = true; }
        else interimText += alt.transcript;
      }
      interimRef.current = interimText;
      const next = bestText();
      if (next) setInterim(next);

      // A confirmed final result means we can commit immediately instead of
      // waiting for onend (which some browsers fire out of order).
      if (gotFinal) {
        finalize();
        return;
      }

      // Safety net: if the browser does not auto-end after the speaker stops
      // (observed in some Chrome builds), stop ourselves once speech settles so
      // the captured answer is always committed and a reply is fetched.
      if (next) {
        clearTimer(silenceRef);
        silenceRef.current = setTimeout(() => {
          try { rec.stop(); } catch { /* ignore */ }
        }, 1500);
      }
    };

    rec.onerror = (event) => {
      if (event.error === 'aborted') return;
      // A "no-speech" timeout after we already captured something is not fatal.
      if (event.error === 'no-speech' && bestText()) return;
      erroredRef.current = true;
      cbRef.current.onError?.(event.error);
    };

    rec.onend = () => {
      clearTimer(silenceRef);
      // Defer finalization briefly so a final result delivered just after
      // onend (a known Chrome quirk) is included in bestText().
      if (!finalizedRef.current) {
        endTimerRef.current = setTimeout(finalize, 250);
      }
    };

    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
      return true;
    } catch {
      setListening(false);
      return false;
    }
  }, [finalize]);

  const stop = useCallback(() => {
    clearTimer(silenceRef);
    try { recRef.current?.stop(); } catch { /* ignore */ }
  }, []);

  const cancel = useCallback(() => {
    abortedRef.current = true;
    finalizedRef.current = true;
    clearTimer(silenceRef);
    clearTimer(endTimerRef);
    try { recRef.current?.abort(); } catch { /* ignore */ }
    setListening(false);
    setInterim('');
  }, []);

  useEffect(() => () => {
    abortedRef.current = true;
    clearTimer(silenceRef);
    clearTimer(endTimerRef);
    try { recRef.current?.abort(); } catch { /* ignore */ }
  }, []);

  return { supported, listening, interim, start, stop, cancel };
}
