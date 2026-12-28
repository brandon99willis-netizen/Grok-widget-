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

  // Public crawlable Privacy Policy HTML page required by Google Play Console
  app.get('/privacy', (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Privacy Policy — Atlas</title>
    <style>
      body {
        margin: 0;
        padding: 48px 20px;
        background: #0e0f11;
        color: #f3f1ec;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        line-height: 1.65;
      }
      main {
        max-width: 680px;
        margin: 0 auto;
        background: #141619;
        border: 1px solid rgba(243, 241, 236, 0.1);
        border-radius: 24px;
        padding: 36px 28px;
      }
      h1 {
        font-family: Georgia, serif;
        font-size: 2rem;
        margin: 0 0 8px;
        letter-spacing: -0.02em;
      }
      h2 {
        font-size: 1.05rem;
        margin: 28px 0 8px;
        color: #f3f1ec;
      }
      p, li { color: #a7a39b; font-size: 0.96rem; }
      ul { padding-left: 20px; }
      a { color: #f3f1ec; }
      .meta { font-size: 0.85rem; color: #6f6c66; margin-bottom: 24px; }
    </style>
  </head>
  <body>
    <main>
      <h1>Privacy Policy for Atlas</h1>
      <p class="meta">Last updated: ${new Date().toISOString().slice(0, 10)}</p>
      <p>Atlas is a lightweight home-screen widget and launcher that opens your chosen X and Grok pages in one tap.</p>

      <h2>Information We Collect</h2>
      <p>Atlas does <strong>not</strong> collect, store on external servers, sell, or share personal information.</p>
      <ul>
        <li>No account or login is required inside Atlas.</li>
        <li>No ads, advertising IDs, or third-party tracking SDKs are included.</li>
        <li>Widget customization settings and saved prompt history stay locally on your device.</li>
      </ul>

      <h2>Third-Party Services</h2>
      <p>When you tap a widget button, Atlas opens external links to X (x.com) or Grok (grok.com) in your browser or installed app. If you choose to use an optional server-side chat integration, your message is forwarded solely to answer that request and is not retained by Atlas. External services operate under their own privacy policies.</p>

      <h2>Children's Privacy</h2>
      <p>Atlas does not knowingly collect personal information from children under 13.</p>

      <h2>Changes to This Policy</h2>
      <p>Any updates to this policy will be posted on this page with an updated date.</p>

      <p style="margin-top: 32px;"><a href="/">← Back to Atlas</a></p>
    </main>
  </body>
</html>`);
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
      const applicationId =
        typeof body.applicationId === 'string' ? body.applicationId.trim().slice(0, 80) : '';
      const versionName =
        typeof body.versionName === 'string' ? body.versionName.trim().slice(0, 16) : '1.0.0';
      const versionCode =
        typeof body.versionCode === 'number' ? body.versionCode : Number(body.versionCode || 1);
      const privacyPolicyUrl =
        typeof body.privacyPolicyUrl === 'string' ? body.privacyPolicyUrl.trim().slice(0, 240) : '';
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
        applicationId,
        versionName,
        versionCode,
        privacyPolicyUrl,
        widgetStyle,
        defaultDestination,
        quickPrompts,
        mascotPngBuffer: safeReadPublicPng('atlas-mascot.png'),
        icon192Buffer: safeReadPublicPng('pwa-192x192.png'),
        icon512Buffer: safeReadPublicPng('pwa-512x512.png'),
        maskable512Buffer: safeReadPublicPng('pwa-maskable-512x512.png'),
        playStoreIconBuffer: safeReadPublicPng('play-store-icon-512x512.png'),
        featureGraphicBuffer: safeReadPublicPng('play-store-feature-1024x500.png'),
      });

      const slug = (name || 'atlas').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'atlas';
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${slug}-play-store-android.zip"`);
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuffer);
    } catch {
      res.status(500).json({error: 'Could not generate the Play Store Android project right now.'});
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
