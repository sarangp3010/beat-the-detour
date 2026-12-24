import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const root = new URL('../dist/', import.meta.url);
const files = [];
async function walk(dir, prefix = '') {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = prefix + entry.name;
    if (entry.isDirectory()) await walk(new URL(entry.name + '/', dir), path + '/');
    else files.push(path);
  }
}
await walk(root);
assert(files.includes('index.html') && files.includes('levels/index.html') && files.includes('404.html') && files.includes('daily-calendar.v1.json'));
assert(!files.some((file) => /(^|\/)(admin|dashboard)(\/|$)|admin\.local|credentials/i.test(file)));
for (const file of files.filter((name) => /\.(html|js|css|json)$/.test(name))) {
  const content = await readFile(new URL(file, root), 'utf8');
  assert(!/Board studio|Private draft|BTD_ADMIN_CONFIG|\.admin\.local\.json|Authentication required/i.test(content), `${file} contains admin content`);
}
const levels = await readFile(new URL('levels/index.html', root), 'utf8');
assert(levels.includes('Levels'));
if (process.env.PUBLIC_BASE) assert(levels.includes(process.env.PUBLIC_BASE + 'assets/'));
const calendar = JSON.parse(await readFile(new URL('daily-calendar.v1.json', root), 'utf8'));
assert.equal(calendar.version, 1);
assert.equal(calendar.timezone, 'UTC');
assert.equal(calendar.assignments.length, 61);
console.log(`Public artifact passed: ${files.length} files; Levels entry present; no admin routes, bundles or credentials.`);
