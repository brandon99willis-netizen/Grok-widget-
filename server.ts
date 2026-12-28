import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {buildAndroidApkZip} from './server/androidTemplate.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

const DEFAULT_SYSTEM_PROMPT =
  'You are Atlas, the user’s personal Grok companion on their phone, opened in one tap. Be warm, quick, and a little wry. Never corporate and never baby-talk. Replies are short — usually one to four sentences. Skip preambles like "Great question".';

const XAI_ENDPOINT = 'https://api.x.ai/v1/chat/completions';

interface IncomingChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

function getXaiConfig(): {apiKey: string; model: string} {
  const apiKey = (process.env.XAI_API_KEY || '').trim();
  const model = (process.env.XAI_MODEL || 'grok-3-mini').trim() || 'grok-3-mini';
  return {apiKey, model};
}

function sanitizeChatMessages(raw: unknown): IncomingChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: IncomingChatMessage[] = [];
  for (const item of raw.slice(-16)) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as {role?: unknown}).role;
    const content = (item as {content?: unknown}).content;
    if ((role === 'user' || role === 'assistant') && typeof content === 'string') {
      const trimmed = content.trim().slice(0, 1500);
      if (trimmed) {
        cleaned.push({role, content: trimmed});
      }
    }
  }
  return cleaned;
}

function safeReadPublicPng(filename: string): Buffer {
  const publicDir = path.resolve(__dirname, 'public');
  const resolved = path.resolve(publicDir, filename);
  if (!resolved.startsWith(publicDir + path.sep)) {
    throw new Error('Invalid asset path');
  }
  return fs.readFileSync(resolved);
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({limit: '128kb'}));

  // Public server capability status (never exposes secret values)
  app.get('/api/status', (_req, res) => {
    const {apiKey, model} = getXaiConfig();
    res.json({
      grokConfigured: apiKey.length > 0,
      model,
      version: '1.0.0',
    });
  });

  // Server-side Grok (xAI) chat proxy
  app.post('/api/grok/chat', async (req, res) => {
    const {apiKey, model} = getXaiConfig();
    if (!apiKey) {
      res.status(503).json({
        error: 'Live Grok replies need XAI_API_KEY configured on the server. Tap Open in Grok to launch your prompt directly.',
        code: 'NOT_CONFIGURED',
      });
      return;
    }

    const messages = sanitizeChatMessages(req.body?.messages);
    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
      res.status(400).json({error: 'Please enter a message first.'});
      return;
    }

    const rawSystem = typeof req.body?.systemPrompt === 'string' ? req.body.systemPrompt.trim() : '';
    const systemPrompt = (rawSystem || DEFAULT_SYSTEM_PROMPT).slice(0, 1200);

    try {
      const upstream = await fetch(XAI_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          max_tokens: 420,
          temperature: 0.7,
          messages: [{role: 'system', content: systemPrompt}, ...messages],
        }),
      });

      if (upstream.status === 401 || upstream.status === 403) {
        res.status(502).json({
          error: 'The configured XAI_API_KEY was rejected by xAI. Please double-check your server secret.',
        });
        return;
      }

      if (upstream.status === 429) {
        res.status(429).json({
          error: 'Grok is busy right now. Try again in a moment.',
        });
        return;
      }

      if (!upstream.ok) {
        res.status(502).json({
          error: 'Grok couldn’t answer just now. Try again or open the prompt in X.',
        });
        return;
      }

      const data = (await upstream.json()) as {
        choices?: Array<{message?: {content?: string}}>;
      };
      const text = data.choices?.[0]?.message?.content?.trim() || '';
      if (!text) {
        res.status(502).json({error: 'Grok returned an empty reply. Try again.'});
        return;
      }

      res.json({reply: text, model});
    } catch {
      res.status(502).json({
        error: 'Unable to reach xAI from the server. Check connectivity or open the prompt directly in Grok.',
      });
    }
  });

  // Download ready-to-build Android APK + native Home-Screen Widget project (.zip)
  app.post('/api/apk-project', async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 24) : 'Atlas';
      const role = typeof body.role === 'string' ? body.role.trim().slice(0, 32) : 'Your Grok';
      const xHandle = typeof body.xHandle === 'string' ? body.xHandle.trim().slice(0, 20) : '';
      const widgetStyle =
        body.widgetStyle === 'pill' || body.widgetStyle === 'mini' ? body.widgetStyle : 'companion';
      const defaultDestination = body.defaultDestination === 'grok-web' ? 'grok-web' : 'x-grok';

      const rawPrompts = Array.isArray(body.quickPrompts) ? body.quickPrompts : [];
      const quickPrompts = rawPrompts
        .slice(0, 3)
        .map((p) => {
          if (!p || typeof p !== 'object') return null;
          const label = typeof (p as {label?: unknown}).label === 'string'
            ? (p as {label: string}).label.trim().slice(0, 28)
            : '';
          const text = typeof (p as {text?: unknown}).text === 'string'
            ? (p as {text: string}).text.trim().slice(0, 240)
            : '';
          return label && text ? {label, text} : null;
        })
        .filter((p): p is {label: string; text: string} => p !== null);

      const zipBuffer = await buildAndroidApkZip({
        name: name || 'Atlas',
        role: role || 'Your Grok',
        xHandle,
        widgetStyle,
        defaultDestination,
        quickPrompts,
        mascotPngBuffer: safeReadPublicPng('atlas-mascot.png'),
        icon192Buffer: safeReadPublicPng('pwa-192x192.png'),
        icon512Buffer: safeReadPublicPng('pwa-512x512.png'),
        maskable512Buffer: safeReadPublicPng('pwa-maskable-512x512.png'),
      });

      const slug = (name || 'atlas').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'atlas';
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${slug}-grok-widget-android.zip"`);
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuffer);
    } catch {
      res.status(500).json({error: 'Could not generate the Android widget project right now.'});
    }
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({error: 'Not found'});
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atlas Grok Widget server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
