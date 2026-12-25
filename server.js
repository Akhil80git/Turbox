import express from 'express';
import fs from 'fs/promises';
import JSZip from 'jszip';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const ALLOWED_VIDEO_URL =
  'https://github.com/Akhil80git/TurboHub/releases/download/788/Video.by._.the.explorer.__.DhTL-DIR5ue.mp4';

const IMAGES_DIR = path.join(__dirname, 'src', 'assets', 'images');

// Allowlisted web apps / PWAs with verified real icons & metadata
const PWA_APPS = {
  p2pchat: {
    id: 'p2pchat',
    name: 'P2PChat',
    shortName: 'P2PChat',
    fileSlug: 'P2PChat-PWA',
    description:
      'Instant peer-to-peer WebRTC chat and HD calls opened directly by scanning a QR code or username.',
    url: 'https://p2pchat-lake.vercel.app/',
    iconFile: 'real_p2pchat_pwa.png',
    iconExt: 'png',
    iconMime: 'image/png',
    iconSize: '512x512',
    themeColor: '#07070a',
    bgColor: '#07070a',
  },
  sheryians: {
    id: 'sheryians',
    name: 'Sheryians Coding School',
    shortName: 'Sheryians',
    fileSlug: 'Sheryians-Coding-School-PWA',
    description:
      'Learn coding with Sheryians Coding School. Explore web development, data science, and job-ready programs in India.',
    url: 'https://sheryians.com/',
    iconFile: 'real_sheryians.jpg',
    iconExt: 'jpg',
    iconMime: 'image/jpeg',
    iconSize: '1440x1440',
    themeColor: '#000000',
    bgColor: '#000000',
  },
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Serve generated & extracted visual assets without exposing server/config files
app.use(
  '/assets/images',
  express.static(IMAGES_DIR, {
    maxAge: '7d',
    dotfiles: 'deny',
  })
);

// Lightweight service worker enabling native PWA install prompts for /pwa/:id/
app.get('/pwa/sw.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', '/pwa/');
  res.setHeader('Cache-Control', 'no-cache');
  res.send(`self.addEventListener('install', (e) => {
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
`);
});

// Real W3C Web App Manifest for each TurboHub-wrapped PWA
app.get('/pwa/:id/manifest.webmanifest', (req, res) => {
  const item = PWA_APPS[req.params.id];
  if (!item) {
    return res.status(404).json({ error: 'App not found' });
  }
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.json({
    id: `/pwa/${item.id}/`,
    name: item.name,
    short_name: item.shortName,
    description: item.description,
    start_url: `/pwa/${item.id}/`,
    scope: `/pwa/${item.id}/`,
    display: 'standalone',
    background_color: item.bgColor,
    theme_color: item.themeColor,
    icons: [
      {
        src: `/assets/images/${item.iconFile}`,
        sizes: item.iconSize,
        type: item.iconMime,
        purpose: 'any',
      },
      {
        src: `/assets/images/${item.iconFile}`,
        sizes: item.iconSize,
        type: item.iconMime,
        purpose: 'maskable',
      },
    ],
  });
});

