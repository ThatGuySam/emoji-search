# Astra visual review — floating emoji labels

Requested by Sam; read-only Astra review, mq2 job `q4409`. The agent opened all seven rendered screenshots and compared the failed version.

**PASS** for the floating-tooltip correction. The recent and search grids now have compact, evenly spaced tiles with centered emoji. Comparing the two search captures makes the fix clear: the empty space beneath each glyph is gone, and showing a name leaves the grid in place.

The “soon arrow” bubble sits directly below its target, with readable text and a distinct border. It briefly covers part of the next row while leaving the hovered emoji fully visible. The longer “family: man, woman, girl, boy” label stays centered and fully readable on the narrow screen. The quick-copy label also clears both its button and the heading below. **No aesthetic issue blocks deployment.**

The implementation and `q4407` log support keyboard focus, Escape dismissal, keyboard copy, scroll dismissal, and viewport-edge handling. The touch capture shows copy feedback without a lingering tooltip. It also shows “Search model failed to load,” so successful touch search remains unverified in that capture and warrants a separate check.

**Screenshots opened with `view_image`** — `local-rest.png`, `local-hover.png`, `local-long-name.png`, `local-narrow-hover.png`, `local-search.png`, `local-quick-copy.png`, and `local-touch.png`. I also opened the prior `live-search.png` for comparison.

Follow-up: the local touch capture initially lacked model-proxy forwarding. The verification harness was corrected, all interaction checks passed again in `q4411`, and the refreshed touch screenshot has no model-load error. This was a local capture setup issue. Production touch search subsequently passed the repository’s full post-deploy checks in `q4417`; the live capture is `screenshots/floating-emoji-labels-2026-12-09/live-touch.png`.
