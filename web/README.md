# Beat the Detour web

Use Node 22.18+ or 24+. Install both lockfiles once, then start the combined local server:

```sh
cd /path/to/beat-the-detour
npm ci --prefix app
npm ci --prefix web
cd web
npm run dev
```

The public game is at http://127.0.0.1:5173/, the directly accessible Campaign list is at http://127.0.0.1:5173/levels/, and the private dashboard is at http://127.0.0.1:5173/admin/. The dashboard stays closed until local credentials are set up as described in [dashboard/README.md](dashboard/README.md). All three routes use the same listener.

The Campaign and Daily Detour use the boards and rules in `../app/src/`. All 100 Campaign boards are selectable on the website. Boards ahead of normal progress are marked ◇ and run as practice: they do not change saved unlocks, medals, or Continue. Daily Detour has a browsable UTC calendar. Its 14 original boards cover published dates from December 13–23, 2026; 50 distinct additions are scheduled from December 24, 2026–February 11, 2027. Dates unlock at 00:00 UTC. Unfinished sessions remain available after the date changes. Browser progress stays in local browser storage and resumes after a reload. BMDv1 challenge codes from the mobile game open the same bundled board revision and barricade. The public game needs no Expo server or account.

Detour Rush uses the shared `../app/src/rush.ts` board pool, deadline transitions, and scoring. Pick 1, 3, or 5 minutes and Steady, Fast, or Sprint. The browser saves a separate best score for each choice in local storage; Rush does not change Campaign or Daily progress.

## Public build and GitHub Pages

Local builds use `/` as their asset base:

```sh
npm run build
```

The manual Pages workflow installs `app/` and `web/` dependencies from their lockfiles, builds with `PUBLIC_BASE=/beat-the-detour/`, copies the public entry to `dist/levels/index.html` and the shared schedule to `dist/daily-calendar.v1.json`, includes a themed `404.html`, checks the artifact, and uploads only `web/dist/`. It never packages the dashboard. The public `/admin/` URL therefore shows the 404 page; use the local server for the private dashboard. To test that path locally:

```sh
npm run test:pages
npm run check:public
```

After reviewing and pushing the workflow, choose **Settings → Pages → Build and deployment → Source: GitHub Actions** in the repository. Then start **Actions → Publish public Beat the Detour game → Run workflow** when ready. The workflow has no push trigger. Do not use GitHub Pages for the private dashboard.

## Hosting both routes over HTTPS

For a private deployment, run `npm run build` and `npm run build:dashboard` from `web/`, then start `npm run serve:private` with `BTD_ADMIN_CONFIG` pointing to a protected credential file outside the public site. The built server keeps `/` and `/levels/` public and protects `/admin/` on the same localhost port. Put an HTTPS reverse proxy in front of `127.0.0.1:5173`, forwarding the path unchanged. Expose only the proxy's HTTPS port and keep the Node listener on localhost. This private deployment is separate from the public-only GitHub Pages workflow.

For example, a Caddyfile can route all three paths through one HTTPS domain:

```caddyfile
game.example.com {
    reverse_proxy 127.0.0.1:5173
}
```

Point the domain to the server and make ports 80 and 443 available for Caddy's HTTPS setup. Keep the credential file outside the served build directories. [Caddy's HTTPS documentation](https://caddyserver.com/docs/automatic-https) covers certificate setup.

## Checks

```sh
npm test
npm run test:browser
npm run test:admin
npm run build:dashboard
```

`test:browser` uses installed Chrome by default. `test:admin` creates temporary credentials for its local checks and removes them afterward. All tests run on localhost.
