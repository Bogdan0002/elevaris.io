# Adding a trade, a photo or a tool

Only with the user's OK, and with a strong model. Everything added here is reused by every later preview, so it is worth doing well once.

## Where things live

| What | Where |
| --- | --- |
| Trades: topics, photos, form, words | `lib/previews/site/trades.ts` |
| Backgrounds and letter styles | `lib/previews/site/theme.ts` |
| What the JSON file may contain | `lib/previews/site/spec.ts` |
| JSON file to page | `lib/previews/site/compile.ts` and `build.ts` |
| Tools and sections | `components/templates/specialty/v1/` |
| Demo scenes in the sticky card | `components/templates/cleaning/v1/` and `lib/previews/value-offer.ts` |
| Price and its last day | `lib/constants/preview-price.ts` |

The tools that set the level: `SymptomExplorer` (see-through truck, dashboard), `DamageStudio` (mark the damage), `DetailStudio` (wash the truck), `PartsExplorer` (take it apart). The newer ones share `studio.tsx`.

## Smallest change first

1. **A photo.** Look at it at full size. Add it to `heroes` with `fx` and `fy` on the subject, or to the gallery with a short title.
2. **A trade that fits an existing tool.** Copy the closest entry in `trades.ts`, change topics, photos, form options and words. No real business names in there.
3. **A new tool.** Only when customers of this trade describe their problem in a way no tool covers.

## What a tool has to do

- It is a picture of the thing they work on, not a list of buttons.
- It makes sense without instructions and reacts at the first touch.
- It gives something back: what to photograph, what the shop will check. Never a diagnosis or a price.
- Everything picked goes into the form.
- It works with a thumb on a small phone, stays smooth, and loads only when the visitor gets close.
- It opens in the right place from a problem card (`openTarget`).

## Before it goes out

```
npx tsc --noEmit
npx -y tsx lib/previews/site/site.test.ts
npx -y tsx lib/previews/specialty/specialty.test.ts
npx -y tsx lib/previews/value-offer.test.ts
npx next build
```
Then start it locally, publish a test file and run `scripts/preview.ts look <slug> --local`. Compare a few existing previews before and after, and show the user before pushing. New code needs a push to `main`; a normal preview does not.

Older previews have their own profile in `lib/previews/specialty/profiles/`. They still work. Do not edit one shop's profile to change another shop's page.
