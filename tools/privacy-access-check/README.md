# Privacy and accessibility check

Opens a finished website in a real browser and grades what it finds RED (fix before it goes live), YELLOW (fix soon, or have a reason) or GREEN.

```
cd tools/privacy-access-check
npm install && npx playwright install chromium      # first time only
node check.mjs https://customerdomain.com.au
node check.mjs --list sites.txt                     # one address per line
node check.mjs https://flowxel.com --folder ../..   # files on this computer, as if already live
```

It looks for: advertising and analytics trackers that load before a yes (also as a visitor in London), Google Fonts, maps, videos and
booking calendars, services the privacy page does not mention, missing privacy pages and links, forms with no privacy link,
marketing boxes ticked in advance, faint text, missing labels, and anything a keyboard cannot reach or show. It never sends a visit to
the statistics tools it finds, and never submits a form.

The idea came from the `gdpr-compliance` and `wcag` skills in github.com/Sushegaad/Claude-Skills-Governance-Risk-and-Compliance (MIT).
Those are instructions for Claude to read, not code. This check is our own, and uses axe-core for the accessibility rules.

It finds only part of what a person would, and it is not legal advice. Steps: "SOP - Check a website for privacy and accessibility".
