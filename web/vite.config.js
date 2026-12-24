import { defineConfig } from 'vite';
import { readFile } from 'node:fs/promises';

function denyAdmin(req, res, next) {
  let path = req.url ?? '';
  try {
    for (let i = 0; i < 3; i++) path = decodeURIComponent(path);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (/(^|[/\\])(?:dashboard|admin)(?:[/\\]|$)/i.test(path) || /\.admin\.local\.json/i.test(path)) {
    res.writeHead(404).end();
    return;
  }
  next();
}

export default defineConfig({
  base: process.env.PUBLIC_BASE || '/',
  server: { fs: { allow: ['.', '../app/src'] } },
  plugins: [{ name: 'public-only', configureServer(server) {
    server.middlewares.use(denyAdmin);
    server.middlewares.use('/daily-calendar.v1.json', async (_req, res) => {
      try {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(await readFile(new URL('../app/src/daily-calendar.v1.json', import.meta.url)));
      } catch { res.writeHead(404).end(); }
    });
  } }],
});
