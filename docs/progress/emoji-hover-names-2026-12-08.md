# Emoji hover names

Superseded: Sam rejected this layout on December 9 because reserved name space stretched the buttons. See [floating emoji labels](floating-emoji-labels-2026-12-09.md) for the correction and Astra visual review.

Request: show each emoji's name directly below it before copying on fetchmoji.com.

- Added names below search results, recently used emojis, and intent-page quick-copy emojis.
- Names appear on hover, keyboard focus, and active keyboard selection. Touch devices show names without requiring hover.
- Space stays reserved while names are hidden, preventing targets from moving. Long names wrap without truncation.
- Validation passed: 8 existing tests in `EmojiSearchView`, `RecentEmojiSection`, and `emojiResult`; production Astro build (52 pages).
- Chromium verified hover visibility, keyboard focus, stable target positions, full long-name wrapping, real clipboard copy, quick-copy toast, and touch visibility. Responsive widths: 320, 768, 1024, 1440px. Local static check intentionally blocked model proxy downloads; real search will be checked after deployment.

- Pushed implementation commit `3901aa2` to `origin/main`.
- Deployed the existing production Worker to https://fetchmoji.com with `wrangler deploy --config wrangler.jsonc`. Version: `5fcdee7f-e8fd-460b-ac17-c4c72608d89c`.
- Live Chromium verification passed, including the screenshot's `toward` query, hover, keyboard focus, stable positions, long-name wrapping, real clipboard copy, quick-copy and touch names. An initial live assertion saw a visible label before hover; a fresh diagnostic run confirmed the expected hidden initial state and passed all checks. Live CSS matches the verified build.
- The repository's full `post-deploy-check.mjs` passed against production using system Chromium (temporary copy changed only the executable path). This covers search readiness, keyboard launcher, quick-copy and mobile pages.
- Evidence: [live search hover](../verification/screenshots/emoji-hover-names-2026-12-08/live-search.png), [320px touch view](../verification/screenshots/emoji-hover-names-2026-12-08/live-mobile.png).

Complete. No further deployment or implementation work remains.
