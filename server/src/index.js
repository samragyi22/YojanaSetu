import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { env } from './config/env.js';
import { connectDb } from './db.js';
import apiRoutes from './routes/index.js';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(cors({ origin: [env.clientOrigin, /^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/], credentials: false }));
app.use(express.json({ limit: '2mb' }));

// API first, so static/SPA fallback never shadows /api.
app.use('/api', apiRoutes);

// Serve the built frontend if present (single-port deployment). In Docker the
// client is built into client/dist and served directly by this server.
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // SPA fallback — any non-API route returns index.html.
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.json({
      name: 'YojnaSetu API',
      tagline: 'A Bridge Between People and Government Schemes',
      docs: '/api/health',
    });
  });
}

app.use((req, res) => res.status(404).json({ error: 'Not found', path: req.path }));
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

async function start() {
  await connectDb();
  app.listen(env.port, () => {
    console.log(`\n  YojnaSetu API listening on http://localhost:${env.port}`);
    console.log(`  Health: http://localhost:${env.port}/api/health`);
    console.log(`  Client origin allowed: ${env.clientOrigin}\n`);
  });
}

start();
