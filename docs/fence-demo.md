# Fence designer

A website with a 3D fence designer for fence companies: a homeowner picks a fence, draws the line on a yard and sends a request, and the company gets the picture, the plan and the lengths. Mangrove Line Fence Co. is invented and only there to show it.

## Addresses

| | |
| --- | --- |
| `/p/mangrove-line-fence-tampa-demo` | Homepage of the demo |
| `...?view=designer` | Straight into the designer. The link for a first message |
| `...?view=plan` or `.../plan` | Straight into the yard plan |
| `/design/<slug>`, `/design/<slug>/<campaign>` | One page with the designer in front, for a company that keeps its own website. The demo has `vinyl-privacy`, `horizontal-cedar` and `black-aluminum` |
| `/f/<slug>`, `/embed/fence/<slug>` | A company made in Ops, as a page and inside another website |
| `/preview/configurators` | Ops, behind the usual login |
| `/dev/previews/fence-second-company` | A second look, only on a developer's machine. `?page=landing` for the page above |
| `/dev/contractor-site` | Mock of a contractor's old website with the buttons on it. Only on a developer's machine, or with `FENCE_LAB=on` |

More: [requests by email](fence-email.md), [a company's own address](fence-domains.md), [for their website and ad agency](fence-ads.md).

The demo works without a database, a key or any setting. Its request never leaves the browser. Its address search only knows made-up addresses, `100 Sample Fern Way` first of all, until `FENCE_COUNTY_ADDRESS` is on. Other companies never get those.

## Commands

```
npx next dev -p 3240
npx -y tsx lib/fence/fence.test.ts              # also plan, suggest, pdf, pricing, mail, source, server/stats, server/lots/lots, server/address/address, server/surroundings/surroundings
node scripts/fence-check.mjs http://localhost:3240
node scripts/fence-journeys-check.mjs http://localhost:3240    # the sales walkthrough and the landing page
node scripts/fence-speed.mjs http://localhost:3240            # needs a production build
node scripts/fence-pictures.mjs                 # after a change to the fence or the garden, else pictures and 3D differ
node scripts/fence-yard-picture.mjs             # after a change to the sample yard
node scripts/fence-db.mjs start | test | app 3241 | stop    # throwaway database for Ops, never the real one
node scripts/fence-ops-check.mjs                # with the app from the line above
```

`fence-check` runs against any server, also the live one. `FENCE_FIXTURES=on FENCE_LOTS=fixture FENCE_BUILDINGS=fixture` give the made-up addresses to every company on a test server. Never set them in production.

## Where things are

| Path | What |
| --- | --- |
| `lib/fence/catalog.ts`, `design.ts`, `gates.ts` | Styles, finishes, extras, gates, and which go together |
| `lib/fence/route.ts` | The line in feet. Every length and every gate opening is read from here |
| `lib/fence/project.ts` | Design, line and questions as one state with undo |
| `lib/fence/property.ts`, `suggest.ts` | What is known about a piece of land, and the proposed line |
| `lib/fence/pdf.ts`, `pricing.ts` | The PDF, and the optional price range |
| `lib/fence/settings.ts`, `business.ts` | What Ops can set, and the built-in demo company |
| `lib/fence/server` | Storage, delivery, limits, lots, addresses, houses, ground |
| `components/templates/fence/v1` | The pages. `scene` holds the 3D, all made in code |
| `app/(ops)/preview/configurators` | Ops |
| `supabase/migrations/009_fence_configurators.sql`, `010_fence_standalone.sql` | Tables. `docs/fence-009-rollback.sql` and `docs/fence-010-rollback.sql` take them away again |

010 has to run before the code that needs it goes online. The older code keeps working with it. Without 010 the public demo still works, but the requests and statistics in Ops do not open and no real request can be saved.

Lengths are horizontal, never along a slope. A gate counts once it has a spot on the line. 200 ft with a 4 ft gate is 196 ft of panels.

## Settings on the server

Keys go into the Vercel settings, never into git. Ops shows for each company what is set and what is missing, by name only.

| Name | For |
| --- | --- |
| `FENCE_PLANNER` | `off` takes the yard plan away from everyone. Anything else leaves it to Ops |
| `FENCE_SITE_URL` | Public address used in links, `https://www.elevaris.app` when empty |
| `FENCE_COUNTY_ADDRESS=on` | Address suggestions from Hillsborough County. Free, the credit line is on the page |
| `FENCE_LOTS` | `hillsborough` for lot outlines, or `regrid` with `FENCE_REGRID_TOKEN`. Read "Permissions" first |
| `FENCE_TERRAIN=usgs` | Heights of the ground, free |
| `FENCE_BUILDINGS=file`, `FENCE_BUILDINGS_FILE` | House outlines from an Overture extract, made with `scripts/fence-buildings.mjs` |
| `FENCE_GOOGLE_MAPS_KEY` | Satellite picture and address search for the whole country. A browser key |
| `FENCE_GOOGLE_DRAW=on` | Draw right on the satellite picture. Read "Permissions" first |
| `FENCE_GOOGLE_3D=on` | Extra 3D view of the real surroundings. Paid per view, and switched on per company too |
| `FENCE_DELIVERY=on` | Requests may leave the server. Until then they are saved and wait |
| `FENCE_CHANNELS` | What may be sent. Empty means only the email to the company |
| `FENCE_EMAIL_KEY`, `FENCE_EMAIL_FROM`, `FENCE_EMAIL_URL` | Email. Works with Resend as it is |
| `FENCE_EMAIL_WEBHOOK_SECRET` | Lets Resend report what arrived and what bounced |
| `FENCE_ADS=on` | Companies may measure ads. Each one has to be set up too, and the visitor is asked |
| `FENCE_...` of your choice | The CRM key of a company. Ops stores only the name of the setting |
| `CRON_SECRET` | For a timer that calls `/api/fence/deliver`. No timer is set in `vercel.json`, the button in the inbox does the same |

### The Google key

1. In a Google Cloud project with billing, enable "Maps JavaScript API", "Places UI Kit" and nothing else.
2. Make a key. Restrict it to those APIs and to these websites: `https://www.elevaris.app/*`, `https://elevaris.app/*`, and `http://localhost:3240/*` on a separate key for testing.
3. Set a daily quota for each API (100 map loads a day is about $0.70 at list price) and a budget alert. Every company also has daily limits in Ops, 0 switches a source off.
4. If the site gets a content security policy, allow `https://maps.googleapis.com`, `https://maps.gstatic.com`, `https://*.googleapis.com`, `https://*.gstatic.com` and `https://*.google.com` for scripts, pictures and requests.
5. Our terms page has to say that Google Maps is part of the site and link Google's terms and privacy policy.

### The real neighborhood in 3D

`/preview/fence-3d` in Ops puts the designed fence into Google's 3D view of a real address. Only for us, behind the login, and nothing from it is sent or stored. It needs `FENCE_GOOGLE_OPS_KEY` on the server: a Google key with billing, limited to the addresses `https://elevaris.app/*` and `https://*.elevaris.app/*` and to Maps JavaScript API, Places API (New) and Places UI Kit, with a daily quota of 100 each. The public pages never read that key. Google's free Demo Key forbids production use, so it stays on a developer's machine.

On a developer's machine the same page is at `/dev/google-fence`:

1. Put two lines into `.env.local`, which git ignores: `FENCE_GOOGLE_MAPS_KEY=` with a key for testing, and `FENCE_GOOGLE_LAB=on`.
2. `npx next dev -p 3242`, then open `http://localhost:3242/dev/google-fence`.
3. To switch it off, remove `FENCE_GOOGLE_LAB`. The page then answers 404.

The other fence pages read the same key, so they offer Google on that machine too. Google's free Maps Demo Key allows 100 requests a day for each API and forbids production use. The page stops by itself at 90 in one browser.

| Path | What |
| --- | --- |
| `lib/fence/map/types.ts` | What we need from any map provider, without a word about Google |
| `components/templates/fence/v1/googleMaps.ts` | The only file that knows Google's elements |
| `components/templates/fence/v1/scene/modules.ts`, `lib/fence/glb.ts` | Cuts our fence into panels, posts and gates and writes them as GLB |
| `lib/fence/placement.ts`, `lib/fence/map/draft.ts` | Ready-made shapes, and where they stand |
| `components/templates/fence/v1/PropertyStudio.tsx` | The page itself |
| `app/dev/google-fence` | The same page for developers. `?bench` opens an empty one for the console |

Test: `npx -y tsx lib/fence/map/map.test.ts`
## Permissions still open

- **Lot outlines:** the Hillsborough County Property Appraiser states no license for its layer. Get a written yes, (813) 272-6100, before `FENCE_LOTS=hillsborough` goes live. Regrid is the paid way around it.
- **Drawing on the satellite picture:** Google's terms don't answer whether a homeowner may draw a proposed line on it. Ask them in writing. Until then the picture is for looking, and the line is drawn on the plan.
- A place found with Google is never used to look up a lot. The terms forbid it, and the code keeps the two apart.

## Take it back

- One company: "Disable" in Ops. An older version: "Versions".
- The yard plan for everyone: `FENCE_PLANNER=off`. Requests leaving: remove `FENCE_DELIVERY`.
- Migration 010: put the older code online first, then run `docs/fence-010-rollback.sql`. Requests stay.
- The whole database: export `fence_leads`, then run `docs/fence-009-rollback.sql`. It deletes the requests.
- Everything: put the last good deployment back in Vercel.
