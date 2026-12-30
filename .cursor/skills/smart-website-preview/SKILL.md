---
name: smart-website-preview
description: Builds and upgrades client preview websites (elevaris.app/p/...) for mechanics, body shops, detailers, salvage yards, tire shops, other vehicle businesses, and every kind of cleaner (house, office, gutters, windows, pressure washing, carpets, air ducts, restaurant hoods) by writing one JSON file and running one script. Use whenever the user asks to create, generate, improve, refresh or review a preview, demo or landing page for a business, or pastes a business name, Google profile or prospect brief.
---

# Smart Website preview

You write one file, `previews/<name>.json`. A script checks it, publishes it and takes pictures. You do not write code, change components or deploy.

The design, the interactive tool, the form, the sticky card and the demo are already built. Your job is the part that makes the owner think "they made this for me": facts that are right, a headline only this shop could have, and photos and colors that fit.

If no trade fits, if the request asks for something the kit can't do, or if the user asks for a new tool, stop, say what is missing, and read [EXTENDING.md](EXTENDING.md). Do not build anything until the user agrees.

## Steps

### 1. Look the business up (5 searches at most)
Google profile, Facebook, website, directories. Write down: exact name, phone, street address, Google Place ID (starts with `ChIJ`), what they really work on, towns nearby, the logo, the colors on the sign or truck, and one thing that is theirs (the street, the kind of customer, what they drive, mobile or not).

If search isn't available, go on with what the user wrote and say so at the end.

On Windows, use `curl.exe`, not `curl`, to download a logo.

What the user wrote wins over anything you find: rating, review count, hours, services, what they don't do. Use it as given. If two outside sources disagree, leave that detail out and tell the user at the end.

The real logo beats fallback colors. If the request says there is no logo, look on their Facebook page once before you believe it. When you find one, take `look.brand` from it and tell the user.

### 2. See what you can use
```
npx -y tsx scripts/preview.ts options
npx -y tsx scripts/preview.ts options <trade>
npx -y tsx scripts/preview.ts photos <trade>
```
Open the photo sheet and look at it. Pick the photo for the first screen with your eyes, not from its description.

## Trucks: which trade

| They | Trade |
|---|---|
| drive out to semis and trailers that broke down | `truck-road` |
| have the trucks brought to their shop | `diesel` |
| tow, jump, change flats and open cars, mostly cars | `roadside` |
| drive out to flats and blowouts and bring the tire, with or without jump-starts and other roadside help | `tire-rescue` |
| sell and fit tires at a shop people drive to | `tires` |

Tires, trailer and clutch work each have their own topic in `truck-road`. In `tire-rescue` the visitor taps the bad tire, then the side, axle, inside or outside, the size and the location. Semis and trailers only show up there when a `semi`, `trailer` or `fleet` service is in the file. The see-through truck only asks about what is in the file. The hero button opens that truck, so name it that way ("Show us what broke"), not "Request service".

### 3. Read one reference, then write the file
First copy the request into `brief`:
- `show`: words that have to be on the page. The rating, the review count, "Sunday", whatever fact the request says makes them different. Facts only, no "friendly".
- `avoid`: work they don't do, as short words ("alignment", "engine"). The check and the walk-through refuse them everywhere on the page.

Then read the closest one: `previews/_mechanic-reference.json`, `previews/_detailing-reference.json`, `previews/_collision-reference.json`, `previews/_tires-reference.json` or `previews/_cleaning-reference.json`. They show the level to reach. The check refuses lines copied from them.

| Field | What makes it good |
| --- | --- |
| `hero.lines` | 2 or 3 short lines, up to 26 characters each. What the customer says or feels, not what the shop is. Put `*stars*` around one part of one line. That part gets the color. |
| `hero.photo` | The thing they work on, big, with a calm dark side for the words. Use it once. `about.photo` is a different one. |
| `business.rating`, `reviewCount`, `hours` | Only when the request gives them or you saw them on Google. They go on the first screen. |
| `hero.text` | What happened to them, then what to do on this page. |
| `services` | 6 or 7, best first. The first six become big cards. Each `text` says something a mechanic would say, not an ad. |
| `problems` | Four things customers say out loud, in their words. "It just clicks." |
| `about` | Real place, real roads, the cars people there drive. |
| `look.base`, `look.brand` | From their logo or sign. No logo colors: pick what fits the town and the trade, and make it differ from the last preview. |
| `look.palette` | The most important choice on the page. `block` is the big color field, `pop` the second color, `paper` the page: nearly white for cleaners, a deep tone that isn’t plain black for vehicles; `look.brand` is the buttons. From the logo when there is one. Otherwise take the idea from the name, the headline or the town, and look at the other files in `previews/cleaners/` so no two pages look related. |
| `look.layout` | Cleaners only. How the first screen is built: `split`, `poster` or `banner`. A fourth one, `splash`, is the playful page (v2), see below. Only when somebody asks for something fun, playful or "v2". |
| `look.logo` | Path or link to the real logo. Set `logoPlate: true` when it is dark. No logo online: use `wordmark`. |
| `demo` | A real message from one of their customers: the problem, then the vehicle. |
| `business.mobile` | `true` when they drive to the customer. |

