# A company's own web address

The landing page always works at `https://www.elevaris.app/design/<slug>`. Nobody has to touch DNS for that. An address like `design.example.com` is an extra, and the hosted one stays as the way back.

Nothing below has been done with a real domain yet. The code is tested with made-up addresses and made-up DNS answers. Real https is only proven once a real address passes the last check.

## Set it up

Ops → Configurators → the company → "Setup and links" → "Their own web address".

1. **Add the address.** Use a new name in front of their domain. Ops refuses the bare domain, `www` and mail names, because their website and email live there.
2. **Add it to the hosting project.** In Vercel: the project → Settings → Domains → add `design.example.com`. Vercel then shows a CNAME value. It is different for every project, so copy it, never take one from memory or from another company. Paste it into Ops.
3. **Ask whoever runs their DNS for two new records.** Ops shows both, ready to copy.
   - `TXT` at `_elevaris-fence.design.example.com` with the value from Ops. It proves that the owner agrees.
   - `CNAME` at `design.example.com` with the value from Vercel.
   - Nothing else changes. If they use Cloudflare, the CNAME is set to "DNS only".
4. **"Check now".** Ops looks for the TXT record, then the CNAME, then asks the address over https and expects our own answer.
5. **"Switch on".** Only possible after the https check passed.

| State | What it means |
| --- | --- |
| Pending | Waiting for a record or for the value from Vercel |
| Verified | Both records are right, https is not there yet. Often a few minutes, sometimes hours |
| TLS ready | Our server answered over https. Not public yet |
| Active | Homeowners can open it |
| Failed | A check did not pass. The reason stands next to it |
| Disabled | Switched off by hand |

An address belongs to one company only. An unknown, waiting or switched off address gets a 404 on every path, and so does every path that is not part of the landing page: no Ops, no previews, no other company. Pages at such an address are never stored by a cache in between.

## Check again

A check is only made when someone presses the button. Look once after a change of their DNS or hosting. If an active address fails a check, it goes off and the hosted link keeps working.

## Take it away

1. **"Switch off"** in Ops. It ends within half a minute.
2. Change the buttons and ads that point to it back to the hosted link first, or their visitors see a 404.
3. Remove the address from the Vercel project.
4. Ask for the two DNS records to be deleted. Do this last but do it: a CNAME that points to a project without the address could be claimed by someone else.
5. **"Remove"** in Ops.

Going back to the old code does the same for all companies at once, because the older version does not know these addresses. They then show whatever the hosting project shows for an unknown page.