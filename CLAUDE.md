# Working on flowxel-site

Merging to `main` publishes flowxel.com, every demo and every customer's live site within minutes.
Work on a branch, open a draft pull request, and merge only after Evan has seen the preview and said yes to that change.

## Before you ask Evan to put a change live

1. Run every test. They ring, text and email nobody:
   `npm ci && for t in $(git ls-files 'tools/**/*test.mjs'); do node "$t" || echo "FAILED $t"; done`
2. Review the change with fresh eyes: `/code-review high`. It checks the change against the list below.
3. Fix what it proves. For anything you leave, write why in the pull request.
4. Put one line in the pull request: `Reviewed: <n> found, <n> fixed, <n> left (why)`.

A change to wording or pictures only can skip step 2, but not the wording rules below.

## What a reviewer must check here

- **Private files stay private.** Every file in this folder is on the public website unless `.assetsignore` lists it, and this repository is public too. No keys, customer details or internal notes.
- **Anything that rings, texts, emails, charges or publishes** needs a login or a one-use link, a limit on how often it can run, and a safe answer when the service behind it is down. Retrying must not do it twice. Some limits live in the n8n workflow the code calls, so read that too before calling one missing.
- **What a visitor types or a website we read** is untrusted. Escape it before it goes into a page, and never let it choose an address the Worker fetches without a check.
- **One customer's data** (token, site, form) can't be reached with another customer's link.
- **Every customer site still works.** Demos and live sites share `worker/` and `tools/demo-builder/`, so an old saved site must still open after a change.
- **Built pages are not edited by hand.** `python3 tools/trade-pages/build.py` writes the "Websites for ..." pages, service pages and `sitemap.xml`. Change its words and run it again.

## Wording rules

- No invented reviews, numbers, awards or customers. Evan's own businesses are never called clients.
- No promised rankings, sales or number of jobs.
- Don't say a phone add-on is working unless it is switched on.
