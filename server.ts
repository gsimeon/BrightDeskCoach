import express from 'express';
import http from 'http';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { createGeminiProviderBundle } from './server/providers/geminiProvider';
import { createTutorRouter } from './server/routes/tutorRoutes';
import { attachLiveVoiceWebSocket } from './server/ws/liveBridge';

dotenv.config();

const parsedPort = Number(process.env.PORT);
const PORT = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3000;

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'brightdesk-coach' });
  });

  const providers = createGeminiProviderBundle();
  app.use('/api/tutor', createTutorRouter({ providers }));

  return { app, providers };
}

async function startServer() {
  const { app, providers } = createApp();
  const server = http.createServer(app);

  attachLiveVoiceWebSocket(server, { providers });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server },
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BrightDesk Coach running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
