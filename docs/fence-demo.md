# Fence designer demo

A fictional fence company with a 3D designer, a short estimate request and the installer's view of it.

- Page: `/p/mangrove-line-fence-tampa-demo`, straight into the designer with `?view=designer`
- Second company, local only: `/dev/previews/fence-second-company`

## Where things are

| Path | What |
| --- | --- |
| `lib/fence/business.ts` | One object per company: name, mark, area, styles, copy, starting design |
| `lib/fence/catalog.ts` | The three styles with finishes and heights |
| `lib/fence/design.ts` | The current design, its wording and its link |
| `lib/fence/request.ts`, `inbox.ts` | The request and where it goes. Only a sample inbox in the browser tab exists |
| `components/templates/fence/v1` | Page, designer, estimate, installer view |
| `components/templates/fence/v1/scene` | The 3D garden (plain three.js). All shapes and textures are generated in code, no downloaded models or photos |
| `public/fence` | Pictures made from that same scene |

The page is a static route, so it has no database record, sales overlay or preview tracking. It is `noindex`, which keeps it out of search results but doesn't protect it.

## Commands

```
npx next dev -p 3210
npx -y tsx lib/fence/fence.test.ts
node scripts/fence-check.mjs http://localhost:3210
node scripts/fence-pictures.mjs
```

`fence-check` clicks through the whole demo in Chrome. `fence-pictures` needs the dev server. Run it after any change to the scene, otherwise the pictures no longer match the 3D view.

## The yard planner experiment

`/p/mangrove-line-fence-tampa-demo/plan` is the same demo with one more button, "Plan it on a yard". Someone draws the fence line on a sample yard, walks around it in 3D and sends the line with the request. It only exists on a server started with `FENCE_PLANNER=on`. Without that the address is a 404 and the original page is unchanged.

On the live site `.env.production` turns it on. To take it down, remove that line and push.

| Path | What |
| --- | --- |
| `lib/fence/route.ts` | The line in feet: runs, lengths, gate opening, and what is wrong with it. Everything else reads from here |
| `lib/fence/project.ts` | Design, line and yard questions as one state, with undo. An edit always takes back an accepted plan |
| `lib/fence/layout.ts`, `scene/route.ts` | The line as posts, panels and corners in 3D |
| `lib/fence/yard.ts`, `scene/yard.ts`, `scene/yardStage.ts` | The sample yard and its 3D view |
| `Planner.tsx`, `PlanMap.tsx`, `YardView.tsx`, `PlanLength.tsx`, `PlanDrawing.tsx` | The screens |
| `lib/fence/places.ts`, `lib/fence/geo.ts`, `FindHome.tsx`, `LiveMap.tsx` | Address search and satellite map, switched off |

Limits: 2 ft per run, 32 corners, a gate needs 1 ft beyond each side, so a run of at least 6 ft. Lengths are horizontal and get no slope correction.

```
$env:FENCE_PLANNER='on'; npx next dev -p 3210
npx -y tsx lib/fence/plan.test.ts
npx -y tsx lib/fence/places.test.ts
node scripts/fence-plan-check.mjs http://localhost:3210
node scripts/fence-yard-picture.mjs
```

Run `fence-yard-picture` after any change to the yard, otherwise the drawing and the 3D no longer match.

### The real map

Off, and never tried against Mapbox itself. It needs `FENCE_PLANNER=on`, `FENCE_LIVE_MAP=licensed` and `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN`. The value `licensed` is a reminder: Mapbox only allows tracing its imagery for commercial purposes with a [Commercial Satellite license](https://docs.mapbox.com/data/tilesets/guides/imagery/). Get their answer in writing before setting it.

Addresses and coordinates stay in the open tab. They are not in links, storage, requests or logs of ours. Mapbox receives what is typed and which area is shown. `scripts/fence-map-check.mjs` tests our side against a pretend Mapbox.

## A preview for a real company

Only with their permission, and only with a name, logo and facts they approved.

1. Copy `secondCompany` in `lib/fence/business.ts`. Set slug, name, wordmark, area, `styles` (one to three) and the copy. Change `notice` to something true, like "Design preview for Smith Fence · not a live site".
2. For their logo, put the approved file in `public/` and set `logo`.
3. Copy `app/p/mangrove-line-fence-tampa-demo/page.tsx` to `app/p/<slug>/page.tsx` and use the new object. Change the title and descriptions there too, they mention a fictional company.
4. Add the object to the fixture check in `fence.test.ts` and run the tests.

The colors are CSS variables at the top of `fence.module.css` and are shared by every company for now.

## Before it collects real customer details

- A second `RequestTransport` that posts to a server route, chosen in code by the page and never by the address bar
- The server checks every field again, limits repeated requests and stores the request before it notifies anyone
- Real contact fields with consent wording, a privacy policy and a decision on how long requests are kept
- The success message may only say "sent" after the server confirmed it
- The company confirms its own styles, finishes, heights and gate widths
