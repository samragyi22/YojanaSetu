// Thin API client. All requests go to /api which the Vite dev server proxies
// to the YojnaSetu backend. No secrets ever reach the browser.
const BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request(path, { method = 'GET', body, headers, raw } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: raw ? headers : { 'Content-Type': 'application/json', ...(headers || {}) },
    body: raw ? body : body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json; try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
  if (!res.ok) {
    const err = new Error(json.message || json.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = json;
    throw err;
  }
  return json;
}

export const api = {
  health: () => request('/health'),
  featuredSchemes: () => request('/schemes/featured'),
  schemes: (category) => request(`/schemes${category ? `?category=${category}` : ''}`),
  scheme: (id) => request(`/schemes/${id}`),
  categories: () => request('/schemes/categories'),
  match: (profile, language) => request('/schemes/match', { method: 'POST', body: { profile, language } }),

  createSession: (language) => request('/session', { method: 'POST', body: { language } }),
  getSession: (id) => request(`/session/${id}`),
  sendMessage: (id, text, language) => request(`/session/${id}/message`, { method: 'POST', body: { text, language } }),
  setLanguage: (id, language) => request(`/session/${id}/language`, { method: 'POST', body: { language } }),
  restartSession: (id, language) => request(`/session/${id}/restart`, { method: 'POST', body: { language } }),

  voiceStatus: () => request('/voice/status'),
  transcribe: (blob, { language = 'hi', format } = {}) => {
    const form = new FormData();
    form.append('audio', blob, `voice.${format || 'webm'}`);
    form.append('language', language);
    if (format) form.append('format', format);
    return request('/voice/transcribe', { method: 'POST', body: form, raw: true });
  },

  ttsStatus: () => request('/tts/status'),
  speak: (text, language) => request('/tts', { method: 'POST', body: { text, language } }),
};

export default api;
