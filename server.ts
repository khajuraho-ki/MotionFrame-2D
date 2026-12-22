import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


import { runAutonomousBrainResearch } from './server/brain.ts';
import {
  AiDirectorError,
  directEditWithGemini,
  directStoryWithGemini,
} from './server/aiDirector.ts';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  app.post('/api/direct', async (req, res) => {
    const rawPrompt = req.body?.prompt;
    if (typeof rawPrompt !== 'string') {
      res.status(400).json({ error: 'Prompt must be a string.', code: 'BAD_REQUEST' });
      return;
    }

    const cleanedPrompt = rawPrompt
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanedPrompt || cleanedPrompt.length > 1500) {
      res.status(400).json({
        error: 'Prompt must be between 1 and 1500 characters.',
        code: 'BAD_REQUEST',
      });
      return;
    }

    const rawOpts = req.body?.options && typeof req.body.options === 'object' ? req.body.options : {};
    const safeOptions = {
      aspectRatio:
        rawOpts.aspectRatio === '9:16' || rawOpts.aspectRatio === '1:1'
          ? rawOpts.aspectRatio
          : ('16:9' as const),
      duration:
        typeof rawOpts.duration === 'number' && Number.isFinite(rawOpts.duration)
          ? rawOpts.duration
          : 5,
      visualStyle: typeof rawOpts.visualStyle === 'string' ? rawOpts.visualStyle : undefined,
      bgmMood: typeof rawOpts.bgmMood === 'string' ? rawOpts.bgmMood : undefined,
      autoVoice: typeof rawOpts.autoVoice === 'boolean' ? rawOpts.autoVoice : true,
      sfxEnabled: typeof rawOpts.sfxEnabled === 'boolean' ? rawOpts.sfxEnabled : true,
      showTitleHook: typeof rawOpts.showTitleHook === 'boolean' ? rawOpts.showTitleHook : false,
    };

    try {
      const storyboard = await directStoryWithGemini(cleanedPrompt, safeOptions);
      res.json(storyboard);
    } catch (err) {
      if (err instanceof AiDirectorError) {
        res.status(err.status).json({ error: err.message, code: err.code });
        return;
      }
      res.status(502).json({
        error: 'AI Director encountered an unexpected error.',
        code: 'UPSTREAM_ERROR',
      });
    }
  });

  app.post('/api/direct-edit', async (req, res) => {
    const rawInstruction = req.body?.instruction;
    const rawShot = req.body?.shot;
    const rawSelectedId = req.body?.selectedLayerId;

    if (typeof rawInstruction !== 'string') {
      res.status(400).json({ error: 'Instruction must be a string.', code: 'BAD_REQUEST' });
      return;
    }
    if (!rawShot || typeof rawShot !== 'object' || Array.isArray(rawShot)) {
      res.status(400).json({ error: 'Valid shot object is required.', code: 'BAD_REQUEST' });
      return;
    }

    const cleanedInstruction = rawInstruction
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanedInstruction || cleanedInstruction.length > 800) {
      res.status(400).json({
        error: 'Instruction must be between 1 and 800 characters.',
        code: 'BAD_REQUEST',
      });
      return;
    }

    const selectedLayerId =
      typeof rawSelectedId === 'string' && rawSelectedId.length <= 120 ? rawSelectedId : null;

    try {
      const updatedShot = await directEditWithGemini(
        rawShot as Record<string, unknown>,
        cleanedInstruction,
        selectedLayerId
      );
      res.json(updatedShot);
    } catch (err) {
      if (err instanceof AiDirectorError) {
        res.status(err.status).json({ error: err.message, code: err.code });
        return;
      }
      res.status(502).json({
        error: 'AI Director edit encountered an unexpected error.',
        code: 'UPSTREAM_ERROR',
      });
    }
  });

  app.post('/api/research', async (req, res) => {
    const rawPrompt = req.body?.prompt;
    if (typeof rawPrompt !== 'string') {
      res.status(400).json({ error: 'Prompt must be a string.' });
      return;
    }

    const cleanedPrompt = rawPrompt.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleanedPrompt || cleanedPrompt.length > 600) {
      res.status(400).json({ error: 'Prompt must be between 1 and 600 characters.' });
      return;
    }

    try {
      const result = await runAutonomousBrainResearch(cleanedPrompt);
      res.json(result);
    } catch {
      res.json({ concepts: [], researchedAt: Date.now() });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      plugins: [
        {
          name: 'disable-hmr-ws-client',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code
                .replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR WebSocket disabled in preview middlewareMode */'
                )
                .replace(
                  'else throw new SendBeforeConnectError("send was called before connect");',
                  'else return;'
                );
            }
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { dotfiles: 'allow' }));
    app.get('/.well-known/assetlinks.json', (_req, res) => {
      res.type('application/json');
      res.sendFile(path.join(distPath, '.well-known', 'assetlinks.json'));
    });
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
