import { Router } from 'express';
import { synthesize, ttsStatus } from '../services/tts.js';

const router = Router();

router.get('/status', (_req, res) => res.json(ttsStatus()));

/**
 * Convert assistant text into speech.
 * Returns { audioBase64, mimeType, provider } or { provider: 'browser' }
 * when the frontend should speak locally.
 */
router.post('/', async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text : '';
  const language = req.body?.language || 'hi';
  if (!text.trim()) return res.status(400).json({ error: 'No text provided.' });
  try {
    const out = await synthesize(text, { language, speaker: req.body?.speaker, pace: req.body?.pace });
    res.json(out);
  } catch (err) {
    // Never fail the conversation because speech synthesis failed - the
    // frontend can fall back to the browser voice.
    res.status(200).json({ provider: 'browser', language, text, fallbackReason: err.message });
  }
});

export default router;
