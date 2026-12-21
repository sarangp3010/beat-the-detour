# Private board studio

From `web/`, run `npm ci` and `npm run dashboard`, then open http://127.0.0.1:5174/ on this computer. The server binds to localhost.

The dashboard reads Campaign and Daily boards directly from `app/src/`. It uses the mobile date rotation, movement rules, scoring, and shortest route solver. Board edits stay in memory until you export a validated draft JSON. Import a draft to keep editing it. No editor operation writes to the shipped level files.

A draft solver search has a three second deadline. A timeout means the result is unknown. An unsolvable result means the solver exhausted the search. Date selection uses the same local calendar date convention as the mobile app.

Run `npx tsc --project dashboard/tsconfig.json --noEmit` to typecheck the dashboard. The public build command `npm run build` uses the public `web/index.html` and does not bundle this folder.