**Cleaners** (`cleaning`, `office-cleaning`) get light pages (except `hood-cleaning`): `fresh`, `soft`, `bold`, `round` or `classic` letters, `business.mobile` is `true`, and the tool is a dirty room people wipe clean. Never write sparkling, spotless, insured, bonded, background checked, eco-friendly or pet-safe unless it is in `verified`. 

Pick the trade by what most of the work is. Each kind has its own tool, photos, questions and form:

| Trade | The visitor |
|---|---|
| `cleaning`, `office-cleaning` | wipes a dirty room |
| `gutters` | scoops leaves out in the rain, tries gutter colors when `install` is listed |
| `window-cleaning` | pulls a squeegee over a window or storefront |
| `pressure-washing` | draws in the dirt with a pressure washer |
| `carpet-cleaning` | pulls a carpet wand and watches the tank fill |
| `air-duct` | runs a brush through a duct, a vent or a dryer hose |
| `hood-cleaning` | scrapes grease off a restaurant hood. This one uses the dark backgrounds and letters |

**The playful page (v2) for cleaners.** `look.layout: "splash"`, for every trade above except `hood-cleaning`. In OPS it is "Playful (v2)" under "Cleaner design". Read `previews/_cleaning-splash-reference.json` instead of the other reference.
- Colors: five sets that work, each with its own first photo: `pool` 281, `lemon` 289, `bubblegum` 290, `lilac` 291, `apple` 292. `options <trade>` prints their colors. Take the set the last playful page did not use. With a logo, use its colors: any other photo or color gets a round frame by itself.
- `block`, `pop` and `look.brand` have to be three different colors.
- House cleaners get the bright service photos (282 to 287) and the about photo (288) by themselves. All others keep the photos of their own trade.
- The voice is a joke about the mess, never about the customer, and the visitor still knows after one line what they do. Service names can be funny as long as people know what they buy. Facts stay facts.
- The round badge shows the Google rating, or the first item in `facts` of up to 28 characters.
- A second version for the same business gets its own slug ending in `-v2`, so the first link keeps working.

The voice for each kind is `voice` in `lib/previews/site/cleaning-kinds.ts`. Read it before writing. Finished pages are in `previews/cleaners/`. Lawn care has no trade here.

You may assume normal things: what a shop like this works on, the towns nearby, the usual problems. You may not make up reviews, star ratings, prices, hours, years in business, licences, warranties or who owns it. If you read one of those somewhere, add it to `verified` with the source.

Write like a person who works there. Short sentences. No long dashes.

Don't paste the request into the page. It describes the shop to you. Turn it into what the shop would say:

| The request says | The page says |
| --- | --- |
| straightforward pricing | You hear the number before we touch the car. |
| help finding suitable tires | Not sure what fits? Tell us what you drive. |
| open seven days including Sundays | No need to burn a day off over a bald tire. |
| demo around a customer calling while the shop is busy | Nothing. That goes in `demo` only. |

Read the headline out loud. It has to make sense in one go, to somebody who has never seen the request.

### 4. Check it
```
npx -y tsx scripts/preview.ts check previews/<name>.json
```
Fix every `FIX` line. Read the `note` lines.

### 5. Publish it
```
npx -y tsx scripts/preview.ts publish previews/<name>.json --draft
npx -y tsx scripts/preview.ts look <slug>-draft
```
The draft has its own link, so the owner never sees a half-done page. `look` opens it like a customer: it uses the tool, reads the whole page against `brief`, and saves pictures. Fix everything it reports.

### 6. Look at both pictures
Open them at full size and answer honestly:
1. Cover the logo. Could this still only be this shop? If not, the headline and the text are too general.
2. Is the first photo the right trade, and can you read the headline on it?
3. Does any word break badly or get cut off?
4. Would the owner find something wrong? Read every service, button and form choice as if it were your shop.
5. Is any photo there twice, or from another trade?
6. Is the thing that makes them different on the first screen?
7. Is the logo sharp, with no box around it?
8. Put it next to the reference for this trade. Is it as good? If not, name what is weaker and fix that.

One "no" means fix the file and publish the draft again. Two or three rounds are normal. If it is still not good after three, stop and tell the user what the kit is missing. Don't hand over a page you wouldn't show the owner.

When everything is right:
```
npx -y tsx scripts/preview.ts publish previews/<name>.json
npx -y tsx scripts/preview.ts look <slug>
npx -y tsx scripts/preview.ts remove <slug>-draft --yes
```
The link and its numbers stay the same when you publish again.

### 7. Tell the user
The link, the idea in one sentence, where the facts came from, and what you could not confirm. Then commit only `previews/<name>.json`.
