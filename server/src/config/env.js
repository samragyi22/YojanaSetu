import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load server/.env then fall back to the repo root .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const bool = (v) => String(v).toLowerCase() === 'true' || v === '1';

export const env = {
  port: Number(process.env.PORT || 5001),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',

  mongodbUri: process.env.MONGODB_URI || '',

  // ----- Wispr Flow (voice input) -----
  wispr: {
    apiKey: (process.env.WISPR_FLOW_API_KEY || '').trim(),
    clientKey: (process.env.WISPR_FLOW_CLIENT_KEY || '').trim(),
    clientId: process.env.WISPR_FLOW_CLIENT_ID || 'yojnasetu-web',
    host: process.env.WISPR_FLOW_HOST || 'https://platform-api.wisprflow.ai',
    restPath: process.env.WISPR_FLOW_REST_PATH || '/api/v1/dash/api',
    wsPath: process.env.WISPR_FLOW_WS_PATH || '/api/v1/dash/ws',
    mode: process.env.WISPR_FLOW_MODE || 'rest',
  },

  // ----- AI provider -----
  ai: {
    provider: (process.env.AI_PROVIDER || 'none').toLowerCase(),
    sarvamKey: (process.env.SARVAM_API_KEY || '').trim(),
    sarvamChatModel: process.env.SARVAM_CHAT_MODEL || 'sarvam-105b',
    openaiKey: (process.env.OPENAI_API_KEY || '').trim(),
    openaiBaseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    geminiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  },

  // ----- Text-to-speech -----
  tts: {
    provider: (process.env.TTS_PROVIDER || 'none').toLowerCase(),
    sarvamKey: (process.env.SARVAM_API_KEY || '').trim(),
    sarvamModel: process.env.SARVAM_TTS_MODEL || 'bulbul:v3',
    sarvamSpeaker: process.env.SARVAM_TTS_SPEAKER || 'anushka',
    googleKey: (process.env.GOOGLE_TTS_API_KEY || '').trim(),
  },
};

export const hasWispr = () => Boolean(env.wispr.apiKey);
export const hasAI = () =>
  (env.ai.provider === 'sarvam' && Boolean(env.ai.sarvamKey)) ||
  (env.ai.provider === 'openai' && Boolean(env.ai.openaiKey)) ||
  (env.ai.provider === 'gemini' && Boolean(env.ai.geminiKey));
export const hasTTS = () =>
  (env.tts.provider === 'sarvam' && Boolean(env.tts.sarvamKey)) ||
  (env.tts.provider === 'google' && Boolean(env.tts.googleKey)) ||
  env.tts.provider === 'browser';
