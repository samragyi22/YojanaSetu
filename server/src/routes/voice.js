import { Router } from 'express';
import multer from 'multer';
import { transcribe, wisprStatus, generateAccessToken, WisprFlowError } from '../services/wisprflow.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 }, // 30 MB hard cap (Wispr limit is 25 MB post-conversion)
});

/** Integration status - the UI shows whether Wispr Flow is live. */
router.get('/status', (_req, res) => {
  res.json(wisprStatus());
});

/**
 * Transcribe recorded audio through the Wispr Flow Voice Interface API.
 * Expects multipart/form-data with an `audio` field. Optionally `language`
 * (ISO-639-1, e.g. "hi") and `format` (input container, e.g. "webm").
 */
router.post('/transcribe', upload.single('audio'), async (req, res) => {
  if (!req.file?.buffer) {
    return res.status(400).json({ error: 'No audio received. Send multipart form-data under the "audio" field.' });
  }
  try {
    const result = await transcribe(req.file.buffer, {
      language: req.body?.language || 'hi',
      inputFormat: req.body?.format || undefined,
    });
    if (!result.text) {
      return res.status(422).json({
        error: 'unclear_speech',
        message: 'Wispr Flow could not detect clear speech. Please try again a little closer to the microphone.',
        provider: result.provider,
      });
    }
    return res.json(result);
  } catch (err) {
    if (err instanceof WisprFlowError) {
      return res.status(err.status || 502).json({ error: err.code, message: err.message, details: err.details });
    }
    return res.status(500).json({ error: 'transcription_failed', message: err.message });
  }
});

/**
 * Generate a short-lived Wispr Flow client access token (client-side auth).
 * Useful when a trusted client needs to connect to Wispr directly.
 */
router.post('/token', async (req, res) => {
  try {
    const token = await generateAccessToken({
      clientId: req.body?.clientId,
      durationSecs: req.body?.durationSecs || 300,
      metadata: { app: 'yojnasetu' },
    });
    res.json(token);
  } catch (err) {
    if (err instanceof WisprFlowError) {
      return res.status(err.status || 502).json({ error: err.code, message: err.message, details: err.details });
    }
    res.status(500).json({ error: 'token_failed', message: err.message });
  }
});

export default router;
