# Emoji hover names

Request: show each emoji's name directly below it before copying on fetchmoji.com.

- Added names below search results, recently used emojis, and intent-page quick-copy emojis.
- Names appear on hover, keyboard focus, and active keyboard selection. Touch devices show names without requiring hover.
- Space stays reserved while names are hidden, preventing targets from moving. Long names wrap without truncation.
- Validation passed: 8 existing tests in `EmojiSearchView`, `RecentEmojiSection`, and `emojiResult`; production Astro build (52 pages).
- Chromium verified hover visibility, keyboard focus, stable target positions, full long-name wrapping, real clipboard copy, quick-copy toast, and touch visibility. Responsive widths: 320, 768, 1024, 1440px. Local static check intentionally blocked model proxy downloads; real search will be checked after deployment.

Next: push the verified change, deploy the existing `fetchmoji` production Worker using `wrangler.jsonc`, and verify the live site. Deployment is authorized by Sam's request. No deployment has been attempted yet.
