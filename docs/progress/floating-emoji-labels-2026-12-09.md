# Floating emoji labels

Sam rejected the December 8 implementation: hidden inline names stretched every button into a tall tile. Names must float on hover without occupying grid space. Sam explicitly requested Astra visual review.

- Restored original compact button styles for results, recents and quick-copy pages.
- Replaced inline name slots with one fixed-position floating tooltip per surface, anchored below the hovered or keyboard-focused emoji. Viewport edges are handled without clipping by the scrolling grid.
- Names disappear on copy, Escape, scrolling and blur. Touch input has no persistent labels or reserved blank area.
- Passed: 8 existing component/name tests, the production build (52 pages), and Chromium interaction checks. All recent/result tiles are at most 50px tall; quick-copy tiles retain their original 80px minimum. Verified tooltip placement below its target, hover persistence over the bubble, focus, Escape, keyboard clipboard copy, screen edges at 320/390/768/1440px, actual `toward` search, scroll dismissal, quick-copy and touch.
- Astra opened all seven rendered screenshots plus the failed version and returned **PASS**, with no aesthetic deployment blocker. See [the review](../verification/floating-emoji-labels-astra-2026-12-09.md).
- Pushed implementation and Astra review in commit `a890040` to `origin/main`.
- Deployed production Worker version `269ea529-2431-4f18-9f7f-71ca6e92765d` to https://fetchmoji.com (mq2 `q4416`).
- Live floating-label checks and the repository’s full desktop/mobile post-deploy checks passed (`q4417`), including actual search, copying and launcher navigation.
- Live evidence: [recent hover](../verification/screenshots/floating-emoji-labels-2026-12-09/live-hover.png), [search hover](../verification/screenshots/floating-emoji-labels-2026-12-09/live-search.png), [touch](../verification/screenshots/floating-emoji-labels-2026-12-09/live-touch.png).

Complete. The floating labels occupy no grid space; the original compact tile dimensions are restored. Astra approved the rendered visuals before deployment. All verification browsers and the local server have exited.

## Follow-up: tile priority and capitalization

Sam requested non-interactive labels so moving down to a tile beneath a label immediately switches the hovered emoji. Labels now ignore pointer events, and leaving a tile dismisses its label immediately. Display names use title-style capitalization through CSS; stored names are unchanged.

Production build passed (`q4460`). Chromium verified (`q4466`) that the old tooltip overlap point hit-tests the tile beneath it, moving there immediately changes the name, and clicking there copies that lower tile. Capitalization is display-only, stored names stay unchanged, and quick-copy pages behave consistently.

Next: push, deploy, and run live interaction checks plus the full repository post-deploy suite. No deployment attempted for this follow-up yet.
