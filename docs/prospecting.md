# Prospecting

Internal lead management and calling workspace for Elevaris Ops.

## Apply the database change

The module stores nothing until the additive migration is applied.

1. Open the Supabase SQL editor for this project.
2. Run `supabase/migrations/008_prospecting.sql`.
3. Confirm the new tables start with `prospecting_`.
4. Open Ops and go to Prospecting.

The migration creates tables, indexes, default products, the six opening scripts, and a weekly call target of 1000 in settings. That target can be changed in Prospecting Settings. The migration does not change preview, AI chat, or billing tables, and it does not insert prospects.

Do not run it if you want the live database left unchanged.

## Open the module

1. Start the app with `npm run dev`.
2. Log in at `/preview/login`.
3. Open `/preview/prospecting`.

## First CSV

1. Create a campaign, for example Florida Auto Detailing.
2. Open Import CSV.
3. Choose the campaign and upload an Outscraper or ordinary CSV.
4. Check the automatic column mapping. `place_id` and `google_id` stay separate.
5. Preview the rows, then start the import.
6. Leave the page if needed. The import continues in batches and keeps its progress.

## First calling session

1. Open Call Workspace and start a session for the campaign.
2. Copy the phone number. Copying does not log a call.
3. Place the call by hand in GoHighLevel.
4. Press `1` for no answer, or use the outcome buttons.
5. The session advances and remembers its place after refresh or another device, because the queue is stored on the server.

## Keyboard shortcuts

C copy phone, W website, M maps, 1 no answer, 2 voicemail, 3 busy, 4 gatekeeper, 5 answered, 6 not interested, 7 interested, 8 callback, 9 wrong number, N next, B previous, F follow-up, D demo, A note, Ctrl/Cmd+Z undo.

Shortcuts do not fire while typing, and holding a key does not repeat the action.

## Preview and AI demo links

Create preview opens the existing Smart Website generator with the prospect name, city, state, phone, address, Place ID, website, and description filled into the paste box.

Create AI demo opens the existing AI Chat generator with the website URL filled in.

Generating or copying a link does not count as a customer visit, and it does not mark a demo as sent. Mark a demo as sent only after it was actually sent.

## Future website analysis

`prospecting_website_analyses` stores later analysis snapshots. Manual website quality and feature flags on the lead take precedence. No analysis job runs on import, and no AI score is shown unless a real analysis exists.
