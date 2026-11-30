import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { nanoid } from 'nanoid';
import { WebSocket } from 'ws';
import { env, hasWispr } from '../config/env.js';

/**
 * Wispr Flow - Voice Interface API integration.
 *
 * This is the mandatory voice-input provider for YojnaSetu. All calls are
 * made server-side so the org-level API key is never exposed to the browser.
 *
 * Official docs: https://api-docs.wisprflow.ai
 *   - REST  : POST {host}/api/v1/dash/api          (Authorization: Bearer <key>)
 *   - WS    : wss://.../api/v1/dash/ws?api_key=Bearer <key>
 *   - Token : POST {host}/api/v1/dash/generate_access_token  (org key)
 *
 * Audio contract: base64-encoded, single-channel 16 kHz 16-bit PCM WAV,
 * max 25 MB / ~6 minutes per request. We normalise incoming browser audio
 * (webm/ogg/mp4/wav) to that exact format with ffmpeg before sending.
 */

const WISPR_TIMEOUT_MS = 45000;
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

class WisprFlowError extends Error {
  constructor(message, { code = 'wispr_error', status = 502, details } = {}) {
    super(message);
    this.name = 'WisprFlowError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export { WisprFlowError };

export function wisprStatus() {
  return {
    provider: 'wispr-flow',
    configured: hasWispr(),
    mode: env.wispr.mode,
    host: env.wispr.host,
    restPath: env.wispr.restPath,
    wsPath: env.wispr.wsPath,
    clientTokenAuth: Boolean(env.wispr.apiKey),
    note: hasWispr()
      ? 'Wispr Flow is configured. Voice input is transcribed through the Wispr Flow Voice Interface API.'
      : 'WISPR_FLOW_API_KEY is not set. Add it to server/.env to enable API transcription.',
  };
}

/** Run ffmpeg to normalise any input audio to 16 kHz mono 16-bit PCM WAV. */
export function toWisprWav(inputBuffer, { inputFormat } = {}) {
  return new Promise((resolve, reject) => {
    const tmpDir = os.tmpdir();
    const id = nanoid(8);
    const inPath = path.join(tmpDir, `ys-in-${id}${inputFormat ? `.${inputFormat}` : ''}`);
    const outPath = path.join(tmpDir, `ys-out-${id}.wav`);

    fs.writeFile(inPath, inputBuffer)
      .then(() => {
        const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', inPath,
          '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', '-f', 'wav', outPath];
        const proc = spawn('ffmpeg', args);
        let stderr = '';
        proc.stderr.on('data', (d) => { stderr += d.toString(); });
        proc.on('error', async (err) => {
          await safeUnlink(inPath);
          reject(new WisprFlowError(
            'ffmpeg is required to prepare audio for Wispr Flow but was not found.',
            { code: 'ffmpeg_missing', status: 500, details: err.message }
          ));
        });
        proc.on('close', async (code) => {
          if (code !== 0) {
            await safeUnlink(inPath);
            await safeUnlink(outPath);
            return reject(new WisprFlowError('Failed to convert audio to 16 kHz WAV.', {
              code: 'audio_conversion_failed', status: 422, details: stderr.trim(),
            }));
          }
          try {
            const out = await fs.readFile(outPath);
            resolve(out);
          } catch (err) {
            reject(new WisprFlowError('Could not read converted audio.', { code: 'audio_read_failed', details: err.message }));
          } finally {
            await safeUnlink(inPath);
            await safeUnlink(outPath);
          }
        });
      })
      .catch(reject);
  });
}

async function safeUnlink(p) {
  try { await fs.unlink(p); } catch { /* ignore */ }
}

/** True if the buffer already looks like a canonical 16 kHz mono PCM WAV. */
function looksLikeWav(buf) {
  return buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE';
}

/**
 * Transcribe an audio buffer with the Wispr Flow Voice Interface API.
 *
 * @param {Buffer} audioBuffer   Raw audio from the browser (webm/ogg/wav/...)
 * @param {Object} [options]
 * @param {string} [options.language]  BCP-47-ish / ISO-639-1 code, e.g. "hi" or "hi-IN"
 * @param {string} [options.inputFormat]  Hint for ffmpeg demuxing (e.g. "webm")
 * @param {Object} [options.context]  Extra Wispr Flow context (see docs)
 */
export async function transcribe(audioBuffer, options = {}) {
  if (!hasWispr()) {
    throw new WisprFlowError('Wispr Flow is not configured on the server.', {
      code: 'wispr_not_configured',
      status: 501,
      details: 'Set WISPR_FLOW_API_KEY in server/.env to enable Wispr Flow transcription.',
    });
  }
  if (!audioBuffer || audioBuffer.length < 512) {
    throw new WisprFlowError('Audio was too short to transcribe.', { code: 'audio_too_short', status: 422 });
  }

  const wav = looksLikeWav(audioBuffer) ? audioBuffer : await toWisprWav(audioBuffer, { inputFormat: options.inputFormat });
  if (wav.length > MAX_AUDIO_BYTES) {
    throw new WisprFlowError('Audio exceeds the 25 MB Wispr Flow limit. Please speak in shorter segments.', {
      code: 'audio_too_large', status: 413,
    });
  }

  const iso = (options.language || '').slice(0, 2).toLowerCase();
  const body = {
    audio: wav.toString('base64'),
    ...(iso ? { language: [iso] } : {}),
    context: {
      app: { name: 'YojnaSetu', type: 'ai' },
      ...(options.context || {}),
    },
    // Kept for backward compatibility with the legacy schema; ignored by
    // Wispr Flow whenever `context` is present.
    properties: { language: iso || 'en', formatting: 'ai' },
  };

  if (env.wispr.mode === 'ws') {
    return transcribeViaWebSocket(body);
  }
  return transcribeViaRest(body);
}

async function transcribeViaRest(body) {
  const url = `${env.wispr.host}${env.wispr.restPath}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WISPR_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.wispr.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    throw new WisprFlowError('Could not reach the Wispr Flow API.', {
      code: err.name === 'AbortError' ? 'wispr_timeout' : 'wispr_unreachable',
      status: 504,
      details: err.message,
    });
  }
  clearTimeout(timer);

  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }

  if (!res.ok) {
    throw new WisprFlowError(json?.message || json?.error || `Wispr Flow returned ${res.status}.`, {
      code: 'wispr_api_error', status: res.status, details: json,
    });
  }

  return {
    text: (json.text || '').trim(),
    detectedLanguage: json.detected_language || null,
    id: json.id || null,
    processingMs: json.total_time ?? null,
    provider: 'wispr-flow:rest',
  };
}

/**
 * Streaming alternative (recommended by Wispr for latency). Streams the
 * already-encoded WAV payload in 1-second base64 chunks over WebSocket.
 */
function transcribeViaWebSocket(body) {
  return new Promise((resolve, reject) => {
    const key = encodeURIComponent(`Bearer ${env.wispr.apiKey}`);
    const wsUrl = env.wispr.host.replace(/^http/, 'ws') + `${env.wispr.wsPath}?api_key=${key}`;
    const ws = new WebSocket(wsUrl);
    const chunks = splitBase64(body.audio, 32000); // ~1-2s of 16kHz 16-bit mono
    let index = 0;
    let finalText = '';
    let settled = false;

    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws.close(); } catch { /* ignore */ }
      err ? reject(err) : resolve(val);
    };
    const timer = setTimeout(() => finish(new WisprFlowError('Wispr Flow WebSocket timed out.', { code: 'wispr_timeout', status: 504 })), WISPR_TIMEOUT_MS);

    ws.on('open', () => {
      ws.send(JSON.stringify({
        type: 'start',
        language: body.language,
        context: body.context,
        properties: body.properties,
      }));
    });
    ws.on('message', (raw) => {
      let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
      const type = msg.type || msg.status;
      if (type === 'start' || type === 'auth' || type === 'started') {
        sendNext();
      } else if (type === 'partial' || type === 'transcript') {
        finalText = msg.text || msg.transcript || finalText;
      } else if (type === 'final' || type === 'done' || type === 'completed') {
        finalText = msg.text || msg.transcript || finalText;
        finish(null, {
          text: (finalText || '').trim(),
          detectedLanguage: msg.detected_language || null,
          id: msg.id || null,
          processingMs: null,
          provider: 'wispr-flow:ws',
        });
      } else if (type === 'error') {
        finish(new WisprFlowError(msg.message || 'Wispr Flow WebSocket error.', { code: 'wispr_api_error', details: msg }));
      }
    });
    ws.on('error', (err) => finish(new WisprFlowError('Wispr Flow WebSocket error.', { code: 'wispr_ws_error', status: 502, details: err.message })));
    ws.on('close', () => { if (!settled) finish(null, { text: finalText.trim(), provider: 'wispr-flow:ws' }); });

    function sendNext() {
      if (index < chunks.length) {
        ws.send(JSON.stringify({ type: 'append', audio: chunks[index], position: index }));
        index += 1;
        setTimeout(sendNext, 8);
      } else {
        ws.send(JSON.stringify({ type: 'commit', total_packets: chunks.length }));
      }
    }
  });
}

function splitBase64(b64, size) {
  const out = [];
  for (let i = 0; i < b64.length; i += size) out.push(b64.slice(i, i + size));
  return out;
}

/**
 * Create a short-lived client access token (client-side auth, recommended by
 * Wispr). Uses the org-level API key. Intended to be called by your backend
 * and handed to a trusted client.
 */
export async function generateAccessToken({ clientId, durationSecs = 300, metadata } = {}) {
  if (!hasWispr()) {
    throw new WisprFlowError('Wispr Flow is not configured on the server.', { code: 'wispr_not_configured', status: 501 });
  }
  const url = `${env.wispr.host}/api/v1/dash/generate_access_token`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.wispr.apiKey}` },
    body: JSON.stringify({ client_id: clientId || env.wispr.clientId, duration_secs: durationSecs, metadata }),
  });
  const text = await res.text();
  let json; try { json = text ? JSON.parse(text) : {}; } catch { json = {}; }
  if (!res.ok) {
    throw new WisprFlowError(json?.message || 'Failed to generate Wispr Flow access token.', { code: 'wispr_token_error', status: res.status, details: json });
  }
  return json;
}
