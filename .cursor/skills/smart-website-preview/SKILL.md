---
name: smart-website-preview
description: Builds and upgrades client preview websites (elevaris.app/p/...) so each one feels made for that one business, at the level of the Jim's Collision preview. Use whenever the user asks to create, generate, improve, refresh or review a preview, demo or landing page for a business, or pastes a business name, Google profile or prospect brief.
---

# Smart Website preview

The bar is https://www.elevaris.app/p/jim-s-collision-salem-ma. An owner should open the link and think "they built this for me" within three seconds. The layout can be the same as Jim's. What has to be special every time is the interactive tool, plus the real logo, colors, photos and words of that business.

Reference files: `lib/previews/specialty/profiles/jims-collision.ts` and `scripts/create-jims-collision-preview.ts`.

## Why Jim's works

1. The first screen shows his exact trade, his logo, his town and his colors.
2. A visitor can do something at once: tap the damaged panels on a car. It is how his customers describe their problem.
3. Everything a visitor taps carries into a short estimate form with photos.
4. It shows the kind of work he does and says plainly which photos are examples.
5. Nothing on it is invented, so the owner has no reason to distrust it.

## Steps

### 1. Learn the business
Search for the Google profile, Facebook page, website and directory listings. Write down: exact name, phone, address, Place ID, main trade, the services they really list, towns served, logo, colors on the sign, truck or logo, and what makes them different (mobile, 24-hour, family-run, a specialty).

If sources disagree, leave the detail out and tell the user.

### 2. Decide the one idea
Finish this sentence before writing code: "A customer of this business arrives with ___ and wants ___." The headline, the hero photo and the hands-on tool all come from it.

### 3. Build the interactive tool (most of the effort goes here)
This is what makes the owner say "wow". Start from the existing module that fits how the customer describes the problem, then improve it for this business. Build a new one when none fits.

A good one:
- Is a picture of the thing they work on (a car, a truck, a house, a roof, a room), not a list of buttons.
- Makes sense without instructions and reacts the moment it is tapped: the part lights up, moves or changes.
- Gives something back after each tap: what it could be, what the shop will check, or what photo to send. Never a diagnosis or a price.
- Carries every choice into the quote form, so the customer does not type it again.
- Works with a thumb on a phone and stays smooth.

Before building, look at the tool on the last preview of the same trade and make this one better in at least one way a visitor would notice.

| Customer says | Module |
| --- | --- |
| "Someone hit my car" | `panel-selector`, `before-after` |
| "It makes a noise / won't start" | `mobile-check`, `engine-check`, `diesel-check`, `exhaust-check` |
| "I need tires" | `tire-finder`, `tire-size` |
| "My truck is down on the road" | `truck-check`, `dispatch` |
| "My windshield cracked" | `damage-selector` |
| "I want it to look like this" | `build`, `stance`, `customize` |
| "Which one do you have?" | `inventory` |
| House or business cleaning | `NeedPicker` in the cleaning template; add rooms, frequency or before-and-after where it fits |

Put it in `leadModules` so it sits above the service list.

### 4. Build it
- New profile in `lib/previews/specialty/profiles/<slug>.ts`, registered in `index.ts` before the general profiles, with its key in `types.ts`. Do not edit another business's profile to get there.
- Real logo in `public/brands/`, transparent background, readable on the header. No logo online: set the name in a strong wordmark and tell the user.
- Colors from the logo or sign, not from the last preview.
- Hero photo of the exact trade. Look at the photo before using it. A tire shop never gets a brake photo.
- Keep the proven layout. Do not spend time redesigning it; spend it on the interactive tool.
- Headline in the owner's language, specific to the trade. Not "Quality Service You Can Trust".
- 4 to 8 services, each with its own photo and one short sentence.
- `quickMatch` with four problems in the words customers use. Each opens the form with that choice filled in.
- Script `scripts/create-<slug>-preview.ts` that keeps the slug and `attributionId` when re-run.
- Tests in `lib/previews/specialty/specialty.test.ts`.

### 5. Keep it honest
- No invented reviews, ratings, years in business, certifications, warranties, hours or 24-hour claims.
- Stock photos are labelled as examples, never as the shop's own work.
- A service that is not confirmed uses inquiry wording ("Ask about...").
- No ranking promises.

### 6. Keep the sales card working
The sticky card and the Smart Website demo are shared by every template (`PreviewSalesCta`, `SmartWebsiteDemo`). The price appears only after the recap. Do not add a price anywhere else on the preview.

The demo uses the page's own `h1` and first large photo, plus an example customer message from `exampleRequest` in `lib/previews/value-offer.ts`. Add a line there when the default ("can I get a quote for ...") is not how this trade's customers talk. The message must ask for something the business lists.

### 7. Check it
1. `npx -y tsx lib/previews/specialty/specialty.test.ts` and `npx -y tsx lib/previews/value-offer.test.ts`
2. `npx -y tsx scripts/check-preview.ts <slug>`: fix every `FIX` line, or tell the user why one cannot be fixed.
3. Open it at phone size (390x844) and laptop size (1366x640). Look at the first screen, use the hands-on tool, submit path, and the Smart Website demo to the end.
4. Use the interactive tool as a customer would, on a phone. If it is only buttons, needs explaining, or would fit any other trade unchanged, go back to step 3.

Finish by telling the user the link, the one idea, which details came from where, and anything that could not be confirmed.
