import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_TTS_LANGS: Record<string, 'hi' | 'en'> = {
  hi: 'hi',
  'hi-in': 'hi',
  en: 'en',
  'en-us': 'en',
  'en-in': 'en',
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/tts', async (req, res) => {
    const rawText = req.body?.text;
    const rawLang = typeof req.body?.lang === 'string' ? req.body.lang.toLowerCase() : 'hi';

    if (typeof rawText !== 'string') {
      res.status(400).json({ error: 'Text must be a string.' });
      return;
    }

    const cleanedText = rawText.replace(/\s+/g, ' ').trim();
    if (!cleanedText || cleanedText.length > 240) {
      res.status(400).json({ error: 'Text must be between 1 and 240 characters.' });
      return;
    }

    const safeLang = ALLOWED_TTS_LANGS[rawLang] ?? 'hi';
    const params = new URLSearchParams({
      ie: 'UTF-8',
      q: cleanedText,
      tl: safeLang,
      client: 'tw-ob',
    });

    try {
      const upstream = await fetch(`https://translate.google.com/translate_tts?${params.toString()}`, {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0',
          Accept: 'audio/mpeg, audio/*;q=0.9',
        },
        signal: AbortSignal.timeout(8000),
      });

      if (!upstream.ok) {
        res.status(502).json({ error: 'Voice synthesis upstream unavailable.' });
        return;
      }

      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.startsWith('audio/')) {
        res.status(502).json({ error: 'Unexpected voice synthesis response.' });
        return;
      }

      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 1024 * 1024) {
        res.status(502).json({ error: 'Invalid voice audio payload.' });
        return;
      }

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(Buffer.from(arrayBuf));
    } catch {
      res.status(504).json({ error: 'Voice synthesis request timed out.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`MotionFrame server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
