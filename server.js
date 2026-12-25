import express from 'express';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const ALLOWED_VIDEO_URL =
  'https://github.com/Akhil80git/TurboHub/releases/download/788/Video.by._.the.explorer.__.DhTL-DIR5ue.mp4';

// Serve generated visual assets without exposing server/config files
app.use(
  '/assets/images',
  express.static(path.join(__dirname, 'src', 'assets', 'images'), {
    maxAge: '7d',
    dotfiles: 'deny',
  })
);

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
