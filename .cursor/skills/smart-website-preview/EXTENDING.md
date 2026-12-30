# Adding a trade, a photo or a tool

Only with the user's OK, and with a strong model. Everything added here is reused by every later preview, so it is worth doing well once.

## Where things live

| What | Where |
| --- | --- |
| Trades: topics, photos, form, words | `lib/previews/site/trades.ts` |
| Backgrounds and letter styles | `lib/previews/site/theme.ts` |
| What the JSON file may contain | `lib/previews/site/spec.ts` |
| JSON file to page | `lib/previews/site/compile.ts` and `build.ts` |
| The generator in OPS: what the AI is told, which facts it may use | `lib/ai/site/` (try it with `npx -y tsx scripts/preview-ai.ts listing.txt`) |
| Tools and sections | `components/templates/specialty/v1/` |
| Demo scenes in the sticky card | `components/templates/cleaning/v1/` and `lib/previews/value-offer.ts` |
| Price and its last day | `lib/constants/preview-price.ts` |

The tools that set the level: `SymptomExplorer` (see-through truck, dashboard), `DamageStudio` (mark the damage), `DetailStudio` (wash the truck), `PartsExplorer` (take it apart), `TireStudio` (tap the tires, wear the tread down, read the size off the sidewall). The newer ones share `studio.tsx`.

## The parts every tool is made of

Reuse these before drawing anything new. All of them take the shop's colors, work with a thumb and send the picks to the form.

| Part | What it does |
| --- | --- |
| `SystemCheck.tsx` | A whole section: vehicle tabs, symptoms, the machine that turns see-through, the answer and the button. `Checks.tsx` shows how short a new one is. |
| `MachineStage.tsx` | Only the picture: solid to see-through, parts that light up, the camera that flies to them. |
| `lib/previews/specialty/machines.ts` | The machines: pickup, car, semi, trailer, box truck, ATV, side-by-side, tractor, combine, excavator, engine, exhaust, drivetrain. |
| `PanelPicker.tsx` | Car or pickup from four sides with panels and glass to tap. `compact` fits in a form. |
| `Showroom.tsx` | Paint colors (`PaintSwatches`, `PaintLayer`), ride height and wheels (`StanceStage`), body kit, sound and lights (`CustomizeStage`). |
| `WashStage.tsx` | Rub the dirt off any clean and dirty pair of pictures, outside or inside, with before and after. With `tool` it puts one in the visitor’s hand (looks and particles in `tool-fx.ts`). |
| `Atmosphere.tsx` | Rain, running water, dust and dripping grease over a picture, set per scene in `ROOM_AIR`. |
| `lib/previews/site/cleaning-kinds.ts` | A new kind of cleaner: one entry with its photos, questions, words and tool. |

**Adding a machine:** make two pictures of it from the same angle, 1280 x 720 on black, one normal and one see-through. Save them as `public/machine-studio/<name>.webp` and `<name>-xray.webp`. They have to line up. Trace the parts in `machines.ts` and add the wording that should pick it to `sceneFor`. Nothing else changes.

## Smallest change first

1. **A photo.** Look at it at full size. Add it to `heroes` with `fx` and `fy` on the subject, or to the gallery with a short title.
   When stock photos don't show the right thing, make our own: `public/trade-photos/<number below 1000>.webp` and `<number>-phone.webp`. Use the number like any other photo id.
2. **A trade that fits an existing tool.** Use `reuse()` in `trades.ts`. It asks for the trade's own `words` (services, form, how it works), so no other shop's wording comes along. No real business names in there. Then publish a test page with every topic and read it from top to bottom.

`trimForm` hides form choices for work the shop didn't list. Keep it on for new trades.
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

## The page for paint shops

`paintStudio` (body shops only) is a page of its own in `components/templates/specialty/v1/paint/`. With `"paintStudio": { "hero": "pickup" }` the first screen is a truck that gets sprayed in the color a visitor taps, the whole page takes that color, and a before and after slider follows. `look.brand` is the color it starts in and has to be one of `colors` in `palette.ts`. Finished page: `previews/sweneys-precision-paint-llc.json`. A new color needs its own truck picture in `public/paint-studio/pickup/`.

## The page for cleaners

`Day.tsx` and `day.css` draw every cleaning page (all other trades use `Hero.tsx`, `Sections.tsx` and `Modules.tsx`). `buildDayTheme` in `lib/previews/site/theme.ts` turns `look.palette` into colors that stay readable whatever comes in. Inside `.on-block` and `.on-pop` text and buttons switch to what reads on that field. `logo-colors.ts` reads the colors out of an uploaded logo.

The playful page (`look.layout: "splash"`) is `Splash.tsx` and `splash.css` on top of that. Its color sets and photos are in `lib/previews/site/splash.ts`. A new set is one entry in `SPLASH_LOOKS` plus a photo in `SPLASH_HEROES` shot against a plain wall, with the color of that wall as `wall` and `block`, so the photo runs into the page without an edge. Keep these photos out of `trades.ts` and `splash` out of `LAYOUT_KEYS`: both decide what existing pages show.

