# First click and square emoji tiles

[FetchMoji](https://fetchmoji.com/) shipped the first-click and square-tile fixes in [775e9d1](https://github.com/ThatGuySam/emoji-search/commit/775e9d177cc94b580279575a73f1f6d7c72646eb) on December 15, 2026. Both Cloudflare builds and the GitHub site audit passed.

## What changed

On December 15, 2026, Chromium job q12614 delayed FetchMoji’s homepage script on the live site at ff77cbf. Clicking the visible “attach” suggestion left the search field empty both before and after startup. The Codex browser host was unavailable, so this reproduces a timing failure without establishing which button the original report involved.

The homepage now captures suggestions in the existing search input until React takes over. A stalled app offers Reload after eight seconds. A failed search worker leaves local matches available. Quick-copy pages start the clipboard write in the original gesture and pass its outcome to the usual copy handler. Search, recent and quick-copy buttons use a square aspect ratio.

## Verification

Local validation passed. The checker found zero fixable issues on recheck (q12617), all 52 pages built (q12618) and 26 focused tests passed (q12619). In Chromium, q12620 verified one click before React, a single clipboard write before the quick-copy module loaded, recovery after blocking the app script and square tiles in all three grids at 1440, 390 and 320 pixels. q12621 verified the 64 × 64 desktop tile, continuous corners, focus and hover handoff.

On the live site, Chromium accepted the first “attach” click while the homepage script was delayed, returned 📎 after startup and copied it once. Quick copy also wrote once before its module loaded. Blocking the homepage script produced a working Reload button (q12757).

| Viewport width | Search and recent tiles | Quick-copy tiles |
| --- | --- | --- |
| 1440 px | 64 × 64 px | 67 × 67 px |
| 390 px | 75 × 75 px | 72 × 72 px |
| 320 px | 80 × 80 px | 77 × 77 px |

Hover handoff, keyboard focus and continuous corners passed (q12758), as did the desktop and mobile smoke checks (q12759).

## If the first click fails again

Record the exact button and browser. Run [the startup check](../../scripts/check-first-click.mjs) against a local build or with `--live` against production. Use [the corner check](../../scripts/verify-local-corners.mjs) for focus and hover, and [the post-deploy check](../../scripts/post-deploy-check.mjs) for desktop and mobile navigation.
