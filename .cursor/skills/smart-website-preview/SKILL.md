---
name: smart-website-preview
description: Builds and upgrades client preview websites (elevaris.app/p/...) for mechanics, body shops, detailers, salvage yards, tire shops and other vehicle businesses by writing one JSON file and running one script. Use whenever the user asks to create, generate, improve, refresh or review a preview, demo or landing page for a business, or pastes a business name, Google profile or prospect brief.
---

# Smart Website preview

You write one file, `previews/<name>.json`. A script checks it, publishes it and takes pictures. You do not write code, change components or deploy.

The design, the interactive tool, the form, the sticky card and the demo are already built. Your job is the part that makes the owner think "they made this for me": facts that are right, a headline only this shop could have, and photos and colors that fit.

If no trade below fits, or the user asks for a new tool, stop and read [EXTENDING.md](EXTENDING.md). Do not build anything until the user agrees.

## Steps

### 1. Look the business up (5 searches at most)
Google profile, Facebook, website, directories. Write down: exact name, phone, street address, Google Place ID (starts with `ChIJ`), what they really work on, towns nearby, the logo, the colors on the sign or truck, and one thing that is theirs (the street, the kind of customer, what they drive, mobile or not).

If search isn't available, go on with what the user wrote and say so at the end.

On Windows, use `curl.exe`, not `curl`, to download a logo.

If two sources disagree, leave that detail out and tell the user at the end. What the user wrote wins over what you find.

### 2. See what you can use
```
npx -y tsx scripts/preview.ts options
npx -y tsx scripts/preview.ts options <trade>
npx -y tsx scripts/preview.ts photos <trade>
```
Open the photo sheet and look at it. Pick the photo for the first screen with your eyes, not from its description.

### 3. Read one reference, then write the file
Read the closest one: `previews/_mechanic-reference.json`, `previews/_detailing-reference.json` or `previews/_collision-reference.json`. They show the level to reach. The check refuses lines copied from them.

| Field | What makes it good |
| --- | --- |
| `hero.lines` | 2 or 3 short lines, up to 26 characters each. What the customer says or feels, not what the shop is. Put `*stars*` around one part of one line. That part gets the color. |
| `hero.text` | What happened to them, then what to do on this page. |
| `services` | 6 or 7, best first. The first six become big cards. Each `text` says something a mechanic would say, not an ad. |
| `problems` | Four things customers say out loud, in their words. "It just clicks." |
| `about` | Real place, real roads, the cars people there drive. |
| `look.base`, `look.brand` | From their logo or sign. No logo colors: pick what fits the town and the trade, and make it differ from the last preview. |
| `look.logo` | Path or link to the real logo. Set `logoPlate: true` when it is dark. No logo online: use `wordmark`. |
| `demo` | A real message from one of their customers: the problem, then the vehicle. |
| `business.mobile` | `true` when they drive to the customer. |

You may assume normal things: what a shop like this works on, the towns nearby, the usual problems. You may not make up reviews, star ratings, prices, hours, years in business, licences, warranties or who owns it. If you read one of those somewhere, add it to `verified` with the source.

Write like a person who works there. Short sentences. No long dashes.

### 4. Check it
```
npx -y tsx scripts/preview.ts check previews/<name>.json
```
Fix every `FIX` line. Read the `note` lines.

### 5. Publish it
```
npx -y tsx scripts/preview.ts publish previews/<name>.json
npx -y tsx scripts/preview.ts look <slug>
```
It is live right away. The link and its numbers stay the same when you publish again.

### 6. Look at both pictures
Open them and answer honestly:
1. Cover the logo. Could this still only be this shop? If not, the headline and the text are too general.
2. Is the first photo the right trade, and can you read the headline on it?
3. Does any word break badly or get cut off?
4. Would the owner find something wrong?

Fix the file and publish again. Two rounds are normal.

### 7. Tell the user
The link, the idea in one sentence, where the facts came from, and what you could not confirm. Then commit only `previews/<name>.json`.
