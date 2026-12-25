# Beat the Detour

An offline, single-player delivery puzzle for iOS and Android. The mobile game lives in [app/](app/). [web/](web/) is reserved for the public site and private dashboard. All mobile paths and commands below are relative to `app/` after the initial `cd`.

Install Node 22.18+ or 24+, then run:

```sh
cd app
npm ci
npx expo start
```

Use an SDK 54 compatible Expo Go client. Press i for iOS Simulator or a for an Android emulator. Development uses Metro to load the app. All campaign data and gameplay are local.

## Playing

Start at the diamond. Tap an adjacent intersection or drag from the teal ring along streets in Campaign and Daily Detour. Turn at a dot. Lift to keep your moves, then start again at the ring. Undo removes one street. Visit every house and return to the diamond, then tap Submit Route. The original Level 1 perimeter is ← ← ← ↑ ↑ ↑ → → → ↓ ↓ ↓. Striped barriers block travel in both directions. Each traversal counts. Any valid delivery route unlocks the next level. The shortest length on the result screen is optional.

On large maps, zoom follows your position. Fit map shows the whole neighborhood. Choose Pan map to drag without moving, then Resume play to return to your position. Levels opens the Chapter Map. Tap a chapter to expand or collapse it, then choose an unlocked level. Continue restores the most recent unfinished route or opens the next unfinished level.

## Perfect Route Medals

A check means complete. A medal means your submitted best matches the shortest possible street count. Any shortest route qualifies. A slower replay keeps your medal. Show Best Route is available after a win and never changes your score.

Chapter headers show completions and earned medals. Choose **Medals left** to see completed levels still missing a medal and the street count to aim for on each card. A completion without a comparable score after a board revision still counts toward unlocking and appears here until you earn its medal. Development-only test runs leave progress and medals untouched.

## Daily Detour

Tap **Daily Detour** next to Campaign to see Today’s Map. Start or resume the untimed round, visit every house and return to the depot. Submit, then choose **Play the Detour**. One street you used gets a red barricade. It is closed in both directions, including after Reset. Each round has its own optional solution replay.

Daily maps unlock at **00:00 UTC** on web, iOS, and Android. The shared calendar starts December 13, 2026; the original published dates through December 23 keep their boards. Fifty new boards run from December 24, 2026 through February 11, 2027. The calendar is bundled for offline play and published as `daily-calendar.v1.json` on the public website. Both clients cache the last valid update and use the original 14-board offline rotation only when the schedule does not cover a date. The second round depends on your submitted route. Opening a new date does not remove unfinished rounds; old attempts remain pinned to their original board revision and barricade.

Map 1 example, starting from the bottom-right diamond, one tap per arrow:

- Round 1, 12 streets — ← ← ← ↑ ↑ ↑ → → → ↓ ↓ ↓
- The top-left horizontal street closes.
- Round 2, 14 streets — ← ← ← ↑ ↑ ↑ ↓ → ↑ → → ↓ ↓ ↓

Development uses `node tools/daily.mjs` to build src/daily.json separately from the campaign. For each possible street closure, the existing solver searches the complete movement and delivery state. Only solvable closures and their shortest replays ship. Among streets traversed, the game chooses the highest resulting minimum and breaks ties by the board's fixed street order. The validator also checks that no complete first route can avoid every eligible street. If no closure is available, the results screen lets the player finish after Round 1.

The local daily save uses its own AsyncStorage key and records sessions by date, with board ID, phase, routes, scores and barricade. Campaign storage is unchanged.

## Detour Rush

Choose **Detour Rush** on web or mobile. Pick a 1-, 3-, or 5-minute run and Steady (overall clock), Fast (45 seconds per map), or Sprint (25 seconds per map). The defaults are 3 minutes and Steady. A three-second countdown starts once the first board is visible. Solve maps with the usual tap, drag, Undo, Reset, and Submit controls, or use Skip Map. Each solve earns one point and any shortest route earns a bonus point. Rush uses a curated 24-board pool shuffled within three difficulty tiers and never repeats a map in one run. It saves only the best score for each duration and pace combination under `beat-the-detour.rush-best.v1`; Campaign and Daily saves are separate. Deadlines continue while the app or tab is in the background.

## Road rules

- Level 16 introduces arrows. Travel only in the direction shown.
- Level 36 introduces parcel A. Collect the purple square marked A, then visit the matching house. If you passed the house earlier, return after pickup.
- Level 48 introduces blue bridges marked 1. Crossing closes the bridge in both directions until you undo the crossing or reset.
- Levels 17–18, 37–38 and 49–50 practice each rule separately. Arrows and parcels first combine at 39.
- Levels 51–100 allow one crossing per street. A × marks a used street in either direction. Return to an intersection along a different road. Undo reopens the last street.
- If the game proves there is no way to finish, drawing stops. Undo the indicated number of moves or reset. Try Level 51 from the depot with ← ↑ →, undo once, then continue ← ↓ ← ↑ ↑ ↑ → → → ↓ ↓ ↓.

## Progress and replay

In a campaign replay, pause and use **Previous Step** or **Next Step** to choose a junction. **Try a Different Turn** keeps every street up to that point. Tap or drag to finish. Undo stops at the junction and Reset returns to it. Submitting shows your practice total without saving it. **Back to Replay** returns to the same step paused. **Try From Start** starts a normal attempt from the depot.

Campaign saves the route with each new personal best. Equal or slower finishes keep the original route. On an improvement, **Compare Routes** opens your previous best. Select **New Best** or **Previous Best** to restart playback on that route. **Exit Replay** returns to results. **Show Best Route** always uses a verified shortest solution.

Older scores without a valid matching route still show the streets saved. Comparison becomes available when both routes are available for the same board revision.

The app keeps one draft per level locally. Relaunch or use Levels → Continue to resume the latest unfinished route. Levels marked Resume reopen their own saved attempts. Undo removes the last move, including its delivery, pickup or bridge change. Reset clears only the current attempt. Only submitting a complete route updates a best.

The game saves the submission before the van follows your own route. Skip goes straight to results, as does Reduce Motion. Try Again starts a fresh attempt. Show Best Route reveals an example only on request. Pause, exit or switch examples where available.

See [opening puzzle notes](app/OPENING.md) for worked examples and teaching goals.

AsyncStorage uses the existing solo key. Array saves migrate to completed level records with stable IDs and board revisions. Unversioned scores carry forward on Level 1 and Levels 11–15. Versioned saves retain completions and unlocks. Levels 2–10, 16, 36 and 48 now have new revisions. Previous scores on these boards are excluded and previous drafts from the last release carry forward when every move is still legal. Route history is validated and replayed to restore a draft. Keep the ID sequence stable.

## Development checks

```sh
npm run typecheck
npm test
npm run validate
```

The app reads src/levels.json offline. To rebuild it, run `node tools/generate.mjs` and repeat the checks. The development solver uses breadth-first search over intersection, deliveries, collected parcels and spent bridges on reusable roads. For single-use streets it searches trails with an undirected edge set, backtracking until the exact shortest length is proved. Hint and dead-end checks share this search and yield between batches. The same directed transitions in src/rules.ts govern gameplay, restoration and replay validation. The validator checks all eight board orientations and up to three distinct shortest routes per level. The earlier duel UI remains outside the entry point.

See [private build notes](app/BETA.md) and the [tester walkthrough](app/PLAYTEST.md).
