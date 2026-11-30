import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mic, Loader2, Volume2, VolumeX, RotateCcw, Square, Send, AlertTriangle,
  ArrowRight, Sparkles, MessageSquare, MicOff, ExternalLink,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import LanguageSelect from '../components/LanguageSelect.jsx';
import useVoiceRecorder from '../hooks/useVoiceRecorder.js';
import useSpeech from '../hooks/useSpeech.js';
import useSpeechRecognition from '../hooks/useSpeechRecognition.js';
import api from '../lib/api.js';

const PHASE_KEY = {
  idle: 'assistant.ready',
  listening: 'assistant.listening',
  transcribing: 'assistant.processing',
  thinking: 'assistant.processing',
  speaking: 'assistant.speaking',
  done: 'assistant.ready',
};

// BCP-47 locales for the browser speech-recognition fallback.
const BCP47 = {
  hi: 'hi-IN', en: 'en-IN', mr: 'mr-IN', bn: 'bn-IN', ta: 'ta-IN',
  te: 'te-IN', gu: 'gu-IN', kn: 'kn-IN', pa: 'pa-IN',
};

export default function Assistant() {
  const { t, lang, setLang } = useApp();
  const navigate = useNavigate();

  const [sessionId, setSessionId] = useState(null);
  const [turns, setTurns] = useState([]);
  const [phase, setPhase] = useState('idle');
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState('');
  const [error, setError] = useState(null);
  const [textInput, setTextInput] = useState('');
  const [booted, setBooted] = useState(false);
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState(false);
  const [lastReply, setLastReply] = useState('');
  const [wispr, setWispr] = useState(null);

  const scrollRef = useRef(null);
  const openingRef = useRef('');
  const langRef = useRef(lang);
  langRef.current = lang;
  // Set when the user presses the mic to interrupt Setu. speakThen() checks it
  // so the finishing speak() promise cannot reset the phase back to "idle"
  // after we have already moved into "listening".
  const interruptedRef = useRef(false);

  const recorder = useVoiceRecorder({ onLevel: setLevel });
  const speech = useSpeech();
  const browserSR = useSpeechRecognition();
  const { speak } = speech;

  // Wispr Flow is the primary voice engine. Until its API key is provisioned
  // on the server, we automatically fall back to browser speech recognition so
  // voice input still works end-to-end.
  const wisprReady = Boolean(wispr?.configured);
  const engine = wisprReady ? 'wispr' : (browserSR.supported ? 'browser' : 'none');

  // ---- Boot: integration status + a fresh session --------------------------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const w = await api.voiceStatus().catch(() => null);
        if (!cancelled) { setWispr(w); }
      } catch { /* non-fatal */ }

      try {
        const res = await api.createSession(langRef.current);
        if (cancelled) return;
        setSessionId(res.sessionId);
        setTurns(res.session?.turns || []);
        openingRef.current = res.reply || '';
        setLastReply(res.reply || '');
        try { sessionStorage.setItem('ys-session', res.sessionId); } catch { /* ignore */ }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not start a session.');
      } finally {
        if (!cancelled) setBooted(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Autoscroll the conversation
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns, phase]);

  const speakThen = useCallback(async (text, code, after) => {
    if (!text) { if (!interruptedRef.current) setPhase(after || 'idle'); return; }
    interruptedRef.current = false;
    setPhase('speaking');
    await speak(text, code);
    // If the user interrupted (pressed the mic) while we were speaking, the
    // phase has already been moved to "listening" by handleMic — don't clobber it.
    if (interruptedRef.current) return;
    setPhase(after || 'idle');
  }, [speak]);

  const begin = useCallback(async () => {
    setStarted(true);
    await speakThen(openingRef.current, langRef.current, 'idle');
  }, [speakThen]);

  const submit = useCallback(async (text) => {
    const clean = (text || '').trim();
    if (!clean || !sessionId) return;
    setError(null);
    setPhase('thinking');
    try {
      const out = await api.sendMessage(sessionId, clean, langRef.current);
      setTurns(out.session?.turns || []);
      setLastReply(out.reply || '');
      if (out.done) {
        await speakThen(out.reply, langRef.current, 'done');
        setDone(true);
        // Auto-navigate to the recommendations dashboard — the assistant just
        // told the user "I am opening your personalised dashboard".
        navigate('/dashboard', { state: { sessionId } });
      } else {
        await speakThen(out.reply, langRef.current, 'idle');
      }
    } catch (err) {
      setError(err.message || 'Something went wrong.');
      setPhase('idle');
    }
  }, [sessionId, speakThen, navigate]);

  const finishRecording = useCallback(async () => {
    const res = await recorder.stop();
    if (!res?.blob || res.blob.size < 800) { setPhase('idle'); return; }
    setPhase('transcribing');
    try {
      const out = await api.transcribe(res.blob, { language: langRef.current, format: res.format });
      const text = (out?.text || '').trim();
      if (!text) throw new Error(t('assistant.listening'));
      setHeard(text);
      await submit(text);
    } catch (err) {
      const code = err?.payload?.error;
      const msg = code === 'wispr_not_configured'
        ? (langRef.current === 'en'
          ? 'Voice input is not available right now. Please type your answer below.'
          : 'अभी आवाज़ इनपुट उपलब्ध नहीं है। कृपया नीचे टाइप करके उत्तर दें।')
        : code === 'unclear_speech'
          ? (langRef.current === 'en'
            ? 'I could not hear that clearly. Please try again a little closer to the microphone, or type your answer.'
            : 'मैं ठीक से सुन नहीं पाया। कृपया माइक के थोड़ा और पास बोलें, या टाइप करके उत्तर दें।')
          : (err?.payload?.message || err?.message || 'Could not understand the audio.');
      setError(msg);
      setPhase('idle');
    }
  }, [recorder, submit, t]);

  const handleMic = useCallback(async () => {
    if (phase === 'listening') {
      if (engine === 'wispr') await finishRecording();
      else if (engine === 'browser') browserSR.stop();
      return;
    }
    if (phase === 'transcribing' || phase === 'thinking') return;

    // The user is interrupting Setu (or starting fresh). Mark it so the
    // finishing speakThen() promise does not reset the phase back to "idle".
    interruptedRef.current = true;
    speech.stop();
    setError(null);
    setHeard('');

    if (engine === 'wispr') {
      const ok = await recorder.start();
      setPhase(ok ? 'listening' : 'idle');
      return;
    }
    if (engine === 'browser') {
      setPhase('listening');
      // When Setu was speaking, the audio output device may still be held by
      // the speech synthesiser. Acquiring the microphone immediately can make
      // SpeechRecognition end with no captured text ("I did not catch that").
      // Wait briefly for the audio device to be released.
      await new Promise((r) => setTimeout(r, 450));
      // If the user tapped again or cancelled while we waited, bail out.
      if (!interruptedRef.current) return;
      const ok = browserSR.start(BCP47[langRef.current] || 'hi-IN', {
        onFinal: (text) => {
          if (!text) {
            setError(langRef.current === 'en'
              ? 'I did not catch that. Please try again, or type your answer.'
              : 'मैं सुन नहीं पाया। कृपया दोबारा बोलें, या टाइप करके उत्तर दें।');
            setPhase('idle');
            return;
          }
          setHeard(text);
          submit(text);
        },
        onError: (code) => {
          setError(browserSpeechError(code, langRef.current));
          setPhase('idle');
        },
      });
      if (!ok) setPhase('idle');
      return;
    }
    setPhase('idle');
  }, [phase, engine, finishRecording, speech, recorder, browserSR, submit]);

  const stopAll = useCallback(() => {
    speech.stop();
    if (recorder.recording) recorder.cancel();
    browserSR.cancel();
    setLevel(0);
    setPhase(done ? 'done' : 'idle');
  }, [speech, recorder, browserSR, done]);

  const repeat = useCallback(async () => {
    await speakThen(lastReply, langRef.current, done ? 'done' : 'idle');
  }, [speakThen, lastReply, done]);

  const restart = useCallback(async () => {
    if (!sessionId) return;
    speech.stop();
    browserSR.cancel();
    setError(null);
    setHeard('');
    setDone(false);
    try {
      const out = await api.restartSession(sessionId, langRef.current);
      setTurns(out.session?.turns || []);
      setLastReply(out.reply || '');
      await speakThen(out.reply, langRef.current, 'idle');
    } catch (err) {
      setError(err.message || 'Could not restart.');
      setPhase('idle');
    }
  }, [sessionId, speech, browserSR, speakThen]);

  const changeLang = useCallback(async (code) => {
    setLang(code);
    langRef.current = code;
    if (!sessionId) return;
    speech.stop();
    try {
      const out = await api.setLanguage(sessionId, code);
      setTurns(out.session?.turns || []);
      setLastReply(out.reply || '');
      await speakThen(out.reply, code, done ? 'done' : 'idle');
    } catch { /* keep going */ }
  }, [setLang, sessionId, speech, speakThen, done]);

  const onSubmitText = (e) => {
    e.preventDefault();
    const value = textInput.trim();
    if (!value) return;
    setTextInput('');
    setHeard(value);
    submit(value);
  };

  const busy = phase === 'transcribing' || phase === 'thinking';
  const listening = phase === 'listening';
  const speaking = phase === 'speaking';

  const statusText = useMemo(() => {
    if (busy) return t('assistant.processing');
    return t(PHASE_KEY[phase] || 'assistant.ready');
  }, [busy, phase, t]);

  const micDisabled = engine === 'none' || busy;
  const liveText = heard || (engine === 'browser' && listening ? browserSR.interim : '');

  return (
    <section className="section py-8 lg:py-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">{t('assistant.title')}</h1>
          <p className="mt-1 text-sm text-ink-600">{t('hero.subtitle')}</p>
        </div>
        <LanguageSelect value={lang} onChange={changeLang} />
      </div>

      {/* Integration status - honest about what is actually wired up */}

      {engine === 'none' && (
        <Banner tone="amber" icon={MicOff}>
          {lang === 'en'
            ? 'Voice input is not available in this browser. Please type your answers below.'
            : 'इस ब्राउज़र में आवाज़ इनपुट उपलब्ध नहीं है। कृपया नीचे टाइप करके उत्तर दें।'}
        </Banner>
      )}
      {error && (
        <Banner tone="red" icon={AlertTriangle}>
          {error}
        </Banner>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
        {/* ---- Microphone + status + controls ---------------------------- */}
        <div className="card flex flex-col items-center p-6 sm:p-8">
          <div className="flex items-center gap-2 text-sm font-medium text-ink-600" role="status" aria-live="polite">
            <span className={`h-2.5 w-2.5 rounded-full ${listening ? 'bg-saffron animate-pulse' : speaking ? 'bg-leaf animate-pulse' : busy ? 'bg-ink-200 animate-pulse' : 'bg-ink-200'}`} aria-hidden="true" />
            {statusText}
          </div>

          <div className="relative mt-8 flex h-40 w-40 items-center justify-center">
            {listening && (
              <>
                <span className="absolute inset-0 rounded-full bg-saffron/30 animate-pulse-ring" aria-hidden="true" />
                <span className="absolute inset-0 rounded-full bg-saffron/20 animate-pulse-ring" style={{ animationDelay: '0.6s' }} aria-hidden="true" />
              </>
            )}
            <button
              type="button"
              onClick={handleMic}
              disabled={micDisabled}
              aria-label={listening ? 'Stop recording' : 'Start recording'}
              aria-pressed={listening}
              className={`relative z-10 flex h-28 w-28 items-center justify-center rounded-full text-white shadow-soft transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
                listening ? 'bg-saffron-600' : busy ? 'bg-ink-200' : 'bg-saffron hover:bg-saffron-600'
              }`}
              style={listening ? { transform: `scale(${1 + Math.min(0.12, level * 0.12)})` } : undefined}
            >
              {busy ? <Loader2 className="h-12 w-12 animate-spin" aria-hidden="true" />
                : speaking ? <Volume2 className="h-12 w-12" aria-hidden="true" />
                : <Mic className="h-12 w-12" aria-hidden="true" />}
            </button>
          </div>

          {/* Live level meter (level-driven for Wispr Flow, animated for the browser fallback) */}
          <div className="mt-6 flex h-8 items-end gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
              const base = 6 + (i % 4) * 6;
              const useWave = listening && engine === 'browser';
              const h = listening ? (engine === 'browser' ? base + 12 : base + level * 26) : 6;
              return (
                <span
                  key={i}
                  className={`w-1.5 rounded-full transition-all duration-100 ${listening ? 'bg-saffron' : 'bg-cream-300'} ${useWave ? 'animate-sound-wave' : ''}`}
                  style={{ height: `${h}px`, animationDelay: useWave ? `${i * 0.08}s` : undefined }}
                />
              );
            })}
          </div>

          <p className="mt-4 text-center text-sm text-ink-600">{t('assistant.ready')}</p>

          {/* Playback + session controls */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button type="button" onClick={repeat} className="btn-ghost text-sm">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t('assistant.repeat')}
            </button>
            <button type="button" onClick={stopAll} className="btn-ghost text-sm">
              <Square className="h-4 w-4" aria-hidden="true" />
              {t('assistant.stop')}
            </button>
            <button type="button" onClick={speech.toggleMute} className="btn-ghost text-sm">
              {speech.muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
              {speech.muted ? t('assistant.unmute') : t('assistant.mute')}
            </button>
            <button type="button" onClick={restart} className="btn-ghost text-sm" disabled={!sessionId}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {t('assistant.restart')}
            </button>
          </div>

          {done && (
            <button type="button" className="btn-primary mt-6 w-full" onClick={() => navigate('/dashboard', { state: { sessionId } })}>
              {t('dash.title')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* ---- Transcript + conversation --------------------------------- */}
        <div className="flex flex-col gap-6">
          <div className="card p-5">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-200">
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              {t('assistant.transcript')}
            </p>
            <p
              className={`mt-2 min-h-[2.5rem] text-lg leading-relaxed ${liveText ? 'text-ink' : 'text-ink-200'}`}
              aria-live="polite"
            >
              {liveText || (busy ? '…' : '—')}
            </p>
          </div>

          <div className="card flex min-h-[22rem] flex-col lg:min-h-[26rem]">
            <p className="border-b border-cream-300 px-5 py-3.5 text-sm font-semibold text-ink">{t('assistant.conversation')}</p>
            <div ref={scrollRef} className="scroll-slim flex-1 space-y-3.5 overflow-y-auto px-5 py-5">
              {!booted && (
                <div className="flex items-center gap-3 text-sm text-ink-600">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t('assistant.processing')}
                </div>
              )}
              {booted && turns.length === 0 && (
                <p className="text-sm text-ink-600">{t('assistant.ready')}</p>
              )}
              {turns.map((turn, i) => {
                const mine = turn.role === 'user';
                return (
                  <div key={i} className={`flex ${mine ? 'justify-end' : 'justify-start'} animate-float-up`}>
                    <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      mine ? 'rounded-br-md bg-ink text-white' : 'rounded-bl-md bg-cream-100 text-ink'
                    }`}>
                      <p className={`mb-1 text-[0.68rem] font-semibold uppercase tracking-wide ${mine ? 'text-white/60' : 'text-ink-200'}`}>
                        {mine ? t('assistant.you') : t('assistant.setu')}
                      </p>
                      <p className="whitespace-pre-line">{turn.text}</p>
                    </div>
                  </div>
                );
              })}
              {busy && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-2xl rounded-bl-md bg-cream-100 px-4 py-3 text-sm text-ink-600">
                    <span className="h-2 w-2 rounded-full bg-saffron animate-bounce" aria-hidden="true" />
                    <span className="h-2 w-2 rounded-full bg-saffron animate-bounce" style={{ animationDelay: '0.15s' }} aria-hidden="true" />
                    <span className="h-2 w-2 rounded-full bg-saffron animate-bounce" style={{ animationDelay: '0.3s' }} aria-hidden="true" />
                  </div>
                </div>
              )}
            </div>

            {/* Manual text fallback */}
            <form onSubmit={onSubmitText} className="flex items-center gap-2 border-t border-cream-300 p-3">
              <label className="sr-only" htmlFor="ys-text">{t('assistant.typeInstead')}</label>
              <input
                id="ys-text"
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={t('assistant.typeInstead')}
                className="min-w-0 flex-1 rounded-full border border-cream-300 bg-cream-50 px-4 py-2.5 text-sm text-ink placeholder:text-ink-200 focus:border-saffron focus:bg-white focus:outline-none"
              />
              <button type="submit" className="btn-primary h-11 w-11 !px-0" aria-label={t('assistant.send')} disabled={!textInput.trim()}>
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* First-interaction overlay: unlocks audio playback on user gesture */}
      {!started && booted && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-5 backdrop-blur-sm">
          <div className="card w-full max-w-md p-8 text-center animate-float-up">
            <span className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-full bg-saffron text-white shadow-soft">
              <Mic className="h-8 w-8" aria-hidden="true" />
            </span>
            <h2 className="mt-5 font-display text-2xl font-bold text-ink">{t('assistant.title')}</h2>
            <p className="mt-3 max-h-40 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-ink-600">
              {openingRef.current}
            </p>
            <button type="button" className="btn-primary mt-6 w-full py-3.5" onClick={begin}>
              <Volume2 className="h-5 w-5" aria-hidden="true" />
              {t('hero.cta')}
            </button>
            <p className="mt-3 text-xs text-ink-200">
              {engine === 'wispr'
                ? (lang === 'en' ? 'Your voice is transcribed by Wispr Flow.' : 'आपकी आवाज़ Wispr Flow द्वारा ट्रांसक्राइब की जाती है।')
                : engine === 'browser'
                  ? (lang === 'en' ? 'Voice input uses browser speech recognition.' : 'आवाज़ इनपुट ब्राउज़र वाक्-पहचान से होता है।')
                  : (lang === 'en' ? 'You can type your answers.' : 'आप टाइप करके उत्तर दे सकते हैं।')}
            </p>
          </div>
        </div>
      )}

      {/* Small helper link to the official portal disclaimer */}
      <p className="mt-8 flex items-center justify-center gap-1.5 text-center text-xs text-ink-200">
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        {t('footer.disclaimer')}
      </p>
    </section>
  );
}

function browserSpeechError(code, lang) {
  const en = {
    'not-allowed': 'Microphone permission was denied. Please allow microphone access, or type your answer.',
    'service-not-allowed': 'Microphone permission was denied. Please allow microphone access, or type your answer.',
    'audio-capture': 'No microphone was found. Please check your device or type your answer.',
    network: 'Network problem during speech recognition. Please try again or type your answer.',
    'no-speech': 'I did not hear anything. Please try again, or type your answer.',
  };
  const hi = {
    'not-allowed': 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया अनुमति दें, या टाइप करके उत्तर दें।',
    'service-not-allowed': 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया अनुमति दें, या टाइप करके उत्तर दें।',
    'audio-capture': 'कोई माइक्रोफ़ोन नहीं मिला। कृपया डिवाइस जाँचें या टाइप करें।',
    network: 'वाक्-पहचान में नेटवर्क समस्या। कृपया पुनः प्रयास करें या टाइप करें।',
    'no-speech': 'कुछ सुनाई नहीं दिया। कृपया पुनः प्रयास करें, या टाइप करके उत्तर दें।',
  };
  const table = lang === 'en' ? en : hi;
  return table[code] || (lang === 'en'
    ? 'Speech recognition failed. Please try again or type your answer.'
    : 'वाक्-पहचान विफल रही। कृपया पुनः प्रयास करें या टाइप करें।');
}

function Banner({ tone = 'amber', icon: Icon, children }) {
  const tones = {
    amber: 'border-saffron-100 bg-saffron-50 text-saffron-600',
    red: 'border-red-200 bg-red-50 text-red-700',
    green: 'border-leaf-100 bg-leaf-50 text-leaf-700',
  };
  return (
    <div className={`mb-5 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${tones[tone]}`} role="alert">
      {Icon && <Icon className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />}
      <p className="leading-relaxed">{children}</p>
    </div>
  );
}
