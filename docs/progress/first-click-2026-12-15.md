# First click and square emoji tiles

On December 15, 2026, Chromium job q12614 delayed FetchMoji’s homepage script on the live site at ff77cbf. Clicking the visible “attach” suggestion left the search field empty both before and after startup. The Codex browser host was unavailable, so this reproduces a timing failure without establishing which button the original report involved.

The homepage now captures suggestions in the existing search input until React takes over. A stalled app offers Reload after eight seconds. A failed search worker leaves local matches available. Quick-copy pages start the clipboard write in the original gesture and pass its outcome to the usual copy handler. Search, recent and quick-copy buttons use a square aspect ratio.

Run [the delayed and failed startup check](../../scripts/check-first-click.mjs) after building and again with --live after deployment. The [corner check](../../scripts/verify-local-corners.mjs) verifies hover, keyboard focus and square tiles. Push the validated changes to main for the automatic FetchMoji production build, then check the deployed site.

Local validation passed. The checker found zero fixable issues on recheck (q12617), all 52 pages built (q12618) and 26 focused tests passed (q12619). In Chromium, q12620 verified one click before React, a single clipboard write before the quick-copy module loaded, recovery after blocking the app script and square tiles in all three grids at 1440, 390 and 320 pixels. q12621 verified the 64 × 64 desktop tile, continuous corners, focus and hover handoff. The production release will start through Cloudflare on push.
