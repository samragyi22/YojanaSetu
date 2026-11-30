import { env, hasAI } from '../config/env.js';

/**
 * Pluggable conversational AI layer.
 *
 * Providers: Sarvam AI (default), any OpenAI-compatible endpoint, or Google
 * Gemini. When no provider/key is configured the app still works - the
 * conversation layer falls back to a deterministic rule-based engine.
 */

const TIMEOUT_MS = 30000;

class AIError extends Error {
  constructor(message, details) {
    super(message);
    this.name = 'AIError';
    this.details = details;
  }
}
export { AIError };

export function aiStatus() {
  return {
    provider: env.ai.provider,
    configured: hasAI(),
    model:
      env.ai.provider === 'sarvam' ? env.ai.sarvamChatModel
      : env.ai.provider === 'openai' ? env.ai.openaiModel
      : env.ai.provider === 'gemini' ? env.ai.geminiModel
      : null,
    mode: hasAI() ? 'llm' : 'rules',
  };
}

async function postJson(url, { headers, body }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    let json; try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
    if (!res.ok) {
      throw new AIError(`AI provider returned ${res.status}.`, json);
    }
    return json;
  } catch (err) {
    if (err instanceof AIError) throw err;
    throw new AIError(err.name === 'AbortError' ? 'AI request timed out.' : 'AI request failed.', err.message);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Send a chat completion request.
 * @param {{role:string, content:string}[]} messages
 * @param {{system?:string, json?:boolean, temperature?:number, maxTokens?:number}} [opts]
 * @returns {Promise<string>} assistant text
 */
export async function chat(messages, opts = {}) {
  if (!hasAI()) throw new AIError('No AI provider configured.');
  const { system, json = false, temperature = 0.4, maxTokens = 700 } = opts;
  const provider = env.ai.provider;

  if (provider === 'sarvam') {
    const msgs = system ? [{ role: 'system', content: system }, ...messages] : messages;
    const data = await postJson('https://api.sarvam.ai/v1/chat/completions', {
      headers: { 'api-subscription-key': env.ai.sarvamKey },
      body: {
        model: env.ai.sarvamChatModel,
        messages: msgs,
        temperature,
        max_tokens: maxTokens,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      },
    });
    return data?.choices?.[0]?.message?.content?.trim() || '';
  }

  if (provider === 'openai') {
    const msgs = system ? [{ role: 'system', content: system }, ...messages] : messages;
    const data = await postJson(`${env.ai.openaiBaseUrl}/chat/completions`, {
      headers: { Authorization: `Bearer ${env.ai.openaiKey}` },
      body: {
        model: env.ai.openaiModel,
        messages: msgs,
        temperature,
        max_tokens: maxTokens,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      },
    });
    return data?.choices?.[0]?.message?.content?.trim() || '';
  }

  if (provider === 'gemini') {
    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.ai.geminiModel}:generateContent?key=${env.ai.geminiKey}`;
    const data = await postJson(url, {
      headers: {},
      body: {
        contents,
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
          ...(json ? { responseMimeType: 'application/json' } : {}),
        },
      },
    });
    return data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('')?.trim() || '';
  }

  throw new AIError(`Unsupported AI provider: ${provider}`);
}

/** Extract a JSON object from a model response that may include prose/fences. */
export function parseJsonLoose(text) {
  if (!text) return null;
  const cleaned = text.replace(/```json/gi, '```').replace(/```/g, '').trim();
  try { return JSON.parse(cleaned); } catch { /* fall through */ }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { /* ignore */ }
  }
  return null;
}

export const isAiEnabled = hasAI;
