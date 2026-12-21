# Beat the Detour web

Run from the repository root with Node 22.18+ or 24+.

```sh
cd web
npm ci
npm run dev
```

Open http://127.0.0.1:5173/. Choose **Play** for Level 1. Click or tap a neighboring dot, drag from the van, or use the arrow keys. Backspace undoes one street. Return to the depot after all deliveries and submit the route.

**Enter Challenge Code** accepts the mobile BMDv1 code or the complete mobile invitation. The browser checks the encoded board ID, revision, barricade and submitted route against bundled Daily data, even after the sender’s date has changed. Codes and attempts stay in the browser. Reloading starts fresh.

## Shared game logic

The site imports the TypeScript game modules under `../app/src/` directly. Keep the sibling app directory present when building. Vite bundles game data, local fonts and browser assets into `web/dist/`. The browser needs no Expo server.

## Verification

From this directory run `npm test`, `npm run build`, and `npm run test:browser`. Playwright starts a local preview of the production build on port 4173. Browser tests use installed Google Chrome by default. For Playwright Chromium, use `npx playwright install chromium` and `BROWSER_CHANNEL=chromium npm run test:browser`.

The private dashboard is a future phase.

[Original website and dashboard proposal](DESIGN-NOTES.md)
