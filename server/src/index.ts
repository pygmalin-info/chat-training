import { createServer } from 'node:http';
import cors from 'cors';
import express from 'express';
import { env, isSupabaseConfigured } from './config/env.js';
import { initSocket } from './socket/index.js';

const app = express();

app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', supabase: isSupabaseConfigured ? 'configured' : 'not_configured' });
});

// TODO: routes/messages.ts, routes/conversations.ts をここにマウントする

const httpServer = createServer(app);
initSocket(httpServer);

httpServer.listen(env.PORT, () => {
  console.log(`[server] listening on http://localhost:${env.PORT}`);
  console.log(`[server] cors origin: ${env.CORS_ORIGIN}`);
  if (!isSupabaseConfigured) {
    console.warn('[server] Supabase 未設定です。server/.env に URL とキーを入れてください。');
  }
});
