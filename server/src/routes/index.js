import { Router } from 'express';
import sessionRoutes from './session.js';
import voiceRoutes from './voice.js';
import ttsRoutes from './tts.js';
import schemeRoutes from './schemes.js';
import { wisprStatus } from '../services/wisprflow.js';
import { aiStatus } from '../services/ai.js';
import { ttsStatus } from '../services/tts.js';
import { storeBackend } from '../store.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'YojnaSetu API',
    time: new Date().toISOString(),
    storage: storeBackend(),
    integrations: {
      wisprFlow: wisprStatus(),
      ai: aiStatus(),
      tts: ttsStatus(),
    },
  });
});

router.use('/session', sessionRoutes);
router.use('/voice', voiceRoutes);
router.use('/tts', ttsRoutes);
router.use('/schemes', schemeRoutes);

export default router;
