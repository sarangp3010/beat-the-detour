import { createServer as createHttpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { loginHtml } from './login.mjs';

const host = '127.0.0.1';
const port = Number(process.env.BTD_PORT || 5173);
const built = process.env.BTD_SERVE_BUILT === '1';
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
const sessions = new Map();
const cookieName = 'btd_admin_session';
function sessionToken(req) {
  const cookie = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(cookieName + '='));
  const token = cookie?.slice(cookieName.length + 1);
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const expiry = sessions.get(token);
  if (!expiry) return null;
  if (expiry <= Date.now()) { sessions.delete(token); return null; }
  return token;
}
function sessionCookie(req, value, maxAge) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `${cookieName}=${value}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
function redirect(res, location, headers = {}) {
  res.writeHead(303, { Location: location, 'Cache-Control': 'no-store', ...headers }).end();
}
function showLogin(res, invalid = false) {
  res.writeHead(invalid ? 401 : 200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    'Referrer-Policy': 'same-origin',
  });
  res.end(loginHtml(invalid));
}
async function readLogin(req) {
  if (!req.headers['content-type']?.startsWith('application/x-www-form-urlencoded')) throw Error('Invalid form');
  let body = '';
  for await (const chunk of req) {
    body += chunk.toString('utf8');
    if (body.length > 4096) throw Error('Form too large');
  }
  const form = new URLSearchParams(body);
  const username = form.get('username') || '';
  const password = form.get('password') || '';
  if (username.length > 256 || password.length > 256) throw Error('Form too large');
  return { username, password };
}
function sameOrigin(req) {
  if (!req.headers.origin) return true;
  try { return new URL(req.headers.origin).host === req.headers.host; }
  catch { return false; }
}
function reply(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
}
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
async function serveBuilt(root, urlPath, prefix, res) {
  let name;
  try { name = decodeURIComponent(urlPath.slice(prefix.length)); }
  catch { reply(res, 400, 'Bad request'); return; }
  if (!name || name.endsWith('/')) name += 'index.html';
  const file = resolve(root, name);
  if (!file.startsWith(root + sep)) { reply(res, 404, 'Not found'); return; }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': `${mime[extname(file)] || 'application/octet-stream'}${['.html', '.js', '.css', '.json'].includes(extname(file)) ? '; charset=utf-8' : ''}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch { reply(res, 404, 'Not found'); }
}
const publicRoot = fileURLToPath(new URL('../dist/', import.meta.url)).replace(/\/$/, '');
const adminRoot = fileURLToPath(new URL('./dist/', import.meta.url)).replace(/\/$/, '');

const publicVite = built ? null : await createViteServer({
  configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'spa',
});
const adminVite = built ? null : await createViteServer({
  configFile: fileURLToPath(new URL('./vite.config.js', import.meta.url)),
  server: { middlewareMode: true, hmr: false, ws: false },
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
  if (path !== '/admin' && !path.startsWith('/admin/')) {
    if (built) void serveBuilt(publicRoot, path, '/', res);
    else publicVite.middlewares(req, res, () => reply(res, 404, 'Not found'));
    return;
  }
  if (!credentials) { reply(res, 503, 'Admin unavailable: configure local credentials.'); return; }
  if (path === '/admin/login') {
    if (req.method === 'GET') {
      if (sessionToken(req)) redirect(res, '/admin/');
      else showLogin(res);
    } else if (req.method === 'POST') {
      if (!sameOrigin(req)) { reply(res, 403, 'Forbidden'); return; }
      void readLogin(req).then(({ username, password }) => {
        if (!expected || !timingSafeEqual(digest(`${username}:${password}`), expected)) { showLogin(res, true); return; }
        const token = randomBytes(32).toString('base64url');
        sessions.set(token, Date.now() + 8 * 60 * 60 * 1000);
        redirect(res, '/admin/', { 'Set-Cookie': sessionCookie(req, token, 8 * 60 * 60) });
      }).catch(() => reply(res, 400, 'Invalid login form'));
    } else reply(res, 405, 'Method not allowed');
    return;
  }
  if (path === '/admin/logout') {
    if (req.method !== 'POST') { reply(res, 405, 'Method not allowed'); return; }
    if (!sameOrigin(req)) { reply(res, 403, 'Forbidden'); return; }
    const token = sessionToken(req);
    if (token) sessions.delete(token);
    redirect(res, '/admin/login', { 'Set-Cookie': sessionCookie(req, '', 0) });
    return;
  }
  if (!sessionToken(req)) {
    if (path === '/admin' || path === '/admin/' || path.endsWith('.html')) redirect(res, '/admin/login');
    else reply(res, 401, 'Sign in at /admin/login.');
    return;
  }
  if (path === '/admin') { res.writeHead(308, { Location: '/admin/', 'Cache-Control': 'no-store' }).end(); return; }
  res.setHeader('Cache-Control', 'no-store');
  if (built) void serveBuilt(adminRoot, path, '/admin/', res);
  else adminVite.middlewares(req, res, () => reply(res, 404, 'Not found'));
});
server.listen(port, host, () => console.log(`Beat the Detour${built ? ' built' : ''}: http://${host}:${port}/ · Admin: http://${host}:${port}/admin/ (${credentials ? 'credentials loaded' : 'closed: credentials missing'})`));
async function shutdown() { server.close(); await Promise.all([publicVite?.close(), adminVite?.close()]); }
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
