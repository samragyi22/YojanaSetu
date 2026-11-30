import { env, hasTTS } from '../config/env.js';

/**
 * Text-to-speech for spoken responses.
 *
 * Providers: Sarvam AI Bulbul (Indian languages, default), Google Cloud TTS,
 * or "browser" (the frontend speaks using the Web Speech API, no server key).
 *
 * Wispr Flow handles speech *input* only - it does not provide conversational
 * text-to-speech, so a dedicated TTS service is used here as required.
 */

const TIMEOUT_MS = 30000;

const LANG_MAP = {
  hi: 'hi-IN', en: 'en-IN', bn: 'bn-IN', ta: 'ta-IN', te: 'te-IN', gu: 'gu-IN',
  kn: 'kn-IN', ml: 'ml-IN', mr: 'mr-IN', pa: 'pa-IN', od: 'od-IN', or: 'od-IN', ur: 'ur-IN',
};

export function ttsStatus() {
  return {
    provider: env.tts.provider,
    configured: hasTTS(),
    voice: env.tts.provider === 'sarvam' ? `${env.tts.sarvamModel}/${env.tts.sarvamSpeaker}` : env.tts.provider === 'google' ? 'Google Cloud TTS' : 'browser speech synthesis',
    note: env.tts.provider === 'browser'
      ? 'The browser Web Speech API will speak responses.'
      : hasTTS()
        ? 'Spoken responses are generated server-side.'
        : 'No server TTS configured - the browser will speak responses as a fallback.',
  };
}

const bcp47 = (lang) => LANG_MAP[(lang || 'hi').slice(0, 2).toLowerCase()] || 'hi-IN';

/**
 * @param {string} text
 * @param {{language?:string, speaker?:string, pace?:number}} [opts]
 * @returns {Promise<{audioBase64:string, mimeType:string, provider:string, language:string}|{provider:'browser', language:string}>}
 */
export async function synthesize(text, opts = {}) {
  const clean = String(text || '')
    .replace(/[*_#`>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2400);
  const language = opts.language || 'hi';

  if (!clean) throw new Error('Nothing to speak.');
  if (!hasTTS()) return { provider: 'browser', language, text: clean };

  if (env.tts.provider === 'sarvam') return sarvamTTS(clean, language, opts);
  if (env.tts.provider === 'google') return googleTTS(clean, language, opts);
  return { provider: 'browser', language, text: clean };
}

async function sarvamTTS(text, language, opts) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-subscription-key': env.tts.sarvamKey },
      body: JSON.stringify({
        text,
        language_code: bcp47(language),
        speaker: opts.speaker || env.tts.sarvamSpeaker,
        model: env.tts.sarvamModel,
        pace: opts.pace ?? 0.95,
        output_audio_codec: 'wav',
      }),
      signal: controller.signal,
    });
    const body = await res.text();
    let json; try { json = body ? JSON.parse(body) : {}; } catch { json = {}; }
    if (!res.ok) throw new Error(json?.error?.message || json?.message || `Sarvam TTS returned ${res.status}.`);
    const audio = json.audios?.[0];
    if (!audio) throw new Error('Sarvam TTS returned no audio.');
    return { audioBase64: audio, mimeType: 'audio/wav', provider: 'sarvam', language };
  } finally {
    clearTimeout(timer);
  }
}

async function googleTTS(text, language, opts) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const lang = bcp47(language);
  try {
    const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${env.tts.googleKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text },
        voice: { languageCode: lang, ...(opts.voiceName ? { name: opts.voiceName } : {}) },
        audioConfig: { audioEncoding: 'MP3', speakingRate: opts.pace ?? 0.95 },
      }),
      signal: controller.signal,
    });
    const body = await res.text();
    let json; try { json = body ? JSON.parse(body) : {}; } catch { json = {}; }
    if (!res.ok) throw new Error(json?.error?.message || `Google TTS returned ${res.status}.`);
    if (!json.audioContent) throw new Error('Google TTS returned no audio.');
    return { audioBase64: json.audioContent, mimeType: 'audio/mpeg', provider: 'google', language };
  } finally {
    clearTimeout(timer);
  }
}

export const TTS_LANGUAGES = Object.keys(LANG_MAP);
