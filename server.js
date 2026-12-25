import express from 'express';
import fsSync from 'fs';
import fs from 'fs/promises';
import JSZip from 'jszip';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import zlib from 'zlib';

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
    subtitle: 'Direct Peer Chat & Calls · PWA',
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
    screenshots: [
      { type: 'img', src: '/assets/images/shots/p2p_qr.jpg', alt: 'P2PChat main chats screen' },
      { type: 'img', src: '/assets/images/shots/p2p_6_online.jpg', alt: 'P2PChat global users' },
      { type: 'img', src: '/assets/images/shots/p2p_calls.jpg', alt: 'P2PChat HD calls screen' },
      { type: 'img', src: '/assets/images/shots/p2p_5_requests.jpg', alt: 'P2PChat message requests' },
      { type: 'img', src: '/assets/images/shots/p2p_7_ext.jpg', alt: 'P2PChat extension browser' },
      { type: 'img', src: '/assets/images/shots/p2p_4_profile.jpg', alt: 'P2PChat create profile' },
      { type: 'img', src: '/assets/images/shots/p2p_settings.jpg', alt: 'P2PChat settings screen' },
      { type: 'img', src: '/assets/images/shots/p2p_9_light.jpg', alt: 'P2PChat light theme' },
      { type: 'img', src: '/assets/images/shots/p2p_10_selfchat.jpg', alt: 'P2PChat self chat notes' },
    ],
  },
  sheryians: {
    id: 'sheryians',
    name: 'Sheryians Coding School',
    shortName: 'Sheryians',
    subtitle: 'Learn Coding & Development · Educational',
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
    screenshots: [
      { type: 'img', src: '/assets/images/shots/sheryians_1.jpg', alt: 'Sheryians Coding School home' },
      { type: 'img', src: '/assets/images/shots/sheryians_2.jpg', alt: 'Sheryians community & start learning' },
      { type: 'img', src: '/assets/images/shots/sheryians_3.jpg', alt: 'Sheryians courses overview' },
      { type: 'img', src: '/assets/images/shots/sheryians_4.jpg', alt: 'Sheryians campus events & reviews' },
      { type: 'img', src: '/assets/images/shots/sheryians_5.jpg', alt: 'Sheryians YouTube tutorials' },
      { type: 'img', src: '/assets/images/shots/sheryians_6.jpg', alt: 'Sheryians live AI cohorts' },
      { type: 'img', src: '/assets/images/shots/sheryians_7.jpg', alt: 'Why Sheryians comparison' },
    ],
  },
};

