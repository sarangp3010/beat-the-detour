# Beat the Detour web

Use Node 22.18+ or 24+. From `web/`:

```sh
npm ci
npm run dev:all
```

The public game is at http://127.0.0.1:5173/ and the directly accessible Campaign list is at http://127.0.0.1:5173/levels/. The private dashboard is at http://127.0.0.1:5174/admin/ and stays closed until local credentials are set up as described in [dashboard/README.md](dashboard/README.md). Run `npm run dev` for the public game alone or `npm run dashboard` for the protected dashboard alone.

The Campaign and Daily Detour use the boards and rules in `../app/src/`. Browser progress stays in local browser storage and resumes after a reload. BMDv1 challenge codes from the mobile game open the same bundled board revision and barricade. The public game needs no Expo server or account.

## Public build and GitHub Pages

Local builds use `/` as their asset base:

```sh
npm run build
```

The manual Pages workflow builds with `PUBLIC_BASE=/beat-the-detour/`, copies the public entry to `dist/levels/index.html`, checks the artifact, and uploads only `web/dist/`. It never starts or packages the dashboard. To test that path locally:

```sh
npm run test:pages
npm run check:public
```

After reviewing and pushing the workflow, choose **Settings → Pages → Build and deployment → Source: GitHub Actions** in the repository. Then start **Actions → Publish public Beat the Detour game → Run workflow** when ready. The workflow has no push trigger. Do not use GitHub Pages for the private dashboard.

## Checks

```sh
npm test
npm run test:browser
npm run test:admin
npm run build:dashboard
```

`test:browser` uses installed Chrome by default. `test:admin` creates temporary credentials for its local checks and removes them afterward. All tests run on localhost.
