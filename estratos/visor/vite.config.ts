import { defineConfig, type Plugin, type Connect } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

// Sirve ../data en /data con soporte de Range requests (necesario para PMTiles).
const DATA_DIR = path.resolve(__dirname, '../data');
const MIME: Record<string, string> = {
  '.json': 'application/json', '.geojson': 'application/geo+json', '.pmtiles': 'application/octet-stream',
  '.md': 'text/markdown; charset=utf-8', '.png': 'image/png', '.csv': 'text/csv',
};

function dataMiddleware(): Connect.NextHandleFunction {
  return (req, res, next) => {
    if (!req.url || !req.url.startsWith('/data/')) return next();
    const rel = decodeURIComponent(req.url.split('?')[0].slice('/data/'.length));
    const file = path.resolve(DATA_DIR, rel);
    if (!file.startsWith(DATA_DIR + path.sep) || rel.includes('raw/')) { res.statusCode = 403; return res.end(); }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.statusCode = 404; return res.end(); }
      const type = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
      res.setHeader('Content-Type', type);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, ETag');
      res.setHeader('ETag', `"${st.size}-${st.mtimeMs}"`);
      const range = req.headers.range;
      const m = range && /bytes=(\d*)-(\d*)/.exec(range);
      if (m) {
        let start = m[1] ? parseInt(m[1], 10) : st.size - parseInt(m[2], 10);
        let end = m[1] && m[2] ? parseInt(m[2], 10) : st.size - 1;
        if (!m[1]) end = st.size - 1;
        start = Math.max(0, start); end = Math.min(end, st.size - 1);
        if (start > end) { res.statusCode = 416; res.setHeader('Content-Range', `bytes */${st.size}`); return res.end(); }
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${end}/${st.size}`);
        res.setHeader('Content-Length', String(end - start + 1));
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(file, { start, end }).pipe(res);
      } else {
        res.setHeader('Content-Length', String(st.size));
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(file).pipe(res);
      }
    });
  };
}

const dataPlugin = (): Plugin => ({
  name: 'serve-data-range',
  configureServer(server) { server.middlewares.use(dataMiddleware()); },
  configurePreviewServer(server) { server.middlewares.use(dataMiddleware()); },
});

export default defineConfig({
  plugins: [dataPlugin()],
  server: {
    fs: { allow: ['..'] },
    // What If Chile no tiene CORS: se consulta por proxy del mismo origen (ver data/social/WHATIF_INTEGRACION.md).
    proxy: { '/api': { target: process.env.WHATIF_BACKEND ?? 'http://127.0.0.1:8787', changeOrigin: true } },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
});