// Standalone installable PWA launcher page hosted right on TurboHub
app.get(['/pwa/:id', '/pwa/:id/'], (req, res) => {
  const item = PWA_APPS[req.params.id];
  if (!item) {
    return res.status(404).send('App not found');
  }

  const safeName = escapeHtml(item.name);
  const safeShort = escapeHtml(item.shortName);
  const safeDesc = escapeHtml(item.description);
  const safeUrl = escapeHtml(item.url);
  const safeIcon = `/assets/images/${item.iconFile}`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="theme-color" content="${escapeHtml(item.themeColor)}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${safeShort}">
<meta name="description" content="${safeDesc}">
<title>${safeName} — TurboHub App</title>
<link rel="icon" type="${escapeHtml(item.iconMime)}" href="${safeIcon}">
<link rel="apple-touch-icon" href="${safeIcon}">
<link rel="manifest" href="/pwa/${item.id}/manifest.webmanifest">
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { height: 100%; font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; overflow: hidden; }
  .shell { display: flex; flex-direction: column; height: 100vh; height: 100dvh; }
  .bar {
    height: 52px; flex-shrink: 0; background: #ffffff; color: #181a1b;
    border-bottom: 1px solid #e5e7eb; padding: 0 14px;
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
  }
  .left { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .app-icon { width: 30px; height: 30px; border-radius: 7px; object-fit: cover; background: ${escapeHtml(item.bgColor)}; flex-shrink: 0; }
  .title { font-size: 14px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
  .btn {
    display: inline-flex; align-items: center; justify-content: center;
    height: 34px; padding: 0 12px; border-radius: 7px; font-size: 12.5px; font-weight: 600;
    border: 1px solid #e5e7eb; background: #f8f9fa; color: #181a1b;
    text-decoration: none; cursor: pointer; white-space: nowrap;
  }
  .btn:hover { background: #eef1f4; }
  .btn-primary { background: #01875f; border-color: #01875f; color: #ffffff; }
  .btn-primary:hover { background: #01704f; }
  iframe { flex: 1; width: 100%; border: 0; background: #ffffff; }
  @media (display-mode: standalone) { .bar { display: none; } }
  .install-sheet {
    position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%);
    width: min(440px, calc(100vw - 24px));
    background: #ffffff; color: #181a1b;
    border: 1px solid #e5e7eb; border-radius: 16px;
    box-shadow: 0 20px 50px rgba(15, 23, 42, 0.24);
    padding: 16px; z-index: 25;
    display: none; align-items: center; gap: 14px;
  }
  .install-sheet.show { display: flex; }
  .sheet-icon { width: 52px; height: 52px; border-radius: 12px; object-fit: cover; background: ${escapeHtml(item.bgColor)}; flex-shrink: 0; }
  .sheet-copy { flex: 1; min-width: 0; }
  .sheet-copy strong { display: block; font-size: 15px; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sheet-copy span { display: block; font-size: 12.5px; color: #5f6368; margin-top: 2px; }
  .sheet-close {
    width: 28px; height: 28px; border: none; border-radius: 999px;
    background: #f1f3f4; color: #4a4f55; cursor: pointer; font-size: 16px; flex-shrink: 0;
  }
  @media (display-mode: standalone) { .bar, .install-sheet { display: none !important; } }
  .hint {
    position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%);
    background: rgba(17, 24, 39, 0.94); color: #f8fafc; font-size: 12.5px;
    padding: 11px 16px; border-radius: 10px; box-shadow: 0 12px 30px rgba(0,0,0,0.3);
    display: none; max-width: calc(100vw - 32px); text-align: center; z-index: 30;
    line-height: 1.45;
  }
</style>
</head>
<body>
<div class="shell">
  <header class="bar">
    <div class="left">
      <a href="/" class="btn" aria-label="Back to TurboHub">← Hub</a>
      <img src="${safeIcon}" alt="${safeName}" class="app-icon">
      <span class="title">${safeName}</span>
    </div>
    <div class="actions">
      <button type="button" class="btn btn-primary" id="installBtn">Install App</button>
    </div>
  </header>
  <iframe
    src="${safeUrl}"
    title="${safeName}"
    allow="camera; microphone; clipboard-read; clipboard-write; fullscreen; display-capture; geolocation"
  ></iframe>
</div>

<div class="install-sheet" id="installSheet" role="region" aria-label="Install ${safeName}">
  <img src="${safeIcon}" alt="${safeName}" class="sheet-icon">
  <div class="sheet-copy">
    <strong>${safeName}</strong>
    <span id="sheetStatus">Ready to install directly — no ZIP or extract.</span>
  </div>
  <button type="button" class="btn btn-primary" id="sheetInstallBtn">Install</button>
  <button type="button" class="sheet-close" id="sheetCloseBtn" aria-label="Dismiss">×</button>
</div>

<div class="hint" id="hintBox" role="status"></div>
<script>
  let deferredPrompt = null;
  const installBtn = document.getElementById('installBtn');
  const installSheet = document.getElementById('installSheet');
  const sheetInstallBtn = document.getElementById('sheetInstallBtn');
  const sheetCloseBtn = document.getElementById('sheetCloseBtn');
  const sheetStatus = document.getElementById('sheetStatus');
  const hintBox = document.getElementById('hintBox');
  const wantsInstall = new URLSearchParams(window.location.search).get('install') === '1';

  function showHint(msg) {
    hintBox.textContent = msg;
    hintBox.style.display = 'block';
    clearTimeout(showHint._t);
    showHint._t = setTimeout(() => { hintBox.style.display = 'none'; }, 6000);
  }

  function markInstalled() {
    installBtn.textContent = 'Installed';
    installBtn.disabled = true;
    sheetInstallBtn.textContent = 'Installed';
    sheetInstallBtn.disabled = true;
    sheetStatus.textContent = 'Added to your device.';
    setTimeout(() => installSheet.classList.remove('show'), 2200);
  }

  if (wantsInstall && !window.matchMedia('(display-mode: standalone)').matches) {
    installSheet.classList.add('show');
  }

  sheetCloseBtn.addEventListener('click', () => {
    installSheet.classList.remove('show');
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/pwa/sw.js', { scope: '/pwa/' }).catch(() => {});
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    sheetStatus.textContent = 'Tap Install to add ${safeShort} directly.';
    if (!window.matchMedia('(display-mode: standalone)').matches) {
      installSheet.classList.add('show');
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    markInstalled();
    showHint('${safeShort} installed on your device.');
  });

  async function triggerInstall() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const result = await deferredPrompt.userChoice;
      if (result.outcome === 'accepted') {
        markInstalled();
      }
      deferredPrompt = null;
    } else {
      installSheet.classList.remove('show');
      showHint('In your browser menu (⋮ or Share), tap "Install app" / "Add to Home screen" to install ${safeShort} directly with no ZIP.');
    }
  }

  installBtn.addEventListener('click', triggerInstall);
  sheetInstallBtn.addEventListener('click', triggerInstall);
</script>
</body>
</html>`);
});

// Downloadable self-contained PWA package (.zip) generated right from TurboHub
app.get('/api/pwa/:id/download', async (req, res) => {
  const item = PWA_APPS[req.params.id];
  if (!item) {
    return res.status(404).send('App not found');
  }

  try {
    const iconBytes = await fs.readFile(path.join(IMAGES_DIR, item.iconFile));
    const iconName = `icon.${item.iconExt}`;
    const zip = new JSZip();

    zip.file(iconName, iconBytes);
    zip.file(
      'manifest.webmanifest',
      JSON.stringify(
        {
          name: item.name,
          short_name: item.shortName,
          description: item.description,
          start_url: './index.html',
          display: 'standalone',
          background_color: item.bgColor,
          theme_color: item.themeColor,
          icons: [
            {
              src: `./${iconName}`,
              sizes: item.iconSize,
              type: item.iconMime,
              purpose: 'any maskable',
            },
          ],
        },
        null,
        2
      )
    );
    zip.file(
      'sw.js',
      `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
`
    );
    zip.file(
      'index.html',
      `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="theme-color" content="${escapeHtml(item.themeColor)}">
<title>${escapeHtml(item.name)}</title>
<link rel="icon" type="${escapeHtml(item.iconMime)}" href="./${iconName}">
<link rel="apple-touch-icon" href="./${iconName}">
<link rel="manifest" href="./manifest.webmanifest">
<style>
  html, body, iframe { margin: 0; padding: 0; width: 100%; height: 100%; border: 0; background: ${escapeHtml(item.bgColor)}; }
</style>
</head>
<body>
<iframe src="${escapeHtml(item.url)}" title="${escapeHtml(item.name)}" allow="camera; microphone; clipboard-read; clipboard-write; fullscreen; display-capture"></iframe>
<script>
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
</script>
</body>
</html>
`
    );
    zip.file(
      'README.txt',
      `${item.name} — TurboHub PWA Package
====================================

Source App: ${item.url}

Option 1 (Quick Open):
Open index.html directly in your browser to launch ${item.name}.

Option 2 (Install as Standalone PWA):
Serve this folder over localhost or HTTPS (for example: npx serve .),
then click "Install app" in Chrome or Edge.

Packaged by TurboHub.
`
    );

    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${item.fileSlug}.zip"`);
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  } catch (err) {
    console.error('Failed to build PWA package:', err);
    res.status(500).send('Unable to generate PWA package');
  }
});

// Stream the allowlisted demo MP4 with video/mp4 content type and HTTP Range support
app.get('/api/video/demo', async (req, res) => {
  try {
    const upstreamHeaders = {};
    if (req.headers.range) {
      upstreamHeaders.Range = req.headers.range;
    }

    const upstream = await fetch(ALLOWED_VIDEO_URL, {
      headers: upstreamHeaders,
      redirect: 'follow',
    });

    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).send('Video unavailable');
    }

    res.status(upstream.status);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }

    const contentRange = upstream.headers.get('content-range');
    if (contentRange) {
      res.setHeader('Content-Range', contentRange);
    }

    if (req.method === 'HEAD' || !upstream.body) {
      return res.end();
    }

    const nodeStream = Readable.fromWeb(upstream.body);
    req.on('close', () => {
      nodeStream.destroy();
    });
    nodeStream.pipe(res);
  } catch (err) {
    console.error('Failed to stream demo video:', err);
    if (!res.headersSent) {
      res.status(502).send('Unable to load video stream');
    }
  }
});

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.use((req, res) => {
  if (req.method === 'GET' && !req.path.includes('.')) {
    return res.sendFile(path.join(__dirname, 'index.html'));
  }
  res.status(404).send('Not found');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`TurboHub running at http://0.0.0.0:${PORT}`);
});
