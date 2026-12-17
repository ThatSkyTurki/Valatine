import express from 'express';
import fs from 'fs/promises';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const SAVE_FILE_PATH = path.resolve(process.cwd(), '.valatine-save.json');

function isValidSavePayload(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const data = raw as Record<string, unknown>;
  return (
    data.version === 1 &&
    (data.phase === 'island' ||
      data.phase === 'open_world' ||
      data.phase === 'sailor_meadow') &&
    Array.isArray(data.playerPos) &&
    data.playerPos.length >= 3
  );
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/save', async (_req, res) => {
    try {
      const content = await fs.readFile(SAVE_FILE_PATH, 'utf8');
      const parsed = JSON.parse(content);
      if (isValidSavePayload(parsed)) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({ save: parsed });
        return;
      }
    } catch {
      // Save file does not exist yet
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ save: null });
  });

  app.post('/api/save', async (req, res) => {
    const payload = req.body;
    if (!isValidSavePayload(payload)) {
      res.status(400).json({ ok: false, error: 'Invalid save payload' });
      return;
    }
    try {
      const tmpPath = `${SAVE_FILE_PATH}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(payload), 'utf8');
      await fs.rename(tmpPath, SAVE_FILE_PATH);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ ok: false });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Valatine server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
