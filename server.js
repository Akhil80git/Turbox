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

const SUGGESTION_APPS = [
  {
    id: 'dca-portal',
    name: 'DCA Portal',
    icon: '/assets/images/real_dca.png',
    iconClass: 'icon-dca-real',
    href: '/?open=dca-portal',
  },
  {
    id: 'pikashow',
    name: 'Pikashow',
    icon: '/assets/images/real_pikashow_fire.png',
    iconClass: 'icon-pikashow-real',
    href: '/?open=pikashow',
  },
  {
    id: 'blinkqr',
    name: 'BlinkQR',
    icon: '/assets/images/real_blinkqr_512.png',
    iconClass: 'icon-blinkqr-real',
    href: '/?open=blinkqr',
  },
  {
    id: 'p2pchat',
    name: 'P2PChat',
    icon: '/assets/images/real_p2pchat_pwa.png',
    iconClass: 'icon-blinkqr-real',
    href: '/pwa/p2pchat/',
  },
  {
    id: 'sheryians',
    name: 'Sheryians',
    icon: '/assets/images/real_sheryians.jpg',
    iconClass: 'icon-sheryians-real',
    href: '/pwa/sheryians/',
  },
];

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

// Standalone installable PWA installer & launcher hosted right on TurboHub
// Does NOT open the external website during install — only loads full-screen once installed (standalone mode) or explicitly launched.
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

  const suggestionsHtml = SUGGESTION_APPS
    .filter((s) => s.id !== item.id)
    .slice(0, 4)
    .map(
      (s) =>
        `<a class="suggest-item" href="${escapeHtml(s.href)}">` +
        `<div class="suggest-icon ${escapeHtml(s.iconClass)}"><img src="${escapeHtml(s.icon)}" alt="${escapeHtml(s.name)}"></div>` +
        `<span class="suggest-name">${escapeHtml(s.name)}</span>` +
        `</a>`
    )
    .join('');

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
<title>${safeName} — Install App</title>
<link rel="icon" type="${escapeHtml(item.iconMime)}" href="${safeIcon}">
<link rel="apple-touch-icon" href="${safeIcon}">
<link rel="manifest" href="/pwa/${item.id}/manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet">
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    height: 100%;
    font-family: "DM Sans", system-ui, -apple-system, sans-serif;
    background: #f8f9fa;
    color: #181a1b;
    -webkit-font-smoothing: antialiased;
  }
  .installer-view {
    min-height: 100vh;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 24px 16px;
  }
  .topbar-link {
    width: 100%;
    max-width: 310px;
    margin-bottom: 10px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #5f6368;
    text-decoration: none;
    font-size: 12.5px;
    font-weight: 500;
  }
  .topbar-link:hover { color: #181a1b; }
  .card {
    width: 100%;
    max-width: 310px;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 16px;
    padding: 20px 18px 16px;
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
  }
  .icon {
    width: 60px;
    height: 60px;
    border-radius: 15px;
    object-fit: cover;
    background: ${escapeHtml(item.bgColor)};
    border: 1px solid rgba(0, 0, 0, 0.08);
    flex-shrink: 0;
  }
  .title {
    font-family: "Plus Jakarta Sans", system-ui, sans-serif;
    font-size: 17px;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.2;
    color: #181a1b;
  }
  .btn-row {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .btn {
    width: 100%;
    min-height: 36px;
    padding: 8px 14px;
    border-radius: 9px;
    font-size: 13px;
    font-weight: 700;
    border: 1px solid #e5e7eb;
    background: #f8f9fa;
    color: #181a1b;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    text-decoration: none;
    transition: background-color 150ms ease, transform 120ms ease;
  }
  .btn:hover { background: #eef1f4; }
  .btn:active { transform: scale(0.98); }
  .btn-primary {
    background: #01875f;
    border-color: #01875f;
    color: #ffffff;
  }
  .btn-primary:hover { background: #01704f; }
  .btn-primary:disabled { background: #6b7280; border-color: #6b7280; cursor: default; }
  .status-box {
    margin-top: 12px;
    padding: 9px 11px;
    border-radius: 8px;
    background: #f8f9fa;
    border: 1px solid #e5e7eb;
    font-size: 12px;
    color: #4a4f55;
    line-height: 1.45;
    display: none;
  }
  .status-box.show { display: block; }
  .status-box.ok { background: #e6f4ef; border-color: #b7e1d1; color: #0b5d44; }
  .suggest-wrap {
    margin-top: 16px;
    padding-top: 14px;
    border-top: 1px solid #e5e7eb;
    text-align: left;
  }
  .suggest-label {
    font-size: 11px;
    font-weight: 700;
    color: #5f6368;
    margin-bottom: 8px;
  }
  .suggest-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .suggest-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 6px 2px;
    border-radius: 10px;
    color: inherit;
    text-decoration: none;
    transition: background-color 130ms ease;
  }
  .suggest-item:hover { background: #f3f4f6; }
  .suggest-icon {
    position: relative;
    width: 40px;
    height: 40px;
    border-radius: 10px;
    overflow: hidden;
    background: #f3f4f6;
    border: 1px solid rgba(0, 0, 0, 0.07);
    margin: 0 auto 4px;
    box-shadow: 0 1px 4px rgba(15, 23, 42, 0.06);
  }
  .suggest-icon img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .suggest-icon.icon-dca-real { background: #0f172a; }
  .suggest-icon.icon-dca-real img { transform: scale(1.36); }
  .suggest-icon.icon-pikashow-real { background: #3d3e42; }
  .suggest-icon.icon-pikashow-real img { transform: scale(1.26); }
  .suggest-icon.icon-blinkqr-real { background: #0a0a12; }
  .suggest-icon.icon-blinkqr-real img { transform: scale(1.04); }
  .suggest-icon.icon-sheryians-real { background: #000000; }
  .suggest-name {
    font-size: 10px;
    font-weight: 600;
    color: #181a1b;
    width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .app-shell {
    position: fixed;
    inset: 0;
    background: ${escapeHtml(item.bgColor)};
    display: none;
    flex-direction: column;
  }
  .app-shell.active { display: flex; }
  .app-shell iframe { flex: 1; width: 100%; border: 0; background: #ffffff; }
  @media (display-mode: standalone) {
    .installer-view { display: none !important; }
    .app-shell { display: flex !important; }
  }
</style>
</head>
<body>
<main class="installer-view" id="installerView">
  <a href="/" class="topbar-link">← TurboHub</a>
  <section class="card" style="text-align:center;">
    <img src="${safeIcon}" alt="${safeName}" class="icon" style="margin:0 auto 10px; display:block;">
    <h1 class="title" style="margin-bottom:14px;">${safeName}</h1>
    <div class="btn-row">
      <button type="button" class="btn btn-primary" id="installBtn">Install</button>
      <button type="button" class="btn" id="openAppBtn" style="display:none;">Open</button>
    </div>
    <div class="status-box" id="statusBox" role="status" aria-live="polite"></div>
    <div class="suggest-wrap">
      <div class="suggest-label">More apps</div>
      <div class="suggest-grid">${suggestionsHtml}</div>
    </div>
  </section>
</main>

<div class="app-shell" id="appShell"></div>

<script>
  const APP_URL = ${JSON.stringify(item.url)};
  const APP_NAME = ${JSON.stringify(item.name)};
  const APP_SHORT = ${JSON.stringify(item.shortName)};

  let deferredPrompt = null;
  let autoPrompted = false;
  const installBtn = document.getElementById('installBtn');
  const openAppBtn = document.getElementById('openAppBtn');
  const statusBox = document.getElementById('statusBox');
  const installerView = document.getElementById('installerView');
  const appShell = document.getElementById('appShell');

  function mountAppIframe() {
    if (appShell.querySelector('iframe')) return;
    const frame = document.createElement('iframe');
    frame.src = APP_URL;
    frame.title = APP_NAME;
    frame.setAttribute('allow', 'camera; microphone; clipboard-read; clipboard-write; fullscreen; display-capture; geolocation');
    appShell.appendChild(frame);
  }

  function showStatus(msg, ok = false) {
    statusBox.textContent = msg;
    statusBox.className = 'status-box show' + (ok ? ' ok' : '');
  }

  // Only load the external site when launched as an installed standalone app
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone) {
    mountAppIframe();
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/pwa/sw.js', { scope: '/pwa/' }).catch(() => {});
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.disabled = false;
    installBtn.textContent = 'Install ' + APP_SHORT;

    // Trigger native install popup immediately when browser allows active gesture (skips the extra click)
    const canAutoPrompt =
      !autoPrompted &&
      !isStandalone &&
      navigator.userActivation &&
      navigator.userActivation.isActive;

    if (canAutoPrompt) {
      autoPrompted = true;
      deferredPrompt.prompt().then(() => deferredPrompt.userChoice).then((result) => {
        if (result.outcome === 'accepted') {
          installBtn.textContent = 'Installed';
          installBtn.disabled = true;
          openAppBtn.style.display = 'inline-flex';
          showStatus(APP_SHORT + ' installed — open it anytime from your home screen.', true);
        }
        deferredPrompt = null;
      }).catch(() => {});
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installBtn.textContent = 'Installed';
    installBtn.disabled = true;
    openAppBtn.style.display = 'inline-flex';
    showStatus(APP_SHORT + ' is now installed on your home screen / apps menu.', true);
  });

  installBtn.addEventListener('click', async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const result = await deferredPrompt.userChoice;
      if (result.outcome === 'accepted') {
        installBtn.textContent = 'Installed';
        installBtn.disabled = true;
        openAppBtn.style.display = 'inline-flex';
        showStatus(APP_SHORT + ' installed — open it anytime from your home screen.', true);
      } else {
        showStatus('Install cancelled. Tap Install again whenever you are ready.');
      }
      deferredPrompt = null;
    } else {
      showStatus('In your browser menu (⋮ or Share), tap "Install app" or "Add to Home screen" to install ' + APP_SHORT + ' directly on this device.');
    }
  });

  openAppBtn.addEventListener('click', () => {
    mountAppIframe();
    installerView.style.display = 'none';
    appShell.classList.add('active');
  });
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
