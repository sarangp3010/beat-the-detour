import { mkdir, copyFile } from 'node:fs/promises';

await mkdir(new URL('../dist/levels/', import.meta.url), { recursive: true });
await copyFile(new URL('../dist/index.html', import.meta.url), new URL('../dist/levels/index.html', import.meta.url));
