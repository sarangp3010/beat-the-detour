import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'btd-admin-test-'));
const children = [];
async function freePort() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}
async function launch(file, port, built = false) {
  const child = spawn(process.execPath, ['dashboard/server.mjs'], {
    cwd: root,
    env: { ...process.env, BTD_ADMIN_CONFIG: file, BTD_PORT: String(port), BTD_SERVE_BUILT: built ? '1' : '0' },
    stdio: 'ignore',
  });
  children.push(child);
  const url = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw Error('Local test server exited');
    try { await fetch(url); return url; } catch { await new Promise((resolve) => setTimeout(resolve, 50)); }
  }
  throw Error('Local test server did not start');
}
const stop = async (child) => {
  if (child.exitCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([new Promise((resolve) => child.once('exit', resolve)), new Promise((resolve) => setTimeout(resolve, 1000))]);
  if (child.exitCode === null) child.kill('SIGKILL');
};
try {
  const missing = await launch(join(temp, 'missing.json'), await freePort());
  assert.equal((await fetch(missing + 'levels/')).status, 200);
  assert.equal((await fetch(missing + 'admin/')).status, 503);
  assert.equal((await fetch(missing + 'admin/main.ts')).status, 503);
  await stop(children.pop());

  const password = randomBytes(24).toString('hex');
  const file = join(temp, 'admin.json');
  await writeFile(file, JSON.stringify({ username: 'admin', password }), { mode: 0o600 });
  const admin = await launch(file, await freePort());
  const wrong = { Authorization: 'Basic ' + Buffer.from('admin:wrong').toString('base64') };
  const right = { Authorization: 'Basic ' + Buffer.from(`admin:${password}`).toString('base64') };
  for (const path of ['admin/', 'admin/index.html', 'admin/main.ts', 'admin/style.css']) {
    assert.equal((await fetch(admin + path)).status, 401, `${path} without credentials`);
    assert.equal((await fetch(admin + path, { headers: wrong })).status, 401, `${path} wrong credentials`);
    const response = await fetch(admin + path, { headers: right });
    assert.equal(response.status, 200, `${path} correct credentials`);
  }
  const boardData = 'admin/@fs/' + fileURLToPath(new URL('../../app/src/levels.json', import.meta.url));
  assert.equal((await fetch(admin + boardData)).status, 401);
  assert.equal((await fetch(admin + boardData, { headers: wrong })).status, 401);
  assert.equal((await fetch(admin + boardData, { headers: right })).status, 200);
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  try {
    const context = await browser.newContext({ httpCredentials: { username: 'admin', password } });
    const page = await context.newPage();
    await page.goto(admin + 'admin/');
    await page.locator('#count').getByText('100 boards shown').waitFor();
    await page.locator('#list [data-id="solo-100"]').click();
    assert.match(await page.locator('#step').innerText(), /Step 0 \/ 50/);
    await page.locator('#collection').selectOption('daily');
    assert.equal(await page.locator('#count').innerText(), '14 boards shown');
    await page.locator('#collection').selectOption('campaign');
    await page.locator('#list [data-id="solo-001"]').click();
    await page.locator('#duplicate').click();
    await page.locator('#validate').click();
    await page.locator('#validation').getByText(/Validated. Exact shortest route: 12 streets/).waitFor();
    await context.close();
  } finally {
    await browser.close();
  }
  assert.equal((await fetch(admin + 'dashboard/main.ts', { headers: right })).status, 404);
  assert.equal((await fetch(admin + 'admin/@fs/' + file, { headers: right })).status, 404);
  const publicUrl = admin;
  for (const path of ['dashboard/index.html', 'dashboard/main.ts', '@fs/' + fileURLToPath(new URL('../dashboard/main.ts', import.meta.url))]) {
    assert.equal((await fetch(publicUrl + path)).status, 404, `${path} must stay private`);
  }
  assert.equal((await fetch(publicUrl + 'admin/')).status, 401);
  assert.equal((await fetch(publicUrl + 'levels/')).status, 200);
  await stop(children.pop());

  if (await Promise.all(['../dist/index.html', '../dashboard/dist/index.html'].map(async (name) => access(new URL(name, import.meta.url)).then(() => true, () => false))).then((found) => found.every(Boolean))) {
    const built = await launch(file, await freePort(), true);
    assert.equal((await fetch(built + 'levels/')).status, 200);
    assert.equal((await fetch(built + 'admin/')).status, 401);
    assert.equal((await fetch(built + 'admin/assets/index.js', { headers: wrong })).status, 401);
    assert.equal((await fetch(built + 'admin/', { headers: right })).status, 200);
    assert.equal((await fetch(built + 'dashboard/index.html')).status, 404);
    const builtBrowser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
    try {
      const builtContext = await builtBrowser.newContext({ httpCredentials: { username: 'admin', password } });
      const builtPage = await builtContext.newPage();
      await builtPage.goto(built + 'admin/');
      await builtPage.locator('#count').getByText('100 boards shown').waitFor();
      await builtContext.close();
    } finally {
      await builtBrowser.close();
    }
    await stop(children.pop());
    console.log('Built combined server passed: public Levels and authenticated dashboard render on one port.');
  }
  console.log('Admin gate passed: missing, wrong and correct credentials; direct pages, assets and board data; public server isolation.');
} finally {
  await Promise.all(children.map(stop));
  await rm(temp, { recursive: true, force: true });
}
