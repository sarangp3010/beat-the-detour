import { createServer as createHttpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const host = '127.0.0.1';
const port = Number(process.env.BTD_ADMIN_PORT || 5174);
const configPath = process.env.BTD_ADMIN_CONFIG || fileURLToPath(new URL('../../.admin.local.json', import.meta.url));
let credentials;
try {
  const parsed = JSON.parse(await readFile(configPath, 'utf8'));
  if (typeof parsed.username === 'string' && parsed.username.trim() && typeof parsed.password === 'string' && parsed.password.length >= 12) {
    credentials = parsed;
  }
} catch {
  // No local configuration means the admin stays closed.
}

const digest = (value) => createHash('sha256').update(value).digest();
const expected = credentials ? digest(`${credentials.username}:${credentials.password}`) : null;
function authorized(header) {
  if (!expected || !header?.startsWith('Basic ')) return false;
  try {
    const supplied = Buffer.from(header.slice(6), 'base64').toString('utf8');
    return timingSafeEqual(digest(supplied), expected);
  } catch {
    return false;
  }
}
function reply(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
}

const vite = await createViteServer({
  configFile: fileURLToPath(new URL('./vite.config.js', import.meta.url)),
  server: { middlewareMode: true, hmr: false },
  appType: 'spa',
});
const server = createHttpServer((req, res) => {
  let path;
  let decoded = req.url || '/';
  try {
    for (let i = 0; i < 3; i++) decoded = decodeURIComponent(decoded);
    path = new URL(req.url || '/', `http://${host}`).pathname;
  }
  catch { reply(res, 400, 'Bad request'); return; }
  if (decoded.includes(configPath) || /\.admin\.local\.json|credentials\.json/i.test(decoded)) { reply(res, 404, 'Not found'); return; }
  if (path !== '/admin' && !path.startsWith('/admin/')) { reply(res, 404, 'Not found'); return; }
  if (!credentials) { reply(res, 503, 'Admin unavailable: configure local credentials.'); return; }
  if (!authorized(req.headers.authorization)) {
    reply(res, 401, 'Authentication required.', { 'WWW-Authenticate': 'Basic realm="Beat the Detour Admin", charset="UTF-8"' });
    return;
  }
  if (path === '/admin') { res.writeHead(308, { Location: '/admin/', 'Cache-Control': 'no-store' }).end(); return; }
  res.setHeader('Cache-Control', 'no-store');
  vite.middlewares(req, res, () => reply(res, 404, 'Not found'));
});
server.listen(port, host, () => console.log(`Admin server: http://${host}:${port}/admin/ (${credentials ? 'credentials loaded' : 'closed: credentials missing'})`));
async function shutdown() { server.close(); await vite.close(); }
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