const SUGGESTION_APPS = [
  {
    id: 'dca-portal',
    name: 'DCA Portal',
    icon: '/assets/images/thumbs/dca.jpg',
    iconClass: 'icon-dca-real',
    href: '/?open=dca-portal',
  },
  {
    id: 'pikashow',
    name: 'Pikashow',
    icon: '/assets/images/thumbs/pikashow.jpg',
    iconClass: 'icon-pikashow-real',
    href: '/?open=pikashow',
  },
  {
    id: 'blinkqr',
    name: 'BlinkQR',
    icon: '/assets/images/thumbs/blinkqr.jpg',
    iconClass: 'icon-blinkqr-real',
    href: '/?open=blinkqr',
  },
  {
    id: 'p2pchat',
    name: 'P2PChat',
    icon: '/assets/images/thumbs/p2pchat.jpg',
    iconClass: 'icon-blinkqr-real',
    href: '/pwa/p2pchat/',
  },
  {
    id: 'sheryians',
    name: 'Sheryians',
    icon: '/assets/images/thumbs/sheryians.jpg',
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

// Load pre-verified catalog of live user-provided sites & PWAs (strict allowlist)
let EXTRA_SITES = [];
try {
  const raw = fsSync.readFileSync(path.join(__dirname, 'src', 'data', 'sites.json'), 'utf8');
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) EXTRA_SITES = parsed;
} catch {
  EXTRA_SITES = [];
}

const EXTRA_SITES_BY_ID = Object.create(null);
for (const s of EXTRA_SITES) {
  if (!s || !s.id || PWA_APPS[s.id]) continue;
  const shotList = Array.isArray(s.shots) && s.shots.length ? s.shots : s.shot ? [s.shot] : [];
  const iconSrc = s.icon || shotList[0] || '/assets/images/thumbs/p2pchat.jpg';
  EXTRA_SITES_BY_ID[s.id] = {
    id: s.id,
    name: s.fullName || s.name,
    shortName: s.name,
    subtitle: s.subtitle || 'Web App',
    description: s.desc || s.fullName || s.name,
    url: s.url,
    iconSrc,
    iconMime: iconSrc.endsWith('.png') ? 'image/png' : iconSrc.endsWith('.svg') ? 'image/svg+xml' : 'image/jpeg',
    iconSize: s.icon ? '512x512' : '390x844',
    themeColor: s.themeColor || s.color || '#01875f',
    bgColor: s.color || '#0f172a',
    frameBlocked: Boolean(s.frameBlocked),
    screenshots: shotList.map((src, i) => ({ type: 'img', src, alt: `${s.name} screenshot ${i + 1}` })),
  };
}

// Pre-serialized + pre-gzipped site catalog & home HTML for instant 0-round-trip boot
const SITES_JSON_STR = JSON.stringify(EXTRA_SITES);
const SITES_JSON_BUF = Buffer.from(SITES_JSON_STR, 'utf8');
const SITES_JSON_GZ = zlib.gzipSync(SITES_JSON_BUF, { level: 6 });
const SAFE_INLINE_SITES = SITES_JSON_STR.replace(/</g, '\\u003c');

let HOME_HTML_BUF = null;
let HOME_HTML_GZ = null;
try {
  const rawHome = fsSync.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const inlined = rawHome.replace(
    '<!--__INLINE_SITES__-->',
    `<script>window.__INITIAL_SITES__=${SAFE_INLINE_SITES};</script>`
  );
  HOME_HTML_BUF = Buffer.from(inlined, 'utf8');
  HOME_HTML_GZ = zlib.gzipSync(HOME_HTML_BUF, { level: 6 });
} catch {
  HOME_HTML_BUF = null;
  HOME_HTML_GZ = null;
}

function sendCompressed(req, res, contentType, rawBuf, gzBuf, cacheControl) {
  res.setHeader('Content-Type', contentType);
  res.setHeader('Vary', 'Accept-Encoding');
  if (cacheControl) res.setHeader('Cache-Control', cacheControl);
  const accept = req.headers['accept-encoding'] || '';
  if (gzBuf && /\bgzip\b/i.test(accept)) {
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', String(gzBuf.length));
    return res.send(gzBuf);
  }
  res.setHeader('Content-Length', String(rawBuf.length));
  return res.send(rawBuf);
}

function getPwaItem(id) {
  if (Object.prototype.hasOwnProperty.call(PWA_APPS, id)) return PWA_APPS[id];
  if (Object.prototype.hasOwnProperty.call(EXTRA_SITES_BY_ID, id)) return EXTRA_SITES_BY_ID[id];
  return null;
}

// Read-only allowlisted site catalog for home grid (pre-gzipped)
app.get('/api/sites', (req, res) => {
  return sendCompressed(req, res, 'application/json; charset=utf-8', SITES_JSON_BUF, SITES_JSON_GZ, 'public, max-age=3600');
});

// Serve generated & extracted visual assets with aggressive browser caching
app.use(
  '/assets/images',
  express.static(IMAGES_DIR, {
    maxAge: '30d',
    etag: true,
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
  const item = getPwaItem(req.params.id);
  if (!item) {
    return res.status(404).json({ error: 'App not found' });
  }
  const iconHref = item.iconFile ? `/assets/images/${item.iconFile}` : item.iconSrc;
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
        src: iconHref,
        sizes: item.iconSize,
        type: item.iconMime,
        purpose: 'any',
      },
      {
        src: iconHref,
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
  const item = getPwaItem(req.params.id);
  if (!item) {
    return res.status(404).send('App not found');
  }

  const safeName = escapeHtml(item.name);
  const safeShort = escapeHtml(item.shortName);
  const safeSub = escapeHtml(item.subtitle || '');
  const safeDesc = escapeHtml(item.description);
  const safeIcon = escapeHtml(item.iconFile ? `/assets/images/${item.iconFile}` : item.iconSrc);
  const safeSiteUrl = escapeHtml(item.url);

  const shotsHtml = (item.screenshots || [])
    .map((s, idx) => {
      if (s.type === 'img') {
        const loadAttrs = idx < 2 ? 'decoding="async" fetchpriority="high"' : 'loading="lazy" decoding="async"';
        return (
          `<button type="button" class="shot-card" data-zoom="${escapeHtml(s.src)}" data-alt="${escapeHtml(s.alt)}" aria-label="Preview ${escapeHtml(s.alt)}">` +
          `<img src="${escapeHtml(s.src)}" alt="${escapeHtml(s.alt)}" ${loadAttrs} referrerpolicy="no-referrer">` +
          `</button>`
        );
      }
      let middle = '';
      if (s.qr) {
        middle = `<div class="mini-qr-box"><svg width="54" height="54" viewBox="0 0 24 24" fill="currentColor"><path d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm10-2h2v2h-2v-2zm2 2h2v2h-2v-2zm-2 2h2v2h-2v-2zm4-4h2v6h-2v-6zm-4 6h4v2h-4v-2z"/></svg></div>`;
      } else if (s.call) {
        middle = `<div class="mini-call-avatar">${escapeHtml(s.call)}</div><div class="mini-call-actions"><span class="mini-call-dot">M</span><span class="mini-call-dot">V</span><span class="mini-call-dot end">×</span></div>`;
      } else if (s.rows) {
        const rowsHtml = s.rows
          .map(([k, v]) => `<div class="mini-row"><span>${escapeHtml(k)}</span><span style="opacity:.65">${escapeHtml(v)}</span></div>`)
          .join('');
        const barHtml = typeof s.bar === 'number'
          ? `<div class="mini-bar"><span style="width:${s.bar}%"></span></div>`
          : '';
        middle = `<div class="mini-block">${rowsHtml}${barHtml}</div>`;
      }
      const btnHtml = s.btn ? `<div class="mini-btn">${escapeHtml(s.btn)}</div>` : '';
      return (
        `<div class="shot-card mini-card ${escapeHtml(s.theme || 'mini-dark')}">` +
        `<div class="mini-head"><span>${escapeHtml(s.headLeft)}</span><span>${escapeHtml(s.headRight)}</span></div>` +
        `<div class="mini-title">${escapeHtml(s.title)}</div>` +
        `<div class="mini-sub">${escapeHtml(s.sub)}</div>` +
        middle +
        btnHtml +
        `</div>`
      );
    })
    .join('');

  const suggestionsHtml = SUGGESTION_APPS
    .filter((s) => s.id !== item.id)
    .slice(0, 4)
    .map(
      (s) =>
        `<a class="suggest-item" href="${escapeHtml(s.href)}">` +
        `<div class="suggest-icon ${escapeHtml(s.iconClass)}"><img src="${escapeHtml(s.icon)}" alt="${escapeHtml(s.name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer"></div>` +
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
    min-height: 100%;
    font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;
    background: #ffffff;
    color: #16181a;
    -webkit-font-smoothing: antialiased;
  }
  .installer-view {
    min-height: 100vh;
    min-height: 100dvh;
    background: #ffffff;
  }
  .detail-inner {
    width: 100%;
    max-width: 720px;
    margin: 0 auto;
    padding: 14px 16px 40px;
  }
  .topbar-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    color: #666c74;
    text-decoration: none;
    font-size: 13.5px;
    font-weight: 600;
    margin-bottom: 12px;
  }
  .topbar-link:hover { color: #16181a; }
  .detail-head {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-bottom: 18px;
  }
  .icon {
    width: 66px;
    height: 66px;
    border-radius: 16px;
    object-fit: cover;
    background: ${escapeHtml(item.bgColor)};
    border: 1px solid rgba(0, 0, 0, 0.08);
    flex-shrink: 0;
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);
  }
  .detail-meta { min-width: 0; flex: 1; }
  .title {
    font-size: 21px;
    font-weight: 800;
    letter-spacing: -0.025em;
    line-height: 1.2;
    color: #16181a;
    margin-bottom: 4px;
    text-wrap: balance;
  }
  .subtitle {
    font-size: 13px;
    font-weight: 500;
    color: #666c74;
    line-height: 1.35;
  }
  .btn-row {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 24px;
  }
  .btn {
    width: 100%;
    height: 44px;
    padding: 0 16px;
    border-radius: 10px;
    font-size: 14px;
    font-weight: 700;
    border: 1px solid #e6e8eb;
    background: #f5f6f8;
    color: #16181a;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    text-decoration: none;
    transition: background-color 140ms ease, transform 120ms ease;
  }
  .btn:hover { background: #eceef1; }
  .btn:active { transform: scale(0.98); }
  .btn-primary {
    background: #01875f;
    border-color: #01875f;
    color: #ffffff;
  }
  .btn-primary:hover { background: #01704f; }
  .btn-primary:disabled { background: #6b7280; border-color: #6b7280; cursor: default; }
  .status-box {
    margin: -14px 0 22px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #f5f6f8;
    border: 1px solid #e6e8eb;
    font-size: 12.5px;
    color: #4a4f55;
    line-height: 1.45;
    display: none;
  }
  .status-box.show { display: block; }
  .status-box.ok { background: #e6f4ef; border-color: #b7e1d1; color: #0b5d44; }
  .section-title {
    font-size: 15px;
    font-weight: 700;
    letter-spacing: -0.015em;
    color: #16181a;
    margin-bottom: 12px;
  }
  .shots-strip {
    display: flex;
    gap: 12px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    -webkit-overflow-scrolling: touch;
    padding: 2px 2px 10px;
    margin: 0 -2px 20px;
    scrollbar-width: thin;
    scrollbar-color: #d1d5db transparent;
  }
  .shots-strip::-webkit-scrollbar { height: 5px; }
  .shots-strip::-webkit-scrollbar-thumb { background: #d1d5db; border-radius: 999px; }
  .shot-card {
    flex: 0 0 162px;
    aspect-ratio: 9 / 16;
    scroll-snap-align: start;
    border-radius: 14px;
    overflow: hidden;
    border: 1px solid #e6e8eb;
    background: #f5f6f8;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06);
    padding: 0;
    cursor: zoom-in;
    display: block;
    text-align: left;
    transition: transform 150ms ease;
  }
  .shot-card:hover { transform: translateY(-2px); }
  .shot-card img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .shot-card.mini-card {
    cursor: default;
    padding: 12px 11px;
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .shot-card.mini-card:hover { transform: none; }
  .mini-dark { background: #0d1016; color: #f3f4f6; border-color: #1f2430; }
  .mini-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 10px;
    font-weight: 700;
    opacity: 0.9;
    padding-bottom: 6px;
    border-bottom: 1px solid rgba(148, 163, 184, 0.22);
  }
  .mini-title { font-size: 13px; font-weight: 800; line-height: 1.2; letter-spacing: -0.02em; }
  .mini-sub { font-size: 10px; line-height: 1.4; opacity: 0.72; }
  .mini-block {
    border-radius: 9px;
    padding: 9px;
    background: rgba(148, 163, 184, 0.14);
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .mini-row { display: flex; align-items: center; justify-content: space-between; font-size: 10px; font-weight: 600; }
  .mini-bar { height: 5px; border-radius: 999px; background: rgba(148, 163, 184, 0.28); overflow: hidden; }
  .mini-bar > span { display: block; height: 100%; border-radius: 999px; background: #01875f; }
  .mini-btn {
    margin-top: auto;
    height: 30px;
    border-radius: 8px;
    background: #01875f;
    color: #ffffff;
    font-size: 10px;
    font-weight: 700;
    display: grid;
    place-items: center;
  }
  .mini-qr-box {
    width: 82px;
    height: 82px;
    margin: 8px auto;
    border-radius: 12px;
    background: #ffffff;
    border: 2px solid #01875f;
    display: grid;
    place-items: center;
    color: #0f172a;
  }
  .mini-call-avatar {
    width: 60px;
    height: 60px;
    border-radius: 999px;
    margin: 18px auto 6px;
    background: linear-gradient(135deg, #01875f, #0ea5e9);
    display: grid;
    place-items: center;
    color: #ffffff;
    font-size: 18px;
    font-weight: 800;
  }
  .mini-call-actions { margin-top: auto; display: flex; justify-content: center; gap: 10px; }
  .mini-call-dot {
    width: 30px;
    height: 30px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.14);
    display: grid;
    place-items: center;
    font-size: 11px;
  }
  .mini-call-dot.end { background: #dc2626; }
  .suggest-wrap {
    padding-top: 18px;
    border-top: 1px solid #e6e8eb;
    text-align: left;
  }
  .suggest-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
  .suggest-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 8px 4px;
    border-radius: 12px;
    color: inherit;
    text-decoration: none;
    transition: background-color 130ms ease;
  }
  .suggest-item:hover { background: #f5f6f8; }
  .suggest-icon {
    position: relative;
    width: 54px;
    height: 54px;
    border-radius: 14px;
    overflow: hidden;
    background: #f5f6f8;
    border: 1px solid rgba(0, 0, 0, 0.07);
    margin: 0 auto 6px;
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06);
  }
  .suggest-icon img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .suggest-icon.icon-dca-real { background: #0f172a; }
  .suggest-icon.icon-dca-real img { transform: scale(1.36); }
  .suggest-icon.icon-pikashow-real { background: #3d3e42; }
  .suggest-icon.icon-pikashow-real img { transform: scale(1.26); }
  .suggest-icon.icon-blinkqr-real { background: #0a0a12; }
  .suggest-icon.icon-blinkqr-real img { transform: scale(1.04); }
  .suggest-icon.icon-sheryians-real { background: #000000; }
  .suggest-name {
    font-size: 11.5px;
    font-weight: 600;
    color: #16181a;
    width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .lightbox {
    position: fixed;
    inset: 0;
    z-index: 80;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: rgba(9, 11, 16, 0.88);
    backdrop-filter: blur(6px);
  }
  .lightbox.open { display: flex; }
  .lightbox img { max-width: 100%; max-height: 88vh; border-radius: 14px; box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5); display: block; }
  .lightbox-close {
    position: fixed;
    top: 16px;
    right: 16px;
    width: 38px;
    height: 38px;
    border-radius: 999px;
    border: none;
    background: rgba(255, 255, 255, 0.16);
    color: #ffffff;
    font-size: 22px;
    cursor: pointer;
    display: grid;
    place-items: center;
  }
  .lightbox-nav {
    position: fixed;
    top: 50%;
    transform: translateY(-50%);
    width: 40px;
    height: 40px;
    border-radius: 999px;
    border: none;
    background: rgba(255, 255, 255, 0.16);
    color: #ffffff;
    font-size: 22px;
    line-height: 1;
    cursor: pointer;
    display: grid;
    place-items: center;
    z-index: 2;
  }
  .lightbox-prev { left: 12px; }
  .lightbox-next { right: 12px; }
  .lightbox-count {
    position: fixed;
    bottom: 16px;
    left: 50%;
    transform: translateX(-50%);
    font-size: 12px;
    font-weight: 600;
    color: rgba(255, 255, 255, 0.9);
    background: rgba(0, 0, 0, 0.45);
    padding: 4px 10px;
    border-radius: 999px;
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
  @media (min-width: 640px) {
    .detail-inner { padding: 24px 24px 56px; }
    .icon { width: 72px; height: 72px; }
    .title { font-size: 24px; }
    .shot-card { flex: 0 0 192px; }
    .suggest-icon { width: 60px; height: 60px; }
  }
  @media (display-mode: standalone) {
    .installer-view { display: none !important; }
    .lightbox { display: none !important; }
    .app-shell { display: flex !important; }
  }
</style>
</head>
<body>
<main class="installer-view" id="installerView">
  <div class="detail-inner">
    <a href="/" class="topbar-link">← TurboHub</a>
    <div class="detail-head">
      <img src="${safeIcon}" alt="${safeName}" class="icon" referrerpolicy="no-referrer">
      <div class="detail-meta">
        <h1 class="title">${safeName}</h1>
        <p class="subtitle">${safeSub}</p>
      </div>
    </div>
    <div class="btn-row">
      ${item.frameBlocked
        ? `<a href="${safeSiteUrl}" class="btn btn-primary" target="_blank" rel="noopener noreferrer">Open ${safeShort}</a>`
        : `<button type="button" class="btn btn-primary" id="installBtn">Install ${safeShort}</button><button type="button" class="btn" id="openAppBtn" style="display:none;">Open ${safeShort}</button>`
      }
    </div>
    <div class="status-box" id="statusBox" role="status" aria-live="polite"></div>

    <h2 class="section-title">Screenshots</h2>
    <div class="shots-strip">${shotsHtml}</div>

    <div class="suggest-wrap">
      <h2 class="section-title">More apps</h2>
      <div class="suggest-grid">${suggestionsHtml}</div>
    </div>
  </div>
</main>

<div class="lightbox" id="lightbox" role="dialog" aria-modal="true" aria-label="Screenshot preview">
  <button type="button" class="lightbox-close" id="lightboxClose" aria-label="Close">×</button>
  <button type="button" class="lightbox-nav lightbox-prev" id="lightboxPrev" aria-label="Previous">‹</button>
  <img id="lightboxImg" src="" alt="Screenshot preview">
  <button type="button" class="lightbox-nav lightbox-next" id="lightboxNext" aria-label="Next">›</button>
  <div class="lightbox-count" id="lightboxCount"></div>
</div>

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
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxClose = document.getElementById('lightboxClose');
  const lightboxPrev = document.getElementById('lightboxPrev');
  const lightboxNext = document.getElementById('lightboxNext');
  const lightboxCount = document.getElementById('lightboxCount');

  const zoomCards = Array.from(document.querySelectorAll('.shot-card[data-zoom]'));
  let zoomIndex = 0;

  function showLightbox(idx) {
    if (!zoomCards.length) return;
    zoomIndex = (idx + zoomCards.length) % zoomCards.length;
    const card = zoomCards[zoomIndex];
    lightboxImg.src = card.getAttribute('data-zoom');
    lightboxImg.alt = card.getAttribute('data-alt') || 'Screenshot preview';
    lightboxCount.textContent = (zoomIndex + 1) + ' / ' + zoomCards.length;
    lightboxPrev.style.display = zoomCards.length > 1 ? 'grid' : 'none';
    lightboxNext.style.display = zoomCards.length > 1 ? 'grid' : 'none';
    lightbox.classList.add('open');
    if (zoomCards.length > 1) {
      const nextSrc = zoomCards[(zoomIndex + 1) % zoomCards.length].getAttribute('data-zoom');
      const prevSrc = zoomCards[(zoomIndex - 1 + zoomCards.length) % zoomCards.length].getAttribute('data-zoom');
      if (nextSrc) { const p = new Image(); p.src = nextSrc; }
      if (prevSrc) { const p = new Image(); p.src = prevSrc; }
    }
  }

  zoomCards.forEach((card, i) => {
    card.addEventListener('click', () => showLightbox(i));
  });

  function closeLightbox() {
    lightbox.classList.remove('open');
    lightboxImg.src = '';
  }

  lightboxPrev.addEventListener('click', (e) => { e.stopPropagation(); showLightbox(zoomIndex - 1); });
  lightboxNext.addEventListener('click', (e) => { e.stopPropagation(); showLightbox(zoomIndex + 1); });
  lightboxClose.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') showLightbox(zoomIndex - 1);
    if (e.key === 'ArrowRight') showLightbox(zoomIndex + 1);
  });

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
    if (!installBtn) return;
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
          if (installBtn) {
            installBtn.textContent = 'Installed';
            installBtn.disabled = true;
          }
          if (openAppBtn) openAppBtn.style.display = 'inline-flex';
          showStatus(APP_SHORT + ' installed — open it anytime from your home screen.', true);
        }
        deferredPrompt = null;
      }).catch(() => {});
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (installBtn) {
      installBtn.textContent = 'Installed';
      installBtn.disabled = true;
    }
    if (openAppBtn) openAppBtn.style.display = 'inline-flex';
    showStatus(APP_SHORT + ' is now installed on your home screen / apps menu.', true);
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const result = await deferredPrompt.userChoice;
        if (result.outcome === 'accepted') {
          installBtn.textContent = 'Installed';
          installBtn.disabled = true;
          if (openAppBtn) openAppBtn.style.display = 'inline-flex';
          showStatus(APP_SHORT + ' installed — open it anytime from your home screen.', true);
        } else {
          showStatus('Install cancelled. Tap Install again whenever you are ready.');
        }
        deferredPrompt = null;
      } else {
        showStatus('In your browser menu (⋮ or Share), tap "Install app" or "Add to Home screen" to install ' + APP_SHORT + ' directly on this device.');
      }
    });
  }

  if (openAppBtn) {
    openAppBtn.addEventListener('click', () => {
      mountAppIframe();
      installerView.style.display = 'none';
      appShell.classList.add('active');
    });
  }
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

function serveHome(req, res) {
  if (HOME_HTML_BUF) {
    return sendCompressed(req, res, 'text/html; charset=utf-8', HOME_HTML_BUF, HOME_HTML_GZ, 'public, max-age=60');
  }
  return res.sendFile(path.join(__dirname, 'index.html'));
}

app.get('/', serveHome);

app.use((req, res) => {
  if (req.method === 'GET' && !req.path.includes('.')) {
    return serveHome(req, res);
  }
  res.status(404).send('Not found');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`TurboHub running at http://0.0.0.0:${PORT}`);
});
