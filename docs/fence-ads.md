# For the contractor's website and ad agency

The fence designer is one page next to the existing website. It replaces nothing: the website, its domain, its SEO pages, phone number and ad accounts stay as they are.

## Put it on the website

Ops → "Setup and links" gives the finished links and button code. They are plain links, so they work in WordPress, Wix, Squarespace, Webflow and everything else, and there is no script to install.

```html
<a href="https://www.elevaris.app/design/<slug>?utm_source=website&utm_medium=button">Design your fence</a>
<a href="https://www.elevaris.app/design/<slug>/vinyl-privacy?utm_source=website&utm_medium=button">Try vinyl colors</a>
<a href="https://www.elevaris.app/design/<slug>?view=plan&utm_source=website&utm_medium=button">Plan your backyard</a>
```

- Good places: the header next to the phone number, the top of each product page (vinyl page → vinyl link), and the contact page.
- Give the link the same class as their other buttons, then it looks like one.
- Same tab is the default. For a new tab take the code Ops makes with that choice. It tells screen readers about it and adds `rel="noopener"`.
- The logo and "Back to ..." on the designer lead to their website, from every step.

## Tag the ads

| Tag | Example |
| --- | --- |
| `utm_source` | `google`, `meta`, `website` |
| `utm_medium` | `cpc`, `paid-social`, `button` |
| `utm_campaign` | `vinyl-spring` |
| `utm_content`, `utm_term` | which ad, which keyword group |

Letters, digits and `. _ -` only, short, and never anything about a person. Other words in the address are ignored. Send a vinyl ad to the vinyl campaign page, not to the general one. Ops counts by source and by campaign.

## Report requests to Google Ads or Meta

Off by default. Four things have to be true at once, otherwise nothing is loaded and nothing is sent:

1. `FENCE_ADS=on` on the server.
2. The ids are filled in for this company, in the editor under "Page and campaigns".
3. The company is live. A demo, a preview, our own visits and test requests never count.
4. The visitor said yes to the question on the page. A browser that sends Global Privacy Control or Do Not Track counts as a no.

What is sent: "one request was saved" with a random number, once, after the server has stored it. Opening the page, opening the form, a failed try, a second tap or a retry send nothing. Name, email, phone, address, ZIP and design are never sent. Their "enhanced conversions" and Meta's automatic event setup are switched off on purpose.

**Google Ads:** Goals → Conversions → new action → Website → set up by hand. Category "Request quote", count "One". From the tag copy the id (`AW-...`) and the label. Do not add another tag to the page.

**Meta:** Events Manager → the pixel → copy its number. The event is `Lead`. If the same leads are also sent from a server, use the same event id or they count twice.

Before spending money on it: send one real test request with the company's agreement, look for it in Google's "Diagnostics" or Meta's "Test events", then delete that request in Ops. This was only tested against a stand-in, never against a real ad account.

Some states and some companies need more than this one question, for example their own consent tool or a line in their privacy policy. That is for them and their lawyer to decide.

## Is it worth it for them?

Compare the cost of a qualified lead, not the number of clicks or requests.

1. Agree with the office on what "qualified" means. For example: in the service area, a job they do, reachable. Write it down before the test starts.
2. Split one campaign with Google's own experiment tool: same keywords, same ads, same budget, half to the current page and half to the designer.
3. Let it run for the same weeks. Do not stop when one side is ahead for a few days. As a rough guide, below 30 qualified leads a side the difference is mostly luck.
4. For each side: `ad cost ÷ qualified leads`. Also note how many could not be reached and how many got a visit.
5. Count calls on both sides in the same way. In Ops a tap on the number is a tap, not a call and not a booked job.

We do not know if the designer will win. If it does not, the ads go back to the old page by changing one link.