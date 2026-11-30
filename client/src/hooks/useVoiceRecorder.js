import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Microphone recorder built on MediaRecorder, with live audio-level metering
 * for the animated microphone. Audio is captured raw and sent to the backend
 * for Wispr Flow transcription.
 */
export function useVoiceRecorder({ onLevel } = {}) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState(null);
  const [supported] = useState(() => typeof navigator !== 'undefined'
    && !!navigator.mediaDevices?.getUserMedia
    && typeof window.MediaRecorder !== 'undefined');

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const rafRef = useRef(null);
  const audioCtxRef = useRef(null);
  const resolveRef = useRef(null);
  const mimeRef = useRef('');

  const pickMime = () => {
    const options = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/wav'];
    for (const m of options) {
      if (window.MediaRecorder?.isTypeSupported?.(m)) return m;
    }
    return '';
  };

  const cleanup = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    return new Promise((resolve) => {
      const rec = mediaRecorderRef.current;
      if (!rec || rec.state === 'inactive') {
        resolve(null);
        return;
      }
      resolveRef.current = resolve;
      rec.stop();
    });
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (!supported) {
      setError('Recording is not supported in this browser. Please type your answer instead.');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;

      // Live level metering
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) {
            const v = (data[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / data.length);
          onLevel?.(Math.min(1, rms * 3.2));
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        /* metering is optional */
      }

      const mime = pickMime();
      mimeRef.current = mime;
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      mediaRecorderRef.current = rec;
      chunksRef.current = [];

      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const type = mime.split(';')[0] || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        setRecording(false);
        onLevel?.(0);
        cleanup();
        const r = resolveRef.current;
        resolveRef.current = null;
        if (r) r({ blob, format: type.includes('webm') ? 'webm' : type.includes('ogg') ? 'ogg' : type.includes('mp4') ? 'mp4' : 'wav' });
      };
      rec.onerror = () => {
        setError('Recording failed. Please try again or type your answer.');
        setRecording(false);
        cleanup();
        const r = resolveRef.current;
        resolveRef.current = null;
        if (r) r(null);
      };

      rec.start();
      setRecording(true);
      return true;
    } catch (err) {
      setError(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Please allow microphone access, or type your answer.'
          : 'Could not start the microphone. Please type your answer instead.'
      );
      cleanup();
      return false;
    }
  }, [supported, onLevel, cleanup]);

  const cancel = useCallback(() => {
    const rec = mediaRecorderRef.current;
    resolveRef.current = null;
    if (rec && rec.state !== 'inactive') {
      try { rec.stop(); } catch { /* ignore */ }
    }
    setRecording(false);
    onLevel?.(0);
    cleanup();
  }, [cleanup, onLevel]);

  useEffect(() => () => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch { /* ignore */ } }
    cleanup();
  }, [cleanup]);

  return { recording, error, supported, start, stop, cancel, setError };
}

export default useVoiceRecorder;
